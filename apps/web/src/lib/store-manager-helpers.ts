import type { StoreRole } from "@calcart/tenant";
import { canUserPerformLifecycleAction } from "./merchant-store-helpers";

export type StoreManagerStoreStatus = "DRAFT" | "ACTIVE" | "SUSPENDED" | "ARCHIVED";

export type StoreManagerSubscriptionScope = "STORE" | "ORGANIZATION";
export type StoreManagerBillingInterval = "MONTHLY" | "YEARLY" | "CUSTOM";
export type StoreManagerSubscriptionStatus =
  | "TRIAL"
  | "ACTIVE"
  | "PAST_DUE"
  | "CANCELLED"
  | "EXPIRED";

export type StoreManagerEntitlementSource =
  | "STORE_SUBSCRIPTION"
  | "ORGANIZATION_SUBSCRIPTION"
  | "LEGACY_MIGRATION"
  | "DEMO"
  | "NONE";

export type StoreManagerEntitlementRejectionReason =
  | "SUBSCRIPTION_REQUIRED"
  | "STORE_LIMIT_REACHED"
  | "SUBSCRIPTION_EXPIRED"
  | "ORGANIZATION_INACTIVE"
  | "DEMO_ENTITLEMENT_NOT_ALLOWED_IN_PROTECTED_ENV"
  | "FEATURE_NOT_INCLUDED";

export type StorePublishState =
  | "LIVE"
  | "LIVE_BLOCKED_BY_ENTITLEMENT"
  | "UNPUBLISHED"
  | "DRAFT"
  | "ARCHIVED";

export type StorePublishPrimaryAction =
  | "PUBLISH"
  | "REPUBLISH"
  | "UNPUBLISH"
  | "UPGRADE_PLAN"
  | "NONE";

export interface StoreManagerPlanSummary {
  id: string;
  code: string;
  name: string;
  description: string;
  billingScope: StoreManagerSubscriptionScope;
  monthlyPriceCents: number;
  annualPriceCents: number | null;
  currency: string;
  maxStores: number;
  maxProductsPerStore: number;
  transactionFeeBasisPoints: number;
  trialDays: number;
  gracePeriodDays: number;
  features: string[];
}

