import { describe, expect, it } from "vitest";
import type { OrderDTO, ShipmentDTO } from "@calcart/orders";
import {
  buildUnifiedOrderTimeline,
  calculateOrderLifecycleMetrics,
  getNextOrderAction,
  getOrderItemCount,
  getOrderLifecycleStages,
  getOrderRecipientName,
  getReturnStatusBadgeConfig,
  getShipmentStatusBadgeConfig,
  validateOrderRefundAmount,
} from "../../apps/web/src/lib/merchant-order-helpers";

describe("getNextOrderAction", () => {
  it.each([
    ["PENDING", "UNFULFILLED", "CONFIRMED", "Confirm order"],
    ["CONFIRMED", "UNFULFILLED", "PROCESSING", "Start processing"],
    ["SHIPPED", "FULFILLED", "DELIVERED", "Mark as delivered"],
    ["DELIVERED", "FULFILLED", "COMPLETED", "Complete order"],
  ] as const)("offers the next step from %s", (status, fulfillmentStatus, toStatus, label) => {
    const action = getNextOrderAction({ status, fulfillmentStatus });
    expect(action?.kind).toBe("status");
    expect(action?.toStatus).toBe(toStatus);
    expect(action?.label).toBe(label);
    expect(action?.description.length).toBeGreaterThan(0);
  });

  it("offers dispatch while an order is being processed, whatever the fulfillment state", () => {
    for (const fulfillmentStatus of ["UNFULFILLED", "PARTIALLY_FULFILLED", "FULFILLED"] as const) {
      const action = getNextOrderAction({ status: "PROCESSING", fulfillmentStatus });
      expect(action?.kind).toBe("dispatch");
      expect(action?.toStatus).toBeUndefined();
      expect(action?.label).toBe("Dispatch order");
    }
  });

  it.each(["COMPLETED", "CANCELLED"] as const)("offers nothing for a %s order", (status) => {
    expect(getNextOrderAction({ status, fulfillmentStatus: "FULFILLED" })).toBeNull();
  });

  it("never offers cancellation as a next step", () => {
    for (const status of [
      "PENDING",
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "COMPLETED",
      "CANCELLED",
    ] as const) {
      expect(getNextOrderAction({ status, fulfillmentStatus: "FULFILLED" })?.toStatus).not.toBe(
        "CANCELLED",
      );
    }
  });
});

