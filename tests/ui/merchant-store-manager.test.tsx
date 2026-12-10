import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  computeStoreReadiness,
  describeEntitlementReason,
  evaluatePlanFeatures,
  formatBasisPointsPercent,
  formatMinorCurrency,
  formatQuotaPercent,
  getBillingRedirectPath,
  resolveStorePublishState,
  type StoreManagerCapabilities,
  type StoreManagerOrganizationSummary,
  type StoreManagerStoreEntitlement,
  type StoreManagerStoreItem,
} from "@/lib/store-manager-helpers";
import { StoreManagerSubscriptionBanner } from "@/components/merchant/stores/store-manager-subscription-banner";
import { StoreManagerStoreList } from "@/components/merchant/stores/store-manager-store-list";
import { StoreManagerDetailWorkbench } from "@/components/merchant/stores/store-manager-detail-workbench";

const baseEntitlement: StoreManagerStoreEntitlement = {
  isEntitled: true,
  canDeploy: true,
  source: "ORGANIZATION_SUBSCRIPTION",
  plan: {
    id: "plan_growth",
    code: "growth",
    name: "Growth",
    description: "Multi-store tier",
    billingScope: "ORGANIZATION",
    monthlyPriceCents: 499900,
    annualPriceCents: 4999000,
    currency: "INR",
    maxStores: 3,
    maxProductsPerStore: 2500,
    transactionFeeBasisPoints: 150,
    trialDays: 0,
    gracePeriodDays: 7,
    features: ["custom_domains", "staff_roles", "advanced_analytics"],
  },
  subscription: {
    id: "sub_1",
    planId: "plan_growth",
    planCode: "growth",
    planName: "Growth",
    scope: "ORGANIZATION",
    status: "ACTIVE",
    billingInterval: "MONTHLY",
    source: "BILLING",
    isDemo: false,
    currentPeriodStart: "2026-12-01T00:00:00.000Z",
    currentPeriodEnd: "2027-01-01T00:00:00.000Z",
    gracePeriodEndsAt: null,
    cancelAtPeriodEnd: false,
  },
  maxProductsPerStore: 2500,
  maxStoresAllowed: 3,
  activeOrganizationStoresCount: 1,
  transactionFeeBasisPoints: 150,
  features: ["custom_domains", "staff_roles", "advanced_analytics"],
  isDemo: false,
  expiresAt: "2027-01-01T00:00:00.000Z",
  gracePeriodEndsAt: null,
  reasonCode: null,
};

