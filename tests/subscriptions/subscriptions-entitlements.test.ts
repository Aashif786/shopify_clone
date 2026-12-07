import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BillingCheckoutService,
  BillingPaymentError,
  DemoPaymentNotAllowedError,
  EntitlementService,
  FeatureNotIncludedError,
  OrganizationInactiveError,
  PlatformInvoiceService,
  ProductLimitReachedError,
  StoreLimitReachedError,
  SubscriptionPlanService,
  SubscriptionRepository,
  SubscriptionRequiredError,
  SubscriptionExpiredError,
  validateCreateBillingCheckoutInput,
  type PlatformPlanDTO,
  type PlatformSubscriptionDTO,
} from "@calcart/subscriptions";
import { StoreNotFoundError, StoreService } from "@calcart/stores";

function makePlan(overrides: Partial<PlatformPlanDTO> = {}): PlatformPlanDTO {
  const now = new Date();
  return {
    id: "a0000000-0000-4000-8000-000000000001",
    code: "starter",
    name: "Starter Plan",
    description: "Single store starter",
    billingScope: "ORGANIZATION",
    monthlyPriceCents: 99900,
    annualPriceCents: 999000,
    currency: "INR",
    maxStores: 1,
    maxProductsPerStore: 100,
    transactionFeeBasisPoints: 200,
    trialDays: 0,
    gracePeriodDays: 3,
    isPublic: true,
    sortOrder: 1,
    features: ["storefront", "razorpay_checkout", "basic_analytics"],
    status: "ACTIVE",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeSub(
  overrides: Partial<PlatformSubscriptionDTO> = {},
): PlatformSubscriptionDTO {
  const now = new Date();
  const future = new Date(now.getTime() + 15 * 86_400_000);
  const grace = new Date(future.getTime() + 3 * 86_400_000);
  return {
    id: "sub-001",
    organizationId: "org-001",
    storeId: null,
    planId: "a0000000-0000-4000-8000-000000000001",
    planCode: "starter",
    planName: "Starter Plan",
    scope: "ORGANIZATION",
    status: "ACTIVE",
    billingInterval: "MONTHLY",
    source: "BILLING",
    isDemo: false,
    currentPeriodStart: now,
    currentPeriodEnd: future,
    gracePeriodEndsAt: grace,
    cancelAtPeriodEnd: false,
    canceledAt: null,
    lastPaymentTransactionId: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function createFakeRepo(overrides: Partial<SubscriptionRepository> = {}): SubscriptionRepository {
  const base = new SubscriptionRepository();
  return Object.assign(base, {
    findStoreAndOrg: vi.fn().mockResolvedValue({
      storeId: "store-1",
      organizationId: "org-1",
      storeStatus: "DRAFT",
      storeName: "Draft Shop",
      organizationStatus: "ACTIVE",
      organizationName: "Org One",
    }),
    lockOrganization: vi.fn().mockResolvedValue({
      id: "org-1",
      name: "Org One",
      status: "ACTIVE",
    }),
    countActiveOrgCoveredStores: vi.fn().mockResolvedValue(0),
    findLatestStoreSubscription: vi.fn().mockResolvedValue(null),
    findLatestOrganizationSubscription: vi.fn().mockResolvedValue(null),
    ...overrides,
  });
}

describe("Subscriptions & Entitlements Unit Suite", () => {
  const origEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...origEnv };
    vi.restoreAllMocks();
  });

  describe("EntitlementService precedence, limits & environment gating", () => {
    it("denies deployment with SUBSCRIPTION_REQUIRED when store has neither store nor org subscription", async () => {
      const repo = createFakeRepo();
      const service = new EntitlementService(repo);

      const res = await service.resolveStoreEntitlement({} as never, "store-1");
      expect(res.isEntitled).toBe(false);
      expect(res.canDeploy).toBe(false);
      expect(res.source).toBe("NONE");
      expect(res.reasonCode).toBe("SUBSCRIPTION_REQUIRED");

      await expect(
        service.assertCanDeployStore({} as never, "store-1"),
      ).rejects.toBeInstanceOf(SubscriptionRequiredError);
    });

    it("allows DRAFT transition without active subscription", async () => {
      const repo = createFakeRepo();
      const service = new EntitlementService(repo);
      const res = await service.assertCanDeployStore({} as never, "store-1", {
        targetStatus: "DRAFT",
      });
      expect(res.canDeploy).toBe(false);
    });

    it("enforces STORE_LIMIT_REACHED when org plan maxStores is exhausted and no store plan exists", async () => {
      const starter = makePlan({ maxStores: 1 });
      const repo = createFakeRepo({
        countActiveOrgCoveredStores: vi.fn().mockResolvedValue(1),
        findLatestOrganizationSubscription: vi.fn().mockResolvedValue({
          subscription: makeSub({ organizationId: "org-1" }),
          plan: starter,
        }),
      });
      const service = new EntitlementService(repo);

      const res = await service.resolveStoreEntitlement({} as never, "store-2");
      expect(res.canDeploy).toBe(false);
      expect(res.reasonCode).toBe("STORE_LIMIT_REACHED");

      await expect(
        service.assertCanDeployStore({} as never, "store-2"),
      ).rejects.toBeInstanceOf(StoreLimitReachedError);
    });

    it("gives STORE-scoped subscription precedence even when organization quota is full", async () => {
      const starter = makePlan({ maxStores: 1 });
      const storeLaunch = makePlan({
        id: "a0000000-0000-4000-8000-000000000004",
        code: "store-launch",
        name: "Store Launch",
        billingScope: "STORE",
        maxStores: 1,
        maxProductsPerStore: 250,
      });
      const repo = createFakeRepo({
        countActiveOrgCoveredStores: vi.fn().mockResolvedValue(1),
        findLatestStoreSubscription: vi.fn().mockResolvedValue({
          subscription: makeSub({
            scope: "STORE",
            storeId: "store-2",
            planId: storeLaunch.id,
            planCode: storeLaunch.code,
            planName: storeLaunch.name,
          }),
          plan: storeLaunch,
        }),
        findLatestOrganizationSubscription: vi.fn().mockResolvedValue({
          subscription: makeSub({ organizationId: "org-1" }),
          plan: starter,
        }),
      });
      const service = new EntitlementService(repo);

      const res = await service.assertCanDeployStore({} as never, "store-2");
      expect(res.isEntitled).toBe(true);
      expect(res.canDeploy).toBe(true);
      expect(res.source).toBe("STORE_SUBSCRIPTION");
      expect(res.maxProductsPerStore).toBe(250);
    });

    it("rejects DEMO subscriptions in staging and production environments", async () => {
      process.env.APP_ENV = "staging";
      const repo = createFakeRepo({
        findLatestOrganizationSubscription: vi.fn().mockResolvedValue({
          subscription: makeSub({ isDemo: true, source: "DEMO" }),
          plan: makePlan(),
        }),
      });
      const service = new EntitlementService(repo);

      const res = await service.resolveStoreEntitlement({} as never, "store-1");
      expect(res.isEntitled).toBe(false);
      expect(res.canDeploy).toBe(false);
      expect(res.reasonCode).toBe("DEMO_ENTITLEMENT_NOT_ALLOWED_IN_PROTECTED_ENV");

      await expect(
        service.assertCanDeployStore({} as never, "store-1"),
      ).rejects.toBeInstanceOf(DemoPaymentNotAllowedError);
    });

    it("rejects expired subscriptions past grace period and suspended organizations", async () => {
      const past = new Date(Date.now() - 10 * 86_400_000);
      const expiredRepo = createFakeRepo({
        findLatestOrganizationSubscription: vi.fn().mockResolvedValue({
          subscription: makeSub({
            status: "PAST_DUE",
            currentPeriodEnd: past,
            gracePeriodEndsAt: past,
          }),
          plan: makePlan(),
        }),
      });
      await expect(
        new EntitlementService(expiredRepo).assertCanDeployStore({} as never, "store-1"),
      ).rejects.toBeInstanceOf(SubscriptionExpiredError);

      const inactiveOrgRepo = createFakeRepo({
        findStoreAndOrg: vi.fn().mockResolvedValue({
          storeId: "store-1",
          organizationId: "org-1",
          storeStatus: "DRAFT",
          storeName: "Shop",
          organizationStatus: "SUSPENDED",
          organizationName: "Org One",
        }),
      });
      await expect(
        new EntitlementService(inactiveOrgRepo).assertCanDeployStore({} as never, "store-1"),
      ).rejects.toBeInstanceOf(OrganizationInactiveError);
    });

    it("enforces feature gates and maxProductsPerStore quota", async () => {
      const starter = makePlan({ maxProductsPerStore: 2 });
      const repo = createFakeRepo({
        findLatestOrganizationSubscription: vi.fn().mockResolvedValue({
          subscription: makeSub(),
          plan: starter,
        }),
      });
      const service = new EntitlementService(repo);

      await expect(
        service.assertFeatureIncluded({} as never, "store-1", "custom_domains"),
      ).rejects.toBeInstanceOf(FeatureNotIncludedError);

      const dbMock = {
        query: vi.fn().mockResolvedValue({ rows: [{ cnt: 2 }], rowCount: 1 }),
      };
      await expect(
        service.assertWithinProductQuota(dbMock as never, "store-1", 1),
      ).rejects.toBeInstanceOf(ProductLimitReachedError);
    });
  });

  describe("StoreService deployment & public storefront gating", () => {
    it("hides DRAFT or unentitled stores from getPublishedLandingPageBySlug & getPublicStoreBySlug", async () => {
      const fakeGate = {
        resolveStoreEntitlement: vi.fn(),
        assertCanDeployStore: vi.fn(),
        assertOrganizationCanActivateStore: vi.fn(),
        isStorePubliclyEntitled: vi.fn().mockResolvedValue(false),
      };
      const service = new StoreService(undefined, undefined, fakeGate);
      // @ts-expect-error - stubbing repo for unit isolation
      service.repo.findStoreBySlug = vi.fn().mockResolvedValue({
        id: "store-draft",
        organizationId: "org-1",
        name: "Hidden Draft",
        slug: "hidden-draft",
        status: "DRAFT",
        currency: "INR",
        locale: "en-IN",
        timezone: "Asia/Kolkata",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await expect(
        service.getPublishedLandingPageBySlug({} as never, "hidden-draft"),
      ).rejects.toBeInstanceOf(StoreNotFoundError);

      await expect(
        service.getPublicStoreBySlug({} as never, "hidden-draft"),
      ).rejects.toBeInstanceOf(StoreNotFoundError);

      // Even if status is ACTIVE in DB, unentitled store must still return not found
      // @ts-expect-error - stubbing repo for unit isolation
      service.repo.findStoreBySlug = vi.fn().mockResolvedValue({
        id: "store-unentitled",
        organizationId: "org-1",
        name: "Unentitled Active",
        slug: "unentitled-active",
        status: "ACTIVE",
        currency: "INR",
        locale: "en-IN",
        timezone: "Asia/Kolkata",
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await expect(
        service.getPublishedLandingPageBySlug({} as never, "unentitled-active"),
      ).rejects.toBeInstanceOf(StoreNotFoundError);
    });

    it("returns CALCart Store fallback sender name when store does not exist", async () => {
      const service = new StoreService();
      // @ts-expect-error - stubbing repo for unit isolation
      service.repo.findStoreById = vi.fn().mockResolvedValue(null);
      const sender = await service.getStoreSender({} as never, "missing-store");
      expect(sender.storeName).toBe("CALCart Store");
    });
  });

  describe("BillingCheckoutService & PlatformInvoiceService", () => {
    it("fails closed on DEMO checkout when DEMO_PAYMENT_ENABLED is false or in production", async () => {
      process.env.NODE_ENV = "test";
      process.env.DEMO_PAYMENT_ENABLED = "false";

      const plan = makePlan({ billingScope: "ORGANIZATION" });
      const repo = createFakeRepo({
        findPlanById: vi.fn().mockResolvedValue(plan),
        findPaymentByIdempotencyKey: vi.fn().mockResolvedValue(null),
      });
      const checkoutService = new BillingCheckoutService({ repo });

      await expect(
        checkoutService.createCheckout(
          {} as never,
          {
            planId: plan.id,
            billingInterval: "MONTHLY",
            provider: "DEMO",
            idempotencyKey: "idem_demo_123456",
          },
          "0192b1a2-0000-7000-8000-000000000001",
        ),
      ).rejects.toBeInstanceOf(DemoPaymentNotAllowedError);

      process.env.DEMO_PAYMENT_ENABLED = "true";
      process.env.APP_ENV = "production";
      await expect(
        checkoutService.createCheckout(
          {} as never,
          {
            planId: plan.id,
            billingInterval: "MONTHLY",
            provider: "DEMO",
            idempotencyKey: "idem_demo_123457",
          },
          "0192b1a2-0000-7000-8000-000000000001",
        ),
      ).rejects.toBeInstanceOf(DemoPaymentNotAllowedError);
    });

    it("creates Razorpay platform order using platform credentials and rejects invalid HMAC signature", async () => {
      process.env.NODE_ENV = "test";
      process.env.PLATFORM_RAZORPAY_KEY_ID = "rzp_test_platform";
      process.env.PLATFORM_RAZORPAY_KEY_SECRET = "platform_secret_xyz";

      const orgId = "0192b1a2-0000-7000-8000-000000000001";
      const txId = "0192b1a2-0000-7000-8000-000000000099";
      const plan = makePlan({
        id: "a0000000-0000-4000-8000-000000000002",
        code: "growth",
        name: "Growth Plan",
        monthlyPriceCents: 299900,
      });

      const txRow = {
        id: txId,
        organizationId: orgId,
        storeId: null,
        subscriptionId: null,
        planId: plan.id,
        scope: "ORGANIZATION" as const,
        billingInterval: "MONTHLY" as const,
        amountCents: 299900,
        currency: "INR",
        status: "CREATED" as const,
        provider: "RAZORPAY" as const,
        providerOrderId: "order_platform_001",
        providerPaymentId: null,
        providerSignature: null,
        idempotencyKey: "idem_rzp_123456",
        isDemo: false,
        failureReason: null,
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const repo = createFakeRepo({
        findPlanById: vi.fn().mockResolvedValue(plan),
        findPaymentByIdempotencyKey: vi.fn().mockResolvedValue(null),
        findOrganizationBillingContact: vi.fn().mockResolvedValue({
          organizationId: orgId,
          organizationName: "Acme Corp",
          ownerEmail: "owner@acme.com",
          ownerName: "Owner",
        }),
        createPaymentTransaction: vi.fn().mockResolvedValue(txRow),
        findPaymentById: vi.fn().mockResolvedValue(txRow),
        upsertActiveSubscription: vi.fn().mockResolvedValue(
          makeSub({ id: "sub-new", organizationId: orgId, planId: plan.id }),
        ),
        updatePaymentTransaction: vi.fn().mockResolvedValue({
          ...txRow,
          status: "CAPTURED",
          subscriptionId: "sub-new",
          providerPaymentId: "pay_ok_1",
        }),
      });

      const fakeInvoiceService = {
        issueForPayment: vi.fn().mockResolvedValue({
          id: "inv-1",
          organizationId: orgId,
          storeId: null,
          subscriptionId: "sub-new",
          paymentTransactionId: txId,
          invoiceNumber: "SUB/2627/000001",
          financialYear: "2627",
          sequenceNumber: 1,
          issuedAt: new Date(),
          currency: "INR",
          sacCode: "998314",
          seller: { name: "CALCart" },
          buyer: { name: "Acme Corp", email: "owner@acme.com" },
          description: "Growth Plan - Organization Plan (MONTHLY)",
          subtotal: 299900,
          taxTotal: 0,
          grandTotal: 299900,
          status: "ISSUED",
          isDemo: false,
          metadata: {},
          createdAt: new Date(),
        }),
      } as unknown as PlatformInvoiceService;

      const fakeDb = {
        query: vi.fn(),
        withTransaction: vi.fn(async (cb: (client: unknown) => Promise<unknown>) =>
          cb(fakeDb),
        ),
      };

      const createOrderSpy = vi.fn().mockResolvedValue({
        providerOrderId: "order_platform_001",
      });

      const service = new BillingCheckoutService({
        repo,
        invoiceService: fakeInvoiceService,
        razorpayProviderFactory: () => ({ createOrder: createOrderSpy }),
      });

      const checkout = await service.createCheckout(
        fakeDb as never,
        {
          planId: plan.id,
          billingInterval: "MONTHLY",
          provider: "RAZORPAY",
          idempotencyKey: "idem_rzp_123456",
        },
        orgId,
      );

      expect(checkout.requiresClientCheckout).toBe(true);
      expect(checkout.razorpay?.keyId).toBe("rzp_test_platform");
      expect(checkout.razorpay?.orderId).toBe("order_platform_001");
      expect(createOrderSpy).toHaveBeenCalledTimes(1);

      // Tampered HMAC signature must fail
      await expect(
        service.verifyCheckout(
          fakeDb as never,
          {
            transactionId: txId,
            providerOrderId: "order_platform_001",
            providerPaymentId: "pay_ok_1",
            providerSignature: "tampered_sig",
          },
          orgId,
        ),
      ).rejects.toBeInstanceOf(BillingPaymentError);

      // Valid HMAC-SHA256 signature succeeds and issues invoice
      const validSig = createHmac("sha256", "platform_secret_xyz")
        .update("order_platform_001|pay_ok_1")
        .digest("hex");

      const verified = await service.verifyCheckout(
        fakeDb as never,
        {
          transactionId: txId,
          providerOrderId: "order_platform_001",
          providerPaymentId: "pay_ok_1",
          providerSignature: validSig,
        },
        orgId,
      );

      expect(verified.transaction.status).toBe("CAPTURED");
      expect(verified.invoice?.invoiceNumber).toBe("SUB/2627/000001");
    });

    it("rejects STORE-scoped plan creation with maxStores !== 1", async () => {
      const planService = new SubscriptionPlanService(createFakeRepo());
      await expect(
        planService.createPlan({} as never, {
          code: "bad-store-plan",
          name: "Bad Store Plan",
          billingScope: "STORE",
          monthlyPriceCents: 50000,
          maxStores: 2,
          maxProductsPerStore: 100,
        }),
      ).rejects.toThrow(/maxStores = 1/i);
    });

    it("validates demoScenario on subscription checkout inputs", () => {
      const orgId = "10000000-0000-4000-8000-000000000001";
      const planId = "a0000000-0000-4000-8000-000000000001";

      const validFail = validateCreateBillingCheckoutInput(
        {
          planId,
          billingInterval: "MONTHLY",
          provider: "DEMO",
          demoScenario: "FAIL",
          idempotencyKey: "idem_demo_fail_1",
        },
        orgId,
      );
      expect(validFail.demoScenario).toBe("FAIL");

      const validCancel = validateCreateBillingCheckoutInput(
        {
          planId,
          billingInterval: "YEARLY",
          provider: "DEMO",
          demoScenario: "CANCEL",
          idempotencyKey: "idem_demo_cancel_1",
        },
        orgId,
      );
      expect(validCancel.demoScenario).toBe("CANCEL");

      expect(() =>
        validateCreateBillingCheckoutInput(
          {
            planId,
            billingInterval: "MONTHLY",
            provider: "RAZORPAY",
            demoScenario: "FAIL",
            idempotencyKey: "idem_rzp_bad_1",
          },
          orgId,
        ),
      ).toThrow(/only supported when provider is DEMO/i);

      expect(() =>
        validateCreateBillingCheckoutInput(
          {
            planId,
            billingInterval: "MONTHLY",
            provider: "DEMO",
            demoScenario: "TIMEOUT",
            idempotencyKey: "idem_demo_bad_1",
          },
          orgId,
        ),
      ).toThrow(/SUCCESS, FAIL, or CANCEL/i);
    });
  });
});
