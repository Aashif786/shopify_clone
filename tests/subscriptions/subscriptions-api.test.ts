import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { GET as getPlans } from "../../apps/web/app/api/v1/billing/plans/route.js";
import { POST as postCheckout } from "../../apps/web/app/api/v1/billing/checkout/route.js";
import { POST as postDeploy } from "../../apps/web/app/api/v1/stores/[storeId]/deploy/route.js";
import { POST as postBillingWebhook } from "../../apps/web/app/api/v1/webhooks/billing/razorpay/route.js";
import { GET as getStorefrontLanding } from "../../apps/web/app/api/v1/storefront/[storeSlug]/landing-page/route.js";

describe("Billing, Deploy & Public Storefront Route Guard API Tests", () => {
  afterEach(() => {
    (globalThis as { __calcart_web_db?: unknown }).__calcart_web_db = undefined;
    vi.restoreAllMocks();
  });

  it("GET /api/v1/billing/plans returns public active plans", async () => {
    const queryMock = vi.fn().mockResolvedValue({
      rowCount: 1,
      rows: [
        {
          id: "a0000000-0000-4000-8000-000000000001",
          code: "starter",
          name: "Starter Plan",
          description: "Single store",
          billing_scope: "ORGANIZATION",
          monthly_price_cents: 99900,
          annual_price_cents: 999000,
          currency: "INR",
          max_stores: 1,
          max_products_per_store: 100,
          transaction_fee_basis_points: 200,
          trial_days: 0,
          grace_period_days: 3,
          is_public: true,
          sort_order: 1,
          features: ["storefront"],
          status: "ACTIVE",
          created_at: new Date(),
          updated_at: new Date(),
        },
      ],
    });
    (globalThis as { __calcart_web_db?: unknown }).__calcart_web_db = {
      query: queryMock,
    };

    const res = await getPlans(new Request("http://localhost:3000/api/v1/billing/plans"));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.plans).toHaveLength(1);
    expect(json.data.plans[0].code).toBe("starter");
  });

  it("POST /api/v1/billing/checkout requires authentication (401)", async () => {
    (globalThis as { __calcart_web_db?: unknown }).__calcart_web_db = {
      query: vi.fn().mockResolvedValue({ rowCount: 0, rows: [] }),
    };
    const res = await postCheckout(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
    expect(res.status).toBe(401);
  });

  it("POST /api/v1/stores/[storeId]/deploy rejects unauthenticated request with 401", async () => {
    (globalThis as { __calcart_web_db?: unknown }).__calcart_web_db = {
      query: vi.fn().mockResolvedValue({ rowCount: 0, rows: [] }),
    };
    const res = await postDeploy(
      new Request("http://localhost:3000/api/v1/stores/s-1/deploy", { method: "POST" }),
      { params: Promise.resolve({ storeId: "s-1" }) },
    );
    expect(res.status).toBe(401);
  });

  it("POST /api/v1/webhooks/billing/razorpay rejects missing or tampered signature with 401", async () => {
    process.env.PLATFORM_RAZORPAY_WEBHOOK_SECRET = "wh_secret_test";
    (globalThis as { __calcart_web_db?: unknown }).__calcart_web_db = {
      query: vi.fn(),
    };

    const missingSig = await postBillingWebhook(
      new Request("http://localhost:3000/api/v1/webhooks/billing/razorpay", {
        method: "POST",
        body: JSON.stringify({ event: "payment.captured" }),
      }),
    );
    expect(missingSig.status).toBe(401);

    const badSig = await postBillingWebhook(
      new Request("http://localhost:3000/api/v1/webhooks/billing/razorpay", {
        method: "POST",
        headers: {
          "x-razorpay-signature": createHmac("sha256", "wrong_secret")
            .update('{"event":"payment.captured"}')
            .digest("hex"),
        },
        body: '{"event":"payment.captured"}',
      }),
    );
    expect(badSig.status).toBe(401);
  });

  it("GET /api/v1/storefront/[storeSlug]/landing-page returns 404 for DRAFT stores even if published config exists", async () => {
    (globalThis as { __calcart_web_db?: unknown }).__calcart_web_db = {
      query: vi.fn().mockImplementation(async (sql: string) => {
        if (sql.includes("FROM stores")) {
          return {
            rowCount: 1,
            rows: [
              {
                id: "store-draft-1",
                organization_id: "org-1",
                name: "Hidden Draft",
                slug: "hidden-draft",
                status: "DRAFT",
                currency: "INR",
                locale: "en-IN",
                timezone: "Asia/Kolkata",
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        }
        return { rowCount: 0, rows: [] };
      }),
    };

    const res = await getStorefrontLanding(
      new Request("http://localhost:3000/api/v1/storefront/hidden-draft/landing-page"),
      { params: Promise.resolve({ storeSlug: "hidden-draft" }) },
    );
    expect(res.status).toBe(404);
  });
});
