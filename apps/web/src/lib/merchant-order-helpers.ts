import { getCurrencyMetadata } from "@calcart/types";
import type {
  MerchantOrderStatusTarget,
  OrderAddressDTO,
  OrderDTO,
  OrderFulfillmentStatus,
  OrderPaymentStatus,
  OrderStatus,
  ShipmentDTO,
  ShipmentStatus,
} from "@calcart/orders";
import type { OrderRefundSummaryDTO, RefundDTO } from "@calcart/payments";
import type { ReturnRequestDTO, ReturnRequestStatus } from "@calcart/returns";

export interface OrderPaymentAttemptSummary {
  id: string;
  attemptNumber?: number;
  provider: string;
  status: string;
  providerOrderId?: string | null;
  providerPaymentId?: string | null;
  failureCode?: string | null;
  failureMessage?: string | null;
  createdAt: string;
}

export interface OrderPaymentSummary {
  paymentId: string;
  provider: string;
  status: string;
  amount: number;
  capturedAmount: number;
  refundedAmount: number;
  currency: string;
  isDemo: boolean;
  reconciliationReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
  attempts: OrderPaymentAttemptSummary[];
}

export interface OrderLifecycleResponse {
  order: OrderDTO;
  shipment: ShipmentDTO | null;
  refundSummary: OrderRefundSummaryDTO | null;
  paymentSummary: OrderPaymentSummary | null;
  returns: ReturnRequestDTO[];
  actorNames: Record<string, string>;
}

export interface NextOrderAction {
  /**
   * `status` posts the next lifecycle status. `dispatch` opens the shipment
   * dialog, which is the only way to ship: one carrier, one tracking number.
   */
  kind: "status" | "dispatch";
  toStatus?: MerchantOrderStatusTarget;
  label: string;
  /** Shown as the button tooltip. */
  description: string;
}

/**
 * The next lifecycle step a merchant can take from the order page, or null when
 * there is none to offer.
 *
 * Processing an order is the packing step. The next action is dispatch, which
 * records the carrier and ships the whole order. Cancellation is never a
 * "next step"; it has its own button.
 */
export function getNextOrderAction(
  order: Pick<OrderDTO, "status" | "fulfillmentStatus">,
): NextOrderAction | null {
  switch (order.status) {
    case "PENDING":
      return {
        kind: "status",
        toStatus: "CONFIRMED",
        label: "Confirm order",
        description: "Accept this order so it can be prepared for dispatch",
      };
    case "CONFIRMED":
      return {
        kind: "status",
        toStatus: "PROCESSING",
        label: "Start processing",
        description: "Mark this order as being picked and packed",
      };
    case "PROCESSING":
      return {
        kind: "dispatch",
        label: "Dispatch order",
        description: "Record the carrier and tracking number, then mark the order shipped",
      };
    case "SHIPPED":
      return {
        kind: "status",
        toStatus: "DELIVERED",
        label: "Mark as delivered",
        description: "Confirm the customer has received this order",
      };
    case "DELIVERED":
      return {
        kind: "status",
        toStatus: "COMPLETED",
        label: "Complete order",
        description: "Close this order. Completed orders cannot change further",
      };
    default:
      return null;
  }
}

/**
 * Check if order is in a status that permits cancellation (PENDING, CONFIRMED, or PROCESSING).
 */
export function canCancelOrderStatus(status: OrderStatus): boolean {
  return (
    status === "PENDING" ||
    status === "CONFIRMED" ||
    status === "PROCESSING"
  );
}

export interface OrderMetrics {
  totalOrders: number;
  totalRevenue: number;
  pendingCount: number;
  paidCount: number;
  currency: string;
}

export interface OrderListFilters {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
}

export const INITIAL_ORDER_FILTERS: OrderListFilters = {
  orderNumber: "",
  status: "ALL",
  paymentStatus: "ALL",
  fulfillmentStatus: "ALL",
};

/**
 * Resolve an ISO 4217 currency code to its display symbol using `@calcart/types`
 * metadata with an `Intl.NumberFormat` narrowSymbol fallback.
 */
