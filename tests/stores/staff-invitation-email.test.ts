import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EmailService,
  formatSenderAddress,
  resetEmailService,
  sanitizeReplyToAddress,
} from "@calcart/email";
import { StoreService, type Store, type StoreSettings } from "@calcart/stores";
import { POST as merchantForgotPasswordHandler } from "../../apps/web/app/api/v1/auth/forgot-password/route";
import { POST as inviteStaffHandler } from "../../apps/web/app/api/v1/stores/[storeId]/invitations/route";
import { DELETE as revokeInviteHandler } from "../../apps/web/app/api/v1/stores/[storeId]/invitations/[invitationId]/route";

describe("Store Team Invitation Email Delivery & Resend Parity", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetEmailService();
    // Clean up global mock DB if set
    (globalThis as { __calcart_web_db?: unknown }).__calcart_web_db = undefined;
  });

  describe("1. Sender Formatting & Header Safety", () => {
    it("quotes RFC 5322 special display names while leaving plain names unchanged", () => {
      expect(formatSenderAddress("Artisan Goods <support@artisan.com>")).toBe(
        "Artisan Goods <support@artisan.com>"
      );
      expect(formatSenderAddress("Acme, Inc. <help@acme.com>")).toBe(
        '"Acme, Inc." <help@acme.com>'
      );
      expect(formatSenderAddress("St. Jude Apparel <hello@stjude.com>")).toBe(
        '"St. Jude Apparel" <hello@stjude.com>'
      );
      expect(formatSenderAddress('Bob "Best" Store <bob@best.com>')).toBe(
        '"Bob \\"Best\\" Store" <bob@best.com>'
      );
      expect(formatSenderAddress("Bad\r\nBcc: evil@x.com <a@b.com>")).toBe(
        '"Bad Bcc: evil@x.com" <a@b.com>'
      );
    });

    it("sanitizes invalid reply-to addresses instead of breaking Resend calls", () => {
      expect(sanitizeReplyToAddress("support@store.com")).toBe("support@store.com");
      expect(sanitizeReplyToAddress("not-an-email")).toBeUndefined();
      expect(sanitizeReplyToAddress("bad\r\n@evil.com")).toBeUndefined();
      expect(sanitizeReplyToAddress("   ")).toBeUndefined();
    });

    it("StoreService.getStoreSender quotes store names with RFC 5322 punctuation", async () => {
      const storeService = new StoreService();
      const mockStore: Store = {
        id: "s-special",
        organizationId: "o-1",
        name: "Acme, Inc. & Co.",
        slug: "acme-inc",
        status: "ACTIVE",
        currency: "USD",
        locale: "en-US",
        timezone: "UTC",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const mockSettings: StoreSettings = {
        id: "ss-special",
        storeId: "s-special",
        contactEmail: "owner@acme.com",
        supportEmail: "support@acme.com",
        contactPhone: null,
        description: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // @ts-expect-error - overriding internal repo for unit test
      storeService.repo.findStoreById = vi.fn().mockResolvedValue(mockStore);
      // @ts-expect-error - overriding internal repo for unit test
      storeService.repo.findStoreSettings = vi.fn().mockResolvedValue(mockSettings);

      const sender = await storeService.getStoreSender({} as never, "s-special");
      expect(sender.from).toBe('"Acme, Inc. & Co." <support@acme.com>');
      expect(sender.replyTo).toBe("support@acme.com");
    });
  });

  describe("2. Resend Fallback Resilience", () => {
    it("falls back to platform default sender on Resend 'Invalid `from` field' rejections", async () => {
      const mockSend = vi
        .fn()
        .mockResolvedValueOnce({
          data: null,
          error: {
            name: "validation_error",
            statusCode: 422,
            message:
              "Invalid `from` field. The email address needs to follow the `email@example.com` or `Name <email@example.com>` format.",
          },
        })
        .mockResolvedValueOnce({
          data: { id: "msg_from_fallback_ok" },
          error: null,
        });

      const emailService = new EmailService({
        mode: "resend",
        apiKey: "re_test_key_123456",
        fromEmail: "CALCart <notifications@calcart.com>",
        appUrl: "https://app.calcart.com",
      });
      // @ts-expect-error - mocking private client
      emailService.resendClient = { emails: { send: mockSend } };

      const result = await emailService.sendEmail({
        to: "staff@example.com",
        subject: "Invite",
        html: "<p>Join</p>",
        text: "Join",
        from: "Bad Sender <unverified@example.com>",
        replyTo: "unverified@example.com",
      });

      expect(result.success).toBe(true);
      expect(result.messageId).toBe("msg_from_fallback_ok");
      expect(mockSend).toHaveBeenCalledTimes(2);
      expect(mockSend).toHaveBeenLastCalledWith(
        expect.objectContaining({
          from: "CALCart <notifications@calcart.com>",
          replyTo: "unverified@example.com",
        })
      );
    });

    it("retries fallback once when immediate retry hits Resend 429 rate limit", async () => {
      const mockSend = vi
        .fn()
        .mockResolvedValueOnce({
          data: null,
          error: { message: "The gmail.com domain is not verified." },
        })
        .mockResolvedValueOnce({
          data: null,
          error: { message: "Too many requests. Rate limit exceeded (429)." },
        })
        .mockResolvedValueOnce({
          data: { id: "msg_rate_retry_ok" },
          error: null,
        });

      const emailService = new EmailService({
        mode: "resend",
        apiKey: "re_test_key_123456",
        fromEmail: "CALCart <notifications@calcart.com>",
      });
      // @ts-expect-error - mocking private client
      emailService.resendClient = { emails: { send: mockSend } };

      const result = await emailService.sendEmail({
        to: "staff@example.com",
        subject: "Invite",
        html: "<p>Join</p>",
        text: "Join",
        from: "Store <owner@gmail.com>",
        replyTo: "owner@gmail.com",
      });

      expect(result.success).toBe(true);
      expect(result.messageId).toBe("msg_rate_retry_ok");
      expect(mockSend).toHaveBeenCalledTimes(3);
    });

    it("surfaces real fallback error (with API keys redacted) when fallback also returns an error", async () => {
      const mockSend = vi
        .fn()
        .mockResolvedValueOnce({
          data: null,
          error: { message: "The gmail.com domain is not verified." },
        })
        .mockResolvedValueOnce({
          data: null,
          error: {
            message:
              "You can only send testing emails to your own email address (key re_secret_token_999).",
          },
        });

      const emailService = new EmailService({
        mode: "resend",
        apiKey: "re_secret_token_999",
        fromEmail: "CALCart <onboarding@resend.dev>",
      });
      // @ts-expect-error - mocking private client
      emailService.resendClient = { emails: { send: mockSend } };

      const result = await emailService.sendEmail({
        to: "teammate@example.com",
        subject: "Invite",
        html: "<p>Join</p>",
        text: "Join",
        from: "Store <owner@gmail.com>",
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain("You can only send testing emails");
      expect(result.error).not.toContain("re_secret_token_999");
      expect(result.error).toContain("re_***");
    });

    it("falls back to platform replyTo when custom tenant replyTo causes rejection", async () => {
      const mockSend = vi
        .fn()
        .mockResolvedValueOnce({
          data: null,
          error: { message: "The gmail.com domain is not verified." },
        })
        .mockResolvedValueOnce({
          data: null,
          error: { message: "Invalid `reply_to` field." },
        })
        .mockResolvedValueOnce({
          data: { id: "msg_replyto_fallback_ok" },
          error: null,
        });

      const emailService = new EmailService({
        mode: "resend",
        apiKey: "re_test_key_123456",
        fromEmail: "CALCart <notifications@calcart.com>",
        replyToEmail: "support@calcart.com",
      });
      // @ts-expect-error - mocking private client
      emailService.resendClient = { emails: { send: mockSend } };

      const result = await emailService.sendEmail({
        to: "staff@example.com",
        subject: "Invite",
        html: "<p>Join</p>",
        text: "Join",
        from: "Store <owner@gmail.com>",
        replyTo: "owner@gmail.com",
      });

      expect(result.success).toBe(true);
      expect(result.messageId).toBe("msg_replyto_fallback_ok");
      expect(mockSend).toHaveBeenLastCalledWith(
        expect.objectContaining({
          from: "CALCart <notifications@calcart.com>",
          replyTo: "support@calcart.com",
        })
      );
    });
  });

  describe("3. API Route Parity: Team Invitation vs Forgot Password via Resend", () => {
    const storeId = "01950000-0000-7000-8000-000000000010";
    const ownerId = "01950000-0000-7000-8000-000000000001";
    const sessionId = "01950000-0000-7000-8000-000000000099";

    function createMockDb(options?: {
      storeName?: string;
      supportEmail?: string | null;
      contactEmail?: string | null;
    }) {
      const storeName = options?.storeName ?? "Acme, Inc. Store";
      const supportEmail =
        options?.supportEmail !== undefined ? options.supportEmail : "owner@gmail.com";
      const contactEmail =
        options?.contactEmail !== undefined ? options.contactEmail : "owner@gmail.com";

      const queryMock = vi.fn(async (sql: string) => {
        // Session validation query
        if (sql.includes("FROM sessions") && sql.includes("JOIN users")) {
          return {
            rowCount: 1,
            rows: [
              {
                session_id: sessionId,
                user_id: ownerId,
                session_created_at: new Date(),
                session_expires_at: new Date(Date.now() + 86_400_000),
                session_revoked_at: null,
                email: "owner@gmail.com",
                name: "Store Owner",
                status: "ACTIVE",
                is_platform_admin: false,
                user_created_at: new Date(),
                user_updated_at: new Date(),
              },
            ],
          };
        }
        // Password reset token user lookup
        if (sql.includes("FROM users WHERE email = $1") && !sql.includes("name")) {
          return {
            rowCount: 1,
            rows: [{ id: ownerId, email: "owner@gmail.com", status: "ACTIVE" }],
          };
        }
        if (sql.includes("INSERT INTO password_reset_tokens")) {
          return { rowCount: 1, rows: [] };
        }
        // Store membership authorization
        if (sql.includes("FROM store_memberships") && sql.includes("status = 'ACTIVE'")) {
          return {
            rowCount: 1,
            rows: [
              {
                id: "mem-1",
                store_id: storeId,
                user_id: ownerId,
                role: "owner",
                status: "ACTIVE",
              },
            ],
          };
        }
        // Existing user check during invitation creation
        if (sql.includes("FROM users WHERE email = $1")) {
          return { rowCount: 0, rows: [] };
        }
        if (sql.includes("FROM store_invitations") && sql.includes("status = 'PENDING'")) {
          return { rowCount: 0, rows: [] };
        }
        if (sql.includes("FROM store_invitations") && sql.includes("WHERE id = $1")) {
          return {
            rowCount: 1,
            rows: [
              {
                id: "01950000-0000-7000-8000-000000000055",
                store_id: storeId,
                email: "teammate@example.com",
                role: "staff",
                token_hash: "hash",
                invited_by_user_id: ownerId,
                status: "PENDING",
                expires_at: new Date(Date.now() + 7 * 86_400_000),
                accepted_at: null,
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        }
        if (sql.includes("UPDATE store_invitations")) {
          return {
            rowCount: 1,
            rows: [
              {
                id: "01950000-0000-7000-8000-000000000055",
                store_id: storeId,
                email: "teammate@example.com",
                role: "staff",
                token_hash: "hash",
                invited_by_user_id: ownerId,
                status: "REVOKED",
                expires_at: new Date(Date.now() + 7 * 86_400_000),
                accepted_at: null,
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        }
        if (sql.includes("INSERT INTO store_invitations")) {
          return {
            rowCount: 1,
            rows: [
              {
                id: "inv-1",
                store_id: storeId,
                email: "teammate@example.com",
                role: "staff",
                token_hash: "hash",
                invited_by_user_id: ownerId,
                status: "PENDING",
                expires_at: new Date(Date.now() + 7 * 86_400_000),
                accepted_at: null,
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        }
        // Entitlement / Subscription lookups
        if (sql.includes("JOIN organizations o ON o.id = s.organization_id")) {
          return {
            rowCount: 1,
            rows: [
              {
                store_id: storeId,
                organization_id: "org-1",
                store_status: "ACTIVE",
                store_name: storeName,
                org_status: "ACTIVE",
                org_name: "Test Org",
              },
            ],
          };
        }
        if (sql.includes("FROM stores s") && sql.includes("COUNT(*)::int AS cnt")) {
          return { rowCount: 1, rows: [{ cnt: 1 }] };
        }
        if (sql.includes("FROM platform_subscriptions ps")) {
          if (sql.includes("ps.scope = 'STORE'")) {
            return { rowCount: 0, rows: [] };
          }
          return {
            rowCount: 1,
            rows: [
              {
                id: "sub-1",
                organization_id: "org-1",
                store_id: null,
                plan_id: "a0000000-0000-4000-8000-000000000002",
                plan_code: "growth",
                plan_name: "Growth Plan",
                scope: "ORGANIZATION",
                status: "ACTIVE",
                billing_interval: "MONTHLY",
                source: "BILLING",
                is_demo: false,
                current_period_start: new Date(Date.now() - 86_400_000),
                current_period_end: new Date(Date.now() + 29 * 86_400_000),
                grace_period_ends_at: new Date(Date.now() + 32 * 86_400_000),
                cancel_at_period_end: false,
                canceled_at: null,
                last_payment_transaction_id: null,
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        }
        if (sql.includes("FROM platform_plans")) {
          return {
            rowCount: 1,
            rows: [
              {
                id: "a0000000-0000-4000-8000-000000000002",
                code: "growth",
                name: "Growth Plan",
                description: "Multi-store",
                billing_scope: "ORGANIZATION",
                monthly_price_cents: 299900,
                annual_price_cents: 2999000,
                currency: "INR",
                max_stores: 3,
                max_products_per_store: 1000,
                transaction_fee_basis_points: 100,
                trial_days: 0,
                grace_period_days: 3,
                is_public: true,
                sort_order: 2,
                features: ["storefront", "razorpay_checkout", "custom_domains", "staff_roles"],
                status: "ACTIVE",
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        }
        // Store lookup
        if (sql.includes("FROM stores") && sql.includes("WHERE id = $1")) {
          return {
            rowCount: 1,
            rows: [
              {
                id: storeId,
                organization_id: "org-1",
                name: storeName,
                slug: "acme-inc",
                status: "ACTIVE",
                currency: "USD",
                locale: "en-US",
                timezone: "UTC",
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        }
        // Store settings lookup
        if (sql.includes("FROM store_settings") && sql.includes("WHERE store_id = $1")) {
          return {
            rowCount: 1,
            rows: [
              {
                id: "set-1",
                store_id: storeId,
                contact_email: contactEmail,
                support_email: supportEmail,
                contact_phone: null,
                description: null,
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        }
        return { rowCount: 0, rows: [] };
      });

      const db = {
        query: queryMock,
        withTransaction: async <T>(fn: (tx: { query: typeof queryMock }) => Promise<T>) =>
          fn({ query: queryMock }),
      };
      return db;
    }

    beforeEach(() => {
      resetEmailService();
    });

    it("sends store team invitation using the verified platform sender like forgot-password, even with unverified store supportEmail and punctuated store name", async () => {
      const mockSend = vi.fn().mockResolvedValue({
        data: { id: "msg_resend_ok" },
        error: null,
      });

      const emailService = new EmailService({
        mode: "resend",
        apiKey: "re_live_mock_key_123",
        fromEmail: "CALCart <notifications@verified.calcart.com>",
        appUrl: "https://caldimproducts.com/calcart",
      });
      // @ts-expect-error - mocking private Resend client
      emailService.resendClient = { emails: { send: mockSend } };
      resetEmailService(emailService);

      (globalThis as { __calcart_web_db?: unknown }).__calcart_web_db = createMockDb({
        storeName: "Acme, Inc. (Flagship)",
        supportEmail: "owner@gmail.com",
        contactEmail: "owner@gmail.com",
      });

      // 1. Forgot password sends using platform verified fromEmail
      const forgotReq = new Request("http://localhost:3000/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "owner@gmail.com" }),
      });
      const forgotRes = await merchantForgotPasswordHandler(forgotReq);
      expect(forgotRes.status).toBe(200);
      expect(mockSend).toHaveBeenCalledTimes(1);
      expect(mockSend).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          from: "CALCart <notifications@verified.calcart.com>",
          to: ["owner@gmail.com"],
        })
      );

      // 2. Store team invitation ALSO sends in 1 Resend call using the exact verified fromEmail + replyTo
      const inviteReq = new Request(
        `http://localhost:3000/api/v1/stores/${storeId}/invitations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `calcart_session=${sessionId}`,
          },
          body: JSON.stringify({
            email: "teammate@example.com",
            role: "staff",
          }),
        }
      );
      const inviteRes = await inviteStaffHandler(inviteReq, {
        params: Promise.resolve({ storeId }),
      });
      const inviteJson = await inviteRes.json();

      expect(inviteRes.status).toBe(201);
      expect(inviteJson.data.emailSent).toBe(true);
      expect(inviteJson.data.emailError).toBeUndefined();
      expect(mockSend).toHaveBeenCalledTimes(2);
      expect(mockSend).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          from: "CALCart <notifications@verified.calcart.com>",
          replyTo: "owner@gmail.com",
          to: ["teammate@example.com"],
          subject: "You've been invited to join Acme, Inc. (Flagship) on CALCart",
          html: expect.stringContaining(
            "https://caldimproducts.com/calcart/merchant/invitations/accept?token="
          ),
        })
      );
    });

    it("surfaces safe delivery failure metadata (emailSent: false) instead of swallowing Resend errors", async () => {
      const mockSend = vi.fn().mockResolvedValue({
        data: null,
        error: {
          message:
            "You can only send testing emails to your own email address (owner@gmail.com).",
        },
      });

      const emailService = new EmailService({
        mode: "resend",
        apiKey: "re_live_mock_key_123",
        fromEmail: "CALCart <onboarding@resend.dev>",
        appUrl: "https://caldimproducts.com/calcart",
      });
      // @ts-expect-error - mocking private Resend client
      emailService.resendClient = { emails: { send: mockSend } };
      resetEmailService(emailService);

      (globalThis as { __calcart_web_db?: unknown }).__calcart_web_db = createMockDb();

      const inviteReq = new Request(
        `http://localhost:3000/api/v1/stores/${storeId}/invitations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `calcart_session=${sessionId}`,
          },
          body: JSON.stringify({
            email: "teammate@example.com",
            role: "staff",
          }),
        }
      );
      const inviteRes = await inviteStaffHandler(inviteReq, {
        params: Promise.resolve({ storeId }),
      });
      const inviteJson = await inviteRes.json();

      expect(inviteRes.status).toBe(201);
      expect(inviteJson.data.invitation.email).toBe("teammate@example.com");
      expect(inviteJson.data.emailSent).toBe(false);
      expect(inviteJson.data.emailError).toContain("You can only send testing emails");
    });

    it("revocation endpoint dispatches cancellation email via platform sender with replyTo", async () => {
      const mockSend = vi.fn().mockResolvedValue({
        data: { id: "msg_revoke_ok" },
        error: null,
      });

      const emailService = new EmailService({
        mode: "resend",
        apiKey: "re_live_mock_key_123",
        fromEmail: "CALCart <notifications@verified.calcart.com>",
        appUrl: "https://caldimproducts.com/calcart",
      });
      // @ts-expect-error - mocking private Resend client
      emailService.resendClient = { emails: { send: mockSend } };
      resetEmailService(emailService);

      (globalThis as { __calcart_web_db?: unknown }).__calcart_web_db = createMockDb({
        storeName: "Acme, Inc.",
        supportEmail: "owner@gmail.com",
      });

      const invitationId = "01950000-0000-7000-8000-000000000055";
      const revokeReq = new Request(
        `http://localhost:3000/api/v1/stores/${storeId}/invitations/${invitationId}`,
        {
          method: "DELETE",
          headers: {
            Cookie: `calcart_session=${sessionId}`,
          },
        }
      );

      const revokeRes = await revokeInviteHandler(revokeReq, {
        params: Promise.resolve({ storeId, invitationId }),
      });
      expect(revokeRes.status).toBe(200);
      expect(mockSend).toHaveBeenCalledTimes(1);
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          from: "CALCart <notifications@verified.calcart.com>",
          replyTo: "owner@gmail.com",
          to: ["teammate@example.com"],
          subject: expect.stringContaining("cancelled"),
        })
      );
    });
  });
});
