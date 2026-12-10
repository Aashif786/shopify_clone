"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Select,
} from "@calcart/ui";
import type {
  PlatformInvoiceDTO,
  PlatformPlanDTO,
  PlatformSubscriptionDTO,
  StoreEntitlementResult,
} from "@calcart/subscriptions";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Rocket,
  ShieldAlert,
  Store,
} from "lucide-react";
import { MerchantShell } from "../../../src/components/merchant/MerchantShell";
import { useAuth } from "../../../src/context/auth-context";
import { useStore } from "../../../src/context/store-context";
import { ApiClientError, apiClient } from "../../../src/lib/api-client";
import { buildStorefrontPath } from "../../../src/lib/storefront-urls";

interface BillingStoreItem {
  id: string;
  name: string;
  slug: string;
  status: string;
  entitlement: StoreEntitlementResult;
}

interface BillingStateResponse {
  organizationId: string | null;
  organizationName: string | null;
  plans: PlatformPlanDTO[];
  organizationSubscription: PlatformSubscriptionDTO | null;
  organizationPlan: PlatformPlanDTO | null;
  activeOrgCoveredStores: number;
  maxStores: number;
  storeSubscriptions: PlatformSubscriptionDTO[];
  entitlementReason?: string | null;
  stores: BillingStoreItem[];
  invoices: PlatformInvoiceDTO[];
  capabilities: {
    demoPaymentEnabled: boolean;
    razorpayConfigured: boolean;
    isProtectedEnvironment: boolean;
  };
}

interface CreateCheckoutResponse {
  transaction: {
    id: string;
    provider: "RAZORPAY" | "DEMO";
    status: string;
    failureReason?: string | null;
  };
  subscription: PlatformSubscriptionDTO | null;
  invoice: PlatformInvoiceDTO | null;
  requiresClientCheckout: boolean;
  razorpay?: {
    keyId: string;
    orderId: string;
    amountCents: number;
    currency: string;
    name: string;
    description: string;
    prefillEmail?: string | null;
  };
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function formatMoney(cents: number, currency = "INR"): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency.toUpperCase(),
      maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
    }).format(cents / 100);
  } catch {
    return `${currency.toUpperCase()} ${(cents / 100).toFixed(2)}`;
  }
}

function formatDateLabel(val: string | Date | null | undefined): string {
  if (!val) return "—";
  const d = typeof val === "string" ? new Date(val) : val;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), {
        once: true,
      });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const FEATURE_LABELS: Record<string, string> = {
  storefront: "Hosted Storefront & Checkout",
  razorpay_checkout: "Razorpay Order Payments",
  basic_analytics: "Core Analytics",
  custom_domains: "Custom Domains & SSL",
  staff_roles: "Multi-Staff Roles & Invites",
  advanced_analytics: "Advanced Revenue Analytics",
  priority_support: "Priority Platform Support",
  dedicated_account: "Dedicated Account Desk",
};