export function getCurrencySymbol(currency: string = "USD"): string {
  const code = (currency || "USD").trim().toUpperCase() || "USD";
  const metadata = getCurrencyMetadata(code);
  if (metadata.symbol && metadata.symbol !== code) {
    return metadata.symbol;
  }

  try {
    const parts = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0);
    const symbolPart = parts.find((part) => part.type === "currency")?.value;
    if (symbolPart) {
      return symbolPart;
    }
  } catch {
    // Fallback to currency code for unrecognized codes
  }

  return metadata.symbol || code;
}

/**
 * Format minor currency units into a compact, localized chart axis tick label
 * respecting currency decimal precision (e.g., 0 decimals for JPY, 2 for USD/INR).
 */
export function formatChartCurrencyTick(
  minorUnits: number,
  currency: string = "USD",
): string {
  const code = (currency || "USD").trim().toUpperCase() || "USD";
  const symbol = getCurrencySymbol(code);
  const { decimals } = getCurrencyMetadata(code);

  if (!Number.isFinite(minorUnits)) {
    return `${symbol}0`;
  }

  const amount = minorUnits / Math.pow(10, decimals);
  const absAmount = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";

  let formattedNumber: string;
  if (absAmount >= 10000) {
    formattedNumber = new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(absAmount);
  } else if (absAmount > 0 && absAmount < 1 && decimals > 0) {
    formattedNumber = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: decimals,
    }).format(absAmount);
  } else {
    formattedNumber = new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 0,
    }).format(Math.round(absAmount));
  }

  return `${sign}${symbol}${formattedNumber}`;
}

/**
 * Format order monetary amount in minor units to localized currency string.
 */
export function formatOrderPrice(
  cents: number | null | undefined,
  currency: string = "USD",
): string {
  if (cents === null || cents === undefined || isNaN(cents)) {
    return "—";
  }
  const code = (currency || "USD").trim().toUpperCase() || "USD";
  const { decimals } = getCurrencyMetadata(code);
  const amount = cents / Math.pow(10, decimals);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(amount);
  } catch {
    return `${code} ${amount.toFixed(decimals)}`;
  }
}

/**
 * Format an ISO timestamp string into a friendly localized display.
 */
export function formatOrderDate(dateString: string | null | undefined): string {
  if (!dateString) return "—";
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return "—";
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return dateString;
  }
}

/**
 * Extract recipient or customer name from order summary or addresses.
 */
export function getOrderRecipientName(order: OrderDTO): string {
  if (order.recipientName?.trim()) {
    return order.recipientName.trim();
  }
  if (order.addresses && order.addresses.length > 0) {
    const shipping = order.addresses.find(
      (a: OrderAddressDTO) => a.type === "SHIPPING",
    );
    if (shipping?.name?.trim()) return shipping.name.trim();

    const billing = order.addresses.find(
      (a: OrderAddressDTO) => a.type === "BILLING",
    );
    if (billing?.name?.trim()) return billing.name.trim();
  }
  return order.customerId ? "Registered Customer" : "Guest Customer";
}

/**
 * Total unit count across order line items or list summary.
 */
export function getOrderItemCount(order: OrderDTO): number {
  if (order.items && order.items.length > 0) {
    return order.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  }
  return order.itemCount ?? 0;
}

/**
 * Calculate KPI summary figures across current order collection.
 */
export function calculateOrderMetrics(orders: OrderDTO[]): OrderMetrics {
  let totalRevenue = 0;
  let pendingCount = 0;
  let paidCount = 0;
  const currency = orders[0]?.currency || "USD";

  for (const order of orders) {
    // Only count non-cancelled orders towards net revenue
    if (order.status !== "CANCELLED") {
      totalRevenue += Number(order.grandTotal ?? order.total ?? 0);
    }
    if (order.status === "PENDING" || order.status === "PROCESSING") {
      pendingCount++;
    }
    if (order.paymentStatus === "PAID") {
      paidCount++;
    }
  }

  return {
    totalOrders: orders.length,
    totalRevenue,
    pendingCount,
    paidCount,
    currency,
  };
}

/**
 * Validate order cancellation input reason.
 */
export function validateOrderCancellationInput(reason: string): string | null {
  if (!reason || reason.trim().length === 0) {
    return "Cancellation reason is required.";
  }
  if (reason.trim().length > 500) {
    return "Cancellation reason cannot exceed 500 characters.";
  }
  return null;
}