function makeStoreItem(
  overrides: Partial<StoreManagerStoreItem> = {},
): StoreManagerStoreItem {
  const entitlement = overrides.entitlement ?? baseEntitlement;
  const status = overrides.status ?? "ACTIVE";
  const catalog = overrides.catalog ?? {
    totalProducts: 12,
    activeProducts: 10,
    draftProducts: 2,
    archivedProducts: 0,
    collectionsCount: 3,
    maxProductsPerStore: entitlement.maxProductsPerStore,
    quotaUsedPercent: formatQuotaPercent(12, entitlement.maxProductsPerStore),
  };
  const landingPage = overrides.landingPage ?? {
    hasPublished: true,
    hasUnpublishedDraftChanges: false,
    version: 2,
    publishedAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
    draftSectionsCount: 5,
    publishedSectionsCount: 5,
    colorPresetId: "modern-minimalist",
    defaultMode: "light",
  };
  const domains = overrides.domains ?? {
    assignedSubdomain: "voltcraft",
    assignedDomain: "voltcraft.calcart.app",
    previewUrl: "https://voltcraft.calcart.app",
    providerConfigured: true,
    customDomainsCount: 1,
    verifiedCustomDomainsCount: 1,
    pendingCustomDomainsCount: 0,
    primaryDomain: "voltcraft.example.com",
    primarySslStatus: "ACTIVE",
    domains: [
      {
        id: "dom_1",
        domain: "voltcraft.calcart.app",
        type: "SUBDOMAIN",
        status: "ACTIVE",
        isPrimary: false,
        sslStatus: "ACTIVE",
      },
      {
        id: "dom_2",
        domain: "voltcraft.example.com",
        type: "CUSTOM",
        status: "ACTIVE",
        isPrimary: true,
        sslStatus: "ACTIVE",
      },
    ],
  };
  const payments = overrides.payments ?? {
    razorpayStatus: "ACTIVE",
    razorpayEnabled: true,
    razorpayConfigured: true,
    keyIdMasked: "rzp_li••1234",
    hasWebhookSecret: true,
    demoPaymentEnabled: false,
  };
  const shipping = overrides.shipping ?? {
    isEnabled: true,
    defaultWeightGrams: 500,
    zonesCount: 2,
    activeZonesCount: 2,
    totalRatesCount: 4,
  };
  const tax = overrides.tax ?? {
    isEnabled: true,
    pricesIncludeTax: false,
    legalName: "VoltCraft Electronics Pvt Ltd",
    gstin: "29ABCDE1234F1Z5",
    stateName: "Karnataka",
    defaultGstRateBps: 1800,
  };
  const settings = overrides.settings ?? {
    contactEmail: "support@voltcraft.example.com",
    supportEmail: "care@voltcraft.example.com",
    contactPhone: "+91 80000 00000",
    description: "Precision modular tech accessories.",
  };

  const role = overrides.role ?? "owner";
  const publishState =
    overrides.publishState ??
    resolveStorePublishState({
      status,
      isEntitled: entitlement.isEntitled,
      canDeploy: entitlement.canDeploy,
      reasonCode: entitlement.reasonCode,
      isDemo: entitlement.isDemo,
      isProtectedEnvironment: true,
      role,
    });

  const features =
    overrides.features ?? evaluatePlanFeatures(entitlement.features);

  const readiness =
    overrides.readiness ??
    computeStoreReadiness({
      storeId: overrides.id ?? "store_1",
      organizationId: overrides.organizationId ?? "org_1",
      status,
      entitlement,
      catalog,
      landingPage,
      domains,
      payments,
      shipping,
      contactEmail: settings.contactEmail,
      supportEmail: settings.supportEmail,
      description: settings.description,
      isProtectedEnvironment: true,
    });

  return {
    id: overrides.id ?? "store_1",
    organizationId: overrides.organizationId ?? "org_1",
    organizationName: overrides.organizationName ?? "VoltCraft Group",
    name: overrides.name ?? "VoltCraft",
    slug: overrides.slug ?? "voltcraft",
    status,
    currency: overrides.currency ?? "INR",
    locale: overrides.locale ?? "en-IN",
    timezone: overrides.timezone ?? "Asia/Kolkata",
    role,
    settings,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
    entitlement,
    publishState,
    features,
    catalog,
    landingPage,
    domains,
    payments,
    shipping,
    tax,
    team: overrides.team ?? {
      activeMembersCount: 3,
      pendingInvitationsCount: 1,
      activeCurrenciesCount: 2,
      enabledCurrencies: ["INR", "USD"],
      activeApiKeysCount: 1,
      activeWebhooksCount: 2,
    },
    readiness,
  };
}

const mockOrganization: StoreManagerOrganizationSummary = {
  organizationId: "org_1",
  organizationName: "VoltCraft Group",
  organizationStatus: "ACTIVE",
  organizationSubscription: baseEntitlement.subscription,
  organizationPlan: baseEntitlement.plan,
  activeOrgCoveredStores: 1,
  maxStores: 3,
  remainingOrgSlots: 2,
  entitlementReason: null,
  storeSubscriptions: [],
};

const mockCapabilities: StoreManagerCapabilities = {
  demoPaymentEnabled: false,
  razorpayConfigured: true,
  isProtectedEnvironment: true,
};

