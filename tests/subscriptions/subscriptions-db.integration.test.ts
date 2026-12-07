import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { register } from "@calcart/auth";
import { runMigrations, type Database } from "@calcart/db";
import { StoreService } from "@calcart/stores";
import {
  BillingCheckoutService,
  DemoPaymentNotAllowedError,
  EntitlementService,
  PlatformInvoiceService,
  StoreLimitReachedError,
  SubscriptionRecoveryJobService,
  SubscriptionRequiredError,
} from "@calcart/subscriptions";
import { SubscriptionLifecycleJob } from "../../apps/worker/src/jobs/subscriptions/subscription-lifecycle-job.js";
import { createIsolatedDatabase } from "../helpers/postgres.js";
import { seedActiveTestSubscription } from "../helpers/subscriptions.js";

describe("Subscriptions, Deployment Gate & Billing DB Integration", { timeout: 120_000 }, () => {
  let close: (() => Promise<void>) | undefined;
  let db: Database;
  const storeService = new StoreService();
  const entitlementService = new EntitlementService();

  const ENV_KEYS = [
    "APP_ENV",
    "NODE_ENV",
    "DEMO_PAYMENT_ENABLED",
    "PLATFORM_RAZORPAY_KEY_ID",
    "PLATFORM_RAZORPAY_KEY_SECRET",
    "PLATFORM_RAZORPAY_WEBHOOK_SECRET",
  ] as const;
  let savedEnv: Record<string, string | undefined> = {};

  beforeEach(async () => {
    savedEnv = {};
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
    }
    const isolated = await createIsolatedDatabase();
    close = isolated.close;
    await runMigrations(isolated.database);
    db = isolated.database;
  });

  afterEach(async () => {
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = savedEnv[key];
      }
    }
    if (close) {
      await close();
      close = undefined;
    }
  });

  it("creates stores in DRAFT by default, blocks unentitled deploy, and prevents public storefront access until deployed", async () => {
    const auth = await register(db, {
      email: "draft-gate@example.com",
      password: "SecurePassword123!",
      name: "Draft Merchant",
    });

    const draftStore = await storeService.createStore(db, auth.user.id, {
      name: "Draft Only Shop",
      slug: "draft-only-shop",
      currency: "INR",
    });
    expect(draftStore.status).toBe("DRAFT");

    // Public storefront endpoints/services must deny unentitled draft store
    expect(
      await storeService.getPublicActiveStoreBySlug(db, "draft-only-shop"),
    ).toBeNull();

    // Direct deploy without subscription fails with 402 SUBSCRIPTION_REQUIRED
    await expect(
      storeService.deployStore(db, draftStore.id, auth.user.id),
    ).rejects.toBeInstanceOf(SubscriptionRequiredError);

    // Seed active Starter subscription -> deploy succeeds
    await seedActiveTestSubscription(db, {
      organizationId: draftStore.organizationId,
      planCode: "starter",
    });

    const deployed = await storeService.deployStore(db, draftStore.id, auth.user.id);
    expect(deployed.store.status).toBe("ACTIVE");
    expect(deployed.entitlement.isEntitled).toBe(true);

    const publicStore = await storeService.getPublicActiveStoreBySlug(
      db,
      "draft-only-shop",
    );
    expect(publicStore?.id).toBe(draftStore.id);
  });

  it("serializes concurrent multi-store deploy calls via FOR UPDATE so org maxStores cannot race", async () => {
    const auth = await register(db, {
      email: "race@example.com",
      password: "SecurePassword123!",
      name: "Race Merchant",
    });

    const store1 = await storeService.createStore(db, auth.user.id, {
      name: "Store One",
      slug: "race-store-one",
      currency: "INR",
    });
    const store2 = await storeService.createStore(db, auth.user.id, {
      name: "Store Two",
      slug: "race-store-two",
      currency: "INR",
    });

    // Starter allows maxStores = 1
    await seedActiveTestSubscription(db, {
      organizationId: store1.organizationId,
      planCode: "starter",
    });

    const results = await Promise.allSettled([
      storeService.deployStore(db, store1.id, auth.user.id),
      storeService.deployStore(db, store2.id, auth.user.id),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(
      StoreLimitReachedError,
    );

    // Purchasing a STORE-scoped plan unlocks the 2nd store independently
    await seedActiveTestSubscription(db, {
      organizationId: store2.organizationId,
      storeId: store2.id,
      scope: "STORE",
      planCode: "store-launch",
    });

    const deployedSecond = await storeService.deployStore(db, store2.id, auth.user.id);
    expect(deployedSecond.store.status).toBe("ACTIVE");
    expect(deployedSecond.entitlement.source).toBe("STORE_SUBSCRIPTION");
  });

  it("completes Demo checkout when enabled, generates immutable DSUB invoice & PDF, and rejects in staging/prod", async () => {
    process.env.DEMO_PAYMENT_ENABLED = "true";
    process.env.APP_ENV = "development";

    const auth = await register(db, {
      email: "demo-billing@example.com",
      password: "SecurePassword123!",
      name: "Demo Billing User",
    });
    const store = await storeService.createStore(db, auth.user.id, {
      name: "Demo Billing Store",
      slug: "demo-billing-store",
      currency: "INR",
    });

    const checkoutService = new BillingCheckoutService();
    const invoiceService = new PlatformInvoiceService();

    const planRes = await db.query<{ id: string }>(
      `SELECT id FROM platform_plans WHERE code = 'store-pro'`,
    );
    const storeProId = planRes.rows[0]!.id;

    const checkout = await checkoutService.createCheckout(
      db,
      {
        planId: storeProId,
        billingInterval: "MONTHLY",
        storeId: store.id,
        provider: "DEMO",
        idempotencyKey: "demo_idem_key_001",
      },
      store.organizationId,
    );

    expect(checkout.requiresClientCheckout).toBe(false);
    expect(checkout.transaction.isDemo).toBe(true);
    expect(checkout.subscription?.scope).toBe("STORE");
    expect(checkout.subscription?.isDemo).toBe(true);
    expect(checkout.invoice?.invoiceNumber).toMatch(/^DSUB\/\d{4}\/\d{6}$/);

    // Platform invoice immutability trigger rejects mutation
    await expect(
      db.query(`UPDATE platform_invoices SET grand_total = 1 WHERE id = $1`, [
        checkout.invoice!.id,
      ]),
    ).rejects.toThrow(/immutable/i);

    const pdf = await invoiceService.generateInvoicePdf(checkout.invoice!);
    expect(pdf.subarray(0, 4).toString("utf8")).toBe("%PDF");

    // In protected staging/prod runtime, demo subscription cannot deploy store
    process.env.APP_ENV = "staging";
    await expect(
      storeService.deployStore(db, store.id, auth.user.id),
    ).rejects.toBeInstanceOf(DemoPaymentNotAllowedError);
  });

  it("records failed and cancelled demo billing scenarios without activating subscription or issuing invoice", async () => {
    process.env.APP_ENV = "development";
    process.env.NODE_ENV = "test";
    process.env.DEMO_PAYMENT_ENABLED = "true";

    const auth = await register(db, {
      email: "demo-fail-cancel@example.com",
      password: "SecurePassword123!",
      name: "Demo Failure Merchant",
    });
    const store = await storeService.createStore(db, auth.user.id, {
      name: "Unpaid Demo Shop",
      slug: "unpaid-demo-shop",
      currency: "INR",
    });

    const planRes = await db.query<{ id: string }>(
      `SELECT id FROM platform_plans WHERE code = 'store-pro'`,
    );
    const storeProId = planRes.rows[0]!.id;
    const checkoutService = new BillingCheckoutService();

    const failedCheckout = await checkoutService.createCheckout(
      db,
      {
        planId: storeProId,
        billingInterval: "MONTHLY",
        storeId: store.id,
        provider: "DEMO",
        demoScenario: "FAIL",
        idempotencyKey: "demo_fail_key_001",
      },
      store.organizationId,
    );
    expect(failedCheckout.requiresClientCheckout).toBe(false);
    expect(failedCheckout.transaction.status).toBe("FAILED");
    expect(failedCheckout.transaction.isDemo).toBe(true);
    expect(failedCheckout.subscription).toBeNull();
    expect(failedCheckout.invoice).toBeNull();

    const cancelledCheckout = await checkoutService.createCheckout(
      db,
      {
        planId: storeProId,
        billingInterval: "MONTHLY",
        storeId: store.id,
        provider: "DEMO",
        demoScenario: "CANCEL",
        idempotencyKey: "demo_cancel_key_001",
      },
      store.organizationId,
    );
    expect(cancelledCheckout.requiresClientCheckout).toBe(false);
    expect(cancelledCheckout.transaction.status).toBe("CANCELLED");
    expect(cancelledCheckout.subscription).toBeNull();
    expect(cancelledCheckout.invoice).toBeNull();

    // Idempotent replay returns same CANCELLED record without granting entitlement
    const replayCancelled = await checkoutService.createCheckout(
      db,
      {
        planId: storeProId,
        billingInterval: "MONTHLY",
        storeId: store.id,
        provider: "DEMO",
        demoScenario: "CANCEL",
        idempotencyKey: "demo_cancel_key_001",
      },
      store.organizationId,
    );
    expect(replayCancelled.transaction.id).toBe(cancelledCheckout.transaction.id);
    expect(replayCancelled.transaction.status).toBe("CANCELLED");
    expect(replayCancelled.requiresClientCheckout).toBe(false);
    expect(replayCancelled.subscription).toBeNull();
    expect(replayCancelled.invoice).toBeNull();

    await expect(
      storeService.deployStore(db, store.id, auth.user.id),
    ).rejects.toBeInstanceOf(SubscriptionRequiredError);
  });

  it("handles platform Razorpay webhook idempotently and issues immutable SUB invoice", async () => {
    process.env.PLATFORM_RAZORPAY_KEY_ID = "rzp_test_key";
    process.env.PLATFORM_RAZORPAY_KEY_SECRET = "rzp_test_secret";
    process.env.PLATFORM_RAZORPAY_WEBHOOK_SECRET = "wh_platform_secret";

    const auth = await register(db, {
      email: "wh-billing@example.com",
      password: "SecurePassword123!",
      name: "Webhook Merchant",
    });
    const store = await storeService.createStore(db, auth.user.id, {
      name: "Webhook Store",
      slug: "wh-billing-store",
      currency: "INR",
    });
    const planRes = await db.query<{ id: string }>(
      `SELECT id FROM platform_plans WHERE code = 'growth'`,
    );

    const checkoutService = new BillingCheckoutService({
      razorpayProviderFactory: () => ({
        createOrder: async () => ({ providerOrderId: "order_wh_001" }),
      }),
    });

    const created = await checkoutService.createCheckout(
      db,
      {
        planId: planRes.rows[0]!.id,
        billingInterval: "MONTHLY",
        provider: "RAZORPAY",
        idempotencyKey: "wh_idem_001",
      },
      store.organizationId,
    );
    expect(created.requiresClientCheckout).toBe(true);

    const rawBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_wh_001",
            order_id: "order_wh_001",
            amount: created.transaction.amountCents,
            currency: "INR",
          },
        },
      },
    });
    const validSig = createHmac("sha256", "wh_platform_secret")
      .update(rawBody)
      .digest("hex");

    const first = await checkoutService.handleRazorpayWebhook(db, {
      rawBody,
      signature: validSig,
    });
    expect(first.handled).toBe(true);
    expect(first.invoiceId).toBeTruthy();

    // Replay webhook -> same invoice, no duplicates
    const second = await checkoutService.handleRazorpayWebhook(db, {
      rawBody,
      signature: validSig,
    });
    expect(second.invoiceId).toBe(first.invoiceId);

    const deployed = await storeService.deployStore(db, store.id, auth.user.id);
    expect(deployed.store.status).toBe("ACTIVE");
    expect(await entitlementService.isStorePubliclyEntitled(db, store.id)).toBe(true);
  });

  it("worker SubscriptionLifecycleJob transitions lapsed subscriptions and suspends expired ACTIVE stores", async () => {
    const auth = await register(db, {
      email: "worker-sub@example.com",
      password: "SecurePassword123!",
      name: "Worker Merchant",
    });
    const store = await storeService.createStore(db, auth.user.id, {
      name: "Expiring Store",
      slug: "expiring-store",
      currency: "INR",
    });

    const { subscriptionId } = await seedActiveTestSubscription(db, {
      organizationId: store.organizationId,
      planCode: "starter",
    });
    await storeService.deployStore(db, store.id, auth.user.id);

    // Simulate period + grace elapsed in the past
    await db.query(
      `UPDATE platform_subscriptions
       SET current_period_end = NOW() - INTERVAL '5 days',
           grace_period_ends_at = NOW() - INTERVAL '2 days'
       WHERE id = $1`,
      [subscriptionId],
    );

    const job = new SubscriptionLifecycleJob(new SubscriptionRecoveryJobService());
    const result = await job.run(db);
    expect(result.success).toBe(true);
    expect(result.expiredSubscriptionsCount).toBeGreaterThanOrEqual(1);
    expect(result.suspendedStoresCount).toBeGreaterThanOrEqual(1);

    const storeCheck = await db.query<{ status: string }>(
      `SELECT status FROM stores WHERE id = $1`,
      [store.id],
    );
    expect(storeCheck.rows[0]?.status).toBe("SUSPENDED");
    expect(await entitlementService.isStorePubliclyEntitled(db, store.id)).toBe(false);
  });
});