export type BadgeVariant =
  | "warning"
  | "info"
  | "success"
  | "danger"
  | "neutral";

export function getOrderStatusBadgeConfig(status: OrderStatus): {
  variant: BadgeVariant;
  label: string;
} {
  switch (status) {
    case "PENDING":
      return { variant: "warning", label: "Pending" };
    case "CONFIRMED":
      return { variant: "info", label: "Confirmed" };
    case "PROCESSING":
      return { variant: "info", label: "Processing" };
    case "SHIPPED":
      return { variant: "info", label: "Shipped" };
    case "DELIVERED":
      return { variant: "success", label: "Delivered" };
    case "COMPLETED":
      return { variant: "success", label: "Completed" };
    case "CANCELLED":
      return { variant: "danger", label: "Cancelled" };
    default:
      return { variant: "neutral", label: status };
  }
}

export function getOrderPaymentBadgeConfig(status: OrderPaymentStatus): {
  variant: BadgeVariant;
  label: string;
} {
  switch (status) {
    case "PENDING":
      return { variant: "warning", label: "Payment Pending" };
    case "AUTHORIZED":
      return { variant: "info", label: "Authorized" };
    case "PAID":
      return { variant: "success", label: "Paid" };
    case "PARTIALLY_REFUNDED":
      return { variant: "warning", label: "Partially Refunded" };
    case "REFUNDED":
      return { variant: "neutral", label: "Refunded" };
    case "FAILED":
      return { variant: "danger", label: "Failed" };
    default:
      return { variant: "neutral", label: status };
  }
}

export function getOrderFulfillmentBadgeConfig(status: OrderFulfillmentStatus): {
  variant: BadgeVariant;
  label: string;
} {
  switch (status) {
    case "UNFULFILLED":
      return { variant: "warning", label: "Unfulfilled" };
    case "PARTIALLY_FULFILLED":
      return { variant: "info", label: "Partially Fulfilled" };
    case "FULFILLED":
      return { variant: "success", label: "Fulfilled" };
    case "CANCELLED":
      return { variant: "neutral", label: "Cancelled" };
    default:
      return { variant: "neutral", label: status };
  }
}

export function getShipmentStatusBadgeConfig(status: ShipmentStatus): {
  variant: BadgeVariant;
  label: string;
} {
  switch (status) {
    case "DISPATCHED":
      return { variant: "info", label: "Dispatched" };
    case "DELIVERED":
      return { variant: "success", label: "Delivered" };
    case "DELIVERY_FAILED":
      return { variant: "danger", label: "Delivery Failed" };
    default:
      return { variant: "neutral", label: status };
  }
}

export function getReturnStatusBadgeConfig(status: ReturnRequestStatus): {
  variant: BadgeVariant;
  label: string;
} {
  switch (status) {
    case "REQUESTED":
      return { variant: "warning", label: "Requested" };
    case "APPROVED":
      return { variant: "info", label: "Approved" };
    case "RECEIVED":
      return { variant: "info", label: "Received" };
    case "REFUNDED":
      return { variant: "success", label: "Refunded" };
    case "REJECTED":
      return { variant: "danger", label: "Rejected" };
    case "CANCELLED":
      return { variant: "neutral", label: "Cancelled" };
    default:
      return { variant: "neutral", label: status };
  }
}

/**
 * Validate partial or full refund amount (in minor currency units).
 */
export function validateOrderRefundAmount(
  amountMinorUnits: number | null | undefined,
  maxRefundableMinorUnits: number,
): string | null {
  if (
    amountMinorUnits === null ||
    amountMinorUnits === undefined ||
    !Number.isFinite(amountMinorUnits)
  ) {
    return "Enter a valid refund amount.";
  }
  if (!Number.isInteger(amountMinorUnits) || amountMinorUnits <= 0) {
    return "Refund amount must be greater than zero.";
  }
  if (amountMinorUnits > maxRefundableMinorUnits) {
    return "Refund amount cannot exceed the remaining refundable balance.";
  }
  return null;
}

export interface OrderLifecycleMetrics {
  totalOrders: number;
  grossRevenue: number;
  needsActionCount: number;
  awaitingDeliveryCount: number;
  completedCount: number;
  cancelledOrRefundedCount: number;
  paidCount: number;
  currency: string;
}