describe("Order lifecycle stage, timeline, and validation helpers", () => {
  const baseOrder: OrderDTO = {
    id: "ord-1",
    storeId: "store-1",
    orderNumber: "1042",
    customerId: "cust-1",
    checkoutId: "chk-1",
    paymentId: "pay-1",
    status: "SHIPPED",
    paymentStatus: "PAID",
    fulfillmentStatus: "FULFILLED",
    currency: "USD",
    subtotal: 10000,
    discountTotal: 0,
    shippingTotal: 500,
    taxTotal: 0,
    total: 10500,
    grandTotal: 10500,
    cancelledAt: null,
    cancelReason: null,
    completedAt: null,
    trackingCarrier: "Blue Dart",
    trackingNumber: "BD12345",
    trackingUrl: null,
    itemCount: 3,
    recipientName: "Priya Nair",
    createdAt: "2026-11-01T10:00:00.000Z",
    updatedAt: "2026-11-01T12:00:00.000Z",
    statusHistory: [
      {
        id: "h1",
        orderId: "ord-1",
        storeId: "store-1",
        fromStatus: "PENDING",
        toStatus: "CONFIRMED",
        reason: "Payment captured",
        actorType: "SYSTEM",
        actorId: null,
        createdAt: "2026-11-01T10:02:00.000Z",
      },
      {
        id: "h2",
        orderId: "ord-1",
        storeId: "store-1",
        fromStatus: "PROCESSING",
        toStatus: "SHIPPED",
        reason: "Handed to carrier",
        actorType: "MERCHANT",
        actorId: "staff-1",
        createdAt: "2026-11-01T12:00:00.000Z",
      },
    ],
  };

  it("extracts list recipientName and itemCount summaries cleanly", () => {
    expect(getOrderRecipientName(baseOrder)).toBe("Priya Nair");
    expect(getOrderItemCount(baseOrder)).toBe(3);
  });

  it("marks DELIVERED stage as Delivery Failed issue when shipment failed", () => {
    const failedShipment: ShipmentDTO = {
      id: "ship-1",
      storeId: "store-1",
      orderId: "ord-1",
      providerCode: "bluedart",
      status: "DELIVERY_FAILED",
      carrierName: "Blue Dart",
      trackingNumber: "BD12345",
      trackingUrl: null,
      carrierStatus: "Address unreachable",
      dispatchedAt: "2026-11-01T12:00:00.000Z",
      deliveredAt: null,
      failedAt: "2026-11-02T09:00:00.000Z",
    };

    const stages = getOrderLifecycleStages(baseOrder, failedShipment);
    const deliveredStage = stages.find((s) => s.key === "DELIVERED");
    expect(deliveredStage?.state).toBe("issue");
    expect(deliveredStage?.label).toBe("Delivery Failed");
    expect(deliveredStage?.description).toBe("Address unreachable");
  });

  it("appends CANCELLED terminal stage with skipped unreached steps", () => {
    const cancelled: OrderDTO = {
      ...baseOrder,
      status: "CANCELLED",
      cancelledAt: "2026-11-01T11:00:00.000Z",
      cancelReason: "Out of stock",
      statusHistory: baseOrder.statusHistory?.slice(0, 1),
    };
    const stages = getOrderLifecycleStages(cancelled, null);
    expect(stages.find((s) => s.key === "CONFIRMED")?.state).toBe("done");
    expect(stages.find((s) => s.key === "SHIPPED")?.state).toBe("skipped");
    const term = stages.find((s) => s.key === "CANCELLED");
    expect(term?.state).toBe("cancelled");
    expect(term?.detail).toBe("Out of stock");
  });

  it("builds a chronological unified timeline with actor names and sub-domain events", () => {
    const events = buildUnifiedOrderTimeline({
      order: baseOrder,
      actorNames: { "staff-1": "Rohan Kumar" },
      paymentSummary: {
        paymentId: "pay-1",
        provider: "DEMO",
        status: "CAPTURED",
        amount: 10500,
        capturedAmount: 10500,
        refundedAmount: 0,
        currency: "USD",
        isDemo: true,
        attempts: [
          {
            id: "att-1",
            attemptNumber: 1,
            provider: "DEMO",
            status: "CAPTURED",
            providerPaymentId: "demo_pay_1",
            createdAt: "2026-11-01T10:01:00.000Z",
          },
        ],
      },
    });

    expect(events.some((e) => e.actorLabel === "Rohan Kumar (Staff)")).toBe(true);
    expect(events.some((e) => e.category === "payment")).toBe(true);
    expect(events[0].timestamp >= events[events.length - 1].timestamp).toBe(true);
  });

  it("validates partial refund amounts and exposes shipment/return badges", () => {
    expect(validateOrderRefundAmount(0, 10000)).toContain("greater than zero");
    expect(validateOrderRefundAmount(10001, 10000)).toContain("exceed");
    expect(validateOrderRefundAmount(5000, 10000)).toBeNull();
    expect(getShipmentStatusBadgeConfig("DELIVERY_FAILED").variant).toBe("danger");
    expect(getReturnStatusBadgeConfig("REFUNDED").variant).toBe("success");
  });

  it("computes extended lifecycle KPIs accurately", () => {
    const kpis = calculateOrderLifecycleMetrics([
      baseOrder,
      { ...baseOrder, id: "ord-2", status: "CANCELLED", paymentStatus: "REFUNDED" },
    ]);
    expect(kpis.totalOrders).toBe(2);
    expect(kpis.grossRevenue).toBe(10500);
    expect(kpis.awaitingDeliveryCount).toBe(1);
    expect(kpis.cancelledOrRefundedCount).toBe(1);
  });
});