function MerchantBillingContent() {
  const searchParams = useSearchParams();
  const initialStoreParam = searchParams.get("storeId") || "";

  const { user, logout } = useAuth();
  const { activeStore, stores, selectStore, refreshStores } = useStore();

  const [billing, setBilling] = useState<BillingStateResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [postCheckoutInfo, setPostCheckoutInfo] = useState<{
    planName: string;
    storeId: string | null;
    invoiceNumber: string | null;
  } | null>(null);

  const [planScope, setPlanScope] = useState<"ORGANIZATION" | "STORE">("ORGANIZATION");
  const [interval, setInterval] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [demoScenario, setDemoScenario] = useState<"SUCCESS" | "FAIL" | "CANCEL">("SUCCESS");
  const [selectedStoreId, setSelectedStoreId] = useState<string>(initialStoreParam);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const loadBilling = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const query = activeStore?.id
        ? `?storeId=${encodeURIComponent(activeStore.id)}`
        : "";
      const data = await apiClient.get<BillingStateResponse>(
        `/api/v1/billing/subscriptions${query}`,
      );
      setBilling(data);
      if (!selectedStoreId && data.stores.length > 0) {
        setSelectedStoreId(
          initialStoreParam || activeStore?.id || data.stores[0]!.id,
        );
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load subscription and billing state.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeStore?.id, initialStoreParam, selectedStoreId]);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  const scopedPlans = useMemo(() => {
    if (!billing) return [];
    return billing.plans.filter((p) => p.billingScope === planScope);
  }, [billing, planScope]);

  const handleCheckout = async (
    plan: PlatformPlanDTO,
    provider: "RAZORPAY" | "DEMO",
  ) => {
    if (!billing?.organizationId) {
      setError("Create a store first before subscribing to a plan.");
      return;
    }
    const targetStoreId =
      plan.billingScope === "STORE"
        ? selectedStoreId || activeStore?.id || billing.stores[0]?.id || null
        : null;

    if (plan.billingScope === "STORE" && !targetStoreId) {
      setError("Select a store to attach this store-level subscription to.");
      return;
    }

    const actionKey = `checkout:${plan.id}:${provider}`;
    setBusyKey(actionKey);
    setError(null);
    setNotice(null);

    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? `sub_${crypto.randomUUID()}`
          : `sub_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

      const res = await apiClient.post<CreateCheckoutResponse>(
        "/api/v1/billing/checkout",
        {
          organizationId: billing.organizationId,
          planId: plan.id,
          billingInterval: interval,
          storeId: targetStoreId,
          provider,
          demoScenario: provider === "DEMO" ? demoScenario : undefined,
          idempotencyKey,
          buyerEmail: user?.email ?? undefined,
          buyerName: billing.organizationName ?? user?.name ?? undefined,
        },
      );

      if (!res.requiresClientCheckout) {
        if (
          res.transaction.status === "FAILED" ||
          res.transaction.status === "CANCELLED" ||
          !res.subscription
        ) {
          setError(
            res.transaction.failureReason ||
              `Demo billing ${res.transaction.status.toLowerCase()} — payment was not captured and no subscription was activated.`,
          );
          await loadBilling();
          setBusyKey(null);
          return;
        }
        setNotice(
          `${plan.name} activated${res.invoice ? ` — Invoice ${res.invoice.invoiceNumber} issued` : ""}.`,
        );
        setPostCheckoutInfo({
          planName: plan.name,
          storeId: targetStoreId ?? activeStore?.id ?? null,
          invoiceNumber: res.invoice?.invoiceNumber ?? null,
        });
        await loadBilling();
        await refreshStores(targetStoreId ?? activeStore?.id);
        setBusyKey(null);
        return;
      }

      if (!res.razorpay) {
        throw new Error("Razorpay order details missing from server response.");
      }

      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        throw new Error(
          "Could not load Razorpay Checkout SDK in your browser. Please disable script blockers and retry.",
        );
      }

      const rzp = new window.Razorpay({
        key: res.razorpay.keyId,
        amount: res.razorpay.amountCents,
        currency: res.razorpay.currency,
        name: res.razorpay.name,
        description: res.razorpay.description,
        order_id: res.razorpay.orderId,
        prefill: {
          name: user?.name || undefined,
          email: res.razorpay.prefillEmail || user?.email || undefined,
        },
        handler: async (paymentResponse: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verified = await apiClient.post<{
              invoice?: PlatformInvoiceDTO | null;
            }>("/api/v1/billing/checkout/verify", {
              organizationId: billing.organizationId,
              transactionId: res.transaction.id,
              providerOrderId: paymentResponse.razorpay_order_id,
              providerPaymentId: paymentResponse.razorpay_payment_id,
              providerSignature: paymentResponse.razorpay_signature,
            });
            setNotice(
              `${plan.name} payment verified and subscription activated${verified.invoice ? ` (${verified.invoice.invoiceNumber})` : ""}.`,
            );
            setPostCheckoutInfo({
              planName: plan.name,
              storeId: targetStoreId ?? activeStore?.id ?? null,
              invoiceNumber: verified.invoice?.invoiceNumber ?? null,
            });
            await loadBilling();
            await refreshStores(targetStoreId ?? activeStore?.id);
          } catch (verifyErr) {
            setError(
              verifyErr instanceof ApiClientError
                ? verifyErr.message
                : "Payment signature verification failed.",
            );
          } finally {
            setBusyKey(null);
          }
        },
        modal: {
          ondismiss: () => {
            setBusyKey(null);
          },
        },
      });
      rzp.open();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Failed to initiate subscription checkout.",
      );
      setBusyKey(null);
    }
  };

  const handleDeployStore = async (storeId: string, storeName: string) => {
    setBusyKey(`deploy:${storeId}`);
    setError(null);
    setNotice(null);
    try {
      await apiClient.post(`/api/v1/stores/${storeId}/deploy`);
      setNotice(`Store "${storeName}" is now ACTIVE and publicly accessible.`);
      await Promise.all([loadBilling(), refreshStores(storeId)]);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Store deployment blocked. Activate an eligible subscription plan first.",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleCancelToggle = async (sub: PlatformSubscriptionDTO) => {
    const endpoint = sub.cancelAtPeriodEnd ? "reactivate" : "cancel";
    setBusyKey(`sub:${sub.id}`);
    setError(null);
    setNotice(null);
    try {
      await apiClient.post(`/api/v1/billing/subscriptions/${sub.id}/${endpoint}`, {
        organizationId: sub.organizationId,
      });
      setNotice(
        sub.cancelAtPeriodEnd
          ? `${sub.planName} renewal has been reactivated.`
          : `${sub.planName} will cancel cleanly at period end (${formatDateLabel(sub.currentPeriodEnd)}).`,
      );
      await loadBilling();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to update subscription renewal status.",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const allSubscriptions: PlatformSubscriptionDTO[] = useMemo(() => {
    if (!billing) return [];
    const list: PlatformSubscriptionDTO[] = [];
    if (billing.organizationSubscription) {
      list.push(billing.organizationSubscription);
    }
    list.push(...billing.storeSubscriptions);
    return list;
  }, [billing]);

  return (
    <MerchantShell
      activePath="/merchant/billing"
      currentStore={activeStore}
      stores={stores}
      onSelectStore={selectStore}
      userName={user?.name || "Merchant"}
      userEmail={user?.email}
      userRole={activeStore?.role}
      onLogout={logout}
      title="Billing, Plans & Store Deployment"
      subtitle="Manage organization and single-store subscriptions, download invoices, and deploy stores live"
    >
      <div className="space-y-6">
        {error && (
          <Alert variant="danger" title="Billing Action Required">
            {error}
          </Alert>
        )}

        {notice && (
          <Alert variant="success" title="Billing Updated">
            {notice}
          </Alert>
        )}

        {postCheckoutInfo && (
          <Card className="border-emerald-500/40 bg-emerald-500/[0.06] shadow-xs">
            <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Rocket className="w-4 h-4" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-foreground m-0">
                    {postCheckoutInfo.planName} is live — configure &amp; publish in Store Manager
                  </p>
                  <p className="text-xs text-muted-foreground m-0">
                    Review your pre-launch checklist, configure payments, shipping, tax, domains, and publish or unpublish storefronts from your command center.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href={`/merchant/stores?from=billing&plan=${encodeURIComponent(postCheckoutInfo.planName)}${
                    postCheckoutInfo.storeId
                      ? `&storeId=${encodeURIComponent(postCheckoutInfo.storeId)}`
                      : ""
                  }`}
                  className="btn btn-primary btn-sm h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 active:scale-[0.98]"
                >
                  <span>Open Store Manager</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </CardContent>
          </Card>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((k) => (
              <div
                key={k}
                className="h-44 rounded-xl border border-border/60 bg-muted/30 animate-pulse"
              />
            ))}
          </div>
        ) : !billing?.organizationId ? (
          <Card className="rounded-xl border border-border/60 bg-card shadow-xs">
            <CardContent className="p-8 text-center space-y-3">
              <Building2 className="w-8 h-8 mx-auto text-muted-foreground" />
              <h3 className="text-base font-semibold text-foreground">
                No Organization Provisioned Yet
              </h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Create your first store in Draft mode before selecting an Organization or Store plan.
              </p>
              <Link
                href="/merchant/stores/new"
                className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
              >
                <span>Create First Store</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* 1. Organization Entitlement & Store Deployment Readiness */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <Card className="lg:col-span-5 rounded-xl border border-border/60 bg-card shadow-xs">
                <CardHeader className="pb-3 border-b border-border/50">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-primary" />
                        <span>{billing.organizationName || "Organization"} Plan</span>
                      </CardTitle>
                      <CardDescription className="text-xs mt-0.5">
                        Multi-store entitlement &amp; billing quota
                      </CardDescription>
                    </div>
                    {billing.organizationSubscription ? (
                      <Badge
                        variant={
                          billing.organizationSubscription.status === "ACTIVE"
                            ? "success"
                            : billing.organizationSubscription.status === "PAST_DUE"
                              ? "warning"
                              : "neutral"
                        }
                        size="sm"
                      >
                        {billing.organizationSubscription.status}
                      </Badge>
                    ) : (
                      <Badge variant="neutral" size="sm">
                        NO ORG PLAN
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  {billing.organizationSubscription && billing.organizationPlan ? (
                    <div className="space-y-3">
                      <div className="flex items-baseline justify-between">
                        <div>
                          <div className="text-lg font-semibold tracking-tight text-foreground">
                            {billing.organizationPlan.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {billing.organizationSubscription.isDemo
                              ? "Demo Billing Mode"
                              : billing.organizationSubscription.source === "LEGACY_MIGRATION"
                                ? "Legacy Migration Grace Window"
                                : `Renews / ends ${formatDateLabel(billing.organizationSubscription.currentPeriodEnd)}`}
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="text-sm font-semibold text-foreground">
                            {billing.activeOrgCoveredStores} / {billing.maxStores}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            Active Org Stores
                          </div>
                        </div>
                      </div>

                      <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-primary transition-all duration-300"
                          style={{
                            width: `${Math.min(
                              100,
                              billing.maxStores > 0
                                ? Math.round(
                                    (billing.activeOrgCoveredStores / billing.maxStores) * 100,
                                  )
                                : 0,
                            )}%`,
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                        <span>
                          Up to{" "}
                          <strong className="text-foreground">
                            {billing.organizationPlan.maxProductsPerStore.toLocaleString()}
                          </strong>{" "}
                          products / store
                        </span>
                        {billing.organizationSubscription.cancelAtPeriodEnd && (
                          <span className="text-amber-600 dark:text-amber-400 font-medium">
                            Cancels at period end
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground space-y-1.5">
                      <p className="font-medium text-foreground m-0">
                        No active organization-wide plan
                      </p>
                      <p className="m-0">
                        Subscribe to an Organization Plan below to cover multiple stores, or purchase a Single Store Plan for an individual storefront.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Store Deployment Readiness Matrix */}
              <Card className="lg:col-span-7 rounded-xl border border-border/60 bg-card shadow-xs">
                <CardHeader className="pb-3 border-b border-border/50">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Rocket className="w-4 h-4 text-primary" />
                    <span>Store Deployment Gate</span>
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Draft and suspended stores become publicly live only when entitled and deployed.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-4 space-y-2.5">
                  {billing.stores.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No stores in this organization.</p>
                  ) : (
                    billing.stores.map((s) => {
                      const canDeploy = s.entitlement.canDeploy;
                      const isLive = s.status === "ACTIVE" && s.entitlement.isEntitled;
                      return (
                        <div
                          key={s.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg border border-border/60 bg-muted/15"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Store className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                              <span className="text-sm font-semibold text-foreground truncate">
                                {s.name}
                              </span>
                              <Badge
                                variant={
                                  s.status === "ACTIVE"
                                    ? "success"
                                    : s.status === "SUSPENDED"
                                      ? "warning"
                                      : "neutral"
                                }
                                size="sm"
                              >
                                {s.status}
                              </Badge>
                              {s.entitlement.isDemo && (
                                <Badge variant="warning" size="sm">
                                  DEMO
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground m-0">
                              {s.entitlement.plan
                                ? `Covered by ${s.entitlement.plan.name} (${s.entitlement.source.replace(/_/g, " ")}) — ${s.entitlement.maxProductsPerStore.toLocaleString()} products max`
                                : "No active plan entitlement — subscribe before deploying"}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            <Link
                              href={`/merchant/stores?storeId=${encodeURIComponent(s.id)}`}
                              className="btn btn-outline btn-sm h-8 px-2.5 text-xs font-medium inline-flex items-center gap-1"
                            >
                              <span>Configure</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                            {isLive ? (
                              <Link
                                href={buildStorefrontPath(s.slug)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-outline btn-sm h-8 text-xs font-medium inline-flex items-center gap-1"
                              >
                                <span>Open Storefront</span>
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                            ) : canDeploy ? (
                              <Button
                                size="sm"
                                variant="primary"
                                loading={busyKey === `deploy:${s.id}`}
                                disabled={busyKey !== null}
                                onClick={() => void handleDeployStore(s.id, s.name)}
                                className="h-8 text-xs font-semibold active:scale-[0.98] transition-transform"
                              >
                                Deploy Store Live
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setPlanScope("STORE");
                                  setSelectedStoreId(s.id);
                                }}
                                className="h-8 text-xs font-medium"
                              >
                                Select Plan for Store
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </div>

            {/* 2. Plan Catalog (Organization vs Store Scope) */}
            <Card className="rounded-xl border border-border/60 bg-card shadow-xs">
              <CardHeader className="pb-4 border-b border-border/50">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <Layers className="w-4 h-4 text-primary" />
                      <span>Choose Subscription Plan</span>
                    </CardTitle>
                    <CardDescription className="text-xs mt-0.5">
                      Organization plans scale across multiple stores; Single Store plans unlock an individual store independently.
                    </CardDescription>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                      <button
                        type="button"
                        onClick={() => setPlanScope("ORGANIZATION")}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          planScope === "ORGANIZATION"
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Organization Plans
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlanScope("STORE")}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          planScope === "STORE"
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Single Store Plans
                      </button>
                    </div>

                    <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                      <button
                        type="button"
                        onClick={() => setInterval("MONTHLY")}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          interval === "MONTHLY"
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Monthly
                      </button>
                      <button
                        type="button"
                        onClick={() => setInterval("YEARLY")}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          interval === "YEARLY"
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Yearly
                      </button>
                    </div>
                  </div>
                </div>

                {planScope === "STORE" && billing.stores.length > 0 && (
                  <div className="mt-4 max-w-sm">
                    <label
                      htmlFor="target-store-select"
                      className="block text-xs font-medium text-foreground mb-1.5"
                    >
                      Target Store for Single-Store Plan
                    </label>
                    <Select
                      id="target-store-select"
                      value={selectedStoreId}
                      onChange={(e) => setSelectedStoreId(e.target.value)}
                      options={billing.stores.map((s) => ({
                        value: s.id,
                        label: `${s.name} (${s.status})`,
                      }))}
                      className="h-9 text-xs"
                    />
                  </div>
                )}
              </CardHeader>

              <CardContent className="pt-5">
                {billing.capabilities.demoPaymentEnabled && (
                  <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-200">
                    <div className="flex items-center gap-2 min-w-0">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>
                        Local Demo Billing is enabled (`DEMO_PAYMENT_ENABLED=true`). Demo subscriptions cannot grant live deployment in staging or production.
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-medium">Demo Outcome:</span>
                      {(["SUCCESS", "FAIL", "CANCEL"] as const).map((scenario) => (
                        <button
                          key={scenario}
                          type="button"
                          onClick={() => setDemoScenario(scenario)}
                          className={`px-2 py-0.5 rounded border text-[11px] font-semibold transition-colors cursor-pointer ${
                            demoScenario === scenario
                              ? "border-amber-600 bg-amber-600 text-white"
                              : "border-amber-500/40 bg-background/70 text-amber-900 dark:text-amber-100 hover:bg-amber-500/20"
                          }`}
                        >
                          {scenario === "SUCCESS"
                            ? "Success"
                            : scenario === "FAIL"
                              ? "Fail"
                              : "Cancel"}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {scopedPlans.map((plan) => {
                    const priceCents =
                      interval === "YEARLY"
                        ? plan.annualPriceCents ?? plan.monthlyPriceCents * 12
                        : plan.monthlyPriceCents;
                    const isCurrentOrgPlan =
                      planScope === "ORGANIZATION" &&
                      billing.organizationSubscription?.planId === plan.id &&
                      billing.organizationSubscription?.status === "ACTIVE";

                    return (
                      <div
                        key={plan.id}
                        className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                          isCurrentOrgPlan
                            ? "border-primary bg-primary/[0.03]"
                            : "border-border/70 bg-card hover:border-border"
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-base font-semibold text-foreground">
                                {plan.name}
                              </h3>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {plan.description}
                              </p>
                            </div>
                            {isCurrentOrgPlan && (
                              <Badge variant="success" size="sm">
                                Current
                              </Badge>
                            )}
                          </div>

                          <div className="pt-1">
                            <span className="text-2xl font-bold tracking-tight text-foreground font-mono">
                              {formatMoney(priceCents, plan.currency)}
                            </span>
                            <span className="text-xs text-muted-foreground ml-1">
                              /{interval === "YEARLY" ? "year" : "month"}
                            </span>
                          </div>

                          <ul className="space-y-1.5 text-xs text-muted-foreground border-t border-border/50 pt-3">
                            <li className="flex items-center gap-2 text-foreground">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>
                                {plan.billingScope === "STORE"
                                  ? "Covers 1 dedicated store"
                                  : `Up to ${plan.maxStores} active store${plan.maxStores === 1 ? "" : "s"}`}
                              </span>
                            </li>
                            <li className="flex items-center gap-2 text-foreground">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>
                                Up to {plan.maxProductsPerStore.toLocaleString()} products per store
                              </span>
                            </li>
                            <li className="flex items-center gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>
                                Platform fee: {(plan.transactionFeeBasisPoints / 100).toFixed(2)}%
                              </span>
                            </li>
                            {plan.features.map((feat) => (
                              <li key={feat} className="flex items-center gap-2">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>{FEATURE_LABELS[feat] || feat.replace(/_/g, " ")}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="space-y-2 pt-2">
                          <Button
                            variant="primary"
                            size="sm"
                            loading={busyKey === `checkout:${plan.id}:RAZORPAY`}
                            disabled={
                              busyKey !== null || !billing.capabilities.razorpayConfigured
                            }
                            onClick={() => void handleCheckout(plan, "RAZORPAY")}
                            className="w-full h-9 text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>
                              {billing.capabilities.razorpayConfigured
                                ? "Subscribe with Razorpay"
                                : "Razorpay Unavailable"}
                            </span>
                          </Button>

                          {billing.capabilities.demoPaymentEnabled && (
                            <Button
                              variant="outline"
                              size="sm"
                              loading={busyKey === `checkout:${plan.id}:DEMO`}
                              disabled={busyKey !== null}
                              onClick={() => void handleCheckout(plan, "DEMO")}
                              className="w-full h-8 text-xs font-medium active:scale-[0.98] transition-transform"
                            >
                              Demo Billing Checkout
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* 3. Active Subscriptions & Billing Invoices */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <Card className="rounded-xl border border-border/60 bg-card shadow-xs">
                <CardHeader className="pb-3 border-b border-border/50">
                  <CardTitle className="text-sm font-semibold">
                    Subscription Records
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Manage renewal state across organization and store-level plans
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-4 space-y-2.5">
                  {allSubscriptions.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No subscriptions created for this organization yet.
                    </p>
                  ) : (
                    allSubscriptions.map((sub) => {
                      const targetStore = sub.storeId
                        ? billing.stores.find((s) => s.id === sub.storeId)
                        : null;
                      return (
                        <div
                          key={sub.id}
                          className="p-3 rounded-lg border border-border/60 flex items-center justify-between gap-3 flex-wrap"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-foreground">
                                {sub.planName}
                              </span>
                              <Badge variant="neutral" size="sm">
                                {sub.scope}
                              </Badge>
                              <Badge
                                variant={sub.status === "ACTIVE" ? "success" : "warning"}
                                size="sm"
                              >
                                {sub.status}
                              </Badge>
                              {sub.isDemo && (
                                <Badge variant="warning" size="sm">
                                  DEMO
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground m-0">
                              {targetStore ? `Store: ${targetStore.name} • ` : ""}
                              Period: {formatDateLabel(sub.currentPeriodStart)} &ndash;{" "}
                              {formatDateLabel(sub.currentPeriodEnd)}
                              {sub.cancelAtPeriodEnd ? " (Cancelling at period end)" : ""}
                            </p>
                          </div>
                          {(sub.status === "ACTIVE" || sub.status === "TRIAL") && (
                            <Button
                              size="sm"
                              variant="outline"
                              loading={busyKey === `sub:${sub.id}`}
                              disabled={busyKey !== null}
                              onClick={() => void handleCancelToggle(sub)}
                              className="h-8 text-xs font-medium"
                            >
                              {sub.cancelAtPeriodEnd ? "Resume Renewal" : "Cancel Renewal"}
                            </Button>
                          )}
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-xl border border-border/60 bg-card shadow-xs">
                <CardHeader className="pb-3 border-b border-border/50">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" />
                    <span>Platform Billing Invoices</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Immutable billing statements with PDF download
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-4 space-y-2.5">
                  {billing.invoices.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No subscription invoices have been issued yet.
                    </p>
                  ) : (
                    billing.invoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="p-3 rounded-lg border border-border/60 flex items-center justify-between gap-3 flex-wrap"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <code className="text-xs font-mono font-semibold text-foreground">
                              {inv.invoiceNumber}
                            </code>
                            <Badge variant={inv.isDemo ? "warning" : "success"} size="sm">
                              {inv.isDemo ? "DEMO INVOICE" : inv.status}
                            </Badge>
                          </div>
                          <p className="text-[11px] text-muted-foreground m-0 truncate">
                            {inv.description} &bull; {formatDateLabel(inv.issuedAt)} &bull;{" "}
                            <strong className="text-foreground">
                              {formatMoney(inv.grandTotal, inv.currency)}
                            </strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={`/api/v1/billing/invoices/${encodeURIComponent(inv.id)}?format=html&organizationId=${encodeURIComponent(inv.organizationId)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-outline btn-sm h-7 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <span>View</span>
                          </a>
                          <a
                            href={`/api/v1/billing/invoices/${encodeURIComponent(inv.id)}?format=pdf&organizationId=${encodeURIComponent(inv.organizationId)}`}
                            className="btn btn-outline btn-sm h-7 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" />
                            <span>PDF</span>
                          </a>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </MerchantShell>
  );
}

export default function MerchantBillingPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-xs text-muted-foreground">
          Loading billing workspace...
        </div>
      }
    >
      <MerchantBillingContent />
    </Suspense>
  );
}
