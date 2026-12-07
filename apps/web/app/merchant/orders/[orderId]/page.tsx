"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { OrderDTO, ShipmentDTO } from "@calcart/orders";
import type { OrderRefundSummaryDTO } from "@calcart/payments";
import type { ReturnRequestDTO } from "@calcart/returns";
import {
  Alert,
  Button,
  Dialog,
  EmptyState,
  FormField,
  Input,
  Spinner,
} from "@calcart/ui";
import { MerchantShell } from "../../../../src/components/merchant/MerchantShell";
import { OrderCancelDialog } from "../../../../src/components/merchant/orders/order-cancel-dialog";
import { OrderDispatchDialog } from "../../../../src/components/merchant/orders/order-dispatch-dialog";
import { OrderFulfillDialog } from "../../../../src/components/merchant/orders/order-fulfill-dialog";
import { OrderRefundDialog } from "../../../../src/components/merchant/orders/order-refund-dialog";
import { OrderDetailsView } from "../../../../src/components/merchant/orders/order-details-view";
import { useAuth } from "../../../../src/context/auth-context";
import { useStore } from "../../../../src/context/store-context";
import { ApiClientError, apiClient } from "../../../../src/lib/api-client";
import type {
  NextOrderAction,
  OrderLifecycleResponse,
  OrderPaymentSummary,
} from "../../../../src/lib/merchant-order-helpers";
import { ArrowLeft, RefreshCw } from "lucide-react";

interface OrderDetailPageProps {
  params: Promise<{ orderId: string }>;
}