export interface StoreManagerSubscriptionSummary {
  id: string;
  planId: string;
  planCode: string;
  planName: string;
  scope: StoreManagerSubscriptionScope;
  status: StoreManagerSubscriptionStatus;
  billingInterval: StoreManagerBillingInterval;
  source: string;
  isDemo: boolean;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  gracePeriodEndsAt: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface StoreManagerOrganizationSummary {
  organizationId: string;
  organizationName: string;
  organizationStatus: string;
  organizationSubscription: StoreManagerSubscriptionSummary | null;
  organizationPlan: StoreManagerPlanSummary | null;
  activeOrgCoveredStores: number;
  maxStores: number;
  remainingOrgSlots: number;
  entitlementReason: StoreManagerEntitlementRejectionReason | null;
  storeSubscriptions: StoreManagerSubscriptionSummary[];
}

export interface FeatureEntitlementStatus {
  key: string;
  label: string;
  description: string;
  included: boolean;
  requiredTierLabel: string;
  category: "domain" | "team" | "growth" | "operations" | "support";
}

export type StoreManagerReadinessStatus = "PASS" | "WARN" | "BLOCKING";

export interface StoreManagerReadinessCheck {
  id: string;
  label: string;
  description: string;
  status: StoreManagerReadinessStatus;
  weight: number;
  earnedWeight: number;
  href: string;
  actionLabel: string;
  detail: string;
}

export interface StoreManagerReadinessSummary {
  score: number;
  readyToPublish: boolean;
  passedCount: number;
  totalChecks: number;
  blockingCount: number;
  warningCount: number;
  nextAction: {
    id: string;
    label: string;
    href: string;
    reason: string;
  } | null;
  checks: StoreManagerReadinessCheck[];
}

export interface StoreManagerPublishStateInfo {
  state: StorePublishState;
  label: string;
  tone: "emerald" | "amber" | "slate" | "rose";
  isPubliclyLive: boolean;
  primaryAction: StorePublishPrimaryAction;
  primaryActionLabel: string;
  canTogglePublish: boolean;
  explanation: string;
}

export interface StoreManagerStoreEntitlement {
  isEntitled: boolean;
  canDeploy: boolean;
  source: StoreManagerEntitlementSource;
  plan: StoreManagerPlanSummary | null;
  subscription: StoreManagerSubscriptionSummary | null;
  maxProductsPerStore: number;
  maxStoresAllowed: number;
  activeOrganizationStoresCount: number;
  transactionFeeBasisPoints: number;
  features: string[];
  isDemo: boolean;
  expiresAt: string | null;
  gracePeriodEndsAt: string | null;
  reasonCode: StoreManagerEntitlementRejectionReason | null;
}

export interface StoreManagerCatalogMetrics {
  totalProducts: number;
  activeProducts: number;
  draftProducts: number;
  archivedProducts: number;
  collectionsCount: number;
  maxProductsPerStore: number;
  quotaUsedPercent: number;
}

export interface StoreManagerLandingPageSummary {
  hasPublished: boolean;
  hasUnpublishedDraftChanges: boolean;
  version: number;
  publishedAt: string | null;
  updatedAt: string;
  draftSectionsCount: number;
  publishedSectionsCount: number;
  colorPresetId: string | null;
  defaultMode: string | null;
}

export interface StoreManagerDomainSummary {
  assignedSubdomain: string;
  assignedDomain: string;
  previewUrl: string;
  providerConfigured: boolean;
  customDomainsCount: number;
  verifiedCustomDomainsCount: number;
  pendingCustomDomainsCount: number;
  primaryDomain: string;
  primarySslStatus: string | null;
  domains: Array<{
    id: string;
    domain: string;
    type: "SUBDOMAIN" | "CUSTOM";
    status: "PENDING" | "ACTIVE" | "FAILED";
    isPrimary: boolean;
    sslStatus: "PENDING" | "ACTIVE" | "ERROR" | null;
  }>;
}

export interface StoreManagerPaymentsSummary {
  razorpayStatus: "ACTIVE" | "INACTIVE" | "NOT_CONFIGURED" | "TEST_MODE";
  razorpayEnabled: boolean;
  razorpayConfigured: boolean;
  keyIdMasked: string | null;
  hasWebhookSecret: boolean;
  demoPaymentEnabled: boolean;
}

export interface StoreManagerShippingSummary {
  isEnabled: boolean;
  defaultWeightGrams: number;
  zonesCount: number;
  activeZonesCount: number;
  totalRatesCount: number;
}

export interface StoreManagerTaxSummary {
  isEnabled: boolean;
  pricesIncludeTax: boolean;
  legalName: string | null;
  gstin: string | null;
  stateName: string | null;
  defaultGstRateBps: number;
}

export interface StoreManagerTeamSummary {
  activeMembersCount: number;
  pendingInvitationsCount: number;
  activeCurrenciesCount: number;
  enabledCurrencies: string[];
  activeApiKeysCount: number;
  activeWebhooksCount: number;
}

export interface StoreManagerStoreItem {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  slug: string;
  status: StoreManagerStoreStatus;
  currency: string;
  locale: string;
  timezone: string;
  role: StoreRole;
  settings: {
    contactEmail: string | null;
    supportEmail: string | null;
    contactPhone: string | null;
    description: string | null;
  };
  createdAt: string;
  updatedAt: string;
  entitlement: StoreManagerStoreEntitlement;
  publishState: StoreManagerPublishStateInfo;
  features: FeatureEntitlementStatus[];
  catalog: StoreManagerCatalogMetrics;
  landingPage: StoreManagerLandingPageSummary;
  domains: StoreManagerDomainSummary;
  payments: StoreManagerPaymentsSummary;
  shipping: StoreManagerShippingSummary;
  tax: StoreManagerTaxSummary;
  team: StoreManagerTeamSummary;
  readiness: StoreManagerReadinessSummary;
}

export interface StoreManagerCapabilities {
  demoPaymentEnabled: boolean;
  razorpayConfigured: boolean;
  isProtectedEnvironment: boolean;
}

export interface StoreManagerResponse {
  organizations: StoreManagerOrganizationSummary[];
  stores: StoreManagerStoreItem[];
  capabilities: StoreManagerCapabilities;
}

export interface FeatureCatalogEntry {
  key: string;
  label: string;
  description: string;
  requiredTierLabel: string;
  category: FeatureEntitlementStatus["category"];
}

export const PLAN_FEATURE_CATALOG: readonly FeatureCatalogEntry[] = [
  {
    key: "custom_domains",
    label: "Custom Domains & SSL",
    description: "Bind branded domains with automated DNS checks and TLS certificates.",
    requiredTierLabel: "Store Pro / Growth+",
    category: "domain",
  },
  {
    key: "staff_roles",
    label: "Multi-Staff & RBAC Invitations",
    description: "Invite store admins and staff operators with scoped permissions.",
    requiredTierLabel: "Store Pro / Growth+",
    category: "team",
  },
  {
    key: "advanced_analytics",
    label: "Advanced Commerce Analytics",
    description: "Conversion funnels, cohort attribution, and revenue breakdown telemetry.",
    requiredTierLabel: "Store Pro / Growth+",
    category: "growth",
  },
  {
    key: "abandoned_cart_recovery",
    label: "Abandoned Cart Recovery",
    description: "Automated follow-ups to win back incomplete storefront checkouts.",
    requiredTierLabel: "Store Pro / Growth+",
    category: "growth",
  },
  {
    key: "unlimited_variants",
    label: "Extended Variant Matrices",
    description: "Scale complex product SKUs across size, finish, and regional options.",
    requiredTierLabel: "Growth / Enterprise",
    category: "operations",
  },
  {
    key: "audit_export",
    label: "Compliance & Audit Exports",
    description: "Export structured tax, billing, and operational ledger records.",
    requiredTierLabel: "Enterprise",
    category: "operations",
  },
  {
    key: "priority_support",
    label: "Priority Merchant Support",
    description: "Expedited escalation path for storefront incidents and launch reviews.",
    requiredTierLabel: "Store Pro / Growth+",
    category: "support",
  },
  {
    key: "sla_guarantee",
    label: "99.95% Uptime SLA",
    description: "Dedicated availability commitment for high-volume flagship storefronts.",
    requiredTierLabel: "Enterprise",
    category: "support",
  },
];

const EXTRA_FEATURE_LABELS: Record<string, FeatureCatalogEntry> = {
  single_store: {
    key: "single_store",
    label: "Dedicated Store Entitlement",
    description: "Standalone subscription slot isolated to this storefront.",
    requiredTierLabel: "Store Starter+",
    category: "operations",
  },
  multi_store: {
    key: "multi_store",
    label: "Multi-Store Fleet Slots",
    description: "Operate and publish multiple storefronts under a unified org quota.",
    requiredTierLabel: "Starter / Growth+",
    category: "operations",
  },
  standard_checkout: {
    key: "standard_checkout",
    label: "Standard Razorpay & Cart Checkout",
    description: "Verified multi-step cart and payment gateway integration.",
    requiredTierLabel: "All Paid Plans",
    category: "operations",
  },
  email_support: {
    key: "email_support",
    label: "Standard Email Support",
    description: "Business-hours merchant onboarding and operational support.",
    requiredTierLabel: "Store Starter+",
    category: "support",
  },
};

function formatUnknownFeatureLabel(key: string): string {
  return key
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function evaluatePlanFeatures(
  features: readonly string[] | null | undefined,
): FeatureEntitlementStatus[] {
  const includedSet = new Set((features ?? []).map((f) => f.trim()).filter(Boolean));
  const coreKeys = new Set(PLAN_FEATURE_CATALOG.map((entry) => entry.key));

  const coreStatuses: FeatureEntitlementStatus[] = PLAN_FEATURE_CATALOG.map((entry) => ({
    ...entry,
    included: includedSet.has(entry.key),
  }));

  const extraStatuses: FeatureEntitlementStatus[] = [];
  for (const key of includedSet) {
    if (coreKeys.has(key)) continue;
    const knownExtra = EXTRA_FEATURE_LABELS[key];
    if (knownExtra) {
      extraStatuses.push({ ...knownExtra, included: true });
    } else {
      extraStatuses.push({
        key,
        label: formatUnknownFeatureLabel(key),
        description: "Included with your active subscription tier.",
        included: true,
        requiredTierLabel: "Active Plan",
        category: "operations",
      });
    }
  }

  return [...coreStatuses, ...extraStatuses];
}

export function describeEntitlementReason(
  reasonCode: StoreManagerEntitlementRejectionReason | null,
  isProtectedEnvironment = false,
): string {
  switch (reasonCode) {
    case "DEMO_ENTITLEMENT_NOT_ALLOWED_IN_PROTECTED_ENV":
      return isProtectedEnvironment
        ? "A demo-provisioned subscription cannot keep a storefront live in staging or production. Activate a paid plan in Billing."
        : "Demo subscription is restricted from public access in protected environments.";
    case "STORE_LIMIT_REACHED":
      return "Your organization's live store slot limit is full. Unpublish another store or upgrade your plan to publish this store.";
    case "SUBSCRIPTION_EXPIRED":
      return "The subscription covering this store has expired past its grace window. Renew or assign a plan to republish.";
    case "ORGANIZATION_INACTIVE":
      return "The parent organization is suspended or inactive. Restore organization status before publishing.";
    case "FEATURE_NOT_INCLUDED":
      return "Your current plan does not include the requested capability.";
    case "SUBSCRIPTION_REQUIRED":
    default:
      return "No active store or organization subscription covers this storefront yet.";
  }
}

export function resolveStorePublishState(input: {
  status: StoreManagerStoreStatus;
  isEntitled: boolean;
  canDeploy: boolean;
  reasonCode: StoreManagerEntitlementRejectionReason | null;
  isDemo: boolean;
  isProtectedEnvironment: boolean;
  role?: StoreRole;
}): StoreManagerPublishStateInfo {
  const canSuspend = canUserPerformLifecycleAction("suspend", input.role);
  const canDeployRole = canUserPerformLifecycleAction("activate", input.role);

  if (input.status === "ARCHIVED") {
    return {
      state: "ARCHIVED",
      label: "Archived",
      tone: "rose",
      isPubliclyLive: false,
      primaryAction: "NONE",
      primaryActionLabel: "Archived Permanently",
      canTogglePublish: false,
      explanation:
        "This store is permanently archived. Customer traffic returns 404 and operational mutations are locked.",
    };
  }

  if (input.status === "ACTIVE") {
    if (input.isEntitled) {
      return {
        state: "LIVE",
        label: "Published Live",
        tone: "emerald",
        isPubliclyLive: true,
        primaryAction: "UNPUBLISH",
        primaryActionLabel: "Unpublish Storefront",
        canTogglePublish: canSuspend,
        explanation:
          "Storefront is publicly reachable and actively serving shoppers. Unpublishing pauses customer traffic (404) and frees an organization plan slot.",
      };
    }

    return {
      state: "LIVE_BLOCKED_BY_ENTITLEMENT",
      label: "Live (Plan Blocked)",
      tone: "amber",
      isPubliclyLive: false,
      primaryAction: "UPGRADE_PLAN",
      primaryActionLabel:
        input.reasonCode === "DEMO_ENTITLEMENT_NOT_ALLOWED_IN_PROTECTED_ENV"
          ? "Upgrade Demo Plan"
          : "Resolve Plan in Billing",
      canTogglePublish: canSuspend,
      explanation: describeEntitlementReason(
        input.reasonCode,
        input.isProtectedEnvironment,
      ),
    };
  }

  if (input.status === "SUSPENDED") {
    if (input.canDeploy) {
      return {
        state: "UNPUBLISHED",
        label: "Unpublished",
        tone: "slate",
        isPubliclyLive: false,
        primaryAction: "REPUBLISH",
        primaryActionLabel: "Republish Live",
        canTogglePublish: canDeployRole,
        explanation:
          "Storefront is unpublished and paused for customers while admin tools, catalog, and settings stay accessible.",
      };
    }

    return {
      state: "UNPUBLISHED",
      label: "Unpublished (Needs Slot/Plan)",
      tone: "amber",
      isPubliclyLive: false,
      primaryAction: "UPGRADE_PLAN",
      primaryActionLabel:
        input.reasonCode === "STORE_LIMIT_REACHED"
          ? "Free Slot or Upgrade"
          : "Activate Plan to Publish",
      canTogglePublish: false,
      explanation: describeEntitlementReason(
        input.reasonCode,
        input.isProtectedEnvironment,
      ),
    };
  }

  // DRAFT
  if (input.canDeploy) {
    return {
      state: "DRAFT",
      label: "Draft — Ready to Publish",
      tone: "slate",
      isPubliclyLive: false,
      primaryAction: "PUBLISH",
      primaryActionLabel: "Publish Store Live",
      canTogglePublish: canDeployRole,
      explanation:
        "Store is covered by an active entitlement and can go live immediately. Note: publishing locks your base currency.",
    };
  }

  return {
    state: "DRAFT",
    label:
      input.reasonCode === "STORE_LIMIT_REACHED"
        ? "Draft — Slot Limit Full"
        : "Draft — Plan Required",
    tone: "amber",
    isPubliclyLive: false,
    primaryAction: "UPGRADE_PLAN",
    primaryActionLabel:
      input.reasonCode === "STORE_LIMIT_REACHED"
        ? "Free Slot or Upgrade"
        : "Subscribe to Publish",
    canTogglePublish: false,
    explanation: describeEntitlementReason(
      input.reasonCode,
      input.isProtectedEnvironment,
    ),
  };
}

export function getBillingRedirectPath(
  storeId: string,
  organizationId?: string | null,
): string {
  const params = new URLSearchParams();
  params.set("storeId", storeId);
  if (organizationId) {
    params.set("organizationId", organizationId);
  }
  return `/merchant/billing?${params.toString()}`;
}

export function formatBasisPointsPercent(bps: number): string {
  if (!Number.isFinite(bps) || bps <= 0) return "0.00%";
  return `${(bps / 100).toFixed(2)}%`;
}

export function formatQuotaPercent(used: number, max: number): number {
  if (!Number.isFinite(max) || max <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((used / max) * 100)));
}

export function formatMinorCurrency(
  amountCents: number,
  currency: string = "INR",
): string {
  const safeCurrency = /^[A-Z]{3}$/.test(currency) ? currency : "INR";
  try {
    return new Intl.NumberFormat(safeCurrency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency: safeCurrency,
      maximumFractionDigits: amountCents % 100 === 0 ? 0 : 2,
    }).format(amountCents / 100);
  } catch {
    return `${safeCurrency} ${(amountCents / 100).toFixed(0)}`;
  }
}

