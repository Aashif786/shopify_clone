"use client";

import React, { useMemo, useRef, useState } from "react";
import type { OrderDTO } from "@calcart/orders";
import type { OrderRefundSummaryDTO } from "@calcart/payments";
import { getCurrencyMetadata } from "@calcart/types";
import {
  Alert,
  Button,
  Dialog,
  FormField,
  Input,
  Textarea,
} from "@calcart/ui";
import { ApiClientError, apiClient } from "../../../lib/api-client";
import {
  formatOrderPrice,
  validateOrderRefundAmount,
} from "../../../lib/merchant-order-helpers";

export interface OrderRefundDialogProps {
  storeId: string;
  order: OrderDTO | null;
  refundSummary?: OrderRefundSummaryDTO | null;
  isOpen: boolean;
  userRole?: string;
  onClose: () => void;
  onSuccess: (updatedOrder: OrderDTO, message: string) => void;
}

export function OrderRefundDialog({
  storeId,
  order,
  refundSummary,
  isOpen,
  userRole,
  onClose,
  onSuccess,
}: OrderRefundDialogProps) {
  const [refundMode, setRefundMode] = useState<"full" | "partial">("full");
  const [partialAmountInput, setPartialAmountInput] = useState<string>("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [reason, setReason] = useState<string>("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const idempotencyKeyRef = useRef<string | null>(null);
  const idempotencyPayloadRef = useRef<string | null>(null);

  const currency = order?.currency || "USD";
  const { decimals, symbol } = useMemo(
    () => getCurrencyMetadata(currency),
    [currency],
  );
  const scaleFactor = Math.pow(10, decimals);

  if (!isOpen || !order) return null;

  const isStaff = userRole === "staff";

  // Authoritative calculations from summary or order
  const orderTotal =
    refundSummary?.capturedAmount ?? order.grandTotal ?? order.total ?? 0;
  const previouslyRefunded = refundSummary?.refundedAmount ?? 0;
  const remainingRefundable = refundSummary
    ? refundSummary.remainingRefundable
    : Math.max(0, orderTotal - previouslyRefunded);

  const parsedPartialMinorUnits = (() => {
    const trimmed = partialAmountInput.trim();
    if (!trimmed) return null;
    const numeric = Number(trimmed);
    if (!Number.isFinite(numeric)) return null;
    return Math.round(numeric * scaleFactor);
  })();

  const effectiveRefundAmount =
    refundMode === "full"
      ? remainingRefundable
      : (parsedPartialMinorUnits ?? 0);

  const isPartialRefund =
    refundMode === "partial" &&
    effectiveRefundAmount > 0 &&
    effectiveRefundAmount < remainingRefundable;

  const handleClose = () => {
    if (isSubmitting) return;
    setRefundMode("full");
    setPartialAmountInput("");
    setAmountError(null);
    setReason("");
    setReasonError(null);
    setSubmitError(null);
    onClose();
  };

  const handleModeChange = (mode: "full" | "partial") => {
    setRefundMode(mode);
    setAmountError(null);
    setSubmitError(null);
    if (mode === "partial" && !partialAmountInput) {
      const halfMajor = (remainingRefundable / 2 / scaleFactor).toFixed(decimals);
      setPartialAmountInput(halfMajor);
    }
  };

  const handlePartialAmountChange = (value: string) => {
    setPartialAmountInput(value);
    if (amountError) {
      const numeric = Number(value.trim());
      const minor =
        value.trim() && Number.isFinite(numeric)
          ? Math.round(numeric * scaleFactor)
          : null;
      setAmountError(validateOrderRefundAmount(minor, remainingRefundable));
    }
  };

  const validateReason = (val: string): string | null => {
    const trimmed = val.trim();
    if (!trimmed) {
      return "Refund reason is required and must not be empty.";
    }
    if (trimmed.length < 3) {
      return "Refund reason must be at least 3 characters.";
    }
    if (trimmed.length > 500) {
      return "Refund reason cannot exceed 500 characters.";
    }
    return null;
  };

  const handleReasonChange = (value: string) => {
    setReason(value);
    if (reasonError) {
      setReasonError(validateReason(value));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !order) return;

    if (isStaff) {
      setSubmitError(
        "Access Denied: Refund operations require at least admin or owner permissions in this store.",
      );
      return;
    }

    if (order.status === "CANCELLED") {
      setSubmitError(
        "Cannot initiate a merchant refund on an already cancelled order.",
      );
      return;
    }

    if (remainingRefundable <= 0) {
      setSubmitError("This order has no remaining refundable balance.");
      return;
    }

    if (refundMode === "partial") {
      const amtErr = validateOrderRefundAmount(
        parsedPartialMinorUnits,
        remainingRefundable,
      );
      if (amtErr) {
        setAmountError(amtErr);
        return;
      }
    }

    const validationMsg = validateReason(reason);
    if (validationMsg) {
      setReasonError(validationMsg);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    setReasonError(null);
    setAmountError(null);

    try {
      const payloadKey = `${order.id}:${effectiveRefundAmount}:${reason.trim()}`;
      if (
        idempotencyPayloadRef.current !== payloadKey ||
        !idempotencyKeyRef.current
      ) {
        idempotencyKeyRef.current = crypto.randomUUID();
        idempotencyPayloadRef.current = payloadKey;
      }
      const res = await apiClient.post<{
        status?: string;
        error?: string;
      }>(
        `/api/v1/stores/${encodeURIComponent(storeId)}/orders/${encodeURIComponent(order.id)}/refund`,
        {
          reason: reason.trim(),
          amount: effectiveRefundAmount,
        },
        {
          headers: {
            "Idempotency-Key": idempotencyKeyRef.current,
          },
        },
      );

      if (res?.status === "FAILED") {
        idempotencyKeyRef.current = null;
        setSubmitError(
          res.error || "The refund was rejected by the payment gateway.",
        );
        return;
      }

      if (res?.status === "REQUIRES_RECONCILIATION") {
        const updatedOrder = await apiClient.get<OrderDTO>(
          `/api/v1/stores/${encodeURIComponent(storeId)}/orders/${encodeURIComponent(order.id)}`,
        );
        handleClose();
        onSuccess(
          updatedOrder,
          `Refund of ${formatOrderPrice(effectiveRefundAmount, currency)} was submitted and requires reconciliation with the payment gateway.`,
        );
        return;
      }

      // Fetch fresh order details post-mutation
      const updatedOrder = await apiClient.get<OrderDTO>(
        `/api/v1/stores/${encodeURIComponent(storeId)}/orders/${encodeURIComponent(order.id)}`,
      );

      handleClose();
      onSuccess(
        updatedOrder,
        `${isPartialRefund ? "Partial refund" : "Full refund"} of ${formatOrderPrice(effectiveRefundAmount, currency)} was successfully processed for Order #${order.orderNumber}.`,
      );
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 403) {
          setSubmitError(
            "Access Denied: Initiating a refund requires at least admin or owner permissions in this store.",
          );
        } else if (err.status === 400 && err.message.includes("not eligible")) {
          setSubmitError(
            "This payment is not eligible for refunds. It may not be captured or already fully refunded.",
          );
        } else if (
          err.status === 400 &&
          err.message.includes("exceeds remaining")
        ) {
          setSubmitError(
            "Requested refund exceeds the remaining captured balance.",
          );
        } else {
          setSubmitError(
            err.message || "Failed to process refund. Please try again.",
          );
        }
      } else {
        setSubmitError(
          err instanceof Error
            ? err.message
            : "An unexpected error occurred while processing the refund.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={handleClose}
      title={`Refund Order #${order.orderNumber}`}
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
            variant="danger"
            onClick={handleSubmit}
            loading={isSubmitting}
            disabled={isSubmitting || isStaff || remainingRefundable <= 0}
            type="button"
          >
            {isPartialRefund
              ? `Confirm Partial Refund (${formatOrderPrice(effectiveRefundAmount, currency)})`
              : `Confirm Full Refund (${formatOrderPrice(remainingRefundable, currency)})`}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Authoritative Financial Details Box */}
        <div className="bg-muted/40 border border-border rounded-lg p-3.5 space-y-2 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Captured Order Total:</span>
            <strong className="font-mono tabular-nums text-foreground">
              {formatOrderPrice(orderTotal, currency)}
            </strong>
          </div>

          {previouslyRefunded > 0 && (
            <div className="flex justify-between gap-2 text-muted-foreground">
              <span>Previously Refunded:</span>
              <span className="font-mono tabular-nums">
                -{formatOrderPrice(previouslyRefunded, currency)}
              </span>
            </div>
          )}

          <div className="border-t border-border pt-2 flex justify-between gap-2 text-base">
            <strong className="text-foreground">Refundable Balance:</strong>
            <strong className="font-mono tabular-nums text-red-600 dark:text-red-400">
              {formatOrderPrice(remainingRefundable, currency)}
            </strong>
          </div>
        </div>

        {/* Full vs Partial Amount Selector */}
        {remainingRefundable > 0 && (
          <div className="space-y-2.5">
            <div
              className="grid grid-cols-2 gap-2"
              role="radiogroup"
              aria-label="Refund amount option"
            >
              <button
                type="button"
                role="radio"
                aria-checked={refundMode === "full"}
                disabled={isSubmitting || isStaff}
                onClick={() => handleModeChange("full")}
                className={`p-2.5 rounded-lg border text-left transition-colors duration-150 ease-out motion-reduce:transition-none ${
                  refundMode === "full"
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border/60 bg-card hover:bg-muted/50 text-muted-foreground"
                }`}
              >
                <div className="text-xs font-semibold">Full Balance</div>
                <div className="text-[11px] font-mono tabular-nums mt-0.5">
                  {formatOrderPrice(remainingRefundable, currency)}
                </div>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={refundMode === "partial"}
                disabled={isSubmitting || isStaff}
                onClick={() => handleModeChange("partial")}
                className={`p-2.5 rounded-lg border text-left transition-colors duration-150 ease-out motion-reduce:transition-none ${
                  refundMode === "partial"
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border/60 bg-card hover:bg-muted/50 text-muted-foreground"
                }`}
              >
                <div className="text-xs font-semibold">Partial Amount</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  Specify custom amount
                </div>
              </button>
            </div>

            {refundMode === "partial" && (
              <FormField
                label={`Refund Amount (${currency})`}
                htmlFor="order-refund-amount"
                required
                error={amountError || undefined}
                helperText={`Maximum refundable: ${formatOrderPrice(remainingRefundable, currency)}`}
              >
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-muted-foreground pointer-events-none">
                    {symbol}
                  </span>
                  <Input
                    id="order-refund-amount"
                    type="number"
                    inputMode="decimal"
                    min={decimals > 0 ? (1 / scaleFactor).toFixed(decimals) : "1"}
                    max={(remainingRefundable / scaleFactor).toFixed(decimals)}
                    step={decimals > 0 ? (1 / scaleFactor).toFixed(decimals) : "1"}
                    value={partialAmountInput}
                    onChange={(e) => handlePartialAmountChange(e.target.value)}
                    disabled={isSubmitting || isStaff}
                    className="pl-7 font-mono tabular-nums"
                    aria-label="Partial refund amount"
                  />
                </div>
              </FormField>
            )}
          </div>
        )}

        {/* Refund Confirmation Notice */}
        <Alert variant="warning" title="Payment Reversal Warning">
          <p className="text-xs mb-1.5">
            Issuing {isPartialRefund ? "a partial refund" : "a full refund"} will
            immediately:
          </p>
          <ul className="list-disc pl-4 space-y-0.5 text-xs">
            <li>
              Reverse{" "}
              <strong>
                {formatOrderPrice(
                  isPartialRefund ? effectiveRefundAmount : remainingRefundable,
                  currency,
                )}
              </strong>{" "}
              to the customer&apos;s original payment method.
            </li>
            <li>
              Update the payment status to{" "}
              <strong>
                {isPartialRefund ? "PARTIALLY_REFUNDED" : "REFUNDED"}
              </strong>
              .
            </li>
            {!isPartialRefund && (
              <li>
                Exclude this order from the customer&apos;s authoritative lifetime
                spend total.
              </li>
            )}
          </ul>
        </Alert>

        {/* Staff Warning if staff role */}
        {isStaff && (
          <Alert variant="danger" title="Permission Required">
            Staff members cannot issue refunds. Only Store Owners or Admins have
            refund privileges.
          </Alert>
        )}

        {/* Reason Input */}
        <FormField
          label="Refund Reason"
          htmlFor="order-refund-reason"
          required
          error={reasonError || undefined}
          helperText="Provide an audited justification for this refund (e.g., Customer return, defective product, merchant goodwill)"
        >
          <Textarea
            id="order-refund-reason"
            name="reason"
            value={reason}
            onChange={(e) => handleReasonChange(e.target.value)}
            placeholder="e.g., Customer requested return due to incorrect item sizing"
            rows={3}
            disabled={isSubmitting || isStaff}
            error={Boolean(reasonError)}
            aria-label="Refund reason"
          />
        </FormField>

        {/* Error Message */}
        {submitError && (
          <Alert variant="danger" title="Refund Failed">
            {submitError}
          </Alert>
        )}
      </form>
    </Dialog>
  );
}