export function calculateOrderLifecycleMetrics(
  orders: OrderDTO[],
): OrderLifecycleMetrics {
  let grossRevenue = 0;
  let needsActionCount = 0;
  let awaitingDeliveryCount = 0;
  let completedCount = 0;
  let cancelledOrRefundedCount = 0;
  let paidCount = 0;
  const currency = orders[0]?.currency || "USD";

  for (const order of orders) {
    const isCancelled = order.status === "CANCELLED";
    const isFullyRefunded = order.paymentStatus === "REFUNDED";
    if (!isCancelled && !isFullyRefunded) {
      grossRevenue += Number(order.grandTotal ?? order.total ?? 0);
    }
    if (
      order.status === "PENDING" ||
      order.status === "CONFIRMED" ||
      order.status === "PROCESSING"
    ) {
      needsActionCount++;
    }
    if (order.status === "SHIPPED") {
      awaitingDeliveryCount++;
    }
    if (order.status === "DELIVERED" || order.status === "COMPLETED") {
      completedCount++;
    }
    if (
      isCancelled ||
      order.paymentStatus === "REFUNDED" ||
      order.paymentStatus === "PARTIALLY_REFUNDED"
    ) {
      cancelledOrRefundedCount++;
    }
    if (order.paymentStatus === "PAID") {
      paidCount++;
    }
  }

  return {
    totalOrders: orders.length,
    grossRevenue,
    needsActionCount,
    awaitingDeliveryCount,
    completedCount,
    cancelledOrRefundedCount,
    paidCount,
    currency,
  };
}

export type LifecycleStageState =
  | "done"
  | "current"
  | "upcoming"
  | "issue"
  | "cancelled"
  | "skipped";

export interface OrderLifecycleStage {
  key: OrderStatus;
  label: string;
  description: string;
  state: LifecycleStageState;
  timestamp: string | null;
  detail?: string | null;
}

const ORDERED_LIFECYCLE_STAGES: ReadonlyArray<{
  key: OrderStatus;
  label: string;
  description: string;
}> = [
  { key: "PENDING", label: "Placed", description: "Order received" },
  { key: "CONFIRMED", label: "Confirmed", description: "Ready to pack" },
  { key: "PROCESSING", label: "Packing", description: "Preparing shipment" },
  { key: "SHIPPED", label: "Shipped", description: "In carrier transit" },
  { key: "DELIVERED", label: "Delivered", description: "Received by customer" },
  { key: "COMPLETED", label: "Completed", description: "Order closed" },
];

/**
 * Derive authoritative lifecycle progression stages from persisted order state,
 * statusHistory transitions, and optional shipment record.
 */