export function formatRelativeDays(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const diffMs = parsed.getTime() - Date.now();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (days < 0) {
    return `${Math.abs(days)}d overdue`;
  }
  if (days === 0) {
    return "today";
  }
  return `in ${days}d`;
}

export function computeStoreReadiness(input: {
  storeId: string;
  organizationId: string;
  status: StoreManagerStoreStatus;
  entitlement: StoreManagerStoreEntitlement;
  catalog: StoreManagerCatalogMetrics;
  landingPage: StoreManagerLandingPageSummary;
  domains: StoreManagerDomainSummary;
  payments: StoreManagerPaymentsSummary;
  shipping: StoreManagerShippingSummary;
  contactEmail: string | null;
  supportEmail: string | null;
  description: string | null;
  isProtectedEnvironment: boolean;
}): StoreManagerReadinessSummary {
  const billingHref = getBillingRedirectPath(input.storeId, input.organizationId);

  const checks: StoreManagerReadinessCheck[] = [];

  // 1. Entitlement & Subscription (25 pts)
  const hasEntitlement =
    input.status === "ACTIVE"
      ? input.entitlement.isEntitled
      : input.entitlement.canDeploy || input.entitlement.isEntitled;
  const subPastDue = input.entitlement.subscription?.status === "PAST_DUE";
  const subCheckStatus: StoreManagerReadinessStatus = hasEntitlement
    ? subPastDue
      ? "WARN"
      : "PASS"
    : "BLOCKING";
  checks.push({
    id: "subscription",
    label: "Subscription & Slot Entitlement",
    description: hasEntitlement
      ? `Covered by ${input.entitlement.plan?.name ?? "Active Plan"}${subPastDue ? " (payment past due — renew soon)" : ""}.`
      : describeEntitlementReason(
          input.entitlement.reasonCode,
          input.isProtectedEnvironment,
        ),
    status: subCheckStatus,
    weight: 25,
    earnedWeight: hasEntitlement ? (subPastDue ? 18 : 25) : 0,
    href: billingHref,
    actionLabel: hasEntitlement ? "Manage Plan" : "Activate Plan",
    detail: input.entitlement.plan
      ? `${input.entitlement.plan.name} · ${formatBasisPointsPercent(input.entitlement.transactionFeeBasisPoints)} fee`
      : "No active entitlement",
  });

  // 2. Payment Gateway (15 pts)
  const gatewayActive =
    input.payments.razorpayConfigured && input.payments.razorpayEnabled;
  const gatewayStatus: StoreManagerReadinessStatus = gatewayActive
    ? "PASS"
    : input.payments.demoPaymentEnabled
      ? "WARN"
      : "BLOCKING";
  checks.push({
    id: "payments",
    label: "Payment Gateway",
    description: gatewayActive
      ? `Razorpay checkout enabled (${input.payments.razorpayStatus}).`
      : input.payments.demoPaymentEnabled
        ? "Demo payment mode active locally. Configure store Razorpay keys before accepting live customer cards/UPI."
        : "No payment gateway enabled. Customers cannot complete paid checkouts until Razorpay is configured.",
    status: gatewayStatus,
    weight: 15,
    earnedWeight: gatewayActive ? 15 : input.payments.demoPaymentEnabled ? 8 : 0,
    href: "/merchant/settings#payments",
    actionLabel: gatewayActive ? "Review Gateway" : "Configure Razorpay",
    detail: gatewayActive
      ? input.payments.keyIdMasked ?? "Razorpay Connected"
      : input.payments.demoPaymentEnabled
        ? "Demo checkout fallback"
        : "Not configured",
  });

  // 3. Landing Page Storefront (15 pts)
  const landingPass =
    input.landingPage.hasPublished && !input.landingPage.hasUnpublishedDraftChanges;
  const landingStatus: StoreManagerReadinessStatus = landingPass ? "PASS" : "WARN";
  checks.push({
    id: "landing-page",
    label: "Storefront Landing Page",
    description: !input.landingPage.hasPublished
      ? "Draft landing page has never been published yet; shoppers see the default layout."
      : input.landingPage.hasUnpublishedDraftChanges
        ? "You have unpublished draft changes waiting to go live on the landing page."
        : `Published v${input.landingPage.version} with ${input.landingPage.publishedSectionsCount} active section${input.landingPage.publishedSectionsCount === 1 ? "" : "s"}.`,
    status: landingStatus,
    weight: 15,
    earnedWeight: landingPass ? 15 : input.landingPage.hasPublished ? 10 : 0,
    href: "/merchant/landing-page",
    actionLabel: landingPass ? "Edit Layout" : "Publish Landing Page",
    detail: input.landingPage.hasPublished
      ? input.landingPage.hasUnpublishedDraftChanges
        ? `v${input.landingPage.version} + draft edits`
        : `Published v${input.landingPage.version}`
      : `${input.landingPage.draftSectionsCount} draft sections`,
  });

  // 4. Product Catalog & Plan Quota (15 pts)
  const hasActiveProducts = input.catalog.activeProducts >= 1;
  const nearQuota = input.catalog.quotaUsedPercent >= 90;
  checks.push({
    id: "catalog",
    label: "Active Product Catalog",
    description: !hasActiveProducts
      ? input.catalog.draftProducts > 0
        ? `You have ${input.catalog.draftProducts} draft product(s) awaiting activation before customers can add them to cart.`
        : "Add and activate at least one product so shoppers can browse and purchase."
      : nearQuota
        ? `${input.catalog.activeProducts} live product(s). Approaching plan cap (${input.catalog.totalProducts}/${input.catalog.maxProductsPerStore}).`
        : `${input.catalog.activeProducts} active product(s) across ${input.catalog.collectionsCount} collection(s).`,
    status: hasActiveProducts && !nearQuota ? "PASS" : "WARN",
    weight: 15,
    earnedWeight: hasActiveProducts ? (nearQuota ? 12 : 15) : input.catalog.draftProducts > 0 ? 5 : 0,
    href: "/merchant/products",
    actionLabel: hasActiveProducts ? "Manage Catalog" : "Add Products",
    detail: `${input.catalog.activeProducts} active / ${input.catalog.maxProductsPerStore} max`,
  });

  // 5. Shipping Zones & Rates (15 pts)
  const shippingReady =
    input.shipping.isEnabled &&
    input.shipping.activeZonesCount >= 1 &&
    input.shipping.totalRatesCount >= 1;
  checks.push({
    id: "shipping",
    label: "Shipping Zones & Rates",
    description: shippingReady
      ? `${input.shipping.activeZonesCount} active zone(s) with ${input.shipping.totalRatesCount} configured rate(s).`
      : !input.shipping.isEnabled
        ? "Shipping calculation is currently disabled (free/digital fallback). Configure zones if fulfilling physical goods."
        : "Add an active shipping zone and delivery rate so checkout can quote shipping costs.",
    status: shippingReady ? "PASS" : "WARN",
    weight: 15,
    earnedWeight: shippingReady ? 15 : input.shipping.zonesCount > 0 ? 7 : 0,
    href: "/merchant/shipping",
    actionLabel: shippingReady ? "Manage Zones" : "Configure Shipping",
    detail: shippingReady
      ? `${input.shipping.activeZonesCount} zones · ${input.shipping.totalRatesCount} rates`
      : input.shipping.isEnabled
        ? "No active rates"
        : "Shipping disabled",
  });

  // 6. Store Identity & Support Contacts (10 pts)
  const hasContactEmail = Boolean(
    input.contactEmail?.trim() || input.supportEmail?.trim(),
  );
  const hasDescription = Boolean(input.description?.trim());
  const identityReady = hasContactEmail && hasDescription;
  checks.push({
    id: "identity",
    label: "Brand Profile & Contacts",
    description: identityReady
      ? "Customer contact email and storefront summary are complete."
      : !hasContactEmail && !hasDescription
        ? "Add a contact/support email and store description for receipts, footers, and SEO metadata."
        : !hasContactEmail
          ? "Add a contact or support email so customers and invoices display a reachable inbox."
          : "Add a short store description for search snippets and storefront intro.",
    status: identityReady ? "PASS" : "WARN",
    weight: 10,
    earnedWeight: identityReady ? 10 : hasContactEmail || hasDescription ? 5 : 0,
    href: "/merchant/settings",
    actionLabel: identityReady ? "Edit Profile" : "Complete Profile",
    detail: hasContactEmail ? "Contact verified" : "Missing contact email",
  });

  // 7. Domains & SSL Routing (5 pts)
  const hasPendingDomain = input.domains.pendingCustomDomainsCount > 0;
  checks.push({
    id: "domains",
    label: "Domains & SSL Routing",
    description: hasPendingDomain
      ? `${input.domains.pendingCustomDomainsCount} custom domain(s) still awaiting DNS verification or SSL issuance.`
      : `Primary host ${input.domains.primaryDomain} ready (${input.domains.verifiedCustomDomainsCount} verified custom).`,
    status: hasPendingDomain ? "WARN" : "PASS",
    weight: 5,
    earnedWeight: hasPendingDomain ? 2 : 5,
    href: "/merchant/domains",
    actionLabel: hasPendingDomain ? "Verify DNS" : "Manage Domains",
    detail: input.domains.primaryDomain,
  });

  const score = Math.min(
    100,
    Math.round(checks.reduce((acc, item) => acc + item.earnedWeight, 0)),
  );
  const blockingCount = checks.filter((c) => c.status === "BLOCKING").length;
  const warningCount = checks.filter((c) => c.status === "WARN").length;
  const passedCount = checks.filter((c) => c.status === "PASS").length;

  const firstBlocking = checks.find((c) => c.status === "BLOCKING");
  const firstWarning = checks.find((c) => c.status === "WARN");
  const prioritized = firstBlocking ?? firstWarning ?? null;

  return {
    score,
    readyToPublish: blockingCount === 0,
    passedCount,
    totalChecks: checks.length,
    blockingCount,
    warningCount,
    nextAction: prioritized
      ? {
          id: prioritized.id,
          label: prioritized.actionLabel,
          href: prioritized.href,
          reason: prioritized.description,
        }
      : null,
    checks,
  };
}
