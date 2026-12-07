import type { DatabaseClient } from "@calcart/db";
import { isProtectedPaymentEnvironment } from "@calcart/payments";
import type {
  EntitlementRejectionReason,
  EntitlementSource,
  PlatformPlanDTO,
  PlatformSubscriptionDTO,
  StoreEntitlementGate,
  StoreEntitlementResult,
} from "../domain/types.js";
import {
  DemoPaymentNotAllowedError,
  FeatureNotIncludedError,
  OrganizationInactiveError,
  ProductLimitReachedError,
  StoreLimitReachedError,
  SubscriptionExpiredError,
  SubscriptionRequiredError,
} from "../domain/errors.js";
import { SubscriptionRepository } from "../infrastructure/subscription-repository.js";

function isSubscriptionWithinActiveWindow(
  sub: PlatformSubscriptionDTO,
  now: Date,
): { usable: boolean; reason: EntitlementRejectionReason | null } {
  if (sub.isDemo && isProtectedPaymentEnvironment()) {
    return {
      usable: false,
      reason: "DEMO_ENTITLEMENT_NOT_ALLOWED_IN_PROTECTED_ENV",
    };
  }

  if (sub.status === "CANCELLED" || sub.status === "EXPIRED") {
    return { usable: false, reason: "SUBSCRIPTION_EXPIRED" };
  }

  const nowMs = now.getTime();
  const periodEndMs = sub.currentPeriodEnd.getTime();
  const graceEndMs = sub.gracePeriodEndsAt ? sub.gracePeriodEndsAt.getTime() : null;

  if (sub.status === "PAST_DUE") {
    if (graceEndMs !== null && nowMs <= graceEndMs) {
      return { usable: true, reason: null };
    }
    return { usable: false, reason: "SUBSCRIPTION_EXPIRED" };
  }

  // TRIAL or ACTIVE
  if (nowMs <= periodEndMs) {
    return { usable: true, reason: null };
  }
  if (graceEndMs !== null && nowMs <= graceEndMs) {
    return { usable: true, reason: null };
  }

  return { usable: false, reason: "SUBSCRIPTION_EXPIRED" };
}

function mapEntitlementSource(
  scope: "STORE" | "ORGANIZATION",
  sub: PlatformSubscriptionDTO,
): EntitlementSource {
  if (sub.isDemo || sub.source === "DEMO") return "DEMO";
  if (sub.source === "LEGACY_MIGRATION") return "LEGACY_MIGRATION";
  return scope === "STORE" ? "STORE_SUBSCRIPTION" : "ORGANIZATION_SUBSCRIPTION";
}

function throwForReason(
  reasonCode: EntitlementRejectionReason | null,
  result: StoreEntitlementResult,
): never {
  switch (reasonCode) {
    case "ORGANIZATION_INACTIVE":
      throw new OrganizationInactiveError(result.organizationId);
    case "DEMO_ENTITLEMENT_NOT_ALLOWED_IN_PROTECTED_ENV":
      throw new DemoPaymentNotAllowedError(
        "Demo subscriptions cannot be used to deploy stores or serve public storefronts in staging or production.",
      );
    case "STORE_LIMIT_REACHED":
      throw new StoreLimitReachedError(
        result.maxStoresAllowed,
        result.activeOrganizationStoresCount,
        result.storeId,
      );
    case "SUBSCRIPTION_EXPIRED":
      throw new SubscriptionExpiredError();
    case "FEATURE_NOT_INCLUDED":
      throw new FeatureNotIncludedError("required");
    case "SUBSCRIPTION_REQUIRED":
    default:
      throw new SubscriptionRequiredError();
  }
}

export class EntitlementService implements StoreEntitlementGate {
  constructor(private readonly repo = new SubscriptionRepository()) {}