export function getOrderLifecycleStages(
  order: Pick<
    OrderDTO,
    | "status"
    | "createdAt"
    | "updatedAt"
    | "cancelledAt"
    | "cancelReason"
    | "completedAt"
    | "statusHistory"
    | "trackingCarrier"
    | "trackingNumber"
  >,
  shipment?: ShipmentDTO | null,
): OrderLifecycleStage[] {
  const history = order.statusHistory ?? [];
  const reachedTimestamps = new Map<string, string>();
  reachedTimestamps.set("PENDING", order.createdAt);

  for (const entry of history) {
    if (!entry.toStatus.includes(":")) {
      if (!reachedTimestamps.has(entry.toStatus)) {
        reachedTimestamps.set(entry.toStatus, entry.createdAt);
      }
      if (
        entry.fromStatus &&
        !entry.fromStatus.includes(":") &&
        !reachedTimestamps.has(entry.fromStatus)
      ) {
        reachedTimestamps.set(entry.fromStatus, entry.createdAt);
      }
    }
  }

  if (shipment?.dispatchedAt && !reachedTimestamps.has("SHIPPED")) {
    reachedTimestamps.set("SHIPPED", shipment.dispatchedAt);
  }
  if (shipment?.deliveredAt && !reachedTimestamps.has("DELIVERED")) {
    reachedTimestamps.set("DELIVERED", shipment.deliveredAt);
  }
  if (order.completedAt && !reachedTimestamps.has("COMPLETED")) {
    reachedTimestamps.set("COMPLETED", order.completedAt);
  }

  if (order.status === "CANCELLED") {
    const stages: OrderLifecycleStage[] = ORDERED_LIFECYCLE_STAGES.map((stage) => {
      const ts = reachedTimestamps.get(stage.key) ?? null;
      return {
        key: stage.key,
        label: stage.label,
        description: stage.description,
        state: ts ? "done" : "skipped",
        timestamp: ts,
      };
    });
    stages.push({
      key: "CANCELLED",
      label: "Cancelled",
      description: "Order terminated",
      state: "cancelled",
      timestamp:
        order.cancelledAt ?? reachedTimestamps.get("CANCELLED") ?? order.updatedAt,
      detail: order.cancelReason ?? null,
    });
    return stages;
  }

  const currentIdx = ORDERED_LIFECYCLE_STAGES.findIndex(
    (s) => s.key === order.status,
  );
  const deliveryFailed =
    order.status === "SHIPPED" && shipment?.status === "DELIVERY_FAILED";

  return ORDERED_LIFECYCLE_STAGES.map((stage, index) => {
    const recordedTs = reachedTimestamps.get(stage.key) ?? null;

    if (deliveryFailed && stage.key === "DELIVERED") {
      return {
        key: "DELIVERED",
        label: "Delivery Failed",
        description:
          shipment?.carrierStatus || "Carrier could not complete delivery",
        state: "issue",
        timestamp: shipment?.failedAt ?? order.updatedAt,
        detail: shipment?.carrierName ?? null,
      };
    }

    let state: LifecycleStageState = "upcoming";
    let timestamp: string | null = recordedTs;
    let detail: string | null = null;

    if (order.status === "COMPLETED") {
      state = "done";
      if (!timestamp && stage.key === "COMPLETED") {
        timestamp = order.completedAt ?? order.updatedAt;
      }
    } else if (currentIdx >= 0) {
      if (index < currentIdx) {
        state = "done";
      } else if (index === currentIdx) {
        state = deliveryFailed ? "done" : "current";
        if (!timestamp) {
          timestamp = order.updatedAt;
        }
      }
    }

    if (stage.key === "SHIPPED" && (shipment || order.trackingNumber)) {
      const carrier = shipment?.carrierName || order.trackingCarrier;
      const awb = shipment?.trackingNumber || order.trackingNumber;
      detail = carrier && awb ? `${carrier} • ${awb}` : carrier || awb || null;
    }

    return {
      key: stage.key,
      label: stage.label,
      description: stage.description,
      state,
      timestamp,
      detail,
    };
  });
}

export type UnifiedTimelineCategory =
  | "order"
  | "payment"
  | "shipment"
  | "refund"
  | "return";

export type UnifiedTimelineTone =
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "danger";

export interface UnifiedTimelineEvent {
  id: string;
  category: UnifiedTimelineCategory;
  tone: UnifiedTimelineTone;
  title: string;
  subtitle?: string | null;
  actorLabel: string;
  timestamp: string;
  badgeText?: string | null;
}

function resolveActorDisplayName(
  actorType: string | null | undefined,
  actorId: string | null | undefined,
  actorNames?: Record<string, string>,
): string {
  const mapped = actorId && actorNames ? actorNames[actorId] : undefined;
  switch (actorType) {
    case "MERCHANT":
      return mapped ? `${mapped} (Staff)` : "Merchant";
    case "CUSTOMER":
      return mapped ? `${mapped} (Customer)` : "Customer";
    case "SYSTEM":
    default:
      return mapped || "System";
  }
}

