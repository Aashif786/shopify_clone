"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { OrderDTO } from "@calcart/orders";
import type { ReturnRequestDTO } from "@calcart/returns";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@calcart/ui";
import { AlertCircle, ArrowUpRight, CheckCircle2, PackageCheck, RotateCcw } from "lucide-react";
import { apiClient, ApiClientError } from "../../../lib/api-client";
import {
  formatOrderDate,
  formatOrderPrice,
} from "../../../lib/merchant-order-helpers";
import { ReturnStatusBadge } from "./order-status-badge";

export interface OrderReturnsCardProps {
  storeId: string;
  order: OrderDTO;
  returns: ReturnRequestDTO[];
  userRole: "owner" | "admin" | "staff";
  onReturnUpdated?: () => Promise<void> | void;
}

export function OrderReturnsCard({
  storeId,
  order,
  returns,
  userRole,
  onReturnUpdated,
}: OrderReturnsCardProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [refundMethodById, setRefundMethodById] = useState<
    Record<string, "ORIGINAL_PAYMENT" | "STORE_CREDIT">
  >({});

  const canIssueRefund = userRole === "owner" || userRole === "admin";

  const handleAction = async (
    ret: ReturnRequestDTO,
    action: "approve" | "reject" | "receive" | "refund",
  ) => {
    setBusyId(ret.id);
    setActionError(null);
    try {
      const payload =
        action === "refund"
          ? {
              refundMethod:
                refundMethodById[ret.id] ?? "ORIGINAL_PAYMENT",
            }
          : {};
      await apiClient.post(
        `/api/v1/stores/${encodeURIComponent(storeId)}/returns/${encodeURIComponent(ret.id)}/${action}`,
        payload,
      );
      if (onReturnUpdated) {
        await onReturnUpdated();
      }
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : `Failed to ${action} return ${ret.returnNumber}.`,
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card
      className="rounded-xl border border-border/60 bg-card shadow-xs"
      data-testid="order-returns-card"
    >
      <CardHeader className="p-4 sm:p-5 pb-3 border-b border-border/60">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-muted-foreground" />
            <CardTitle className="text-base font-semibold text-foreground">
              Returns &amp; RMAs ({returns.length})
            </CardTitle>
          </div>
          <Link
            href="/merchant/returns"
            className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
          >
            <span>Returns Queue</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5 space-y-4">
        {actionError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-700 dark:text-red-400 text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {returns.length === 0 ? (
          <div className="text-xs text-muted-foreground py-1 flex items-center justify-between gap-2">
            <span>No return requests have been filed for Order #{order.orderNumber}.</span>
          </div>
        ) : (
          <div className="space-y-3">
            {returns.map((ret) => {
              const isBusy = busyId === ret.id;
              const refundMethod =
                refundMethodById[ret.id] ?? "ORIGINAL_PAYMENT";

              return (
                <div
                  key={ret.id}
                  className="p-3.5 rounded-lg border border-border/60 bg-muted/20 space-y-2.5"
                  data-testid={`return-request-${ret.returnNumber}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground">
                        {ret.returnNumber}
                      </span>
                      <ReturnStatusBadge status={ret.status} size="sm" />
                    </div>
                    <div className="text-xs font-mono tabular-nums font-semibold text-foreground">
                      {formatOrderPrice(ret.requestedAmount, ret.currency)}
                    </div>
                  </div>

                  <div className="text-xs text-muted-foreground space-y-1">
                    <div>
                      <span className="font-medium text-foreground/85">Reason:</span>{" "}
                      {ret.reason}
                    </div>
                    {ret.customerNote && (
                      <div className="italic">&ldquo;{ret.customerNote}&rdquo;</div>
                    )}
                    {ret.merchantNote && (
                      <div>
                        <span className="font-medium text-foreground/85">Staff note:</span>{" "}
                        {ret.merchantNote}
                      </div>
                    )}
                    <div className="text-[11px] font-mono tabular-nums">
                      Requested {formatOrderDate(ret.requestedAt)}
                      {ret.refundedAt
                        ? ` • Refunded ${formatOrderDate(ret.refundedAt)}`
                        : ret.receivedAt
                          ? ` • Received ${formatOrderDate(ret.receivedAt)}`
                          : ret.decidedAt
                            ? ` • Decided ${formatOrderDate(ret.decidedAt)}`
                            : ""}
                    </div>
                  </div>

                  {ret.items && ret.items.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {ret.items.map((item) => (
                        <Badge
                          key={item.id}
                          variant="neutral"
                          size="sm"
                          className="text-[10px] font-normal"
                        >
                          {item.quantity}x {item.productNameSnapshot}
                          {item.variantNameSnapshot
                            ? ` (${item.variantNameSnapshot})`
                            : ""}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {/* Inline merchant return actions */}
                  {(ret.status === "REQUESTED" ||
                    ret.status === "APPROVED" ||
                    ret.status === "RECEIVED") && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/40">
                      {ret.status === "REQUESTED" && (
                        <>
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={isBusy}
                            loading={isBusy}
                            onClick={() => handleAction(ret, "approve")}
                            className="h-7 text-xs font-semibold gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve Return</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => handleAction(ret, "reject")}
                            className="h-7 text-xs text-red-600 dark:text-red-400 border-red-500/30 hover:bg-red-500/10"
                          >
                            Reject
                          </Button>
                        </>
                      )}

                      {ret.status === "APPROVED" && (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={isBusy}
                          loading={isBusy}
                          onClick={() => handleAction(ret, "receive")}
                          className="h-7 text-xs font-semibold gap-1"
                        >
                          <PackageCheck className="w-3.5 h-3.5" />
                          <span>Confirm Goods Received</span>
                        </Button>
                      )}

                      {ret.status === "RECEIVED" && canIssueRefund && (
                        <>
                          <select
                            value={refundMethod}
                            disabled={isBusy}
                            aria-label={`Refund method for ${ret.returnNumber}`}
                            onChange={(e) =>
                              setRefundMethodById((prev) => ({
                                ...prev,
                                [ret.id]: e.target.value as
                                  | "ORIGINAL_PAYMENT"
                                  | "STORE_CREDIT",
                              }))
                            }
                            className="h-7 rounded-md border border-border bg-background px-2 text-xs text-foreground"
                          >
                            <option value="ORIGINAL_PAYMENT">
                              Original Payment
                            </option>
                            <option value="STORE_CREDIT">Store Credit</option>
                          </select>
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={isBusy}
                            loading={isBusy}
                            onClick={() => handleAction(ret, "refund")}
                            className="h-7 text-xs font-semibold gap-1"
                          >
                            <span>
                              Issue{" "}
                              {formatOrderPrice(
                                ret.requestedAmount,
                                ret.currency,
                              )}{" "}
                              Refund
                            </span>
                          </Button>
                        </>
                      )}

                      {ret.status === "RECEIVED" && !canIssueRefund && (
                        <span className="text-[11px] text-muted-foreground">
                          Store admin or owner required to release return refund.
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