  async resolveStoreEntitlement(
    client: DatabaseClient,
    storeId: string,
  ): Promise<StoreEntitlementResult> {
    const now = new Date();
    const storeContext = await this.repo.findStoreAndOrg(client, storeId);
    if (!storeContext) {
      return {
        storeId,
        organizationId: "",
        isEntitled: false,
        canDeploy: false,
        source: "NONE",
        plan: null,
        subscription: null,
        maxProductsPerStore: 0,
        maxStoresAllowed: 0,
        activeOrganizationStoresCount: 0,
        features: [],
        isDemo: false,
        expiresAt: null,
        gracePeriodEndsAt: null,
        reasonCode: "SUBSCRIPTION_REQUIRED",
      };
    }

    if (storeContext.organizationStatus !== "ACTIVE") {
      return {
        storeId,
        organizationId: storeContext.organizationId,
        isEntitled: false,
        canDeploy: false,
        source: "NONE",
        plan: null,
        subscription: null,
        maxProductsPerStore: 0,
        maxStoresAllowed: 0,
        activeOrganizationStoresCount: 0,
        features: [],
        isDemo: false,
        expiresAt: null,
        gracePeriodEndsAt: null,
        reasonCode: "ORGANIZATION_INACTIVE",
      };
    }

    const isProtectedEnv = isProtectedPaymentEnvironment();
    const activeOrgCount = await this.repo.countActiveOrgCoveredStores(
      client,
      storeContext.organizationId,
      isProtectedEnv,
    );

    // 1. Store-level subscription takes precedence for this store.
    let rejectionHint: EntitlementRejectionReason | null = null;
    const storeSubRow = await this.repo.findLatestStoreSubscription(client, storeId);
    if (storeSubRow) {
      const check = isSubscriptionWithinActiveWindow(storeSubRow.subscription, now);
      if (check.usable) {
        return {
          storeId,
          organizationId: storeContext.organizationId,
          isEntitled: true,
          canDeploy: true,
          source: mapEntitlementSource("STORE", storeSubRow.subscription),
          plan: storeSubRow.plan,
          subscription: storeSubRow.subscription,
          maxProductsPerStore: storeSubRow.plan.maxProductsPerStore,
          maxStoresAllowed: 1,
          activeOrganizationStoresCount: activeOrgCount,
          features: storeSubRow.plan.features,
          isDemo: storeSubRow.subscription.isDemo,
          expiresAt: storeSubRow.subscription.currentPeriodEnd,
          gracePeriodEndsAt: storeSubRow.subscription.gracePeriodEndsAt,
          reasonCode: null,
        };
      }
      rejectionHint = check.reason;
    }

    // 2. Fallback to Organization-level subscription.
    const orgSubRow = await this.repo.findLatestOrganizationSubscription(
      client,
      storeContext.organizationId,
    );
    if (orgSubRow) {
      const check = isSubscriptionWithinActiveWindow(orgSubRow.subscription, now);
      if (check.usable) {
        const isAlreadyActive = storeContext.storeStatus === "ACTIVE";
        const withinExistingLimit = activeOrgCount <= orgSubRow.plan.maxStores;
        const hasSlotToDeploy = isAlreadyActive
          ? withinExistingLimit
          : activeOrgCount < orgSubRow.plan.maxStores;

        return {
          storeId,
          organizationId: storeContext.organizationId,
          isEntitled: withinExistingLimit,
          canDeploy: hasSlotToDeploy,
          source: mapEntitlementSource("ORGANIZATION", orgSubRow.subscription),
          plan: orgSubRow.plan,
          subscription: orgSubRow.subscription,
          maxProductsPerStore: orgSubRow.plan.maxProductsPerStore,
          maxStoresAllowed: orgSubRow.plan.maxStores,
          activeOrganizationStoresCount: activeOrgCount,
          features: orgSubRow.plan.features,
          isDemo: orgSubRow.subscription.isDemo,
          expiresAt: orgSubRow.subscription.currentPeriodEnd,
          gracePeriodEndsAt: orgSubRow.subscription.gracePeriodEndsAt,
          reasonCode: hasSlotToDeploy ? null : "STORE_LIMIT_REACHED",
        };
      }
      rejectionHint = rejectionHint ?? check.reason;
    }

    return {
      storeId,
      organizationId: storeContext.organizationId,
      isEntitled: false,
      canDeploy: false,
      source: "NONE",
      plan: null,
      subscription: null,
      maxProductsPerStore: 0,
      maxStoresAllowed: 0,
      activeOrganizationStoresCount: activeOrgCount,
      features: [],
      isDemo: false,
      expiresAt: null,
      gracePeriodEndsAt: null,
      reasonCode: rejectionHint ?? "SUBSCRIPTION_REQUIRED",
    };
  }

  async assertCanDeployStore(
    client: DatabaseClient,
    storeId: string,
    options?: { targetStatus?: "ACTIVE" | "DRAFT" },
  ): Promise<StoreEntitlementResult> {
    if (options?.targetStatus === "DRAFT") {
      return this.resolveStoreEntitlement(client, storeId);
    }

    const storeCtx = await this.repo.findStoreAndOrg(client, storeId);
    if (storeCtx) {
      await this.repo.lockOrganization(client, storeCtx.organizationId);
    }

    const result = await this.resolveStoreEntitlement(client, storeId);
    if (!result.canDeploy) {
      throwForReason(result.reasonCode, result);
    }
    return result;
  }

