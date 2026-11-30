import { describe, expect, it, vi } from "vitest";
import {
  validateStoreInput,
  StoreService,
  type StoreSettings,
  type Store,
} from "@calcart/stores";
import {
  storeDetailToSettingsFormData,
  validateStoreSettings,
  hasUnsavedSettingsChanges,
  settingsFormDataToUpdatePayload,
  type StoreSettingsFormData,
} from "../../apps/web/src/lib/merchant-store-helpers";
import {
  createStoreValidator,
  updateStoreValidator,
} from "../../apps/web/src/lib/api/validation";
import { EmailService } from "@calcart/email";

describe("Tenant Support Email Configuration & Routing", () => {
  describe("1. Domain Validation", () => {
    it("accepts valid support email addresses", () => {
      const errors = validateStoreInput({
        name: "My Brand",
        supportEmail: "support@mybrand.com",
        contactEmail: "admin@mybrand.com",
      });
      expect(errors).toEqual([]);
    });

    it("rejects invalid support email addresses", () => {
      const errors = validateStoreInput({
        name: "My Brand",
        supportEmail: "invalid-email-address",
      });
      expect(errors).toEqual([
        {
          field: "supportEmail",
          message: "Support email must be a valid email address",
        },
      ]);
    });
  });

  describe("2. Merchant Settings Helpers", () => {
    it("converts StoreDetailDTO to settings form data prioritizing supportEmail", () => {
      const formData = storeDetailToSettingsFormData({
        id: "store-1",
        organizationId: "org-1",
        name: "Artisan Co",
        slug: "artisan-co",
        status: "ACTIVE",
        currency: "USD",
        locale: "en-US",
        timezone: "UTC",
        settings: {
          contactEmail: "admin@artisan.com",
          supportEmail: "help@artisan.com",
          contactPhone: "+1234567890",
          description: "Artisanal goods",
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      expect(formData.supportEmail).toBe("help@artisan.com");
      expect(formData.contactEmail).toBe("admin@artisan.com");
    });

    it("falls back to contactEmail if supportEmail is not set", () => {
      const formData = storeDetailToSettingsFormData({
        id: "store-1",
        organizationId: "org-1",
        name: "Artisan Co",
        slug: "artisan-co",
        status: "ACTIVE",
        currency: "USD",
        locale: "en-US",
        timezone: "UTC",
        settings: {
          contactEmail: "contact@artisan.com",
          supportEmail: null,
          contactPhone: null,
          description: null,
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      expect(formData.supportEmail).toBe("contact@artisan.com");
    });

    it("validates support email in merchant settings form", () => {
      const data: StoreSettingsFormData = {
        name: "Store",
        currency: "USD",
        locale: "en-US",
        timezone: "UTC",
        contactEmail: "valid@email.com",
        supportEmail: "not-an-email",
        contactPhone: "",
        description: "",
      };
      const errors = validateStoreSettings(data, "ACTIVE");
      expect(errors.supportEmail).toBe("Support email must be a valid email address");
    });

    it("detects unsaved changes when support email is modified", () => {
      const initial: StoreSettingsFormData = {
        name: "Store",
        currency: "USD",
        locale: "en-US",
        timezone: "UTC",
        contactEmail: "admin@store.com",
        supportEmail: "support@store.com",
        contactPhone: "",
        description: "",
      };
      const modified: StoreSettingsFormData = {
        ...initial,
        supportEmail: "new-support@store.com",
      };
      expect(hasUnsavedSettingsChanges(modified, initial)).toBe(true);
      expect(hasUnsavedSettingsChanges(initial, initial)).toBe(false);
    });

    it("includes modified support email in update payload", () => {
      const initial: StoreSettingsFormData = {
        name: "Store",
        currency: "USD",
        locale: "en-US",
        timezone: "UTC",
        contactEmail: "admin@store.com",
        supportEmail: "old@store.com",
        contactPhone: "",
        description: "",
      };
      const current: StoreSettingsFormData = {
        ...initial,
        supportEmail: "new@store.com",
      };
      const payload = settingsFormDataToUpdatePayload(current, initial);
      expect(payload.supportEmail).toBe("new@store.com");
    });
  });

  describe("3. API Validators", () => {
    it("validates supportEmail in createStoreValidator", () => {
      const valid = createStoreValidator.validate({
        name: "New Store",
        supportEmail: "support@brand.com",
      });
      expect(valid.success).toBe(true);
      if (valid.success) {
        expect(valid.data.supportEmail).toBe("support@brand.com");
      }

      const invalid = createStoreValidator.validate({
        name: "New Store",
        supportEmail: "bad-format",
      });
      expect(invalid.success).toBe(false);
    });

    it("validates supportEmail in updateStoreValidator", () => {
      const valid = updateStoreValidator.validate({
        supportEmail: "help@brand.com",
      });
      expect(valid.success).toBe(true);
      if (valid.success) {
        expect(valid.data.supportEmail).toBe("help@brand.com");
      }

      const invalid = updateStoreValidator.validate({
        supportEmail: "bad-format",
      });
      expect(invalid.success).toBe(false);
    });
  });

  describe("4. Store Service getStoreSender", () => {
    it("resolves store support email when configured", async () => {
      const storeService = new StoreService();
      const mockStore: Store = {
        id: "s-123",
        organizationId: "o-1",
        name: "Artisan Goods",
        slug: "artisan-goods",
        status: "ACTIVE",
        currency: "USD",
        locale: "en-US",
        timezone: "UTC",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const mockSettings: StoreSettings = {
        id: "ss-1",
        storeId: "s-123",
        contactEmail: "admin@artisan.com",
        supportEmail: "support@artisan.com",
        contactPhone: null,
        description: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Mock repository methods
      // @ts-expect-error - overriding repository for unit test
      storeService.repo.findStoreById = vi.fn().mockResolvedValue(mockStore);
      // @ts-expect-error - overriding repository for unit test
      storeService.repo.findStoreSettings = vi.fn().mockResolvedValue(mockSettings);

      const sender = await storeService.getStoreSender({} as never, "s-123");
      expect(sender).toEqual({
        from: "Artisan Goods <support@artisan.com>",
        replyTo: "support@artisan.com",
        storeName: "Artisan Goods",
        supportEmail: "support@artisan.com",
      });
    });

    it("falls back to contactEmail if supportEmail is null", async () => {
      const storeService = new StoreService();
      const mockStore: Store = {
        id: "s-456",
        organizationId: "o-1",
        name: "Vintage Shop",
        slug: "vintage-shop",
        status: "ACTIVE",
        currency: "USD",
        locale: "en-US",
        timezone: "UTC",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const mockSettings: StoreSettings = {
        id: "ss-2",
        storeId: "s-456",
        contactEmail: "owner@vintage.com",
        supportEmail: null,
        contactPhone: null,
        description: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // @ts-expect-error - overriding repository for unit test
      storeService.repo.findStoreById = vi.fn().mockResolvedValue(mockStore);
      // @ts-expect-error - overriding repository for unit test
      storeService.repo.findStoreSettings = vi.fn().mockResolvedValue(mockSettings);

      const sender = await storeService.getStoreSender({} as never, "s-456");
      expect(sender).toEqual({
        from: "Vintage Shop <owner@vintage.com>",
        replyTo: "owner@vintage.com",
        storeName: "Vintage Shop",
        supportEmail: "owner@vintage.com",
      });
    });
  });

  describe("5. Email Service Resend Unverified Domain Fallback", () => {
    it("falls back to platform default sender when custom tenant domain is unverified on Resend", async () => {
      const mockSend = vi
        .fn()
        // First call fails with domain unverified
        .mockResolvedValueOnce({
          data: null,
          error: { message: "The domain artisan-goods.com is not verified in Resend." },
        })
        // Second call with platform default sender succeeds
        .mockResolvedValueOnce({
          data: { id: "msg_fallback_ok_123" },
          error: null,
        });

      const emailService = new EmailService({
        mode: "resend",
        apiKey: "re_mock_key_999",
        fromEmail: "notifications@calcart.com",
        replyToEmail: "support@calcart.com",
      });

      // @ts-expect-error - overriding internal client for mock testing
      emailService.resendClient = { emails: { send: mockSend } };

      const result = await emailService.sendOrderConfirmation(
        {
          to: "customer@example.com",
          storeName: "Artisan Goods",
          storeSlug: "artisan-goods",
          orderNumber: "ORD-001",
          orderId: "ord_1",
          orderDate: new Date(),
          currency: "USD",
          items: [],
          subtotal: 100,
          discountTotal: 0,
          shippingTotal: 0,
          taxTotal: 0,
          grandTotal: 100,
          shippingAddress: null,
        },
        {
          from: "Artisan Goods <support@artisan-goods.com>",
          replyTo: "support@artisan-goods.com",
        }
      );

      expect(result.success).toBe(true);
      expect(result.messageId).toBe("msg_fallback_ok_123");
      expect(mockSend).toHaveBeenCalledTimes(2);

      // Verify the fallback call retained the tenant's replyTo address
      expect(mockSend).toHaveBeenLastCalledWith(
        expect.objectContaining({
          from: "notifications@calcart.com",
          replyTo: "support@artisan-goods.com",
          to: ["customer@example.com"],
        })
      );
    });
  });
});
