import { getPlatformBillingConfig } from "@calcart/config";
import {
  isDemoPaymentEnabled,
  isProtectedPaymentEnvironment,
  StorePaymentGatewayService,
} from "@calcart/payments";
import { CollectionService } from "@calcart/products";
import { ShippingService } from "@calcart/shipping";
import { StoreService } from "@calcart/stores";
import {
  EntitlementService,
  SubscriptionRepository,
  type PlatformPlanDTO,
  type PlatformSubscriptionDTO,
} from "@calcart/subscriptions";
import { TaxService } from "@calcart/tax";
import { hasRoleAtLeast, type StoreRole } from "@calcart/tenant";
import {
  apiSuccess,
  handleApiError,
  requireAuth,
  resolveRequestContext,
} from "@/lib/api";
import { resolveMerchantBillingOrganization } from "@/lib/api/billing-auth";
import {
  computeStoreReadiness,
  evaluatePlanFeatures,
  formatQuotaPercent,
  resolveStorePublishState,
  type StoreManagerOrganizationSummary,
  type StoreManagerPlanSummary,
  type StoreManagerResponse,
  type StoreManagerStoreItem,
  type StoreManagerSubscriptionSummary,
} from "@/lib/store-manager-helpers";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

const storeService = new StoreService();
const subscriptionRepo = new SubscriptionRepository();
const entitlementService = new EntitlementService(subscriptionRepo);
const gatewayService = new StorePaymentGatewayService();
const shippingService = new ShippingService();
const taxService = new TaxService();
const collectionService = new CollectionService();

function toPlanSummary(
  plan: PlatformPlanDTO | null,
): StoreManagerPlanSummary | null {
  if (!plan) return null;
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    description: plan.description,
    billingScope: plan.billingScope,
    monthlyPriceCents: plan.monthlyPriceCents,
    annualPriceCents: plan.annualPriceCents,
    currency: plan.currency,
    maxStores: plan.maxStores,
    maxProductsPerStore: plan.maxProductsPerStore,
    transactionFeeBasisPoints: plan.transactionFeeBasisPoints,
    trialDays: plan.trialDays,
    gracePeriodDays: plan.gracePeriodDays,
    features: [...plan.features],
  };
}

function toSubscriptionSummary(
  sub: PlatformSubscriptionDTO | null,
): StoreManagerSubscriptionSummary | null {
  if (!sub) return null;
  return {
    id: sub.id,
    planId: sub.planId,
    planCode: sub.planCode,
    planName: sub.planName,
    scope: sub.scope,
    status: sub.status,
    billingInterval: sub.billingInterval,
    source: sub.source,
    isDemo: sub.isDemo,
    currentPeriodStart: sub.currentPeriodStart.toISOString(),
    currentPeriodEnd: sub.currentPeriodEnd.toISOString(),
    gracePeriodEndsAt: sub.gracePeriodEndsAt
      ? sub.gracePeriodEndsAt.toISOString()
      : null,
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
  };
}

interface ProductCountsRow {
  store_id: string;
  total_products: number;
  active_products: number;
  draft_products: number;
  archived_products: number;
}

interface StoreCountRow {
  store_id: string;
  count: number;
}

interface StoreCurrencyRow {
  store_id: string;
  currency: string;
}

