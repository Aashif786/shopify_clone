"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { StoreDetailDTO } from "@calcart/stores";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@calcart/ui";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Globe,
  KeyRound,
  Layers,
  LayoutTemplate,
  Lock,
  Package,
  Palette,
  PauseCircle,
  ReceiptText,
  Rocket,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Store,
  Truck,
  Users,
  Webhook,
} from "lucide-react";
import {
  formatBasisPointsPercent,
  formatMinorCurrency,
  formatRelativeDays,
  getBillingRedirectPath,
  type StoreManagerOrganizationSummary,
  type StoreManagerStoreItem,
} from "../../../lib/store-manager-helpers";
import {
  buildStorefrontDisplayPath,
  buildStorefrontPath,
} from "../../../lib/storefront-urls";
import { PaymentGatewaySettingsCard } from "../settings/payment-gateway-settings-card";
import { StoreCurrenciesManager } from "../settings/store-currencies-manager";
import { StoreLifecycleCard } from "../settings/store-lifecycle-card";
import { StoreSettingsForm } from "../settings/store-settings-form";

export type WorkbenchTabId =
  | "publish"
  | "subscription"
  | "profile"
  | "operations"
  | "channels";

export interface StoreManagerDetailWorkbenchProps {
  store: StoreManagerStoreItem;
  organization: StoreManagerOrganizationSummary | null;
  activeTab: WorkbenchTabId;
  onTabChange: (tab: WorkbenchTabId) => void;
  onRequestPublishAction: (
    store: StoreManagerStoreItem,
    forcedAction?: "PUBLISH" | "REPUBLISH" | "UNPUBLISH",
  ) => void;
  onPublishLandingDraft: (storeId: string) => void;
  onNavigateStoreRoute: (storeId: string, href: string) => void;
  onRefreshRequested: () => void;
  busyActionKey: string | null;
}

const WORKBENCH_TABS: Array<{
  id: WorkbenchTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "publish", label: "Publish & Readiness", icon: Rocket },
  { id: "subscription", label: "Plan & Quotas", icon: Layers },
  { id: "profile", label: "Profile & Currencies", icon: Settings },
  { id: "operations", label: "Payments, Shipping & Tax", icon: CreditCard },
  { id: "channels", label: "Domains, Storefront & Team", icon: Globe },
];

function getToneBadgeVariant(
  tone: StoreManagerStoreItem["publishState"]["tone"],
): "success" | "warning" | "neutral" | "danger" {
  switch (tone) {
    case "emerald":
      return "success";
    case "amber":
      return "warning";
    case "rose":
      return "danger";
    case "slate":
    default:
      return "neutral";
  }
}

function toStoreDetailDTO(store: StoreManagerStoreItem): StoreDetailDTO {
  return {
    id: store.id,
    organizationId: store.organizationId,
    name: store.name,
    slug: store.slug,
    status: store.status,
    currency: store.currency,
    locale: store.locale,
    timezone: store.timezone,
    settings: store.settings,
    createdAt: store.createdAt,
    updatedAt: store.updatedAt,
  };
}