describe("Store Manager helpers", () => {
  it("formats basis points, minor currency, quota percent, and billing paths cleanly", () => {
    expect(formatBasisPointsPercent(150)).toBe("1.50%");
    expect(formatBasisPointsPercent(0)).toBe("0.00%");
    expect(formatQuotaPercent(25, 250)).toBe(10);
    expect(formatQuotaPercent(500, 250)).toBe(100);
    expect(formatQuotaPercent(10, 0)).toBe(0);
    expect(formatMinorCurrency(249900, "INR")).toContain("2,499");
    expect(getBillingRedirectPath("store_abc", "org_xyz")).toBe(
      "/merchant/billing?storeId=store_abc&organizationId=org_xyz",
    );
  });

  it("resolves publish states accurately for live, demo-blocked, unpublished, draft, and archived stores", () => {
    const live = resolveStorePublishState({
      status: "ACTIVE",
      isEntitled: true,
      canDeploy: true,
      reasonCode: null,
      isDemo: false,
      isProtectedEnvironment: true,
      role: "owner",
    });
    expect(live.state).toBe("LIVE");
    expect(live.isPubliclyLive).toBe(true);
    expect(live.primaryAction).toBe("UNPUBLISH");
    expect(live.canTogglePublish).toBe(true);

    const demoBlocked = resolveStorePublishState({
      status: "ACTIVE",
      isEntitled: false,
      canDeploy: false,
      reasonCode: "DEMO_ENTITLEMENT_NOT_ALLOWED_IN_PROTECTED_ENV",
      isDemo: true,
      isProtectedEnvironment: true,
      role: "owner",
    });
    expect(demoBlocked.state).toBe("LIVE_BLOCKED_BY_ENTITLEMENT");
    expect(demoBlocked.isPubliclyLive).toBe(false);
    expect(demoBlocked.primaryAction).toBe("UPGRADE_PLAN");
    expect(demoBlocked.canTogglePublish).toBe(true);

    const unpublishedReady = resolveStorePublishState({
      status: "SUSPENDED",
      isEntitled: false,
      canDeploy: true,
      reasonCode: null,
      isDemo: false,
      isProtectedEnvironment: true,
      role: "admin",
    });
    expect(unpublishedReady.state).toBe("UNPUBLISHED");
    expect(unpublishedReady.primaryAction).toBe("REPUBLISH");
    expect(unpublishedReady.canTogglePublish).toBe(true);

    const draftSlotFull = resolveStorePublishState({
      status: "DRAFT",
      isEntitled: false,
      canDeploy: false,
      reasonCode: "STORE_LIMIT_REACHED",
      isDemo: false,
      isProtectedEnvironment: false,
      role: "owner",
    });
    expect(draftSlotFull.state).toBe("DRAFT");
    expect(draftSlotFull.primaryAction).toBe("UPGRADE_PLAN");
    expect(draftSlotFull.primaryActionLabel).toBe("Free Slot or Upgrade");

    const staffBlocked = resolveStorePublishState({
      status: "ACTIVE",
      isEntitled: true,
      canDeploy: true,
      reasonCode: null,
      isDemo: false,
      isProtectedEnvironment: true,
      role: "staff",
    });
    expect(staffBlocked.canTogglePublish).toBe(false);
  });

  it("computes launch readiness score and prioritizes blocking subscription/payment issues", () => {
    const perfectStore = makeStoreItem();
    expect(perfectStore.readiness.score).toBe(100);
    expect(perfectStore.readiness.readyToPublish).toBe(true);
    expect(perfectStore.readiness.blockingCount).toBe(0);

    const incompleteReadiness = computeStoreReadiness({
      storeId: "store_draft",
      organizationId: "org_1",
      status: "DRAFT",
      entitlement: {
        ...baseEntitlement,
        isEntitled: false,
        canDeploy: false,
        plan: null,
        subscription: null,
        reasonCode: "SUBSCRIPTION_REQUIRED",
      },
      catalog: {
        totalProducts: 0,
        activeProducts: 0,
        draftProducts: 0,
        archivedProducts: 0,
        collectionsCount: 0,
        maxProductsPerStore: 250,
        quotaUsedPercent: 0,
      },
      landingPage: {
        hasPublished: false,
        hasUnpublishedDraftChanges: true,
        version: 1,
        publishedAt: null,
        updatedAt: "2026-12-01T00:00:00.000Z",
        draftSectionsCount: 4,
        publishedSectionsCount: 0,
        colorPresetId: "modern-minimalist",
        defaultMode: "light",
      },
      domains: {
        assignedSubdomain: "new-shop",
        assignedDomain: "new-shop.calcart.app",
        previewUrl: "https://new-shop.calcart.app",
        providerConfigured: true,
        customDomainsCount: 0,
        verifiedCustomDomainsCount: 0,
        pendingCustomDomainsCount: 0,
        primaryDomain: "new-shop.calcart.app",
        primarySslStatus: "ACTIVE",
        domains: [],
      },
      payments: {
        razorpayStatus: "NOT_CONFIGURED",
        razorpayEnabled: false,
        razorpayConfigured: false,
        keyIdMasked: null,
        hasWebhookSecret: false,
        demoPaymentEnabled: false,
      },
      shipping: {
        isEnabled: false,
        defaultWeightGrams: 500,
        zonesCount: 0,
        activeZonesCount: 0,
        totalRatesCount: 0,
      },
      contactEmail: null,
      supportEmail: null,
      description: null,
      isProtectedEnvironment: true,
    });

    expect(incompleteReadiness.readyToPublish).toBe(false);
    expect(incompleteReadiness.blockingCount).toBe(2);
    expect(incompleteReadiness.score).toBe(5);
    expect(incompleteReadiness.nextAction?.id).toBe("subscription");
  });

  it("evaluates plan features accurately including locked vs included capabilities", () => {
    const starterFeatures = evaluatePlanFeatures([
      "single_store",
      "standard_checkout",
    ]);
    const customDomain = starterFeatures.find((f) => f.key === "custom_domains");
    const staffRoles = starterFeatures.find((f) => f.key === "staff_roles");
    expect(customDomain?.included).toBe(false);
    expect(staffRoles?.included).toBe(false);
    expect(
      starterFeatures.find((f) => f.key === "standard_checkout")?.included,
    ).toBe(true);
    expect(describeEntitlementReason("STORE_LIMIT_REACHED")).toContain(
      "Unpublish another store",
    );
  });
});