function formatHistoryTransitionTitle(
  fromStatus: string | null,
  toStatus: string,
): {
  title: string;
  category: UnifiedTimelineCategory;
  tone: UnifiedTimelineTone;
} {
  if (toStatus === "shipment:DELIVERY_FAILED") {
    return {
      title: "Delivery attempt failed",
      category: "shipment",
      tone: "danger",
    };
  }
  if (toStatus.startsWith("payment:")) {
    const nextPayment = toStatus.replace("payment:", "");
    const tone: UnifiedTimelineTone =
      nextPayment === "PAID"
        ? "success"
        : nextPayment === "FAILED"
          ? "danger"
          : nextPayment === "REFUNDED" || nextPayment === "PARTIALLY_REFUNDED"
            ? "warning"
            : "info";
    return {
      title: `Payment status updated to ${nextPayment}`,
      category: "payment",
      tone,
    };
  }
  if (toStatus.startsWith("fulfillment:")) {
    const nextFulfillment = toStatus.replace("fulfillment:", "");
    return {
      title: `Fulfillment updated to ${nextFulfillment}`,
      category: "shipment",
      tone: nextFulfillment === "FULFILLED" ? "success" : "info",
    };
  }

  const tone: UnifiedTimelineTone =
    toStatus === "DELIVERED" || toStatus === "COMPLETED"
      ? "success"
      : toStatus === "CANCELLED"
        ? "danger"
        : toStatus === "SHIPPED" || toStatus === "CONFIRMED" || toStatus === "PROCESSING"
          ? "info"
          : "neutral";

  return {
    title: fromStatus ? `${fromStatus} → ${toStatus}` : toStatus,
    category: "order",
    tone,
  };
}

/**
 * Merge persisted order status history, shipment milestones, payment attempts,
 * refund records, and return (RMA) events into a chronological audit feed.
 */