export function StoreManagerDetailWorkbench({
  store,
  organization,
  activeTab,
  onTabChange,
  onRequestPublishAction,
  onPublishLandingDraft,
  onNavigateStoreRoute,
  onRefreshRequested,
  busyActionKey,
}: StoreManagerDetailWorkbenchProps) {
  const [copiedPath, setCopiedPath] = useState(false);

  const storeDetail = toStoreDetailDTO(store);
  const billingPath = getBillingRedirectPath(store.id, store.organizationId);
  const storefrontPath = buildStorefrontPath(store.slug);
  const storefrontDisplay = buildStorefrontDisplayPath(store.slug);

  const customDomainsIncluded =
    store.features.find((f) => f.key === "custom_domains")?.included ?? false;
  const staffRolesIncluded =
    store.features.find((f) => f.key === "staff_roles")?.included ?? false;
  const analyticsIncluded =
    store.features.find((f) => f.key === "advanced_analytics")?.included ?? false;

  const isPublishingBusy = busyActionKey === `status:${store.id}`;
  const isLandingBusy = busyActionKey === `landing:${store.id}`;

  const handleCopyStoreUrl = async () => {
    try {
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      await navigator.clipboard.writeText(`${origin}${storefrontPath}`);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const includedFeatures = store.features.filter((f) => f.included);
  const lockedFeatures = store.features.filter((f) => !f.included);
  const entitlementRenewal = formatRelativeDays(store.entitlement.expiresAt);

  return (
    <div className="space-y-5 min-w-0">
      {/* Command Header Card */}
      <Card className="border-border/80 bg-card shadow-xs overflow-hidden">
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col 2xl:flex-row 2xl:items-start 2xl:justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl font-semibold tracking-tight text-foreground m-0 truncate">
                  {store.name}
                </h2>
                <Badge
                  variant={getToneBadgeVariant(store.publishState.tone)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      store.publishState.isPubliclyLive
                        ? "bg-emerald-500 animate-pulse"
                        : store.publishState.state ===
                            "LIVE_BLOCKED_BY_ENTITLEMENT"
                          ? "bg-amber-500"
                          : "bg-current opacity-60"
                    }`}
                  />
                  {store.publishState.label}
                </Badge>
                <Badge variant="neutral" className="text-[11px] font-mono">
                  {store.currency} · {store.role}
                </Badge>
              </div>

              <div className="flex items-center gap-3 flex-wrap text-xs text-muted-foreground">
                <span className="font-mono text-foreground/90">
                  {storefrontDisplay}
                </span>
                <span>·</span>
                <span>
                  Domain:{" "}
                  <strong className="font-mono font-medium text-foreground">
                    {store.domains.primaryDomain}
                  </strong>
                </span>
                <span>·</span>
                <span className="font-mono tabular-nums">
                  Readiness {store.readiness.score}/100
                </span>
              </div>
            </div>

            {/* Primary Publish / Workspace Controls */}
            <div className="flex items-center gap-2 flex-wrap">
              {store.publishState.primaryAction === "UPGRADE_PLAN" ? (
                <Link
                  href={billingPath}
                  className="btn btn-primary btn-sm h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 active:scale-[0.98] transition-[transform,background-color] duration-200"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{store.publishState.primaryActionLabel}</span>
                </Link>
              ) : store.publishState.primaryAction !== "NONE" ? (
                <Button
                  size="sm"
                  variant={
                    store.publishState.primaryAction === "UNPUBLISH"
                      ? "outline"
                      : "primary"
                  }
                  loading={isPublishingBusy}
                  disabled={
                    !store.publishState.canTogglePublish || Boolean(busyActionKey)
                  }
                  onClick={() => onRequestPublishAction(store)}
                  className="h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 active:scale-[0.98] transition-[transform,background-color,border-color] duration-200"
                >
                  {store.publishState.primaryAction === "UNPUBLISH" ? (
                    <>
                      <PauseCircle className="h-3.5 w-3.5" />
                      <span>Unpublish Storefront</span>
                    </>
                  ) : (
                    <>
                      <Rocket className="h-3.5 w-3.5" />
                      <span>{store.publishState.primaryActionLabel}</span>
                    </>
                  )}
                </Button>
              ) : null}

              {store.publishState.state === "LIVE_BLOCKED_BY_ENTITLEMENT" &&
                store.publishState.canTogglePublish && (
                  <Button
                    size="sm"
                    variant="outline"
                    loading={isPublishingBusy}
                    disabled={Boolean(busyActionKey)}
                    onClick={() => onRequestPublishAction(store, "UNPUBLISH")}
                    className="h-9 px-3 text-xs font-medium inline-flex items-center gap-1.5 active:scale-[0.98]"
                  >
                    <PauseCircle className="h-3.5 w-3.5" />
                    <span>Unpublish Store</span>
                  </Button>
                )}

              {store.publishState.isPubliclyLive ? (
                <Link
                  href={storefrontPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-sm h-9 px-3 text-xs font-medium inline-flex items-center gap-1.5 active:scale-[0.98] transition-[transform,background-color,border-color] duration-200"
                >
                  <span>Open Storefront</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <span className="h-9 px-3 rounded-md border border-dashed border-border/70 text-xs text-muted-foreground inline-flex items-center gap-1.5 select-none">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Storefront Offline</span>
                </span>
              )}

              <Button
                size="sm"
                variant="outline"
                onClick={() => onNavigateStoreRoute(store.id, "/merchant")}
                className="h-9 px-3 text-xs font-medium inline-flex items-center gap-1.5 active:scale-[0.98]"
              >
                <Store className="h-3.5 w-3.5" />
                <span>Store Dashboard</span>
              </Button>
            </div>
          </div>

          {/* Contextual Entitlement / Status Alerts */}
          {store.publishState.state === "LIVE_BLOCKED_BY_ENTITLEMENT" && (
            <Alert variant="warning" title="Public Storefront Paused by Entitlement">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <span className="text-xs">{store.publishState.explanation}</span>
                <Link
                  href={billingPath}
                  className="text-xs font-semibold underline underline-offset-2 shrink-0"
                >
                  Resolve in Billing &rarr;
                </Link>
              </div>
            </Alert>
          )}

          {store.entitlement.subscription?.cancelAtPeriodEnd && (
            <Alert variant="info" title="Subscription Scheduled to End">
              <span className="text-xs">
                <strong>{store.entitlement.plan?.name ?? "Plan"}</strong> is set to cancel at period end
                {entitlementRenewal ? ` (${entitlementRenewal})` : ""}. Renew or switch tiers in Billing to keep this storefront online uninterrupted.
              </span>
            </Alert>
          )}

          {!store.publishState.canTogglePublish &&
            store.publishState.primaryAction !== "NONE" &&
            store.publishState.primaryAction !== "UPGRADE_PLAN" && (
              <div className="rounded-lg border border-border/70 bg-muted/30 px-3.5 py-2.5 text-xs text-muted-foreground flex items-center gap-2">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span>
                  Your role on this store is <strong>{store.role}</strong>. Publish and unpublish transitions require Owner or Admin permissions.
                </span>
              </div>
            )}

          {/* Navigation Tabs */}
          <div
            role="tablist"
            aria-label="Store Manager Sections"
            className="flex items-center gap-1.5 flex-wrap border-t border-border/60 pt-4"
          >
            {WORKBENCH_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onTabChange(tab.id)}
                  className={`h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-[background-color,color,border-color] duration-150 ${
                    isActive
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.id === "publish" && store.readiness.warningCount + store.readiness.blockingCount > 0 && (
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full ${
                        isActive
                          ? "bg-white/20 text-white"
                          : store.readiness.blockingCount > 0
                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {store.readiness.blockingCount > 0
                        ? `${store.readiness.blockingCount}!`
                        : store.readiness.warningCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* TAB 1: PUBLISH & READINESS */}
      {activeTab === "publish" && (
        <div className="space-y-5">
          {/* Publish Control & Impact Summary */}
          <Card className="border-border/80 bg-card shadow-xs">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <CardTitle className="text-base">
                    Storefront Publication State
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    {store.publishState.explanation}
                  </CardDescription>
                </div>
                {store.landingPage.hasUnpublishedDraftChanges && (
                  <Button
                    size="sm"
                    variant="outline"
                    loading={isLandingBusy}
                    disabled={store.role === "staff" || Boolean(busyActionKey)}
                    onClick={() => onPublishLandingDraft(store.id)}
                    className="h-8 text-xs font-semibold inline-flex items-center gap-1.5 active:scale-[0.98]"
                  >
                    <LayoutTemplate className="h-3.5 w-3.5 text-primary" />
                    <span>
                      {store.landingPage.hasPublished
                        ? "Publish Landing Draft Changes"
                        : "Publish Landing Page Now"}
                    </span>
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <div className="rounded-lg border border-border/70 bg-muted/20 p-3.5 space-y-1">
                  <div className="text-[11px] font-medium text-muted-foreground">
                    Store Status
                  </div>
                  <div className="text-sm font-semibold font-mono text-foreground">
                    {store.status}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {store.status === "ACTIVE"
                      ? "Accepting traffic when entitled"
                      : store.status === "SUSPENDED"
                        ? "Paused cleanly for customers"
                        : store.status === "DRAFT"
                          ? "Pre-launch staging state"
                          : "Archived terminal state"}
                  </div>
                </div>

                <div className="rounded-lg border border-border/70 bg-muted/20 p-3.5 space-y-1">
                  <div className="text-[11px] font-medium text-muted-foreground">
                    Subscription Coverage
                  </div>
                  <div className="text-sm font-semibold text-foreground truncate">
                    {store.entitlement.plan?.name ?? "None Assigned"}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {store.entitlement.source === "STORE_SUBSCRIPTION"
                      ? "Dedicated store subscription (0 org slots)"
                      : store.entitlement.source === "ORGANIZATION_SUBSCRIPTION"
                        ? `Org slot (${organization?.activeOrgCoveredStores ?? store.entitlement.activeOrganizationStoresCount}/${organization?.maxStores ?? store.entitlement.maxStoresAllowed} used)`
                        : "Requires active subscription"}
                  </div>
                </div>

                <div className="rounded-lg border border-border/70 bg-muted/20 p-3.5 space-y-1">
                  <div className="text-[11px] font-medium text-muted-foreground">
                    Base Currency Guard
                  </div>
                  <div className="text-sm font-semibold font-mono text-foreground">
                    {store.currency} (
                    {store.status === "DRAFT" ? "Editable" : "Locked"})
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {store.status === "DRAFT"
                      ? "Locks automatically once first published"
                      : "Immutable base currency; add display currencies anytime"}
                  </div>
                </div>

                <div className="rounded-lg border border-border/70 bg-muted/20 p-3.5 space-y-1">
                  <div className="text-[11px] font-medium text-muted-foreground">
                    Launch Readiness
                  </div>
                  <div className="text-sm font-semibold font-mono tabular-nums text-foreground">
                    {store.readiness.passedCount} /{" "}
                    {store.readiness.totalChecks} Checks Passed
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {store.readiness.blockingCount > 0
                      ? `${store.readiness.blockingCount} blocking issue(s)`
                      : store.readiness.warningCount > 0
                        ? `${store.readiness.warningCount} recommended improvement(s)`
                        : "All pre-launch checks verified"}
                  </div>
                </div>
              </div>

              {/* Public Endpoint Strip */}
              <div className="rounded-lg border border-border/70 bg-background px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[11px] font-medium text-muted-foreground">
                    Storefront Route &amp; Assigned Host
                  </div>
                  <div className="text-xs font-mono text-foreground truncate">
                    {storefrontDisplay}{" "}
                    <span className="text-muted-foreground">
                      ({store.domains.primaryDomain})
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyStoreUrl}
                    className="h-8 px-2.5 rounded-md border border-border/80 hover:bg-muted/50 text-xs font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[transform,background-color] duration-150"
                  >
                    {copiedPath ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateStoreRoute(store.id, "/merchant/landing-page")
                    }
                    className="h-8 px-2.5 rounded-md border border-border/80 hover:bg-muted/50 text-xs font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
                  >
                    <LayoutTemplate className="h-3.5 w-3.5" />
                    <span>Edit Storefront</span>
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Pre-Launch Readiness Checklist */}
          <Card className="border-border/80 bg-card shadow-xs">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <CardTitle className="text-base">
                    Pre-Launch &amp; Configuration Checklist
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Live verification across subscription entitlement, payments, catalog, landing page, shipping, brand identity, and domains.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-lg font-semibold font-mono tabular-nums text-foreground">
                    {store.readiness.score}%
                  </span>
                  <div className="w-28 h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ${
                        store.readiness.blockingCount > 0
                          ? "bg-amber-500"
                          : store.readiness.score >= 85
                            ? "bg-emerald-500"
                            : "bg-primary"
                      }`}
                      style={{ width: `${store.readiness.score}%` }}
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-border/50 pt-0">
              {store.readiness.checks.map((check) => {
                const isExternalBilling = check.href.startsWith("/merchant/billing");
                return (
                  <div
                    key={check.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="mt-0.5 shrink-0">
                        {check.status === "PASS" ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        ) : check.status === "BLOCKING" ? (
                          <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                        )}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-foreground">
                            {check.label}
                          </span>
                          <Badge
                            variant={
                              check.status === "PASS"
                                ? "success"
                                : check.status === "BLOCKING"
                                  ? "danger"
                                  : "warning"
                            }
                            className="text-[10px] font-mono"
                          >
                            {check.detail}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground m-0">
                          {check.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
                      {check.id === "landing-page" && check.status !== "PASS" && (
                        <Button
                          size="sm"
                          variant="primary"
                          loading={isLandingBusy}
                          disabled={store.role === "staff" || Boolean(busyActionKey)}
                          onClick={() => onPublishLandingDraft(store.id)}
                          className="h-7 px-2.5 text-[11px] font-semibold"
                        >
                          Quick Publish
                        </Button>
                      )}
                      {isExternalBilling ? (
                        <Link
                          href={check.href}
                          className="btn btn-outline btn-sm h-7 px-2.5 text-[11px] font-medium inline-flex items-center gap-1"
                        >
                          <span>{check.actionLabel}</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigateStoreRoute(store.id, check.href)}
                          className="h-7 px-2.5 rounded-md border border-border/80 bg-background hover:bg-muted/50 text-[11px] font-medium text-foreground inline-flex items-center gap-1 cursor-pointer active:scale-[0.98]"
                        >
                          <span>{check.actionLabel}</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: PLAN & QUOTAS */}
      {activeTab === "subscription" && (
        <div className="space-y-5">
          {/* Store Entitlement & Quota Summary */}
          <Card className="border-border/80 bg-card shadow-xs">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <CardTitle className="text-base">
                    Store Subscription &amp; Resource Quotas
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Real-time entitlement allocation, transaction fee basis points, and product SKU headroom for {store.name}.
                  </CardDescription>
                </div>
                <Link
                  href={billingPath}
                  className="btn btn-primary btn-sm h-8 px-3 text-xs font-semibold inline-flex items-center gap-1.5 active:scale-[0.98]"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  <span>Change or Upgrade Plan</span>
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div className="rounded-lg border border-border/70 bg-muted/20 p-4 space-y-1.5">
                  <div className="text-xs font-medium text-muted-foreground">
                    Effective Plan Tier
                  </div>
                  <div className="text-base font-semibold text-foreground">
                    {store.entitlement.plan?.name ?? "No Plan Covering Store"}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {store.entitlement.subscription ? (
                      <>
                        <span>
                          {store.entitlement.subscription.scope === "STORE"
                            ? "Dedicated Store Plan"
                            : "Organization Shared Plan"}
                        </span>{" "}
                        ·{" "}
                        <span className="font-mono">
                          {store.entitlement.subscription.status}
                        </span>
                      </>
                    ) : (
                      "Subscribe in Billing to activate entitlement"
                    )}
                  </div>
                </div>

                <div className="rounded-lg border border-border/70 bg-muted/20 p-4 space-y-1.5">
                  <div className="text-xs font-medium text-muted-foreground">
                    Fee &amp; Billing Rate
                  </div>
                  <div className="text-base font-semibold font-mono tabular-nums text-foreground">
                    {formatBasisPointsPercent(
                      store.entitlement.transactionFeeBasisPoints,
                    )}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      transaction fee
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {store.entitlement.plan
                      ? `${formatMinorCurrency(store.entitlement.plan.monthlyPriceCents, store.entitlement.plan.currency)}/mo standard tier`
                      : "Assign a plan to lock fee rate"}
                  </div>
                </div>

                <div className="rounded-lg border border-border/70 bg-muted/20 p-4 space-y-1.5">
                  <div className="text-xs font-medium text-muted-foreground">
                    SKU Quota Usage
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-base font-semibold font-mono tabular-nums text-foreground">
                      {store.catalog.maxProductsPerStore > 0
                        ? `${store.catalog.totalProducts} / ${store.catalog.maxProductsPerStore}`
                        : `${store.catalog.totalProducts} SKUs`}
                    </span>
                    <span className="text-xs font-mono text-muted-foreground">
                      {store.catalog.maxProductsPerStore > 0
                        ? `${store.catalog.quotaUsedPercent}%`
                        : "Plan needed"}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        store.catalog.quotaUsedPercent >= 90
                          ? "bg-amber-500"
                          : "bg-primary"
                      }`}
                      style={{ width: `${store.catalog.quotaUsedPercent}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-muted-foreground font-mono">
                    {store.catalog.activeProducts} active ·{" "}
                    {store.catalog.draftProducts} draft ·{" "}
                    {store.catalog.collectionsCount} collections
                  </div>
                </div>
              </div>

              {/* Plan Feature Gating Breakdown */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground m-0">
                    Subscription Feature Entitlements ({includedFeatures.length} Included ·{" "}
                    {lockedFeatures.length} Locked)
                  </h3>
                  {lockedFeatures.length > 0 && (
                    <Link
                      href={billingPath}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      Unlock All Capabilities &rarr;
                    </Link>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {store.features.map((feat) => {
                    const targetRoute =
                      feat.key === "custom_domains"
                        ? "/merchant/domains"
                        : feat.key === "staff_roles"
                          ? "/merchant/team"
                          : feat.key === "advanced_analytics"
                            ? "/merchant/analytics"
                            : null;
                    return (
                      <div
                        key={feat.key}
                        className={`rounded-lg border p-3.5 flex items-start justify-between gap-3 ${
                          feat.included
                            ? "border-emerald-500/30 bg-emerald-500/[0.04]"
                            : "border-border/70 bg-muted/20"
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            {feat.included ? (
                              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            ) : (
                              <Lock className="h-4 w-4 text-muted-foreground shrink-0" />
                            )}
                            <span className="text-xs font-semibold text-foreground">
                              {feat.label}
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-foreground m-0 pl-6">
                            {feat.description}
                          </p>
                        </div>

                        {feat.included ? (
                          targetRoute ? (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigateStoreRoute(store.id, targetRoute)
                              }
                              className="text-[11px] font-semibold text-primary hover:underline shrink-0 cursor-pointer"
                            >
                              Configure &rarr;
                            </button>
                          ) : (
                            <Badge variant="success" className="text-[10px] shrink-0">
                              Active
                            </Badge>
                          )
                        ) : (
                          <Link
                            href={billingPath}
                            className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline shrink-0"
                          >
                            {feat.requiredTierLabel}
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Existing Advanced Lifecycle & Archive Card (reused cleanly!) */}
          <StoreLifecycleCard
            store={storeDetail}
            userRole={store.role}
            onStatusChange={() => onRefreshRequested()}
          />
        </div>
      )}

      {/* TAB 3: PROFILE & CURRENCIES */}
      {activeTab === "profile" && (
        <div className="space-y-6">
          <StoreSettingsForm
            store={storeDetail}
            userRole={store.role}
            onSaveSuccess={() => onRefreshRequested()}
          />
          <StoreCurrenciesManager
            storeId={store.id}
            storeCurrency={store.currency}
            userRole={store.role}
          />
        </div>
      )}

      {/* TAB 4: PAYMENTS, SHIPPING & TAX */}
      {activeTab === "operations" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Shipping Configuration Card */}
            <Card className="border-border/80 bg-card shadow-xs">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Truck className="h-4 w-4" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-semibold">
                        Shipping &amp; Fulfillment Zones
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Regional delivery rates &amp; weight rules
                      </CardDescription>
                    </div>
                  </div>
                  <Badge
                    variant={store.shipping.isEnabled ? "success" : "neutral"}
                    className="text-[11px]"
                  >
                    {store.shipping.isEnabled ? "Enabled" : "Disabled"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-2 text-center rounded-lg border border-border/60 bg-muted/20 p-3">
                  <div>
                    <div className="text-base font-semibold font-mono tabular-nums text-foreground">
                      {store.shipping.activeZonesCount}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      Active Zones
                    </div>
                  </div>
                  <div>
                    <div className="text-base font-semibold font-mono tabular-nums text-foreground">
                      {store.shipping.totalRatesCount}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      Rate Tiers
                    </div>
                  </div>
                  <div>
                    <div className="text-base font-semibold font-mono tabular-nums text-foreground">
                      {store.shipping.defaultWeightGrams}g
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      Default Wt
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onNavigateStoreRoute(store.id, "/merchant/shipping")
                  }
                  className="w-full h-8 text-xs font-semibold inline-flex items-center justify-center gap-1.5 min-w-0"
                >
                  <Sliders className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Manage Shipping Zones</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                </Button>
              </CardContent>
            </Card>

            {/* Tax & GST Configuration Card */}
            <Card className="border-border/80 bg-card shadow-xs">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <ReceiptText className="h-4 w-4" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-semibold">
                        Tax &amp; GST Compliance
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Invoice legal entity &amp; tax slabs
                      </CardDescription>
                    </div>
                  </div>
                  <Badge
                    variant={store.tax.isEnabled ? "success" : "neutral"}
                    className="text-[11px]"
                  >
                    {store.tax.isEnabled ? "Tax Active" : "Tax Off"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Legal Name</span>
                    <span className="font-medium text-foreground truncate">
                      {store.tax.legalName || "Not set"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">GSTIN</span>
                    <span className="font-mono text-foreground">
                      {store.tax.gstin || "Not registered"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Default Rate</span>
                    <span className="font-mono text-foreground">
                      {formatBasisPointsPercent(store.tax.defaultGstRateBps)} (
                      {store.tax.pricesIncludeTax ? "Inclusive" : "Exclusive"})
                    </span>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onNavigateStoreRoute(store.id, "/merchant/tax")}
                  className="w-full h-8 text-xs font-semibold inline-flex items-center justify-center gap-1.5 min-w-0"
                >
                  <Sliders className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Manage Tax Profiles</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Inline Payment Gateway Configuration (Razorpay keys + test/live mode) */}
          <PaymentGatewaySettingsCard
            storeId={store.id}
            userRole={store.role}
          />
        </div>
      )}

      {/* TAB 5: DOMAINS, STOREFRONT & TEAM */}
      {activeTab === "channels" && (
        <div className="space-y-5">
          {/* Domains & SSL Card */}
          <Card className="border-border/80 bg-card shadow-xs">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Globe className="h-4 w-4 text-primary" />
                    <span>Domains &amp; SSL Routing</span>
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Assigned platform host plus custom domain verification and certificate state.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={customDomainsIncluded ? "success" : "warning"}
                    className="text-[11px]"
                  >
                    {customDomainsIncluded
                      ? "Custom Domains Unlocked"
                      : "Subdomain Only (Upgrade for Custom)"}
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onNavigateStoreRoute(store.id, "/merchant/domains")
                    }
                    className="h-8 text-xs font-semibold"
                  >
                    Manage Domains &rarr;
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {!customDomainsIncluded && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-3 flex-wrap text-xs">
                  <span className="text-muted-foreground">
                    Custom domains are gated on Store Pro, Growth, and Enterprise tiers.
                  </span>
                  <Link
                    href={billingPath}
                    className="font-semibold text-amber-600 dark:text-amber-400 hover:underline shrink-0"
                  >
                    Unlock Custom Domains &rarr;
                  </Link>
                </div>
              )}

              <div className="divide-y divide-border/50 rounded-lg border border-border/70">
                {store.domains.domains.map((dom) => (
                  <div
                    key={dom.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 flex-wrap"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-semibold text-foreground">
                          {dom.domain}
                        </span>
                        {dom.isPrimary && (
                          <Badge variant="info" className="text-[10px]">
                            Primary
                          </Badge>
                        )}
                        <Badge variant="neutral" className="text-[10px]">
                          {dom.type}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          dom.status === "ACTIVE"
                            ? "success"
                            : dom.status === "FAILED"
                              ? "danger"
                              : "warning"
                        }
                        className="text-[10px] font-mono"
                      >
                        DNS: {dom.status}
                      </Badge>
                      <Badge
                        variant={
                          dom.sslStatus === "ACTIVE"
                            ? "success"
                            : dom.sslStatus === "ERROR"
                              ? "danger"
                              : "neutral"
                        }
                        className="text-[10px] font-mono"
                      >
                        SSL: {dom.sslStatus ?? "PENDING"}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Storefront Landing Page & Theme Summary */}
          <Card className="border-border/80 bg-card shadow-xs">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Palette className="h-4 w-4 text-primary" />
                    <span>Storefront Builder &amp; Theme Tokens</span>
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Design sections, color palettes, typography presets, and live snapshot version.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {store.landingPage.hasUnpublishedDraftChanges && (
                    <Button
                      size="sm"
                      variant="primary"
                      loading={isLandingBusy}
                      disabled={store.role === "staff" || Boolean(busyActionKey)}
                      onClick={() => onPublishLandingDraft(store.id)}
                      className="h-8 text-xs font-semibold"
                    >
                      {store.landingPage.hasPublished
                        ? "Publish Draft Changes"
                        : "Publish Landing Page"}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onNavigateStoreRoute(store.id, "/merchant/landing-page")
                    }
                    className="h-8 text-xs font-semibold"
                  >
                    Landing Builder &rarr;
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onNavigateStoreRoute(store.id, "/merchant/theme")
                    }
                    className="h-8 text-xs font-semibold"
                  >
                    Theme Tokens &rarr;
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
                  <div className="text-muted-foreground">Snapshot State</div>
                  <div className="font-semibold text-foreground mt-1">
                    {store.landingPage.hasPublished
                      ? `Published v${store.landingPage.version}`
                      : "Unpublished Draft"}
                  </div>
                </div>
                <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
                  <div className="text-muted-foreground">Sections</div>
                  <div className="font-semibold font-mono text-foreground mt-1">
                    {store.landingPage.publishedSectionsCount} live /{" "}
                    {store.landingPage.draftSectionsCount} draft
                  </div>
                </div>
                <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
                  <div className="text-muted-foreground">Palette Preset</div>
                  <div className="font-semibold font-mono text-foreground mt-1 truncate">
                    {store.landingPage.colorPresetId ?? "modern-minimalist"}
                  </div>
                </div>
                <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
                  <div className="text-muted-foreground">Default Mode</div>
                  <div className="font-semibold font-mono text-foreground mt-1 uppercase">
                    {store.landingPage.defaultMode ?? "light"}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Team & Developer Ecosystem */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="border-border/80 bg-card shadow-xs">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" />
                    <span>Team &amp; Staff Access</span>
                  </CardTitle>
                  <Badge
                    variant={staffRolesIncluded ? "success" : "warning"}
                    className="text-[10px]"
                  >
                    {staffRolesIncluded ? "RBAC Unlocked" : "Owner-Only Tier"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Active Members</span>
                  <span className="font-mono font-semibold text-foreground">
                    {store.team.activeMembersCount}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Pending Invitations
                  </span>
                  <span className="font-mono font-semibold text-foreground">
                    {store.team.pendingInvitationsCount}
                  </span>
                </div>
                <div className="pt-1 flex items-center justify-between gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onNavigateStoreRoute(store.id, "/merchant/team")
                    }
                    className="h-8 text-xs font-semibold w-full"
                  >
                    Manage Store Team &amp; Invites &rarr;
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/80 bg-card shadow-xs">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-primary" />
                    <span>API Keys, Webhooks &amp; Analytics</span>
                  </CardTitle>
                  <Badge
                    variant={analyticsIncluded ? "info" : "neutral"}
                    className="text-[10px]"
                  >
                    {analyticsIncluded ? "Pro Analytics" : "Standard"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Package className="h-3.5 w-3.5" />
                    Active Bearer API Keys
                  </span>
                  <span className="font-mono font-semibold text-foreground">
                    {store.team.activeApiKeysCount}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Webhook className="h-3.5 w-3.5" />
                    Active Webhook Endpoints
                  </span>
                  <span className="font-mono font-semibold text-foreground">
                    {store.team.activeWebhooksCount}
                  </span>
                </div>
                <div className="pt-1 grid grid-cols-2 gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onNavigateStoreRoute(store.id, "/merchant/developer")
                    }
                    className="h-8 text-xs font-semibold"
                  >
                    Developer APIs
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onNavigateStoreRoute(store.id, "/merchant/analytics")
                    }
                    className="h-8 text-xs font-semibold"
                  >
                    Analytics
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
