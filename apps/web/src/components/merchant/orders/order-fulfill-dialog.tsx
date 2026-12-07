"use client";

import React, { useState } from "react";
import type { OrderDTO, OrderFulfillmentStatus } from "@calcart/orders";
import {
  Alert,
  Button,
  Dialog,
  FormField,
  Input,
  Select,
  Textarea,
} from "@calcart/ui";
import { ApiClientError, apiClient } from "../../../lib/api-client";
import { getOrderRecipientName } from "../../../lib/merchant-order-helpers";
import { Truck } from "lucide-react";

export interface OrderFulfillDialogProps {
  storeId: string;
  order: OrderDTO | null;
  isOpen: boolean;
  userRole?: string;
  onClose: () => void;
  onSuccess: (updatedOrder: OrderDTO) => void;
}

export function OrderFulfillDialog({
  storeId,
  order,
  isOpen,
  onClose,
  onSuccess,
}: OrderFulfillDialogProps) {
  const [fulfillmentStatus, setFulfillmentStatus] = useState<
    Extract<OrderFulfillmentStatus, "FULFILLED" | "PARTIALLY_FULFILLED">
  >("FULFILLED");
  const [carrier, setCarrier] = useState<string>("");
  const [trackingNumber, setTrackingNumber] = useState<string>("");
  const [trackingUrl, setTrackingUrl] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  if (!isOpen || !order) return null;

  const handleClose = () => {
    if (isSubmitting) return;
    setFulfillmentStatus("FULFILLED");
    setCarrier("");
    setTrackingNumber("");
    setTrackingUrl("");
    setNotes("");
    setSubmitError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !order) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const updatedOrder = await apiClient.post<OrderDTO>(
        `/api/v1/stores/${encodeURIComponent(storeId)}/orders/${encodeURIComponent(order.id)}/fulfill`,
        {
          fulfillmentStatus,
          trackingCompany: carrier.trim() || undefined,
          trackingNumber: trackingNumber.trim() || undefined,
          trackingUrl: trackingUrl.trim() || undefined,
          reason: notes.trim() || undefined,
        },
      );

      handleClose();
      onSuccess(updatedOrder);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 403) {
          setSubmitError(
            "Access Denied: Fulfilling an order requires at least staff permissions.",
          );
        } else if (err.status === 400 && err.message.includes("cancelled")) {
          setSubmitError("Cannot fulfill an order that has been cancelled.");
        } else {
          setSubmitError(err.message || "Failed to update order fulfillment.");
        }
      } else {
        setSubmitError(
          err instanceof Error
            ? err.message
            : "An unexpected network error occurred.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const recipientName = getOrderRecipientName(order);
  const itemCount = order.items?.reduce((acc, i) => acc + i.quantity, 0) ?? 0;

  return (
    <Dialog
      isOpen={isOpen}
      onClose={handleClose}
      title={`Fulfill Order #${order.orderNumber}`}
      description="Mark purchased items as fulfilled and record shipment tracking details"
      size="md"
      footer={
        <div className="flex gap-2.5 justify-end w-full pt-2">
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={isSubmitting}
            type="button"
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            loading={isSubmitting}
            type="submit"
            className="gap-1.5"
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Confirm Fulfillment</span>
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {submitError && (
          <Alert variant="danger" title="Fulfillment Failed">
            {submitError}
          </Alert>
        )}

        {/* Order Summary Box */}
        <div className="bg-muted/40 border border-border/50 rounded-lg p-3 text-xs space-y-1">
          <div className="font-semibold text-foreground text-sm">
            Recipient: {recipientName}
          </div>
          <div className="text-muted-foreground">
            Items to ship: {itemCount} {itemCount === 1 ? "unit" : "units"} ({order.items?.length ?? 0} line items)
          </div>
          <div className="text-muted-foreground text-[11px]">
            {fulfillmentStatus === "PARTIALLY_FULFILLED"
              ? "Records partial fulfillment progress without transitioning the order to Shipped yet."
              : "Marks fulfillment complete, transitions Confirmed/Processing orders to Shipped, and logs the update. Use Dispatch order to generate a printable shipping label."}
          </div>
        </div>

        {/* Fulfillment Scope */}
        <FormField
          label="Fulfillment Scope"
          helperText="Choose Partial if remaining items will ship separately"
          htmlFor="fulfillment-scope-select"
        >
          <Select
            id="fulfillment-scope-select"
            value={fulfillmentStatus}
            onChange={(e) =>
              setFulfillmentStatus(
                e.target.value as Extract<
                  OrderFulfillmentStatus,
                  "FULFILLED" | "PARTIALLY_FULFILLED"
                >,
              )
            }
            disabled={isSubmitting}
          >
            <option value="FULFILLED">Full Fulfillment (Mark Fulfilled)</option>
            <option value="PARTIALLY_FULFILLED">
              Partial Fulfillment (Partially Fulfilled)
            </option>
          </Select>
        </FormField>

        {/* Carrier / Shipping Partner */}
        <FormField
          label="Shipping Carrier / Partner"
          helperText="e.g. FedEx, BlueDart, Delhivery, DHL, UPS"
          htmlFor="carrier-input"
        >
          <Input
            id="carrier-input"
            value={carrier}
            onChange={(e) => setCarrier(e.target.value)}
            placeholder="e.g. BlueDart"
            disabled={isSubmitting}
          />
        </FormField>

        {/* Tracking Number */}
        <FormField
          label="Tracking Number / Waybill ID"
          helperText="Shipment tracking code provided to the customer"
          htmlFor="tracking-input"
        >
          <Input
            id="tracking-input"
            value={trackingNumber}
            onChange={(e) => setTrackingNumber(e.target.value)}
            placeholder="e.g. TRK-9821479102"
            disabled={isSubmitting}
          />
        </FormField>

        {/* Tracking URL */}
        <FormField
          label="Tracking URL (Optional)"
          helperText="Direct link customers can open to track the shipment"
          htmlFor="tracking-url-input"
        >
          <Input
            id="tracking-url-input"
            type="url"
            value={trackingUrl}
            onChange={(e) => setTrackingUrl(e.target.value)}
            placeholder="https://bluedart.com/tracking/TRK-9821479102"
            disabled={isSubmitting}
          />
        </FormField>

        {/* Notes */}
        <FormField
          label="Fulfillment Notes (Optional)"
          helperText="Internal notes or dispatch details"
          htmlFor="notes-input"
        >
          <Textarea
            id="notes-input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Dispatched from primary warehouse via express air cargo"
            rows={2}
            disabled={isSubmitting}
          />
        </FormField>
      </form>
    </Dialog>
  );
}