export async function GET(req: Request) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const auth = requireAuth(ctx);

    const userStores = await storeService.listUserStores(ctx.db, auth.user.id);
    const demoPaymentEnabled = isDemoPaymentEnabled();
    const isProtectedEnv = isProtectedPaymentEnvironment();
    const billingCfg = getPlatformBillingConfig();
    const capabilities = {
      demoPaymentEnabled,
      razorpayConfigured: Boolean(
        billingCfg.razorpayKeyId && billingCfg.razorpayKeySecret,
      ),
      isProtectedEnvironment: isProtectedEnv,
    };

    const orgIdSet = new Set<string>();
    for (const store of userStores) {
      orgIdSet.add(store.organizationId);
    }

    if (orgIdSet.size === 0) {
      const fallbackOrg = await resolveMerchantBillingOrganization(ctx, {
        allowMissing: true,
      });
      if (fallbackOrg) {
        orgIdSet.add(fallbackOrg.organizationId);
      }
    }

    const organizationIds = Array.from(orgIdSet);
    const orgNameMap = new Map<string, { name: string; status: string }>();

    if (organizationIds.length > 0) {
      const orgRows = await ctx.db.query<{
        id: string;
        name: string;
        status: string;
      }>(
        `SELECT id, name, status FROM organizations WHERE id = ANY($1::uuid[])`,
        [organizationIds],
      );
      for (const row of orgRows.rows) {
        orgNameMap.set(row.id, { name: row.name, status: row.status });
      }
    }

    const organizations: StoreManagerOrganizationSummary[] = await Promise.all(
      organizationIds.map(async (orgId) => {
        const summary =
          await entitlementService.resolveOrganizationEntitlementSummary(
            ctx.db,
            orgId,
          );
        const meta = orgNameMap.get(orgId);
        return {
          organizationId: orgId,
          organizationName: meta?.name ?? "Merchant Organization",
          organizationStatus: meta?.status ?? "ACTIVE",
          organizationSubscription: toSubscriptionSummary(
            summary.organizationSubscription,
          ),
          organizationPlan: toPlanSummary(summary.organizationPlan),
          activeOrgCoveredStores: summary.activeOrgCoveredStores,
          maxStores: summary.maxStores,
          remainingOrgSlots: Math.max(
            0,
            summary.maxStores - summary.activeOrgCoveredStores,
          ),
          entitlementReason: summary.entitlementReason,
          storeSubscriptions: summary.storeSubscriptions
            .map((sub) => toSubscriptionSummary(sub))
            .filter(
              (sub): sub is StoreManagerSubscriptionSummary => sub !== null,
            ),
        };
      }),
    );

    if (userStores.length === 0) {
      const emptyPayload: StoreManagerResponse = {
        organizations,
        stores: [],
        capabilities,
      };
      return apiSuccess(emptyPayload, {
        requestId,
        headers: NO_STORE_HEADERS,
      });
    }

    const storeIds = userStores.map((s) => s.id);

    // Scoped batch count aggregations strictly bounded to authorized storeIds
    const [
      productCountsRes,
      memberCountsRes,
      invitationCountsRes,
      apiKeyCountsRes,
      webhookCountsRes,
      currencyRowsRes,
    ] = await Promise.all([
      ctx.db.query<ProductCountsRow>(
        `SELECT
           store_id,
           COUNT(*)::int AS total_products,
           COUNT(*) FILTER (WHERE status = 'ACTIVE')::int AS active_products,
           COUNT(*) FILTER (WHERE status = 'DRAFT')::int AS draft_products,
           COUNT(*) FILTER (WHERE status = 'ARCHIVED')::int AS archived_products
         FROM products
         WHERE store_id = ANY($1::uuid[])
         GROUP BY store_id`,
        [storeIds],
      ),
      ctx.db.query<StoreCountRow>(
        `SELECT store_id, COUNT(*)::int AS count
         FROM store_memberships
         WHERE store_id = ANY($1::uuid[]) AND status = 'ACTIVE'
         GROUP BY store_id`,
        [storeIds],
      ),
      ctx.db.query<StoreCountRow>(
        `SELECT store_id, COUNT(*)::int AS count
         FROM store_invitations
         WHERE store_id = ANY($1::uuid[])
           AND status = 'PENDING'
           AND expires_at > NOW()
         GROUP BY store_id`,
        [storeIds],
      ),
      ctx.db.query<StoreCountRow>(
        `SELECT store_id, COUNT(*)::int AS count
         FROM store_api_keys
         WHERE store_id = ANY($1::uuid[])
           AND revoked_at IS NULL
           AND (expires_at IS NULL OR expires_at > NOW())
         GROUP BY store_id`,
        [storeIds],
      ),
      ctx.db.query<StoreCountRow>(
        `SELECT store_id, COUNT(*)::int AS count
         FROM webhook_subscriptions
         WHERE store_id = ANY($1::uuid[]) AND is_active = TRUE
         GROUP BY store_id`,
        [storeIds],
      ),
      ctx.db.query<StoreCurrencyRow>(
        `SELECT store_id, currency
         FROM store_currencies
         WHERE store_id = ANY($1::uuid[]) AND is_enabled = TRUE
         ORDER BY currency ASC`,
        [storeIds],
      ),
    ]);

    const productCountsMap = new Map<string, ProductCountsRow>();
    for (const row of productCountsRes.rows) {
      productCountsMap.set(row.store_id, row);
    }

    const toCountMap = (rows: StoreCountRow[]) => {
      const map = new Map<string, number>();
      for (const row of rows) map.set(row.store_id, row.count);
      return map;
    };

    const memberCountsMap = toCountMap(memberCountsRes.rows);
    const invitationCountsMap = toCountMap(invitationCountsRes.rows);
    const apiKeyCountsMap = toCountMap(apiKeyCountsRes.rows);
    const webhookCountsMap = toCountMap(webhookCountsRes.rows);

    const currenciesMap = new Map<string, string[]>();
    for (const row of currencyRowsRes.rows) {
      const existing = currenciesMap.get(row.store_id) ?? [];
      existing.push(row.currency);
      currenciesMap.set(row.store_id, existing);
    }

    const stores: StoreManagerStoreItem[] = await Promise.all(
      userStores.map(async (summary) => {
        const storeId = summary.id;
        const role: StoreRole = summary.role ?? "staff";
        const canViewSensitiveOps = hasRoleAtLeast(role, "admin");

        const [
          detail,
          entitlementRaw,
          domainsData,
          landingPage,
          razorpayConfig,
          shippingSettings,
          shippingZones,
          taxSettings,
          collectionsRes,
        ] = await Promise.all([
          storeService.getStoreById(ctx.db, storeId, auth.user.id),
          entitlementService.resolveStoreEntitlement(ctx.db, storeId),
          storeService.getStoreDomains(ctx.db, storeId, auth.user.id),
          storeService.getLandingPage(ctx.db, storeId, auth.user.id),
          gatewayService.getStoreRazorpayConfig(ctx.db, storeId),
          shippingService.getSettings(ctx.db, storeId),
          shippingService.listZones(ctx.db, storeId),
          taxService.getSettings(ctx.db, storeId),
          collectionService.listCollections(ctx.db, storeId, { limit: 1 }),
        ]);

        const entitlement = {
          isEntitled: entitlementRaw.isEntitled,
          canDeploy: entitlementRaw.canDeploy,
          source: entitlementRaw.source,
          plan: toPlanSummary(entitlementRaw.plan),
          subscription: toSubscriptionSummary(entitlementRaw.subscription),
          maxProductsPerStore: entitlementRaw.maxProductsPerStore,
          maxStoresAllowed: entitlementRaw.maxStoresAllowed,
          activeOrganizationStoresCount:
            entitlementRaw.activeOrganizationStoresCount,
          transactionFeeBasisPoints:
            entitlementRaw.plan?.transactionFeeBasisPoints ?? 0,
          features: [...entitlementRaw.features],
          isDemo: entitlementRaw.isDemo,
          expiresAt: entitlementRaw.expiresAt
            ? entitlementRaw.expiresAt.toISOString()
            : null,
          gracePeriodEndsAt: entitlementRaw.gracePeriodEndsAt
            ? entitlementRaw.gracePeriodEndsAt.toISOString()
            : null,
          reasonCode: entitlementRaw.reasonCode,
        };

        const prodCounts = productCountsMap.get(storeId);
        const totalProducts = prodCounts?.total_products ?? 0;
        const activeProducts = prodCounts?.active_products ?? 0;
        const draftProducts = prodCounts?.draft_products ?? 0;
        const archivedProducts = prodCounts?.archived_products ?? 0;

        const catalog = {
          totalProducts,
          activeProducts,
          draftProducts,
          archivedProducts,
          collectionsCount: collectionsRes.total,
          maxProductsPerStore: entitlement.maxProductsPerStore,
          quotaUsedPercent: formatQuotaPercent(
            totalProducts,
            entitlement.maxProductsPerStore,
          ),
        };

        const hasPublished = Boolean(
          landingPage.publishedAt && landingPage.publishedConfig,
        );
        const hasUnpublishedDraftChanges = hasPublished
          ? JSON.stringify(landingPage.draftConfig) !==
            JSON.stringify(landingPage.publishedConfig)
          : (landingPage.draftConfig.sections?.length ?? 0) > 0;

        const landingSummary = {
          hasPublished,
          hasUnpublishedDraftChanges,
          version: landingPage.version,
          publishedAt: landingPage.publishedAt,
          updatedAt: landingPage.updatedAt,
          draftSectionsCount: landingPage.draftConfig.sections?.length ?? 0,
          publishedSectionsCount:
            landingPage.publishedConfig?.sections?.length ?? 0,
          colorPresetId: landingPage.draftConfig.theme?.presetId ?? null,
          defaultMode: landingPage.draftConfig.theme?.mode ?? null,
        };

        const customDomains = domainsData.domains.filter(
          (d) => d.type === "CUSTOM",
        );
        const primaryDomainObj =
          domainsData.domains.find((d) => d.isPrimary) ??
          domainsData.domains[0] ??
          null;

        const domainsSummary = {
          assignedSubdomain: domainsData.assignedSubdomain,
          assignedDomain: domainsData.assignedDomain,
          previewUrl: domainsData.previewUrl,
          providerConfigured: domainsData.providerConfigured,
          customDomainsCount: customDomains.length,
          verifiedCustomDomainsCount: customDomains.filter(
            (d) => d.status === "ACTIVE",
          ).length,
          pendingCustomDomainsCount: customDomains.filter(
            (d) => d.status !== "ACTIVE",
          ).length,
          primaryDomain:
            primaryDomainObj?.domain ?? domainsData.assignedDomain,
          primarySslStatus: primaryDomainObj?.sslStatus ?? null,
          domains: domainsData.domains.map((d) => ({
            id: d.id,
            domain: d.domain,
            type: d.type,
            status: d.status,
            isPrimary: d.isPrimary,
            sslStatus: d.sslStatus ?? null,
          })),
        };

        const paymentsSummary = {
          razorpayStatus: razorpayConfig.status,
          razorpayEnabled: razorpayConfig.isEnabled,
          razorpayConfigured: razorpayConfig.isConfigured,
          keyIdMasked: razorpayConfig.keyId
            ? razorpayConfig.keyId.length > 10
              ? `${razorpayConfig.keyId.slice(0, 6)}••${razorpayConfig.keyId.slice(-4)}`
              : razorpayConfig.keyId
            : null,
          hasWebhookSecret: razorpayConfig.hasWebhookSecret,
          demoPaymentEnabled,
        };

        const activeZones = shippingZones.filter((z) => z.isActive);
        const totalRatesCount = activeZones.reduce(
          (acc, zone) => acc + (zone.rates?.length ?? 0),
          0,
        );

        const shippingSummary = {
          isEnabled: shippingSettings.isEnabled,
          defaultWeightGrams: shippingSettings.defaultWeightGrams,
          zonesCount: shippingZones.length,
          activeZonesCount: activeZones.length,
          totalRatesCount,
        };

        const taxSummary = {
          isEnabled: taxSettings.isEnabled,
          pricesIncludeTax: taxSettings.pricesIncludeTax,
          legalName: taxSettings.legalName,
          gstin: taxSettings.gstin,
          stateName: taxSettings.stateName,
          defaultGstRateBps: taxSettings.defaultGstRateBps,
        };

        const extraCurrencies = currenciesMap.get(storeId) ?? [];
        const enabledCurrencies = Array.from(
          new Set([detail.currency, ...extraCurrencies]),
        );

        const teamSummary = {
          activeMembersCount: memberCountsMap.get(storeId) ?? 1,
          pendingInvitationsCount: canViewSensitiveOps
            ? (invitationCountsMap.get(storeId) ?? 0)
            : 0,
          activeCurrenciesCount: enabledCurrencies.length,
          enabledCurrencies,
          activeApiKeysCount: canViewSensitiveOps
            ? (apiKeyCountsMap.get(storeId) ?? 0)
            : 0,
          activeWebhooksCount: canViewSensitiveOps
            ? (webhookCountsMap.get(storeId) ?? 0)
            : 0,
        };

        const settingsData = {
          contactEmail: detail.settings?.contactEmail ?? null,
          supportEmail: detail.settings?.supportEmail ?? null,
          contactPhone: detail.settings?.contactPhone ?? null,
          description: detail.settings?.description ?? null,
        };

        const publishState = resolveStorePublishState({
          status: detail.status,
          isEntitled: entitlement.isEntitled,
          canDeploy: entitlement.canDeploy,
          reasonCode: entitlement.reasonCode,
          isDemo: entitlement.isDemo,
          isProtectedEnvironment: isProtectedEnv,
          role,
        });

        const features = evaluatePlanFeatures(entitlement.features);

        const readiness = computeStoreReadiness({
          storeId,
          organizationId: detail.organizationId,
          status: detail.status,
          entitlement,
          catalog,
          landingPage: landingSummary,
          domains: domainsSummary,
          payments: paymentsSummary,
          shipping: shippingSummary,
          contactEmail: settingsData.contactEmail,
          supportEmail: settingsData.supportEmail,
          description: settingsData.description,
          isProtectedEnvironment: isProtectedEnv,
        });

        return {
          id: detail.id,
          organizationId: detail.organizationId,
          organizationName:
            orgNameMap.get(detail.organizationId)?.name ??
            "Merchant Organization",
          name: detail.name,
          slug: detail.slug,
          status: detail.status,
          currency: detail.currency,
          locale: detail.locale,
          timezone: detail.timezone,
          role,
          settings: settingsData,
          createdAt: detail.createdAt,
          updatedAt: detail.updatedAt,
          entitlement,
          publishState,
          features,
          catalog,
          landingPage: landingSummary,
          domains: domainsSummary,
          payments: paymentsSummary,
          shipping: shippingSummary,
          tax: taxSummary,
          team: teamSummary,
          readiness,
        };
      }),
    );

    const payload: StoreManagerResponse = {
      organizations,
      stores,
      capabilities,
    };

    return apiSuccess(payload, {
      requestId,
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
