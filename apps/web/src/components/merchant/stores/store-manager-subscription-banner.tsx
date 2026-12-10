"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Badge, Card, CardContent } from "@calcart/ui";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  evaluatePlanFeatures,
  formatBasisPointsPercent,
  formatMinorCurrency,
  formatRelativeDays,
  type StoreManagerCapabilities,
  type StoreManagerOrganizationSummary,
  type StoreManagerStoreItem,
} from "../../../lib/store-manager-helpers";

export interface StoreManagerSubscriptionBannerProps {
  organization: StoreManagerOrganizationSummary | null;
  organizations: StoreManagerOrganizationSummary[];
  stores: StoreManagerStoreItem[];
  capabilities: StoreManagerCapabilities;
  selectedOrganizationId: string | null;
  onSelectOrganization: (orgId: string) => void;
  fromBillingPlanName?: string | null;
  activeStoreId?: string | null;
}

export function StoreManagerSubscriptionBanner({
  organization,
  organizations,
  stores,
  capabilities,
  selectedOrganizationId,
  onSelectOrganization,
  fromBillingPlanName,
  activeStoreId,
}: StoreManagerSubscriptionBannerProps) {
  const [showFeatureMatrix, setShowFeatureMatrix] = useState(false);

  const liveStoresCount = stores.filter(
    (s) => s.publishState.isPubliclyLive,
  ).length;
  const orgStores = organization
    ? stores.filter((s) => s.organizationId === organization.organizationId)
    : stores;
  const dedicatedStorePlansCount = organization
    ? organization.storeSubscriptions.filter(
        (sub) => sub.status === "ACTIVE" || sub.status === "TRIAL" || sub.status === "PAST_DUE",
      ).length
    : 0;
  const demoBlockedStoresCount = orgStores.filter(
    (s) =>
      s.entitlement.reasonCode ===
      "DEMO_ENTITLEMENT_NOT_ALLOWED_IN_PROTECTED_ENV",
  ).length;

  const orgSub = organization?.organizationSubscription ?? null;
  const orgPlan = organization?.organizationPlan ?? null;
  const maxStores = organization?.maxStores ?? 0;
  const usedSlots = organization?.activeOrgCoveredStores ?? 0;
  const remainingSlots = organization?.remainingOrgSlots ?? 0;

  const featureMatrix = evaluatePlanFeatures(orgPlan?.features ?? []);
  const includedCount = featureMatrix.filter((f) => f.included).length;

  const renewalRelative = orgSub
    ? formatRelativeDays(orgSub.currentPeriodEnd)
    : null;
  const graceRelative = orgSub?.gracePeriodEndsAt
    ? formatRelativeDays(orgSub.gracePeriodEndsAt)
    : null;

  const billingHref = activeStoreId
    ? `/merchant/billing?storeId=${encodeURIComponent(activeStoreId)}${
        organization
          ? `&organizationId=${encodeURIComponent(organization.organizationId)}`
          : ""
      }`
    : organization
      ? `/merchant/billing?organizationId=${encodeURIComponent(organization.organizationId)}`
      : "/merchant/billing";

  return (
    <section aria-label="Subscription and Store Slot Capacity" className="space-y-3">
      {fromBillingPlanName && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/[0.08] px-4 py-3.5 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3">
            <div className="h-8 w-8 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground m-0">
                {fromBillingPlanName} subscription active — ready to launch your storefront
              </p>
              <p className="text-xs text-muted-foreground m-0 mt-0.5">
                Select any store below to verify pre-launch checks, adjust profile or gateway settings, and publish it live.
              </p>
            </div>
          </div>
          <Badge variant="success" className="font-mono text-[11px] shrink-0">
            Entitlement Active
          </Badge>
        </div>
      )}

      {capabilities.isProtectedEnvironment && demoBlockedStoresCount > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/[0.08] px-4 py-3.5 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-foreground m-0">
                Demo entitlement detected in protected environment ({demoBlockedStoresCount}{" "}
                {demoBlockedStoresCount === 1 ? "store" : "stores"} paused from public storefront)
              </p>
              <p className="text-xs text-muted-foreground m-0 mt-0.5">
                Demo subscriptions work only in local development. Complete a Razorpay plan checkout in Billing to bring blocked stores online.
              </p>
            </div>
          </div>
          <Link
            href={billingHref}
            className="btn btn-primary btn-sm h-8 px-3 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 active:scale-[0.98] transition-[transform,background-color] duration-200"
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>Upgrade to Paid Plan</span>
          </Link>
        </div>
      )}

      <Card className="border-border/80 bg-card shadow-xs overflow-hidden">
        <CardContent className="p-0">
          {/* Top bar: Organization switcher & plan badge */}
          <div className="px-5 py-4 border-b border-border/60 flex items-center justify-between gap-4 flex-wrap bg-muted/25">
            <div className="flex items-center gap-3 min-w-0 flex-wrap">
              <div className="h-9 w-9 rounded-lg border border-border/80 bg-background flex items-center justify-center text-foreground shrink-0">
                <Building2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm font-semibold text-foreground tracking-tight m-0 truncate">
                    {organization?.organizationName ?? "Merchant Organization"}
                  </h2>
                  {orgPlan && orgSub ? (
                    <Badge
                      variant={
                        orgSub.status === "PAST_DUE"
                          ? "warning"
                          : orgSub.status === "ACTIVE" || orgSub.status === "TRIAL"
                            ? "success"
                            : "neutral"
                      }
                      className="text-[11px] font-medium"
                    >
                      {orgPlan.name} · {orgSub.status}
                    </Badge>
                  ) : (
                    <Badge variant="neutral" className="text-[11px] font-medium">
                      {dedicatedStorePlansCount > 0
                        ? "Per-Store Plans Only"
                        : "No Organization Plan"}
                    </Badge>
                  )}
                  {orgSub?.isDemo && (
                    <Badge variant="warning" className="text-[11px] font-mono">
                      DEMO BILLING
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground m-0 mt-0.5">
                  {orgSub && orgPlan ? (
                    <>
                      <span>
                        {orgSub.billingInterval === "YEARLY" ? "Annual" : "Monthly"} cycle (
                        {formatMinorCurrency(
                          orgSub.billingInterval === "YEARLY" &&
                            orgPlan.annualPriceCents !== null
                            ? orgPlan.annualPriceCents
                            : orgPlan.monthlyPriceCents,
                          orgPlan.currency,
                        )}
                        )
                      </span>
                      {renewalRelative && (
                        <>
                          <span> · </span>
                          <span className="font-mono">
                            {orgSub.cancelAtPeriodEnd
                              ? `Ends ${renewalRelative}`
                              : orgSub.status === "PAST_DUE" && graceRelative
                                ? `Grace ends ${graceRelative}`
                                : `Renews ${renewalRelative}`}
                          </span>
                        </>
                      )}
                    </>
                  ) : (
                    "Subscribe at the organization level for shared multi-store slots, or assign individual plans per store."
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {organizations.length > 1 && (
                <select
                  aria-label="Select Organization"
                  value={selectedOrganizationId ?? organization?.organizationId ?? ""}
                  onChange={(e) => onSelectOrganization(e.target.value)}
                  className="h-8 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  {organizations.map((org) => (
                    <option key={org.organizationId} value={org.organizationId}>
                      {org.organizationName} ({org.activeOrgCoveredStores}/
                      {org.maxStores} slots)
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => setShowFeatureMatrix((prev) => !prev)}
                className="h-8 px-3 rounded-md border border-border/80 bg-background hover:bg-muted/50 text-xs font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[transform,background-color,border-color] duration-200"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                <span>
                  Plan Capabilities ({includedCount}/{featureMatrix.length})
                </span>
                {showFeatureMatrix ? (
                  <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </button>

              <Link
                href={billingHref}
                className="btn btn-outline btn-sm h-8 px-3 text-xs font-semibold inline-flex items-center gap-1.5 active:scale-[0.98] transition-[transform,background-color,border-color] duration-200"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>Manage Plans &amp; Billing</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Telemetry strip: Real Org slot quota, Store-level plans, Live Stores, Fee & Max SKUs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border/60">
            {/* Slot Meter */}
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-medium flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-primary" />
                  Org Store Slots
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {usedSlots} / {maxStores} used
                </span>
              </div>
              <div className="flex items-center gap-1" aria-hidden="true">
                {maxStores > 0 ? (
                  Array.from({ length: Math.min(maxStores, 12) }).map((_, idx) => {
                    const filled = idx < usedSlots;
                    return (
                      <div
                        key={idx}
                        className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${
                          filled
                            ? "bg-primary"
                            : "bg-muted-foreground/20"
                        }`}
                      />
                    );
                  })
                ) : (
                  <div className="h-1.5 w-full rounded-full bg-muted-foreground/20" />
                )}
              </div>
              <p className="text-[11px] text-muted-foreground m-0">
                {maxStores === 0
                  ? "Assign a plan to unlock live storefront slots."
                  : remainingSlots > 0
                    ? `${remainingSlots} shared slot${remainingSlots === 1 ? "" : "s"} available. Unpublishing releases a slot.`
                    : "All shared slots occupied — unpublish a store, use a per-store plan, or upgrade."}
              </p>
            </div>

            {/* Live Fleet Counter */}
            <div className="p-4 space-y-1.5">
              <div className="text-xs font-medium text-muted-foreground">
                Live Storefronts
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-semibold tracking-tight font-mono tabular-nums text-foreground">
                  {liveStoresCount}
                </span>
                <span className="text-xs text-muted-foreground font-mono">
                  of {stores.length} total
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground m-0">
                {dedicatedStorePlansCount > 0
                  ? `${dedicatedStorePlansCount} store${dedicatedStorePlansCount === 1 ? "" : "s"} using dedicated Store Plans`
                  : "All live stores draw from entitlement checks."}
              </p>
            </div>

            {/* Catalog SKU Quota */}
            <div className="p-4 space-y-1.5">
              <div className="text-xs font-medium text-muted-foreground">
                Org Catalog Ceiling
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-semibold tracking-tight font-mono tabular-nums text-foreground">
                  {orgPlan
                    ? orgPlan.maxProductsPerStore.toLocaleString()
                    : "Per Store"}
                </span>
                {orgPlan && (
                  <span className="text-xs text-muted-foreground">
                    SKUs / store
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground m-0">
                {orgPlan
                  ? "Maximum active + draft products per covered store."
                  : "Store-level plans define independent SKU limits."}
              </p>
            </div>

            {/* Transaction Fee */}
            <div className="p-4 space-y-1.5">
              <div className="text-xs font-medium text-muted-foreground">
                Platform Transaction Fee
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-semibold tracking-tight font-mono tabular-nums text-foreground">
                  {orgPlan
                    ? formatBasisPointsPercent(orgPlan.transactionFeeBasisPoints)
                    : "Plan-based"}
                </span>
                {orgPlan && (
                  <span className="text-xs text-muted-foreground font-mono">
                    ({orgPlan.transactionFeeBasisPoints} bps)
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground m-0">
                {orgPlan
                  ? "Higher tiers reduce per-order platform fees automatically."
                  : "Fee rate determined by each store's assigned plan."}
              </p>
            </div>
          </div>

          {/* Expandable Org Capability Matrix */}
          {showFeatureMatrix && (
            <div className="px-5 py-4 border-t border-border/60 bg-muted/15">
              <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground m-0">
                  Subscription Capability Matrix ({orgPlan?.name ?? "No Org Tier Active"})
                </h3>
                <Link
                  href={billingHref}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Compare Tiers &amp; Upgrade &rarr;
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {featureMatrix.map((feat) => (
                  <div
                    key={feat.key}
                    className={`rounded-lg border p-3 text-xs ${
                      feat.included
                        ? "border-emerald-500/25 bg-emerald-500/[0.04]"
                        : "border-border/70 bg-background/60 opacity-85"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground truncate">
                        {feat.label}
                      </span>
                      {feat.included ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground m-0 mt-1 line-clamp-2">
                      {feat.description}
                    </p>
                    {!feat.included && (
                      <div className="mt-1.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                        Included in {feat.requiredTierLabel}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
