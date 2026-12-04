"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import type {
  AnalyticsQueryDto,
  CustomerAnalyticsDto,
  OrderAnalyticsDto,
  OrderDTO,
  ProductAnalyticsDto,
  SalesOverviewDto,
} from "@calcart/orders";
import { hasRoleAtLeast } from "@calcart/tenant";
import { Alert, Badge, Button } from "@calcart/ui";
import {
  buildStorefrontDisplayPath,
  buildStorefrontPath,
} from "../../../lib/storefront-urls";
import {
  Activity,
  ArrowUpRight,
  Boxes,
  CreditCard,
  DollarSign,
  ExternalLink,
  Globe,
  LayoutTemplate,
  MessageSquare,
  Minus,
  Package,
  Palette,
  Percent,
  PieChart,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { Page, PageHeader } from "../ui";
import { DateRangeSelector } from "../analytics/date-range-selector";
import { SalesTrendChart } from "../analytics/sales-trend-chart";
import { LowStockTable } from "../analytics/low-stock-table";
import {
  DonutChartCard,
  type DonutChartView,
  type DonutSegment,
} from "../analytics/donut-chart-card";
import { ProductRevenueBarChart } from "../analytics/product-revenue-bar-chart";
import {
  formatOrderDate,
  formatOrderPrice,
  getOrderPaymentBadgeConfig,
  getOrderRecipientName,
  getOrderStatusBadgeConfig,
} from "../../../lib/merchant-order-helpers";

export interface OverviewStoreInfo {
  id: string;
  name: string;
  slug: string;
  currency: string;
  status?: string;
  role?: "owner" | "admin" | "staff";
}

export interface OverviewGatewaySummary {
  status: "ACTIVE" | "INACTIVE" | "NOT_CONFIGURED" | "TEST_MODE";
  isEnabled: boolean;
  isConfigured: boolean;
  keyId: string | null;
}

export interface OverviewOperationalCounts {
  productCount: number | null;
  discountCount: number | null;
  pendingReturnsCount: number | null;
  pendingReviewsCount: number | null;
  publishedReviewsCount: number | null;
  recentOrders: OrderDTO[];
  gatewayConfig: OverviewGatewaySummary | null;
}

export interface MerchantOverviewDashboardProps {
  store: OverviewStoreInfo;
  query: AnalyticsQueryDto;
  onRangeChange: (nextQuery: AnalyticsQueryDto) => void;
  onRefresh: () => void;
  salesOverview: SalesOverviewDto | null;
  orderAnalytics: OrderAnalyticsDto | null;
  productAnalytics: ProductAnalyticsDto | null;
  customerAnalytics: CustomerAnalyticsDto | null;
  operationalCounts: OverviewOperationalCounts;
  isAnalyticsLoading: boolean;
  isOpsLoading: boolean;
  analyticsError: string | null;
}

const ORDER_STATUS_COLORS: Record<string, string> = {
  COMPLETED: "#0f766e",
  DELIVERED: "#10b981",
  SHIPPED: "#0284c7",
  PROCESSING: "#0d9488",
  CONFIRMED: "#14b8a6",
  PENDING: "#d97706",
  CANCELLED: "#e11d48",
};

const PAYMENT_STATUS_COLORS: Record<string, string> = {
  PAID: "#0f766e",
  AUTHORIZED: "#0284c7",
  PENDING: "#d97706",
  PARTIALLY_REFUNDED: "#f59e0b",
  REFUNDED: "#64748b",
  FAILED: "#e11d48",
};

const FULFILLMENT_STATUS_COLORS: Record<string, string> = {
  FULFILLED: "#0f766e",
  PARTIALLY_FULFILLED: "#0284c7",
  UNFULFILLED: "#d97706",
  CANCELLED: "#e11d48",
};

const PRODUCT_SHARE_COLORS = [
  "#0f766e",
  "#0284c7",
  "#14b8a6",
  "#d97706",
  "#64748b",
];

function formatEnumLabel(raw: string): string {
  return raw
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getGatewayBadgeConfig(gateway: OverviewGatewaySummary | null): {
  label: string;
  variant: "success" | "warning" | "neutral" | "info";
} {
  if (!gateway) {
    return { label: "Checking...", variant: "neutral" };
  }
  switch (gateway.status) {
    case "ACTIVE":
      return { label: "Razorpay Live", variant: "success" };
    case "TEST_MODE":
      return { label: "Razorpay Test Mode", variant: "info" };
    case "INACTIVE":
      return { label: "Gateway Paused", variant: "warning" };
    default:
      return { label: "Not Configured", variant: "warning" };
  }
}

interface OverviewKpiCardProps {
  title: string;
  formattedValue: string;
  deltaPct?: number;
  priorFormatted?: string | null;
  footerText?: string;
  icon: React.ReactNode;
  isLoading?: boolean;
}

function OverviewKpiCard({
  title,
  formattedValue,
  deltaPct,
  priorFormatted,
  footerText,
  icon,
  isLoading,
}: OverviewKpiCardProps) {
  const hasDelta = deltaPct !== undefined && deltaPct !== null && !Number.isNaN(deltaPct);
  const isZero = (deltaPct ?? 0) === 0;
  const isPositive = (deltaPct ?? 0) > 0;

  const deltaClass =
    !hasDelta || isZero
      ? "bg-muted text-muted-foreground"
      : isPositive
        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
        : "bg-rose-500/10 text-rose-700 dark:text-rose-400";

  return (
    <div className="rounded-xl border border-border/60 bg-card p-4 shadow-xs flex flex-col gap-2.5 transition-colors duration-150 hover:border-border">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
          {title}
        </span>
        <span className="text-muted-foreground/75">{icon}</span>
      </div>

      {isLoading ? (
        <div className="h-7 w-28 rounded bg-muted animate-pulse" />
      ) : (
        <div className="text-xl font-bold tracking-tight text-foreground font-mono tabular-nums leading-none">
          {formattedValue}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5 min-h-[20px]">
        <div className="flex items-center gap-1.5 flex-wrap">
          {hasDelta ? (
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full leading-none font-mono tabular-nums ${deltaClass}`}
            >
              {isZero ? (
                <Minus className="h-3 w-3" aria-hidden="true" />
              ) : isPositive ? (
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
              ) : (
                <TrendingDown className="h-3 w-3" aria-hidden="true" />
              )}
              <span>
                {isPositive ? "+" : ""}
                {deltaPct.toFixed(1)}%
              </span>
            </span>
          ) : (
            <span className="text-[11px] text-muted-foreground font-mono">
              Current period
            </span>
          )}
          {priorFormatted && (
            <span className="text-[11px] text-muted-foreground font-mono tabular-nums">
              vs {priorFormatted}
            </span>
          )}
        </div>
      </div>

      {footerText && (
        <div className="text-[11px] text-muted-foreground border-t border-border/40 pt-2 truncate">
          {footerText}
        </div>
      )}
    </div>
  );
}

export function MerchantOverviewDashboard({
  store,
  query,
  onRangeChange,
  onRefresh,
  salesOverview,
  orderAnalytics,
  productAnalytics,
  customerAnalytics,
  operationalCounts,
  isAnalyticsLoading,
  isOpsLoading,
  analyticsError,
}: MerchantOverviewDashboardProps) {
  const currency = salesOverview?.currency || store.currency || "USD";
  const userRole = store.role ?? "staff";
  const canAdminStore = hasRoleAtLeast(userRole, "admin");
  const isOwner = hasRoleAtLeast(userRole, "owner");
  const gatewayBadge = getGatewayBadgeConfig(operationalCounts.gatewayConfig);

  const periodRangeLabel = useMemo(() => {
    if (!salesOverview?.dateRange) return null;
    try {
      const start = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
      }).format(new Date(salesOverview.dateRange.startDate));
      const end = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(new Date(salesOverview.dateRange.endDate));
      return `${start} - ${end}`;
    } catch {
      return null;
    }
  }, [salesOverview?.dateRange]);

  // Donut Chart #1 Views: Order Lifecycle + Fulfillment Mix
  const orderMixDonutViews: DonutChartView[] = useMemo(() => {
    const ordersByStatus = orderAnalytics?.ordersByStatus ?? [];
    const ordersByFulfillment = orderAnalytics?.ordersByFulfillmentStatus ?? [];
    const totalOrders =
      orderAnalytics?.summary?.totalOrders ??
      ordersByStatus.reduce((acc, s) => acc + s.count, 0);

    const statusSegments: DonutSegment[] = ordersByStatus.map((item) => ({
      id: item.status,
      label: formatEnumLabel(item.status),
      value: item.count,
      formattedValue: `${item.count.toLocaleString("en-US")}`,
      subLabel: formatOrderPrice(item.totalAmount, currency),
      color: ORDER_STATUS_COLORS[item.status] ?? "#64748b",
    }));

    const fulfillmentSegments: DonutSegment[] = ordersByFulfillment.map((item) => ({
      id: item.fulfillmentStatus,
      label: formatEnumLabel(item.fulfillmentStatus),
      value: item.count,
      formattedValue: `${item.count.toLocaleString("en-US")} orders`,
      color: FULFILLMENT_STATUS_COLORS[item.fulfillmentStatus] ?? "#64748b",
    }));

    return [
      {
        id: "status",
        label: "Order Status",
        subtitle: "Order pipeline state distribution",
        centerLabel: "Total Orders",
        centerValue: totalOrders.toLocaleString("en-US"),
        segments: statusSegments,
        emptyMessage: "No orders recorded in this date window.",
      },
      {
        id: "fulfillment",
        label: "Fulfillment",
        subtitle: "Shipping and packing completion ratio",
        centerLabel: "Fulfilled",
        centerValue: (orderAnalytics?.summary?.fulfilledOrders ?? 0).toLocaleString("en-US"),
        segments: fulfillmentSegments,
        emptyMessage: "No fulfillment records available for this window.",
      },
    ];
  }, [orderAnalytics, currency]);

  // Donut Chart #2 Views: Payment Settlement + Top Product Revenue Share + Buyer Loyalty
  const revenueMixDonutViews: DonutChartView[] = useMemo(() => {
    const ordersByPayment = orderAnalytics?.ordersByPaymentStatus ?? [];
    const totalOrders =
      orderAnalytics?.summary?.totalOrders ??
      ordersByPayment.reduce((acc, s) => acc + s.count, 0);
    const paidCount =
      ordersByPayment.find((p) => p.paymentStatus === "PAID")?.count ?? 0;
    const paidPct =
      totalOrders > 0 ? Math.round((paidCount / totalOrders) * 100) : 0;

    const paymentSegments: DonutSegment[] = ordersByPayment.map((item) => ({
      id: item.paymentStatus,
      label: formatEnumLabel(item.paymentStatus),
      value: item.count,
      formattedValue: `${item.count.toLocaleString("en-US")} orders`,
      color: PAYMENT_STATUS_COLORS[item.paymentStatus] ?? "#64748b",
    }));

    // Product Revenue Share among top catalog contributors
    const topRevItems = (productAnalytics?.topProductsByRevenue ?? []).filter(
      (p) => p.netRevenue > 0,
    );
    const top4 = topRevItems.slice(0, 4);
    const restRevenue = topRevItems
      .slice(4)
      .reduce((sum, p) => sum + p.netRevenue, 0);
    const productShareTotal = topRevItems.reduce(
      (sum, p) => sum + p.netRevenue,
      0,
    );

    const productShareSegments: DonutSegment[] = top4.map((p, idx) => ({
      id: p.productId ?? `${p.productName}-${idx}`,
      label: p.productName,
      value: p.netRevenue,
      formattedValue: formatOrderPrice(p.netRevenue, currency),
      subLabel: `${p.unitsSold.toLocaleString("en-US")} units`,
      color: PRODUCT_SHARE_COLORS[idx] ?? "#64748b",
    }));
    if (restRevenue > 0) {
      productShareSegments.push({
        id: "other-products",
        label: "Remaining Ranked Items",
        value: restRevenue,
        formattedValue: formatOrderPrice(restRevenue, currency),
        color: PRODUCT_SHARE_COLORS[4]!,
      });
    }

    // Customer Loyalty Mix (Repeat vs Single-Order Customers)
    const totalCust = customerAnalytics?.totalCustomers ?? 0;
    const repeatCust = customerAnalytics?.repeatCustomerCount ?? 0;
    const singleOrderCust = Math.max(0, totalCust - repeatCust);
    const loyaltySegments: DonutSegment[] =
      totalCust > 0
        ? [
            {
              id: "repeat",
              label: "Repeat Buyers",
              value: repeatCust,
              formattedValue: repeatCust.toLocaleString("en-US"),
              subLabel: "2+ orders completed",
              color: "#0f766e",
            },
            {
              id: "single",
              label: "Single-Order & New",
              value: singleOrderCust,
              formattedValue: singleOrderCust.toLocaleString("en-US"),
              subLabel: "0-1 orders on file",
              color: "#64748b",
            },
          ]
        : [];

    return [
      {
        id: "payments",
        label: "Payments",
        subtitle: "Payment capture, authorization, and refund mix",
        centerLabel: "Paid Share",
        centerValue: totalOrders > 0 ? `${paidPct}%` : "0",
        segments: paymentSegments,
        emptyMessage: "No payment transactions recorded in this window.",
      },
      {
        id: "products",
        label: "Product Mix",
        subtitle: "Revenue contribution across top-selling catalog items",
        centerLabel: "Top Catalog",
        centerValue: formatOrderPrice(productShareTotal, currency),
        segments: productShareSegments,
        emptyMessage: "Product revenue shares appear once items sell.",
      },
      {
        id: "loyalty",
        label: "Retention",
        subtitle: "Repeat customer rate across your buyer base",
        centerLabel: "Repeat Rate",
        centerValue: `${customerAnalytics?.repeatCustomerRate ?? 0}%`,
        segments: loyaltySegments,
        emptyMessage: "No registered store customers yet.",
      },
    ];
  }, [orderAnalytics, productAnalytics, customerAnalytics, currency]);

  const currentSales = salesOverview?.current;
  const priorSales = salesOverview?.prior;
  const comparison = salesOverview?.comparison;
  const topSpenders = (customerAnalytics?.topCustomers ?? []).slice(0, 5);
  const recentOrders = operationalCounts.recentOrders.slice(0, 6);
  const lowStockItems = (productAnalytics?.lowStockVariants ?? []).slice(0, 6);
  const hasInitialAnalyticsLoading =
    isAnalyticsLoading &&
    !salesOverview &&
    !orderAnalytics &&
    !productAnalytics &&
    !customerAnalytics;

  return (
    <Page>
      {/* Header + Controls */}
      <PageHeader
        title={
          <span className="inline-flex items-center gap-2 flex-wrap">
            <span>{store.name}</span>
            <Badge variant="neutral" className="text-[10px] uppercase font-mono">
              {store.currency || "USD"}
            </Badge>
            {store.status && (
              <Badge
                variant={store.status === "ACTIVE" ? "success" : "warning"}
                className="text-[10px] uppercase"
              >
                {store.status}
              </Badge>
            )}
            <Badge variant={gatewayBadge.variant} className="text-[10px]">
              {gatewayBadge.label}
            </Badge>
          </span>
        }
        description={
          <span className="inline-flex items-center gap-2 flex-wrap">
            <span className="font-semibold uppercase tracking-wider text-primary text-[11px]">
              Overview
            </span>
            <span>&bull;</span>
            <span>
              Storefront{" "}
              <code className="font-mono text-foreground">
                {buildStorefrontDisplayPath(store.slug)}
              </code>
            </span>
            <span>&bull;</span>
            <span>
              Role <span className="font-semibold uppercase text-foreground">{userRole}</span>
            </span>
            {periodRangeLabel && (
              <>
                <span>&bull;</span>
                <span className="font-mono">{periodRangeLabel}</span>
              </>
            )}
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DateRangeSelector
              currentQuery={query}
              onRangeChange={onRangeChange}
              isLoading={isAnalyticsLoading}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onRefresh}
              disabled={isAnalyticsLoading}
              aria-label="Refresh overview metrics"
              className="gap-1.5"
            >
              <RefreshCw
                size={13}
                className={isAnalyticsLoading ? "animate-spin" : ""}
              />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Link
              href={buildStorefrontPath(store.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn--secondary btn--md gap-1.5"
            >
              <ExternalLink size={13} />
              <span>Storefront</span>
            </Link>
            <Link href="/merchant/products/new" className="btn btn--primary btn--md gap-1.5">
              <Plus size={14} />
              <span>Add product</span>
            </Link>
          </div>
        }
      />

      {analyticsError && (
        <Alert variant="warning">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span>{analyticsError}</span>
            <Button type="button" variant="secondary" size="sm" onClick={onRefresh}>
              Retry Analytics
            </Button>
          </div>
        </Alert>
      )}

      {/* Section 1: 4 Primary Revenue & Order KPIs */}
      <section aria-label="Revenue and order KPIs">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <OverviewKpiCard
            title="Net Revenue"
            formattedValue={formatOrderPrice(currentSales?.netSales ?? 0, currency)}
            deltaPct={comparison?.netSalesDeltaPct}
            priorFormatted={
              priorSales ? formatOrderPrice(priorSales.netSales, currency) : null
            }
            footerText={`Gross ${formatOrderPrice(currentSales?.grossSales ?? 0, currency)} less discounts & refunds`}
            icon={<DollarSign className="w-4 h-4 text-primary" />}
            isLoading={hasInitialAnalyticsLoading}
          />
          <OverviewKpiCard
            title="Gross Sales"
            formattedValue={formatOrderPrice(currentSales?.grossSales ?? 0, currency)}
            deltaPct={comparison?.grossSalesDeltaPct}
            priorFormatted={
              priorSales ? formatOrderPrice(priorSales.grossSales, currency) : null
            }
            footerText={`Discounts redeemed: ${formatOrderPrice(currentSales?.discounts ?? 0, currency)}`}
            icon={<TrendingUp className="w-4 h-4 text-primary" />}
            isLoading={hasInitialAnalyticsLoading}
          />
          <OverviewKpiCard
            title="Orders Placed"
            formattedValue={(currentSales?.orderCount ?? 0).toLocaleString("en-US")}
            deltaPct={comparison?.orderCountDeltaPct}
            priorFormatted={
              priorSales ? priorSales.orderCount.toLocaleString("en-US") : null
            }
            footerText={`${orderAnalytics?.summary?.fulfilledOrders ?? 0} fulfilled • ${orderAnalytics?.summary?.cancelledOrders ?? 0} cancelled`}
            icon={<ShoppingBag className="w-4 h-4 text-primary" />}
            isLoading={hasInitialAnalyticsLoading}
          />
          <OverviewKpiCard
            title="Average Order Value"
            formattedValue={formatOrderPrice(currentSales?.averageOrderValue ?? 0, currency)}
            deltaPct={comparison?.averageOrderValueDeltaPct}
            priorFormatted={
              priorSales ? formatOrderPrice(priorSales.averageOrderValue, currency) : null
            }
            footerText={`Refunds issued: ${formatOrderPrice(currentSales?.refunds ?? 0, currency)}`}
            icon={<Activity className="w-4 h-4 text-primary" />}
            isLoading={hasInitialAnalyticsLoading}
          />
        </div>
      </section>

      {/* Section 2: Store Operational Telemetry Strip */}
      <section aria-label="Operational queues and catalog counts">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <Link
            href="/merchant/products"
            className="rounded-xl border border-border/60 bg-card p-3.5 hover:border-border transition-colors duration-150 flex items-center justify-between gap-2 group"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Catalog Products
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-foreground mt-0.5">
                {isOpsLoading && operationalCounts.productCount === null
                  ? "—"
                  : (operationalCounts.productCount ?? 0).toLocaleString("en-US")}
              </div>
              <div className="text-[11px] text-muted-foreground truncate">
                Active &amp; draft catalog
              </div>
            </div>
            <Package className="w-4 h-4 text-muted-foreground group-hover:text-primary shrink-0" />
          </Link>

          <Link
            href="/merchant/discounts"
            className="rounded-xl border border-border/60 bg-card p-3.5 hover:border-border transition-colors duration-150 flex items-center justify-between gap-2 group"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Discounts
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-foreground mt-0.5">
                {isOpsLoading && operationalCounts.discountCount === null
                  ? "—"
                  : (operationalCounts.discountCount ?? 0).toLocaleString("en-US")}
              </div>
              <div className="text-[11px] text-muted-foreground truncate">
                Configured rules &amp; codes
              </div>
            </div>
            <Percent className="w-4 h-4 text-muted-foreground group-hover:text-primary shrink-0" />
          </Link>

          <Link
            href="/merchant/customers"
            className="rounded-xl border border-border/60 bg-card p-3.5 hover:border-border transition-colors duration-150 flex items-center justify-between gap-2 group"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Customers
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-foreground mt-0.5">
                {(customerAnalytics?.totalCustomers ?? 0).toLocaleString("en-US")}
              </div>
              <div className="text-[11px] text-muted-foreground font-mono truncate">
                +{(customerAnalytics?.newCustomersInPeriod ?? 0).toLocaleString("en-US")} new •{" "}
                {customerAnalytics?.repeatCustomerRate ?? 0}% repeat
              </div>
            </div>
            <Users className="w-4 h-4 text-muted-foreground group-hover:text-primary shrink-0" />
          </Link>

          <Link
            href="/merchant/returns"
            className={`rounded-xl border bg-card p-3.5 hover:border-border transition-colors duration-150 flex items-center justify-between gap-2 group ${
              (operationalCounts.pendingReturnsCount ?? 0) > 0
                ? "border-amber-500/40"
                : "border-border/60"
            }`}
          >
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Return Requests
              </div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  (operationalCounts.pendingReturnsCount ?? 0) > 0
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-foreground"
                }`}
              >
                {isOpsLoading && operationalCounts.pendingReturnsCount === null
                  ? "—"
                  : (operationalCounts.pendingReturnsCount ?? 0).toLocaleString("en-US")}
              </div>
              <div className="text-[11px] text-muted-foreground truncate">
                Awaiting approval
              </div>
            </div>
            <RotateCcw className="w-4 h-4 text-muted-foreground group-hover:text-primary shrink-0" />
          </Link>

          <Link
            href="/merchant/reviews"
            className="rounded-xl border border-border/60 bg-card p-3.5 hover:border-border transition-colors duration-150 flex items-center justify-between gap-2 group col-span-2 sm:col-span-1"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Reviews Queue
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-foreground mt-0.5">
                {isOpsLoading && operationalCounts.pendingReviewsCount === null
                  ? "—"
                  : (operationalCounts.pendingReviewsCount ?? 0).toLocaleString("en-US")}
              </div>
              <div className="text-[11px] text-muted-foreground truncate">
                {(operationalCounts.publishedReviewsCount ?? 0).toLocaleString("en-US")} published
              </div>
            </div>
            <MessageSquare className="w-4 h-4 text-muted-foreground group-hover:text-primary shrink-0" />
          </Link>
        </div>
      </section>

      {/* Section 3: Primary Bar & Pie Charts Row */}
      <section aria-label="Sales bar chart and order mix donut chart">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          <div className="xl:col-span-7 flex flex-col">
            {hasInitialAnalyticsLoading ? (
              <div className="rounded-xl border border-border/60 bg-card p-5 h-[310px] animate-pulse" />
            ) : (
              <SalesTrendChart
                data={orderAnalytics?.dailyTrend ?? []}
                currency={currency}
                height={250}
              />
            )}
          </div>

          <div className="xl:col-span-5 flex flex-col">
            {hasInitialAnalyticsLoading ? (
              <div className="rounded-xl border border-border/60 bg-card p-5 h-[310px] animate-pulse" />
            ) : (
              <DonutChartCard
                title="Order Lifecycle & Fulfillment Mix"
                views={orderMixDonutViews}
                defaultViewId="status"
                icon={<PieChart className="w-4 h-4 text-primary shrink-0" />}
              />
            )}
          </div>
        </div>
      </section>

      {/* Section 4: Top Products Bar Chart + Payments/Retention Donut Chart */}
      <section aria-label="Top product bar chart and payment retention donut chart">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          <div className="xl:col-span-7 flex flex-col">
            {hasInitialAnalyticsLoading ? (
              <div className="rounded-xl border border-border/60 bg-card p-5 h-[320px] animate-pulse" />
            ) : (
              <ProductRevenueBarChart
                topByRevenue={productAnalytics?.topProductsByRevenue ?? []}
                topByUnits={productAnalytics?.topProductsByUnits ?? []}
                currency={currency}
              />
            )}
          </div>

          <div className="xl:col-span-5 flex flex-col">
            {hasInitialAnalyticsLoading ? (
              <div className="rounded-xl border border-border/60 bg-card p-5 h-[320px] animate-pulse" />
            ) : (
              <DonutChartCard
                title="Payment, Catalog Share & Retention"
                views={revenueMixDonutViews}
                defaultViewId="payments"
                icon={<CreditCard className="w-4 h-4 text-primary shrink-0" />}
              />
            )}
          </div>
        </div>
      </section>

      {/* Section 5: Live Store Operations, Orders, Low Stock & Gateway Health */}
      <section aria-label="Recent orders, inventory alerts, top customers, and store configuration">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left Column: Recent Orders + Inventory Alerts */}
          <div className="xl:col-span-7 flex flex-col gap-5">
            <div className="rounded-xl border border-border/60 bg-card p-4 sm:p-5 shadow-xs flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-sm font-semibold text-foreground m-0 flex items-center gap-1.5">
                    <ShoppingBag className="w-4 h-4 text-primary shrink-0" />
                    <span>Recent Orders</span>
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5 mb-0">
                    Latest transactions and fulfillment activity in {store.name}
                  </p>
                </div>

                <Link
                  href="/merchant/orders"
                  className="btn btn-outline btn-sm text-xs inline-flex items-center gap-1"
                >
                  <span>All Orders</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {isOpsLoading && recentOrders.length === 0 ? (
                <div className="space-y-2">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-11 rounded bg-muted animate-pulse" />
                  ))}
                </div>
              ) : recentOrders.length === 0 ? (
                <div className="py-7 px-4 text-center bg-muted/20 rounded-lg border border-dashed border-border/60">
                  <div className="text-xs font-semibold text-foreground">
                    No orders placed yet
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 mb-0">
                    Share your storefront URL to receive customer checkouts and payments.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border/60 text-muted-foreground uppercase text-[11px] font-semibold">
                        <th className="py-2 px-2.5">Order</th>
                        <th className="py-2 px-2.5">Customer</th>
                        <th className="py-2 px-2.5">Status</th>
                        <th className="py-2 px-2.5">Payment</th>
                        <th className="py-2 px-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.map((order) => {
                        const statusCfg = getOrderStatusBadgeConfig(order.status);
                        const payCfg = getOrderPaymentBadgeConfig(order.paymentStatus);

                        return (
                          <tr
                            key={order.id}
                            className="border-b border-border/40 hover:bg-muted/25 transition-colors"
                          >
                            <td className="py-2.5 px-2.5">
                              <Link
                                href={`/merchant/orders/${order.id}`}
                                className="font-mono font-semibold text-foreground hover:text-primary"
                              >
                                {order.orderNumber}
                              </Link>
                              <div className="text-[11px] text-muted-foreground font-mono">
                                {formatOrderDate(order.createdAt)}
                              </div>
                            </td>
                            <td className="py-2.5 px-2.5">
                              <div className="font-medium text-foreground truncate max-w-[160px]">
                                {getOrderRecipientName(order)}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {order.items && order.items.length > 0
                                  ? `${order.items.length} ${order.items.length === 1 ? "item" : "items"}`
                                  : `Fulfillment: ${formatEnumLabel(order.fulfillmentStatus)}`}
                              </div>
                            </td>
                            <td className="py-2.5 px-2.5">
                              <Badge variant={statusCfg.variant} className="text-[10px]">
                                {statusCfg.label}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-2.5">
                              <Badge variant={payCfg.variant} className="text-[10px]">
                                {payCfg.label}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-semibold text-foreground">
                              {formatOrderPrice(order.grandTotal ?? order.total ?? 0, order.currency || currency)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <LowStockTable lowStockItems={lowStockItems} />
          </div>

          {/* Right Column: Top Customers + Store Configuration & Role-Aware Quick Links */}
          <div className="xl:col-span-5 flex flex-col gap-5">
            {/* Top Customers Panel */}
            <div className="rounded-xl border border-border/60 bg-card p-4 sm:p-5 shadow-xs flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground m-0 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-primary shrink-0" />
                    <span>Top Customers in Period</span>
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5 mb-0">
                    Highest lifetime value buyers in the selected range
                  </p>
                </div>
                <Link
                  href="/merchant/customers"
                  className="btn btn-outline btn-sm text-xs inline-flex items-center gap-1"
                >
                  <span>Directory</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>

              {topSpenders.length === 0 ? (
                <div className="py-6 px-4 text-center bg-muted/20 rounded-lg border border-dashed border-border/60 text-xs text-muted-foreground">
                  Customer rankings appear once registered shoppers place orders.
                </div>
              ) : (
                <div className="divide-y divide-border/40">
                  {topSpenders.map((cust, index) => {
                    const displayName =
                      [cust.firstName, cust.lastName].filter(Boolean).join(" ").trim() ||
                      cust.email;
                    return (
                      <Link
                        key={cust.customerId}
                        href={`/merchant/customers/${cust.customerId}`}
                        className="py-2.5 flex items-center justify-between gap-3 hover:bg-muted/25 px-1.5 -mx-1.5 rounded-md transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-[11px] font-mono text-muted-foreground w-4 shrink-0">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-foreground truncate">
                              {displayName}
                            </div>
                            <div className="text-[11px] text-muted-foreground truncate">
                              {cust.email}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono tabular-nums">
                          <div className="text-xs font-semibold text-foreground">
                            {formatOrderPrice(cust.totalSpent, currency)}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {cust.orderCount} {cust.orderCount === 1 ? "order" : "orders"}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Store Operations & Gateway Status Panel */}
            <div className="rounded-xl border border-border/60 bg-card p-4 sm:p-5 shadow-xs flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground m-0">
                    Store Health &amp; Quick Navigation
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5 mb-0">
                    Security boundaries, payment gateway, and core tools
                  </p>
                </div>
                <Link
                  href="/merchant/analytics"
                  className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
                >
                  <span>Full Analytics</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="space-y-2 text-xs bg-muted/25 rounded-lg p-3 border border-border/40">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <ShieldCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
                    Tenant isolation
                  </span>
                  <Badge variant="success" className="text-[10px]">
                    Store-scoped
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <CreditCard size={14} className="text-primary" />
                    Payment gateway
                  </span>
                  <div className="flex items-center gap-1.5">
                    {operationalCounts.gatewayConfig?.keyId && (
                      <span className="font-mono text-[10px] text-muted-foreground hidden sm:inline">
                        {operationalCounts.gatewayConfig.keyId.slice(0, 10)}...
                      </span>
                    )}
                    <Badge variant={gatewayBadge.variant} className="text-[10px]">
                      {gatewayBadge.label}
                    </Badge>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Access level</span>
                  <Badge variant="neutral" className="text-[10px] uppercase font-mono">
                    {userRole}
                  </Badge>
                </div>
              </div>

              {/* Navigation Tiles */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { href: "/merchant/products", label: "Products", Icon: Package },
                  { href: "/merchant/inventory", label: "Inventory", Icon: Boxes },
                  { href: "/merchant/orders", label: "Orders", Icon: ShoppingBag },
                  { href: "/merchant/discounts", label: "Discounts", Icon: Percent },
                  ...(canAdminStore
                    ? [
                        {
                          href: "/merchant/landing-page",
                          label: "Page Studio",
                          Icon: LayoutTemplate,
                        },
                        { href: "/merchant/theme", label: "Theme", Icon: Palette },
                        { href: "/merchant/settings", label: "Settings", Icon: Settings },
                        { href: "/merchant/team", label: "Team", Icon: Users },
                        { href: "/merchant/domains", label: "Domains", Icon: Globe },
                      ]
                    : []),
                  ...(isOwner
                    ? [{ href: "/merchant/stores", label: "All Stores", Icon: Boxes }]
                    : []),
                ].map(({ href, label, Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border/50 bg-muted/15 hover:bg-muted/40 hover:border-border transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-foreground truncate">
                      <Icon size={13} className="text-primary shrink-0" />
                      <span className="truncate">{label}</span>
                    </span>
                    <ArrowUpRight size={12} className="text-muted-foreground shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </Page>
  );
}
