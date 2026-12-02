"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EmptyState, Spinner } from "@calcart/ui";
import type {
  AnalyticsQueryDto,
  CustomerAnalyticsDto,
  ListOrdersResultDto,
  OrderAnalyticsDto,
  ProductAnalyticsDto,
  SalesOverviewDto,
} from "@calcart/orders";
import type { MerchantRazorpayConfigDTO } from "@calcart/payments";
import { MerchantShell } from "../../src/components/merchant/MerchantShell";
import {
  MerchantOverviewDashboard,
  type OverviewOperationalCounts,
} from "../../src/components/merchant/overview/merchant-overview-dashboard";
import { useAuth } from "../../src/context/auth-context";
import { useStore } from "../../src/context/store-context";
import { apiClient } from "../../src/lib/api-client";

const INITIAL_OPS_COUNTS: OverviewOperationalCounts = {
  productCount: null,
  discountCount: null,
  pendingReturnsCount: null,
  pendingReviewsCount: null,
  publishedReviewsCount: null,
  recentOrders: [],
  gatewayConfig: null,
};

function buildAnalyticsQueryString(q: AnalyticsQueryDto): string {
  const qs = new URLSearchParams();
  if (q.period) qs.set("period", q.period);
  if (q.startDate) qs.set("startDate", q.startDate);
  if (q.endDate) qs.set("endDate", q.endDate);
  return qs.toString();
}