export default function MerchantOrderDetailPage({
  params,
}: OrderDetailPageProps) {
  const { orderId } = use(params);
  const { user, logout } = useAuth();
  const {
    activeStore,
    stores,
    selectStore,
    isLoading: isStoreLoading,
  } = useStore();

  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [shipment, setShipment] = useState<ShipmentDTO | null>(null);
  const [refundSummary, setRefundSummary] =
    useState<OrderRefundSummaryDTO | null>(null);
  const [paymentSummary, setPaymentSummary] =
    useState<OrderPaymentSummary | null>(null);
  const [returns, setReturns] = useState<ReturnRequestDTO[]>([]);
  const [actorNames, setActorNames] = useState<Record<string, string>>({});

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState<boolean>(false);
  const [isFulfillModalOpen, setIsFulfillModalOpen] = useState<boolean>(false);
  const [isDispatchOpen, setIsDispatchOpen] = useState(false);
  const [isRefundModalOpen, setIsRefundModalOpen] = useState<boolean>(false);
  const [isDeliveryFailedOpen, setIsDeliveryFailedOpen] =
    useState<boolean>(false);
  const [deliveryFailedReason, setDeliveryFailedReason] = useState<string>(
    "Customer unavailable / Delivery attempted",
  );
  const [deliveryFailedError, setDeliveryFailedError] = useState<string | null>(
    null,
  );

  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isAdvancingStatus, setIsAdvancingStatus] = useState<boolean>(false);
  const [isMarkingPaid, setIsMarkingPaid] = useState<boolean>(false);
  const [isMarkingDelivered, setIsMarkingDelivered] = useState(false);
  const [isMarkingDeliveryFailed, setIsMarkingDeliveryFailed] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const userRole = activeStore?.role;

  const applyLifecycleSnapshot = useCallback(
    (snapshot: OrderLifecycleResponse) => {
      setOrder(snapshot.order);
      setShipment(snapshot.shipment);
      setRefundSummary(snapshot.refundSummary);
      setPaymentSummary(snapshot.paymentSummary);
      setReturns(snapshot.returns ?? []);
      setActorNames(snapshot.actorNames ?? {});
    },
    [],
  );

  const refreshLifecycleSilent = useCallback(
    async (storeId: string) => {
      try {
        const snapshot = await apiClient.get<OrderLifecycleResponse>(
          `/api/v1/stores/${encodeURIComponent(storeId)}/orders/${encodeURIComponent(orderId)}/lifecycle`,
        );
        applyLifecycleSnapshot(snapshot);
      } catch {
        // Keep current state if background refresh fails
      }
    },
    [orderId, applyLifecycleSnapshot],
  );

  const loadOrderDetail = useCallback(
    async (storeId: string) => {
      setIsLoading(true);
      setError(null);

      try {
        const snapshot = await apiClient.get<OrderLifecycleResponse>(
          `/api/v1/stores/${encodeURIComponent(storeId)}/orders/${encodeURIComponent(orderId)}/lifecycle`,
        );
        applyLifecycleSnapshot(snapshot);
      } catch (err: unknown) {
        if (err instanceof ApiClientError) {
          if (err.status === 404) {
            setError("Order was not found in this store.");
          } else if (err.status === 403) {
            setError("You do not have permission to view this order.");
          } else {
            setError(err.message || "Failed to load order details.");
          }
        } else {
          setError(
            err instanceof Error
              ? err.message
              : "An unexpected error occurred while loading order.",
          );
        }
        setOrder(null);
      } finally {
        setIsLoading(false);
      }
    },
    [orderId, applyLifecycleSnapshot],
  );

  useEffect(() => {
    if (activeStore?.id) {
      loadOrderDetail(activeStore.id);
    } else {
      setIsLoading(false);
      setOrder(null);
    }
  }, [activeStore?.id, loadOrderDetail]);

  const handleCancelSuccess = (updatedOrder: OrderDTO) => {
    setOrder(updatedOrder);
    setIsCancelModalOpen(false);
    setSuccessMessage(
      `Order #${updatedOrder.orderNumber} has been cancelled and reserved inventory was released back to stock.`,
    );
    if (activeStore?.id) {
      void refreshLifecycleSilent(activeStore.id);
    }
  };

  const handleFulfillSuccess = (updatedOrder: OrderDTO) => {
    setOrder(updatedOrder);
    setIsFulfillModalOpen(false);
    setSuccessMessage(
      updatedOrder.fulfillmentStatus === "PARTIALLY_FULFILLED"
        ? `Order #${updatedOrder.orderNumber} updated to partially fulfilled.`
        : `Order #${updatedOrder.orderNumber} has been successfully fulfilled.`,
    );
    if (activeStore?.id) {
      void refreshLifecycleSilent(activeStore.id);
    }
  };

  const handleAdvanceStatus = async (toStatus: NextOrderAction["toStatus"]) => {
    if (!activeStore?.id || !order || isAdvancingStatus || !toStatus) return;

    setIsAdvancingStatus(true);
    setStatusError(null);
    setSuccessMessage(null);
    try {
      // If marking DELIVERED on a dispatched shipment, route through shipments PATCH
      // so shipments.status and delivered_at remain synchronized with orders.status.
      if (toStatus === "DELIVERED" && shipment) {
        const res = await apiClient.patch<{
          order: OrderDTO;
          shipment: ShipmentDTO;
        }>(
          `/api/v1/stores/${encodeURIComponent(activeStore.id)}/orders/${encodeURIComponent(order.id)}/shipments`,
          { status: "DELIVERED", carrierStatus: "Delivered" },
        );
        setOrder(res.order);
        setShipment(res.shipment);
        setSuccessMessage(
          `Order #${res.order.orderNumber} shipment marked as delivered.`,
        );
      } else {
        const updatedOrder = await apiClient.post<OrderDTO>(
          `/api/v1/stores/${encodeURIComponent(activeStore.id)}/orders/${encodeURIComponent(order.id)}/status`,
          { toStatus },
        );
        setOrder(updatedOrder);
        setSuccessMessage(
          `Order #${updatedOrder.orderNumber} is now ${updatedOrder.status.toLowerCase()}.`,
        );
      }
      void refreshLifecycleSilent(activeStore.id);
    } catch (err: unknown) {
      if (err instanceof ApiClientError && err.status === 403) {
        setStatusError(
          "Access denied: updating an order's status requires at least staff permissions.",
        );
      } else if (err instanceof ApiClientError) {
        setStatusError(err.message || "The order status could not be updated.");
      } else {
        setStatusError(
          err instanceof Error
            ? err.message
            : "The order status could not be updated.",
        );
      }
    } finally {
      setIsAdvancingStatus(false);
    }
  };

  const handleRefundSuccess = (updatedOrder: OrderDTO, message: string) => {
    setOrder(updatedOrder);
    setIsRefundModalOpen(false);
    setSuccessMessage(message);
    if (activeStore?.id) {
      void refreshLifecycleSilent(activeStore.id);
    }
  };

  const handleMarkPaid = async () => {
    if (!activeStore?.id || !order || isMarkingPaid) return;
    if (
      !confirm(
        `Confirm cash collection for Order #${order.orderNumber}? This will mark the order's payment as PAID.`,
      )
    ) {
      return;
    }

    setIsMarkingPaid(true);
    setStatusError(null);
    setSuccessMessage(null);
    try {
      const res = await apiClient.post<{ order: OrderDTO; payment: unknown }>(
        `/api/v1/stores/${encodeURIComponent(activeStore.id)}/orders/${encodeURIComponent(order.id)}/mark-paid`,
        { reason: "Cash collected on delivery" },
      );
      setOrder(res.order);
      setSuccessMessage(
        `Order #${res.order.orderNumber} payment marked as PAID.`,
      );
      void refreshLifecycleSilent(activeStore.id);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setStatusError(err.message || "Failed to mark order as paid.");
      } else {
        setStatusError(
          err instanceof Error
            ? err.message
            : "Failed to mark order as paid.",
        );
      }
    } finally {
      setIsMarkingPaid(false);
    }
  };

  const handleMarkDelivered = async () => {
    if (!activeStore?.id || !order || isMarkingDelivered) return;
    if (
      !confirm(
        `Mark shipment for Order #${order.orderNumber} as DELIVERED? This will transition the order status to Delivered.`,
      )
    ) {
      return;
    }

    setIsMarkingDelivered(true);
    setStatusError(null);
    setSuccessMessage(null);
    try {
      const res = await apiClient.patch<{
        order: OrderDTO;
        shipment: ShipmentDTO;
      }>(
        `/api/v1/stores/${encodeURIComponent(activeStore.id)}/orders/${encodeURIComponent(order.id)}/shipments`,
        { status: "DELIVERED", carrierStatus: "Delivered" },
      );
      setOrder(res.order);
      setShipment(res.shipment);
      setSuccessMessage(
        `Order #${res.order.orderNumber} shipment marked as DELIVERED.`,
      );
      void refreshLifecycleSilent(activeStore.id);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setStatusError(err.message || "Failed to mark shipment as delivered.");
      } else {
        setStatusError(
          err instanceof Error
            ? err.message
            : "Failed to mark shipment as delivered.",
        );
      }
    } finally {
      setIsMarkingDelivered(false);
    }
  };

  const handleOpenDeliveryFailed = () => {
    setDeliveryFailedReason("Customer unavailable / Delivery attempted");
    setDeliveryFailedError(null);
    setIsDeliveryFailedOpen(true);
  };

  const handleSubmitDeliveryFailed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore?.id || !order || isMarkingDeliveryFailed) return;

    const trimmed = deliveryFailedReason.trim();
    if (!trimmed) {
      setDeliveryFailedError("Provide a carrier status or failure reason.");
      return;
    }

    setIsMarkingDeliveryFailed(true);
    setDeliveryFailedError(null);
    setStatusError(null);
    setSuccessMessage(null);
    try {
      const res = await apiClient.patch<{
        order: OrderDTO;
        shipment: ShipmentDTO;
      }>(
        `/api/v1/stores/${encodeURIComponent(activeStore.id)}/orders/${encodeURIComponent(order.id)}/shipments`,
        {
          status: "DELIVERY_FAILED",
          carrierStatus: trimmed,
          reason: trimmed,
        },
      );
      setOrder(res.order);
      setShipment(res.shipment);
      setIsDeliveryFailedOpen(false);
      setSuccessMessage(
        `Recorded failed delivery attempt for Order #${res.order.orderNumber}.`,
      );
      void refreshLifecycleSilent(activeStore.id);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setDeliveryFailedError(
          err.message || "Could not record delivery failure.",
        );
      } else {
        setDeliveryFailedError(
          err instanceof Error
            ? err.message
            : "Could not record delivery failure.",
        );
      }
    } finally {
      setIsMarkingDeliveryFailed(false);
    }
  };

  return (
    <MerchantShell
      activePath="/merchant/orders"
      currentStore={activeStore}
      stores={stores}
      onSelectStore={selectStore}
      userName={user?.name || "Merchant"}
      userEmail={user?.email}
      userRole={userRole}
      onLogout={logout}
      title={order ? `Order #${order.orderNumber}` : "Order Details"}
      subtitle="View customer order items, payment status, fulfillment pipeline, returns, and order lifecycle history"
    >
      <div className="space-y-6">
        {/* Success Alert */}
        {successMessage && (
          <Alert
            variant="success"
            title="Success"
            onDismiss={() => setSuccessMessage(null)}
          >
            {successMessage}
          </Alert>
        )}

        {/* Status change error */}
        {statusError && (
          <Alert
            variant="danger"
            title="Could not update order"
            onDismiss={() => setStatusError(null)}
          >
            {statusError}
          </Alert>
        )}

        {/* Loading Spinner */}
        {(isStoreLoading || (isLoading && !order)) && (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Spinner size="lg" label="Loading order details..." />
            <span className="text-xs text-muted-foreground font-medium">
              Loading order lifecycle, payment attempts, shipment, and returns...
            </span>
          </div>
        )}

        {/* No Store Selected */}
        {!isStoreLoading && !activeStore && (
          <EmptyState
            title="No Store Selected"
            description="Please select an active store to view order details."
            action={
              <Link href="/merchant/stores" className="btn btn-primary">
                Select Store
              </Link>
            }
          />
        )}

        {/* Error / Not Found */}
        {!isLoading && error && activeStore && (
          <EmptyState
            title="Order Not Found"
            description={error}
            action={
              <div className="flex gap-2">
                <Link
                  href="/merchant/orders"
                  className="btn btn-outline inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Orders</span>
                </Link>
                <Button
                  variant="primary"
                  onClick={() => loadOrderDetail(activeStore.id)}
                  className="gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </Button>
              </div>
            }
          />
        )}

        {/* Order Details View */}
        {!isLoading && !error && order && activeStore && (
          <OrderDetailsView
            order={order}
            userRole={userRole}
            onOpenCancel={() => setIsCancelModalOpen(true)}
            onOpenFulfill={() => setIsFulfillModalOpen(true)}
            refundSummary={refundSummary}
            onOpenRefund={() => setIsRefundModalOpen(true)}
            onAdvanceStatus={handleAdvanceStatus}
            onDispatch={() => setIsDispatchOpen(true)}
            isAdvancingStatus={isAdvancingStatus}
            shipment={shipment}
            paymentSummary={paymentSummary}
            returns={returns}
            actorNames={actorNames}
            onMarkPaid={handleMarkPaid}
            isMarkingPaid={isMarkingPaid}
            onMarkDelivered={handleMarkDelivered}
            isMarkingDelivered={isMarkingDelivered}
            onMarkDeliveryFailed={handleOpenDeliveryFailed}
            isMarkingDeliveryFailed={isMarkingDeliveryFailed}
            onRefreshLifecycle={() => refreshLifecycleSilent(activeStore.id)}
          />
        )}
      </div>

      {/* Cancellation Modal */}
      {activeStore && order && (
        <OrderCancelDialog
          storeId={activeStore.id}
          order={order}
          isOpen={isCancelModalOpen}
          userRole={userRole}
          onClose={() => setIsCancelModalOpen(false)}
          onSuccess={handleCancelSuccess}
        />
      )}

      {/* Dispatch Modal */}
      {activeStore && order && (
        <OrderDispatchDialog
          storeId={activeStore.id}
          order={order}
          isOpen={isDispatchOpen}
          onClose={() => setIsDispatchOpen(false)}
          onSuccess={(updatedOrder, recorded) => {
            setOrder(updatedOrder);
            setShipment(recorded);
            setIsDispatchOpen(false);
            setSuccessMessage(
              `Order #${updatedOrder.orderNumber} was dispatched with ${recorded.carrierName}.`,
            );
            void refreshLifecycleSilent(activeStore.id);
          }}
        />
      )}

      {/* Fulfillment Modal */}
      {activeStore && order && (
        <OrderFulfillDialog
          storeId={activeStore.id}
          order={order}
          isOpen={isFulfillModalOpen}
          userRole={userRole}
          onClose={() => setIsFulfillModalOpen(false)}
          onSuccess={handleFulfillSuccess}
        />
      )}

      {/* Refund Modal */}
      {activeStore && order && (
        <OrderRefundDialog
          storeId={activeStore.id}
          order={order}
          refundSummary={refundSummary}
          isOpen={isRefundModalOpen}
          userRole={userRole}
          onClose={() => setIsRefundModalOpen(false)}
          onSuccess={handleRefundSuccess}
        />
      )}

      {/* Delivery Failed Dialog */}
      {activeStore && order && (
        <Dialog
          isOpen={isDeliveryFailedOpen}
          onClose={() => {
            if (!isMarkingDeliveryFailed) setIsDeliveryFailedOpen(false);
          }}
          title={`Report Delivery Failure (#${order.orderNumber})`}
          description="Record why the carrier could not deliver this shipment. This event is preserved on the order audit trail."
          size="sm"
          footer={
            <div className="flex gap-2.5 justify-end w-full pt-2">
              <Button
                variant="outline"
                type="button"
                disabled={isMarkingDeliveryFailed}
                onClick={() => setIsDeliveryFailedOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                type="button"
                loading={isMarkingDeliveryFailed}
                onClick={handleSubmitDeliveryFailed}
              >
                Record Delivery Failure
              </Button>
            </div>
          }
        >
          <form onSubmit={handleSubmitDeliveryFailed} className="space-y-3">
            {deliveryFailedError && (
              <Alert variant="danger" title="Could not update shipment">
                {deliveryFailedError}
              </Alert>
            )}
            <FormField
              label="Carrier Status / Failure Reason"
              htmlFor="delivery-failed-reason"
              required
              helperText="Shown to merchant audit log and carrier status box"
            >
              <Input
                id="delivery-failed-reason"
                value={deliveryFailedReason}
                onChange={(e) => setDeliveryFailedReason(e.target.value)}
                disabled={isMarkingDeliveryFailed}
                placeholder="e.g. Customer unavailable after 2 attempts"
              />
            </FormField>
          </form>
        </Dialog>
      )}
    </MerchantShell>
  );
}