  async assertOrganizationCanActivateStore(
    client: DatabaseClient,
    organizationId: string,
    storeId?: string,
  ): Promise<StoreEntitlementResult> {
    const org = await this.repo.lockOrganization(client, organizationId);
    if (!org || org.status !== "ACTIVE") {
      throw new OrganizationInactiveError(organizationId);
    }

    if (storeId) {
      return this.assertCanDeployStore(client, storeId, { targetStatus: "ACTIVE" });
    }

    const now = new Date();
    const isProtectedEnv = isProtectedPaymentEnvironment();
    const activeOrgCount = await this.repo.countActiveOrgCoveredStores(
      client,
      organizationId,
      isProtectedEnv,
    );

    const orgSubRow = await this.repo.findLatestOrganizationSubscription(client, organizationId);
    if (!orgSubRow) {
      throw new SubscriptionRequiredError();
    }

    const check = isSubscriptionWithinActiveWindow(orgSubRow.subscription, now);
    if (!check.usable) {
      if (check.reason === "DEMO_ENTITLEMENT_NOT_ALLOWED_IN_PROTECTED_ENV") {
        throw new DemoPaymentNotAllowedError();
      }
      throw new SubscriptionExpiredError();
    }

    if (activeOrgCount >= orgSubRow.plan.maxStores) {
      throw new StoreLimitReachedError(orgSubRow.plan.maxStores, activeOrgCount);
    }

    return {
      storeId: "",
      organizationId,
      isEntitled: true,
      canDeploy: true,
      source: mapEntitlementSource("ORGANIZATION", orgSubRow.subscription),
      plan: orgSubRow.plan,
      subscription: orgSubRow.subscription,
      maxProductsPerStore: orgSubRow.plan.maxProductsPerStore,
      maxStoresAllowed: orgSubRow.plan.maxStores,
      activeOrganizationStoresCount: activeOrgCount,
      features: orgSubRow.plan.features,
      isDemo: orgSubRow.subscription.isDemo,
      expiresAt: orgSubRow.subscription.currentPeriodEnd,
      gracePeriodEndsAt: orgSubRow.subscription.gracePeriodEndsAt,
      reasonCode: null,
    };
  }

  async isStorePubliclyEntitled(client: DatabaseClient, storeId: string): Promise<boolean> {
    const result = await this.resolveStoreEntitlement(client, storeId);
    return result.isEntitled;
  }

  async assertFeatureIncluded(
    client: DatabaseClient,
    storeId: string,
    feature: string,
    customMessage?: string,
  ): Promise<StoreEntitlementResult> {
    const result = await this.resolveStoreEntitlement(client, storeId);
    if (!result.isEntitled || !result.plan) {
      throw new FeatureNotIncludedError(
        feature,
        customMessage ??
          `An active subscription plan including "${feature}" is required for this store.`,
      );
    }
    if (!result.features.includes(feature)) {
      throw new FeatureNotIncludedError(feature, customMessage);
    }
    return result;
  }

  async assertWithinProductQuota(
    client: DatabaseClient,
    storeId: string,
    incomingCount = 1,
  ): Promise<{ maxProductsPerStore: number | null; currentCount: number }> {
    const storeCtx = await this.repo.findStoreAndOrg(client, storeId);
    const countRes = await client.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM products WHERE store_id = $1 AND status != 'ARCHIVED'`,
      [storeId],
    );
    const currentCount = Number(countRes.rows[0]?.cnt ?? 0);
    const result = await this.resolveStoreEntitlement(client, storeId);

    if (storeCtx?.storeStatus === "ACTIVE" && !result.isEntitled) {
      throwForReason(result.reasonCode, result);
    }

    if (result.plan && result.isEntitled) {
      if (currentCount + incomingCount > result.maxProductsPerStore) {
        throw new ProductLimitReachedError(
          result.maxProductsPerStore,
          currentCount,
          storeId,
        );
      }
      return { maxProductsPerStore: result.maxProductsPerStore, currentCount };
    }

    return { maxProductsPerStore: null, currentCount };
  }

  async resolveOrganizationEntitlementSummary(
    client: DatabaseClient,
    organizationId: string,
  ): Promise<{
    organizationId: string;
    organizationSubscription: PlatformSubscriptionDTO | null;
    organizationPlan: PlatformPlanDTO | null;
    activeOrgCoveredStores: number;
    maxStores: number;
    storeSubscriptions: PlatformSubscriptionDTO[];
    entitlementReason: EntitlementRejectionReason | null;
  }> {
    const now = new Date();
    const isProtectedEnv = isProtectedPaymentEnvironment();
    const orgSubRow = await this.repo.findLatestOrganizationSubscription(client, organizationId);
    const activeOrgCoveredStores = await this.repo.countActiveOrgCoveredStores(
      client,
      organizationId,
      isProtectedEnv,
    );
    const allSubs = await this.repo.listOrganizationSubscriptions(client, organizationId);
    const storeSubscriptions = allSubs.filter((s) => s.scope === "STORE");

    if (!orgSubRow) {
      return {
        organizationId,
        organizationSubscription: null,
        organizationPlan: null,
        activeOrgCoveredStores,
        maxStores: 0,
        storeSubscriptions,
        entitlementReason: "SUBSCRIPTION_REQUIRED",
      };
    }

    const check = isSubscriptionWithinActiveWindow(orgSubRow.subscription, now);
    return {
      organizationId,
      organizationSubscription: orgSubRow.subscription,
      organizationPlan: orgSubRow.plan,
      activeOrgCoveredStores,
      maxStores: check.usable ? orgSubRow.plan.maxStores : 0,
      storeSubscriptions,
      entitlementReason: check.reason,
    };
  }
}