export default function MerchantDashboardPage() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading, logout } = useAuth();
  const {
    activeStore,
    stores,
    isLoading: isStoreLoading,
    hasLoaded,
    error: storeError,
    selectStore,
  } = useStore();

  useEffect(() => {
    if (isAuthLoading || isStoreLoading || !hasLoaded) {
      return;
    }
    if (!user) {
      router.push("/merchant/login");
      return;
    }
    if (stores.length === 0 && !storeError) {
      router.push("/merchant/onboarding");
    }
  }, [
    isAuthLoading,
    user,
    isStoreLoading,
    hasLoaded,
    stores.length,
    storeError,
    router,
  ]);

  const [query, setQuery] = useState<AnalyticsQueryDto>({ period: "30d" });
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [salesOverview, setSalesOverview] = useState<SalesOverviewDto | null>(null);
  const [orderAnalytics, setOrderAnalytics] = useState<OrderAnalyticsDto | null>(null);
  const [productAnalytics, setProductAnalytics] =
    useState<ProductAnalyticsDto | null>(null);
  const [customerAnalytics, setCustomerAnalytics] =
    useState<CustomerAnalyticsDto | null>(null);
  const [operationalCounts, setOperationalCounts] =
    useState<OverviewOperationalCounts>(INITIAL_OPS_COUNTS);

  const [isAnalyticsLoading, setIsAnalyticsLoading] = useState<boolean>(false);
  const [isOpsLoading, setIsOpsLoading] = useState<boolean>(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  const storeId = activeStore?.id ?? null;

  // Reset store-scoped snapshots when switching active stores to prevent cross-tenant flash
  useEffect(() => {
    setSalesOverview(null);
    setOrderAnalytics(null);
    setProductAnalytics(null);
    setCustomerAnalytics(null);
    setOperationalCounts(INITIAL_OPS_COUNTS);
    setAnalyticsError(null);
  }, [storeId]);

  // Load period-scoped analytics charts and KPIs
  useEffect(() => {
    if (!storeId) {
      return;
    }

    let isMounted = true;
    const activeStoreId = storeId;
    const qs = buildAnalyticsQueryString(query);

    setIsAnalyticsLoading(true);
    setAnalyticsError(null);

    async function loadAnalytics() {
      const [overviewRes, ordersRes, productsRes, customersRes] =
        await Promise.allSettled([
          apiClient.get<SalesOverviewDto>(
            `/api/v1/stores/${encodeURIComponent(activeStoreId)}/analytics/overview?${qs}`,
            { storeId: activeStoreId },
          ),
          apiClient.get<OrderAnalyticsDto>(
            `/api/v1/stores/${encodeURIComponent(activeStoreId)}/analytics/orders?${qs}`,
            { storeId: activeStoreId },
          ),
          apiClient.get<ProductAnalyticsDto>(
            `/api/v1/stores/${encodeURIComponent(activeStoreId)}/analytics/products?${qs}`,
            { storeId: activeStoreId },
          ),
          apiClient.get<CustomerAnalyticsDto>(
            `/api/v1/stores/${encodeURIComponent(activeStoreId)}/analytics/customers?${qs}`,
            { storeId: activeStoreId },
          ),
        ]);

      if (!isMounted) return;

      const overviewVal =
        overviewRes.status === "fulfilled" ? overviewRes.value : null;
      const ordersVal = ordersRes.status === "fulfilled" ? ordersRes.value : null;
      const productsVal =
        productsRes.status === "fulfilled" ? productsRes.value : null;
      const customersVal =
        customersRes.status === "fulfilled" ? customersRes.value : null;

      setSalesOverview(overviewVal);
      setOrderAnalytics(ordersVal);
      setProductAnalytics(productsVal);
      setCustomerAnalytics(customersVal);

      if (!overviewVal && !ordersVal && !productsVal && !customersVal) {
        setAnalyticsError(
          "Unable to load analytics metrics for this store right now.",
        );
      }

      setIsAnalyticsLoading(false);
    }

    loadAnalytics().catch(() => {
      if (!isMounted) return;
      setAnalyticsError("Unable to load analytics metrics for this store.");
      setIsAnalyticsLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [storeId, query, refreshNonce]);

  // Load live operational counts, recent orders, and payment gateway configuration
  useEffect(() => {
    if (!storeId) {
      return;
    }

    let isMounted = true;
    const activeStoreId = storeId;
    setIsOpsLoading(true);

    async function loadOperationalData() {
      const [
        productsRes,
        discountsRes,
        ordersRes,
        returnsRes,
        reviewsRes,
        gatewayRes,
      ] = await Promise.allSettled([
        apiClient.get<{ total?: number; items: unknown[] }>(
          `/api/v1/stores/${encodeURIComponent(activeStoreId)}/products?limit=1`,
          { storeId: activeStoreId },
        ),
        apiClient.get<{ total?: number; items: unknown[] }>(
          `/api/v1/stores/${encodeURIComponent(activeStoreId)}/discounts?limit=1`,
          { storeId: activeStoreId },
        ),
        apiClient.get<ListOrdersResultDto>(
          `/api/v1/stores/${encodeURIComponent(activeStoreId)}/orders?limit=6`,
          { storeId: activeStoreId },
        ),
        apiClient.get<{ returns?: unknown[]; total?: number }>(
          `/api/v1/stores/${encodeURIComponent(activeStoreId)}/returns?limit=1&status=REQUESTED`,
          { storeId: activeStoreId },
        ),
        apiClient.get<{
          stats?: { total?: number; pending?: number; published?: number };
        }>(
          `/api/v1/stores/${encodeURIComponent(activeStoreId)}/reviews?limit=1`,
          { storeId: activeStoreId },
        ),
        apiClient.get<MerchantRazorpayConfigDTO>(
          `/api/v1/stores/${encodeURIComponent(activeStoreId)}/payments/gateways/razorpay`,
          { storeId: activeStoreId },
        ),
      ]);

      if (!isMounted) return;

      setOperationalCounts({
        productCount:
          productsRes.status === "fulfilled"
            ? (productsRes.value.total ?? productsRes.value.items?.length ?? 0)
            : null,
        discountCount:
          discountsRes.status === "fulfilled"
            ? (discountsRes.value.total ?? discountsRes.value.items?.length ?? 0)
            : null,
        recentOrders:
          ordersRes.status === "fulfilled" ? ordersRes.value.items ?? [] : [],
        pendingReturnsCount:
          returnsRes.status === "fulfilled"
            ? (returnsRes.value.total ?? returnsRes.value.returns?.length ?? 0)
            : null,
        pendingReviewsCount:
          reviewsRes.status === "fulfilled"
            ? (reviewsRes.value.stats?.pending ?? 0)
            : null,
        publishedReviewsCount:
          reviewsRes.status === "fulfilled"
            ? (reviewsRes.value.stats?.published ?? 0)
            : null,
        gatewayConfig:
          gatewayRes.status === "fulfilled"
            ? {
                status: gatewayRes.value.status,
                isEnabled: gatewayRes.value.isEnabled,
                isConfigured: gatewayRes.value.isConfigured,
                keyId: gatewayRes.value.keyId ?? null,
              }
            : null,
      });
      setIsOpsLoading(false);
    }

    loadOperationalData().catch(() => {
      if (!isMounted) return;
      setIsOpsLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [storeId, refreshNonce]);

  const handleRangeChange = useCallback((nextQuery: AnalyticsQueryDto) => {
    setQuery(nextQuery);
  }, []);

  const handleRefresh = useCallback(() => {
    setRefreshNonce((prev) => prev + 1);
  }, []);

  const isLoading = isAuthLoading || isStoreLoading;

  return (
    <MerchantShell
      activePath="/merchant"
      currentStore={activeStore}
      stores={stores}
      onSelectStore={selectStore}
      userName={user?.name || "Merchant User"}
      userEmail={user?.email}
      userRole={activeStore?.role}
      onLogout={logout}
      title="Overview"
    >
      {isLoading ? (
        <div className="flex justify-center items-center py-24">
          <Spinner size="lg" label="Loading merchant console..." />
        </div>
      ) : !activeStore ? (
        <div className="max-w-xl mx-auto py-16 text-center">
          <EmptyState
            title="No Active Store Selected"
            description="Select a store from the top switcher or create a new merchant store to manage commerce operations."
            action={
              <Link href="/merchant/stores/new" className="btn btn-primary btn-md">
                + Create Store
              </Link>
            }
          />
        </div>
      ) : (
        <MerchantOverviewDashboard
          store={activeStore}
          query={query}
          onRangeChange={handleRangeChange}
          onRefresh={handleRefresh}
          salesOverview={salesOverview}
          orderAnalytics={orderAnalytics}
          productAnalytics={productAnalytics}
          customerAnalytics={customerAnalytics}
          operationalCounts={operationalCounts}
          isAnalyticsLoading={isAnalyticsLoading}
          isOpsLoading={isOpsLoading}
          analyticsError={analyticsError}
        />
      )}
    </MerchantShell>
  );
}
