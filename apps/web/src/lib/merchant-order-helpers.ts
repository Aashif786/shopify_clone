import { getCurrencyMetadata } from "@calcart/types";
import type {
  MerchantOrderStatusTarget,
  OrderAddressDTO,
  OrderDTO,
  OrderFulfillmentStatus,
  OrderPaymentStatus,
  OrderStatus,
} from "@calcart/orders";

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
 * Extract recipient or customer name from order addresses.
 */
export function getOrderRecipientName(order: OrderDTO): string {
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
