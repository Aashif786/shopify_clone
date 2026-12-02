import React from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type {
  CustomerAnalyticsDto,
  OrderAnalyticsDto,
  OrderDTO,
  ProductAnalyticsDto,
  SalesOverviewDto,
} from "@calcart/orders";
import { DonutChartCard } from "@/components/merchant/analytics/donut-chart-card";
import { ProductRevenueBarChart } from "@/components/merchant/analytics/product-revenue-bar-chart";
import {
  MerchantOverviewDashboard,
  type OverviewOperationalCounts,
  type OverviewStoreInfo,
} from "@/components/merchant/overview/merchant-overview-dashboard";

const noop = vi.fn();

const mockStoreOwner: OverviewStoreInfo = {
  id: "store-1",
  name: "Atelier Roast Co",
  slug: "atelier-roast",
  currency: "USD",
  status: "ACTIVE",
  role: "owner",
};

const mockSalesOverview: SalesOverviewDto = {
  dateRange: {
    preset: "30d",
    startDate: "2026-11-02T00:00:00.000Z",
    endDate: "2026-12-02T23:59:59.999Z",
    priorStartDate: "2026-10-03T00:00:00.000Z",
    priorEndDate: "2026-11-01T23:59:59.999Z",
  },
  currency: "USD",
  current: {
    grossSales: 250000,
    discounts: 15000,
    refunds: 5000,
    netSales: 230000,
    orderCount: 18,
    averageOrderValue: 12778,
    totalSales: 242000,
    shippingTotal: 7000,
    taxTotal: 5000,
  },
  prior: {
    grossSales: 200000,
    discounts: 10000,
    refunds: 0,
    netSales: 190000,
    orderCount: 15,
    averageOrderValue: 12667,
    totalSales: 200000,
    shippingTotal: 6000,
    taxTotal: 4000,
  },
  comparison: {
    grossSalesDeltaPct: 25,
    discountsDeltaPct: 50,
    refundsDeltaPct: 100,
    netSalesDeltaPct: 21.1,
    orderCountDeltaPct: 20,
    averageOrderValueDeltaPct: 0.9,
    totalSalesDeltaPct: 21,
  },
};

const mockOrderAnalytics: OrderAnalyticsDto = {
  dateRange: mockSalesOverview.dateRange,
  currency: "USD",
  ordersByStatus: [
    { status: "COMPLETED", count: 10, totalAmount: 145000 },
    { status: "PROCESSING", count: 5, totalAmount: 65000 },
    { status: "PENDING", count: 2, totalAmount: 20000 },
    { status: "CANCELLED", count: 1, totalAmount: 12000 },
  ],
  ordersByPaymentStatus: [
    { paymentStatus: "PAID", count: 15 },
    { paymentStatus: "PENDING", count: 2 },
    { paymentStatus: "REFUNDED", count: 1 },
  ],
  ordersByFulfillmentStatus: [
    { fulfillmentStatus: "FULFILLED", count: 10 },
    { fulfillmentStatus: "UNFULFILLED", count: 7 },
    { fulfillmentStatus: "CANCELLED", count: 1 },
  ],
  dailyTrend: [
    {
      date: "2026-11-30",
      orderCount: 6,
      grossSales: 84000,
      discounts: 4000,
      refunds: 0,
      netSales: 80000,
      totalSales: 82000,
    },
    {
      date: "2026-12-01",
      orderCount: 7,
      grossSales: 96000,
      discounts: 6000,
      refunds: 5000,
      netSales: 85000,
      totalSales: 89000,
    },
    {
      date: "2026-12-02",
      orderCount: 5,
      grossSales: 70000,
      discounts: 5000,
      refunds: 0,
      netSales: 65000,
      totalSales: 71000,
    },
  ],
  summary: {
    totalOrders: 18,
    fulfilledOrders: 10,
    cancelledOrders: 1,
    refundedOrders: 1,
  },
};