describe("Store Manager UI SSR Verification", () => {
  it("renders subscription slot banner with org capacity and post-checkout callout", () => {
    const liveStore = makeStoreItem();
    const demoBlockedStore = makeStoreItem({
      id: "store_2",
      name: "VoltCraft Demo Blocked",
      slug: "voltcraft-blocked",
      status: "ACTIVE",
      entitlement: {
        ...baseEntitlement,
        isEntitled: false,
        canDeploy: false,
        isDemo: true,
        reasonCode: "DEMO_ENTITLEMENT_NOT_ALLOWED_IN_PROTECTED_ENV",
      },
    });

    const html = renderToStaticMarkup(
      <StoreManagerSubscriptionBanner
        organization={mockOrganization}
        organizations={[mockOrganization]}
        stores={[liveStore, demoBlockedStore]}
        capabilities={mockCapabilities}
        selectedOrganizationId="org_1"
        onSelectOrganization={vi.fn()}
        fromBillingPlanName="Growth"
        activeStoreId="store_1"
      />,
    );

    expect(html).toContain("VoltCraft Group");
    expect(html).toContain("1 / 3 used");
    expect(html).toContain("1.50%");
    expect(html).toContain("Growth subscription active");
    expect(html).toContain("Demo entitlement detected in protected environment");
  });

  it("renders fleet directory across live, unpublished, and draft stores", () => {
    const liveStore = makeStoreItem();
    const pausedStore = makeStoreItem({
      id: "store_paused",
      name: "VoltCraft Studio",
      slug: "voltcraft-studio",
      status: "SUSPENDED",
      entitlement: {
        ...baseEntitlement,
        isEntitled: false,
        canDeploy: true,
      },
    });
    const draftNeedsPlan = makeStoreItem({
      id: "store_draft",
      name: "VoltCraft Labs",
      slug: "voltcraft-labs",
      status: "DRAFT",
      entitlement: {
        ...baseEntitlement,
        isEntitled: false,
        canDeploy: false,
        plan: null,
        subscription: null,
        reasonCode: "SUBSCRIPTION_REQUIRED",
      },
    });

    const html = renderToStaticMarkup(
      <StoreManagerStoreList
        stores={[liveStore, pausedStore, draftNeedsPlan]}
        selectedStoreId="store_1"
        searchQuery=""
        filter="ALL"
        onSearchChange={vi.fn()}
        onFilterChange={vi.fn()}
        onSelectStore={vi.fn()}
        onRequestPublishToggle={vi.fn()}
      />,
    );

    expect(html).toContain("VoltCraft");
    expect(html).toContain("Published Live");
    expect(html).toContain("Unpublish");
    expect(html).toContain("VoltCraft Studio");
    expect(html).toContain("Republish");
    expect(html).toContain("VoltCraft Labs");
    expect(html).toContain("Activate Plan");
  });

  it("renders detail workbench tabs with real readiness, plan locks, domains, and tax telemetry", () => {
    const blockedDemoStore = makeStoreItem({
      id: "store_blocked",
      name: "VoltCraft India",
      slug: "voltcraft-india",
      status: "ACTIVE",
      entitlement: {
        ...baseEntitlement,
        isEntitled: false,
        canDeploy: false,
        isDemo: true,
        features: ["single_store"],
        reasonCode: "DEMO_ENTITLEMENT_NOT_ALLOWED_IN_PROTECTED_ENV",
      },
      landingPage: {
        hasPublished: true,
        hasUnpublishedDraftChanges: true,
        version: 3,
        publishedAt: "2026-12-02T00:00:00.000Z",
        updatedAt: "2026-12-06T00:00:00.000Z",
        draftSectionsCount: 6,
        publishedSectionsCount: 5,
        colorPresetId: "modern-minimalist",
        defaultMode: "dark",
      },
    });

    const publishTabHtml = renderToStaticMarkup(
      <StoreManagerDetailWorkbench
        store={blockedDemoStore}
        organization={mockOrganization}
        activeTab="publish"
        onTabChange={vi.fn()}
        onRequestPublishAction={vi.fn()}
        onPublishLandingDraft={vi.fn()}
        onNavigateStoreRoute={vi.fn()}
        onRefreshRequested={vi.fn()}
        busyActionKey={null}
      />,
    );

    expect(publishTabHtml).toContain("Public Storefront Paused by Entitlement");
    expect(publishTabHtml).toContain("Publish Landing Draft Changes");
    expect(publishTabHtml).toContain("Pre-Launch");
    expect(publishTabHtml).toContain("Unpublish Store");

    const subscriptionTabHtml = renderToStaticMarkup(
      <StoreManagerDetailWorkbench
        store={blockedDemoStore}
        organization={mockOrganization}
        activeTab="subscription"
        onTabChange={vi.fn()}
        onRequestPublishAction={vi.fn()}
        onPublishLandingDraft={vi.fn()}
        onNavigateStoreRoute={vi.fn()}
        onRefreshRequested={vi.fn()}
        busyActionKey={null}
      />,
    );

    expect(subscriptionTabHtml).toContain("Custom Domains &amp; SSL");
    expect(subscriptionTabHtml).toContain("Store Pro / Growth+");
    expect(subscriptionTabHtml).toContain("SKU Quota Usage");

    const operationsTabHtml = renderToStaticMarkup(
      <StoreManagerDetailWorkbench
        store={blockedDemoStore}
        organization={mockOrganization}
        activeTab="operations"
        onTabChange={vi.fn()}
        onRequestPublishAction={vi.fn()}
        onPublishLandingDraft={vi.fn()}
        onNavigateStoreRoute={vi.fn()}
        onRefreshRequested={vi.fn()}
        busyActionKey={null}
      />,
    );

    expect(operationsTabHtml).toContain("29ABCDE1234F1Z5");
    expect(operationsTabHtml).toContain("500g");

    const channelsTabHtml = renderToStaticMarkup(
      <StoreManagerDetailWorkbench
        store={blockedDemoStore}
        organization={mockOrganization}
        activeTab="channels"
        onTabChange={vi.fn()}
        onRequestPublishAction={vi.fn()}
        onPublishLandingDraft={vi.fn()}
        onNavigateStoreRoute={vi.fn()}
        onRefreshRequested={vi.fn()}
        busyActionKey={null}
      />,
    );

    expect(channelsTabHtml).toContain("voltcraft.example.com");
    expect(channelsTabHtml).toContain("Subdomain Only (Upgrade for Custom)");
    expect(channelsTabHtml).toContain("Owner-Only Tier");
  });
});