export function buildUnifiedOrderTimeline(params: {
  order: OrderDTO;
  shipment?: ShipmentDTO | null;
  refundSummary?: OrderRefundSummaryDTO | null;
  paymentSummary?: OrderPaymentSummary | null;
  returns?: ReturnRequestDTO[];
  actorNames?: Record<string, string>;
}): UnifiedTimelineEvent[] {
  const { order, shipment, refundSummary, paymentSummary, returns, actorNames } =
    params;
  const events: UnifiedTimelineEvent[] = [];
  const history = order.statusHistory ?? [];

  const hasInitialPending = history.some(
    (h) => h.toStatus === "PENDING" && !h.fromStatus,
  );
  if (!hasInitialPending) {
    events.push({
      id: `order-created-${order.id}`,
      category: "order",
      tone: "neutral",
      title: `Order #${order.orderNumber} placed`,
      subtitle: `${getOrderItemCount(order)} item(s) • ${formatOrderPrice(order.grandTotal, order.currency)}`,
      actorLabel: order.customerId
        ? resolveActorDisplayName("CUSTOMER", order.customerId, actorNames)
        : "Customer",
      timestamp: order.createdAt,
      badgeText: "PLACED",
    });
  }

  let hasDeliveryFailedHistory = false;
  for (const h of history) {
    if (h.toStatus === "shipment:DELIVERY_FAILED") {
      hasDeliveryFailedHistory = true;
    }
    const meta = formatHistoryTransitionTitle(h.fromStatus, h.toStatus);
    events.push({
      id: `history-${h.id}`,
      category: meta.category,
      tone: meta.tone,
      title: meta.title,
      subtitle: h.reason,
      actorLabel: resolveActorDisplayName(h.actorType, h.actorId, actorNames),
      timestamp: h.createdAt,
      badgeText: h.toStatus,
    });
  }

  if (paymentSummary) {
    if (paymentSummary.reconciliationReason) {
      events.push({
        id: `payment-reconcile-${paymentSummary.paymentId}`,
        category: "payment",
        tone: "warning",
        title: "Payment requires reconciliation",
        subtitle: paymentSummary.reconciliationReason,
        actorLabel: "Payment Gateway",
        timestamp: paymentSummary.updatedAt || paymentSummary.createdAt || order.updatedAt,
        badgeText: paymentSummary.isDemo ? "DEMO" : paymentSummary.provider,
      });
    }

    for (const attempt of paymentSummary.attempts ?? []) {
      const tone: UnifiedTimelineTone =
        attempt.status === "CAPTURED"
          ? "success"
          : attempt.status === "FAILED" || attempt.status === "REQUIRES_RECONCILIATION"
            ? "danger"
            : attempt.status === "AUTHORIZED"
              ? "info"
              : "neutral";
      const detailParts: string[] = [];
      if (attempt.providerPaymentId) {
        detailParts.push(`Ref: ${attempt.providerPaymentId}`);
      } else if (attempt.providerOrderId) {
        detailParts.push(`Gateway order: ${attempt.providerOrderId}`);
      }
      if (attempt.failureMessage || attempt.failureCode) {
        detailParts.push(
          [attempt.failureCode, attempt.failureMessage].filter(Boolean).join(": "),
        );
      }
      events.push({
        id: `attempt-${attempt.id}`,
        category: "payment",
        tone,
        title: `Payment attempt ${attempt.attemptNumber ? `#${attempt.attemptNumber} ` : ""}${attempt.status.toLowerCase()}`,
        subtitle: detailParts.join(" • ") || `Provider: ${attempt.provider}`,
        actorLabel: paymentSummary.isDemo ? "Demo Payment Gateway" : attempt.provider,
        timestamp: attempt.createdAt,
        badgeText: attempt.status,
      });
    }
  }

  if (shipment) {
    events.push({
      id: `shipment-dispatched-${shipment.id}`,
      category: "shipment",
      tone: "info",
      title: `Dispatched via ${shipment.carrierName}`,
      subtitle: shipment.trackingNumber
        ? `Tracking: ${shipment.trackingNumber}${shipment.carrierStatus ? ` • ${shipment.carrierStatus}` : ""}`
        : shipment.carrierStatus || `Provider: ${shipment.providerCode}`,
      actorLabel: "Fulfillment",
      timestamp: shipment.dispatchedAt,
      badgeText: shipment.providerCode,
    });

    if (shipment.deliveredAt) {
      events.push({
        id: `shipment-delivered-${shipment.id}`,
        category: "shipment",
        tone: "success",
        title: "Shipment confirmed delivered",
        subtitle: shipment.carrierStatus || shipment.carrierName,
        actorLabel: shipment.carrierName,
        timestamp: shipment.deliveredAt,
        badgeText: "DELIVERED",
      });
    }

    if (shipment.failedAt && !hasDeliveryFailedHistory) {
      events.push({
        id: `shipment-failed-${shipment.id}`,
        category: "shipment",
        tone: "danger",
        title: "Delivery attempt failed",
        subtitle: shipment.carrierStatus || "Carrier reported delivery issue",
        actorLabel: shipment.carrierName,
        timestamp: shipment.failedAt,
        badgeText: "DELIVERY_FAILED",
      });
    }
  }

  for (const ref of (refundSummary?.refunds ?? []) as RefundDTO[]) {
    const tone: UnifiedTimelineTone =
      ref.status === "SUCCEEDED"
        ? "warning"
        : ref.status === "FAILED"
          ? "danger"
          : "info";
    events.push({
      id: `refund-${ref.id}`,
      category: "refund",
      tone,
      title: `Refund ${ref.status.toLowerCase()} (${formatOrderPrice(ref.amount, ref.currency)})`,
      subtitle:
        [ref.reason, ref.providerRefundId ? `Ref: ${ref.providerRefundId}` : null]
          .filter(Boolean)
          .join(" • ") || `Via ${ref.provider}`,
      actorLabel: ref.provider,
      timestamp: ref.createdAt,
      badgeText: ref.status,
    });
  }

  for (const ret of returns ?? []) {
    if (ret.events && ret.events.length > 0) {
      for (const ev of ret.events) {
        const tone: UnifiedTimelineTone =
          ev.toStatus === "REFUNDED"
            ? "success"
            : ev.toStatus === "REJECTED"
              ? "danger"
              : ev.toStatus === "REQUESTED"
                ? "warning"
                : "info";
        events.push({
          id: `return-ev-${ev.id}`,
          category: "return",
          tone,
          title: `Return ${ret.returnNumber}: ${ev.toStatus.toLowerCase()}`,
          subtitle: ev.reason || ret.reason,
          actorLabel: resolveActorDisplayName(ev.actorType, ev.actorId, actorNames),
          timestamp: ev.createdAt,
          badgeText: ev.toStatus,
        });
      }
    } else {
      events.push({
        id: `return-req-${ret.id}`,
        category: "return",
        tone: ret.status === "REFUNDED" ? "success" : "warning",
        title: `Return ${ret.returnNumber}: ${ret.status.toLowerCase()}`,
        subtitle: ret.reason,
        actorLabel: resolveActorDisplayName("CUSTOMER", ret.customerId, actorNames),
        timestamp: ret.requestedAt,
        badgeText: ret.status,
      });
    }
  }

  return events.sort((a, b) => {
    const diff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    if (!Number.isNaN(diff) && diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}