const mockProductAnalytics: ProductAnalyticsDto = {
  dateRange: mockSalesOverview.dateRange,
  currency: "USD",
  topProductsByRevenue: [
    {
      productId: "prod-1",
      productName: "Single Origin Espresso Beans",
      unitsSold: 24,
      grossRevenue: 144000,
      discountAmount: 6000,
      netRevenue: 138000,
    },
    {
      productId: "prod-2",
      productName: "Ceramic Pour Over Dripper",
      unitsSold: 12,
      grossRevenue: 92000,
      discountAmount: 0,
      netRevenue: 92000,
    },
  ],
  topProductsByUnits: [
    {
      productId: "prod-1",
      productName: "Single Origin Espresso Beans",
      unitsSold: 24,
      grossRevenue: 144000,
      discountAmount: 6000,
      netRevenue: 138000,
    },
    {
      productId: "prod-2",
      productName: "Ceramic Pour Over Dripper",
      unitsSold: 12,
      grossRevenue: 92000,
      discountAmount: 0,
      netRevenue: 92000,
    },
  ],
  lowStockVariants: [
    {
      inventoryItemId: "inv-1",
      variantId: "var-1",
      productId: "prod-1",
      productName: "Single Origin Espresso Beans",
      variantName: "250g Whole Bean",
      sku: "ESP-250",
      availableQuantity: 3,
      reservedQuantity: 1,
      isDepleted: false,
    },
  ],
};

const mockCustomerAnalytics: CustomerAnalyticsDto = {
  dateRange: mockSalesOverview.dateRange,
  currency: "USD",
  totalCustomers: 45,
  newCustomersInPeriod: 9,
  activeCustomersInPeriod: 16,
  repeatCustomerCount: 14,
  repeatCustomerRate: 31.1,
  topCustomers: [
    {
      customerId: "cust-1",
      email: "maya@example.com",
      firstName: "Maya",
      lastName: "Lin",
      orderCount: 4,
      totalSpent: 64500,
    },
  ],
};

const mockRecentOrder: OrderDTO = {
  id: "ord-1",
  storeId: "store-1",
  orderNumber: "ORD-2026-018",
  customerId: "cust-1",
  checkoutId: "chk-1",
  paymentId: "pay-1",
  status: "PROCESSING",
  paymentStatus: "PAID",
  fulfillmentStatus: "UNFULFILLED",
  currency: "USD",
  subtotal: 12000,
  discountTotal: 0,
  shippingTotal: 500,
  taxTotal: 1000,
  total: 13500,
  grandTotal: 13500,
  cancelledAt: null,
  cancelReason: null,
  completedAt: null,
  createdAt: "2026-12-02T10:15:00.000Z",
  updatedAt: "2026-12-02T10:15:00.000Z",
  addresses: [
    {
      id: "addr-1",
      orderId: "ord-1",
      storeId: "store-1",
      type: "SHIPPING",
      name: "Maya Lin",
      addressLine1: "420 Market St",
      addressLine2: null,
      city: "San Francisco",
      state: "CA",
      postalCode: "94105",
      country: "US",
      phone: null,
      createdAt: "2026-12-02T10:15:00.000Z",
      updatedAt: "2026-12-02T10:15:00.000Z",
    },
  ],
};

const mockOpsCounts: OverviewOperationalCounts = {
  productCount: 14,
  discountCount: 3,
  pendingReturnsCount: 2,
  pendingReviewsCount: 4,
  publishedReviewsCount: 19,
  recentOrders: [mockRecentOrder],
  gatewayConfig: {
    status: "ACTIVE",
    isEnabled: true,
    isConfigured: true,
    keyId: "rzp_live_123456789",
  },
};

describe("Merchant Overview Analytics & Dashboard", () => {
  it("renders DonutChartCard with interactive SVG arc slices and breakdown legend", () => {
    const html = renderToStaticMarkup(
      <DonutChartCard
        title="Order Lifecycle Mix"
        views={[
          {
            id: "status",
            label: "Order Status",
            subtitle: "Lifecycle split",
            centerLabel: "Total Orders",
            centerValue: "18",
            segments: [
              {
                id: "COMPLETED",
                label: "Completed",
                value: 10,
                formattedValue: "10",
                color: "#0f766e",
              },
              {
                id: "PROCESSING",
                label: "Processing",
                value: 8,
                formattedValue: "8",
                color: "#0284c7",
              },
            ],
          },
        ]}
      />,
    );

    expect(html).toContain("Order Lifecycle Mix");
    expect(html).toContain('role="img"');
    expect(html).toContain("<circle");
    expect(html).toContain("Completed");
    expect(html).toContain("55.6%");
    expect(html).toContain("44.4%");
  });

  it("renders DonutChartCard honest empty state when all segments are zero", () => {
    const html = renderToStaticMarkup(
      <DonutChartCard
        title="Payment Split"
        views={[
          {
            id: "payments",
            label: "Payments",
            subtitle: "Payment state mix",
            centerLabel: "Paid Share",
            centerValue: "0",
            segments: [],
            emptyMessage: "No payments in this period.",
          },
        ]}
      />,
    );

    expect(html).toContain("No activity recorded");
    expect(html).toContain("No payments in this period.");
  });

  it("renders ProductRevenueBarChart horizontal SVG bars and product detail links", () => {
    const html = renderToStaticMarkup(
      <ProductRevenueBarChart
        topByRevenue={mockProductAnalytics.topProductsByRevenue}
        topByUnits={mockProductAnalytics.topProductsByUnits}
        currency="USD"
      />,
    );

    expect(html).toContain("Top Product Performance");
    expect(html).toContain("Single Origin Espresso Beans");
    expect(html).toContain("Ceramic Pour Over Dripper");
    expect(html).toContain('href="/merchant/products/prod-1"');
    expect(html).toContain("$1,380.00");
    expect(html).toContain("<rect");
  });

  it("renders full MerchantOverviewDashboard with KPIs, bar charts, donut charts, orders, low stock, and gateway state", () => {
    const html = renderToStaticMarkup(
      <MerchantOverviewDashboard
        store={mockStoreOwner}
        query={{ period: "30d" }}
        onRangeChange={noop}
        onRefresh={noop}
        salesOverview={mockSalesOverview}
        orderAnalytics={mockOrderAnalytics}
        productAnalytics={mockProductAnalytics}
        customerAnalytics={mockCustomerAnalytics}
        operationalCounts={mockOpsCounts}
        isAnalyticsLoading={false}
        isOpsLoading={false}
        analyticsError={null}
      />,
    );

    // KPI Metrics & Deltas
    expect(html).toContain("Net Revenue");
    expect(html).toContain("$2,300.00");
    expect(html).toContain("+21.1%");
    expect(html).toContain("Gross Sales");
    expect(html).toContain("Orders Placed");
    expect(html).toContain("Average Order Value");

    // Operational Strip
    expect(html).toContain("Catalog Products");
    expect(html).toContain("14");
    expect(html).toContain("Return Requests");
    expect(html).toContain("Reviews Queue");

    // Bar & Pie Charts
    expect(html).toContain("Sales &amp; Orders Over Time");
    expect(html).toContain("Order Lifecycle &amp; Fulfillment Mix");
    expect(html).toContain("Top Product Performance");
    expect(html).toContain("Payment, Catalog Share &amp; Retention");

    // Live Store Feeds & Alerts
    expect(html).toContain("ORD-2026-018");
    expect(html).toContain("Maya Lin");
    expect(html).toContain("250g Whole Bean");
    expect(html).toContain("Razorpay Live");
    expect(html).toContain('href="/merchant/landing-page"');
    expect(html).toContain('href="/merchant/settings"');
  });

  it("respects staff permissions by hiding admin-only studio/settings links on MerchantOverviewDashboard", () => {
    const html = renderToStaticMarkup(
      <MerchantOverviewDashboard
        store={{ ...mockStoreOwner, role: "staff" }}
        query={{ period: "30d" }}
        onRangeChange={noop}
        onRefresh={noop}
        salesOverview={mockSalesOverview}
        orderAnalytics={mockOrderAnalytics}
        productAnalytics={mockProductAnalytics}
        customerAnalytics={mockCustomerAnalytics}
        operationalCounts={mockOpsCounts}
        isAnalyticsLoading={false}
        isOpsLoading={false}
        analyticsError={null}
      />,
    );

    expect(html).not.toContain('href="/merchant/landing-page"');
    expect(html).not.toContain('href="/merchant/settings"');
    expect(html).not.toContain('href="/merchant/team"');
    expect(html).toContain('href="/merchant/orders"');
    expect(html).toContain('href="/merchant/products"');
  });

  it("renders inline analytics error banner and clean empty store placeholders when analytics fail", () => {
    const html = renderToStaticMarkup(
      <MerchantOverviewDashboard
        store={mockStoreOwner}
        query={{ period: "30d" }}
        onRangeChange={noop}
        onRefresh={noop}
        salesOverview={null}
        orderAnalytics={null}
        productAnalytics={null}
        customerAnalytics={null}
        operationalCounts={{
          ...mockOpsCounts,
          recentOrders: [],
          gatewayConfig: {
            status: "NOT_CONFIGURED",
            isEnabled: false,
            isConfigured: false,
            keyId: null,
          },
        }}
        isAnalyticsLoading={false}
        isOpsLoading={false}
        analyticsError="Unable to load analytics metrics for this store right now."
      />,
    );

    expect(html).toContain("Unable to load analytics metrics for this store right now.");
    expect(html).toContain("Retry Analytics");
    expect(html).toContain("No orders placed yet");
    expect(html).toContain("Not Configured");
  });
});
