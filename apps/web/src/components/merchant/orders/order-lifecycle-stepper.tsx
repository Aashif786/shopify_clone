"use client";

import React from "react";
import type { OrderDTO, ShipmentDTO } from "@calcart/orders";
import { Card, CardContent } from "@calcart/ui";
import { AlertTriangle, Check, Clock, PackageCheck, XCircle } from "lucide-react";
import {
  formatOrderDate,
  getOrderLifecycleStages,
  type OrderLifecycleStage,
} from "../../../lib/merchant-order-helpers";

export interface OrderLifecycleStepperProps {
  order: OrderDTO;
  shipment?: ShipmentDTO | null;
}

function StageNode({ stage }: { stage: OrderLifecycleStage }) {
  if (stage.state === "done") {
    return (
      <span
        className="w-7 h-7 rounded-full bg-emerald-600 text-white dark:bg-emerald-500 flex items-center justify-center shadow-xs shrink-0 transition-colors duration-200 ease-out motion-reduce:transition-none"
        aria-hidden="true"
      >
        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
      </span>
    );
  }
  if (stage.state === "current") {
    return (
      <span
        className="w-7 h-7 rounded-full bg-primary/15 border-2 border-primary text-primary flex items-center justify-center shadow-xs shrink-0 transition-colors duration-200 ease-out motion-reduce:transition-none"
        aria-hidden="true"
      >
        <span className="w-2 h-2 rounded-full bg-primary" />
      </span>
    );
  }
  if (stage.state === "issue") {
    return (
      <span
        className="w-7 h-7 rounded-full bg-amber-500/15 border-2 border-amber-600 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0"
        aria-hidden="true"
      >
        <AlertTriangle className="w-3.5 h-3.5" />
      </span>
    );
  }
  if (stage.state === "cancelled") {
    return (
      <span
        className="w-7 h-7 rounded-full bg-red-600 text-white dark:bg-red-500 flex items-center justify-center shrink-0"
        aria-hidden="true"
      >
        <XCircle className="w-3.5 h-3.5" />
      </span>
    );
  }
  return (
    <span
      className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 ${
        stage.state === "skipped"
          ? "border-border/40 bg-muted/40 text-muted-foreground/50 border-dashed"
          : "border-border bg-background text-muted-foreground"
      }`}
      aria-hidden="true"
    >
      <Clock className="w-3 h-3" />
    </span>
  );
}

function connectorClass(current: OrderLifecycleStage, next?: OrderLifecycleStage): string {
  if (next?.state === "cancelled") {
    return "bg-red-500/50";
  }
  if (current.state === "done" && (next?.state === "done" || next?.state === "current" || next?.state === "issue")) {
    return "bg-emerald-600/70 dark:bg-emerald-500/70";
  }
  return "bg-border/70";
}

export function OrderLifecycleStepper({
  order,
  shipment,
}: OrderLifecycleStepperProps) {
  const stages = getOrderLifecycleStages(order, shipment);
  const completedCount = stages.filter((s) => s.state === "done").length;

  return (
    <Card
      className="rounded-xl border border-border/60 bg-card shadow-xs"
      data-testid="order-lifecycle-stepper"
    >
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <PackageCheck className="w-4 h-4 text-primary shrink-0" />
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Fulfillment &amp; Order Progress
            </span>
          </div>
          <span className="text-xs font-mono tabular-nums text-muted-foreground">
            {order.status === "CANCELLED"
              ? "Order Terminated"
              : `${completedCount} of ${stages.length} milestones`}
          </span>
        </div>

        {/* Desktop horizontal pipeline */}
        <ol
          className="hidden md:grid gap-2"
          style={{
            gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))`,
          }}
        >
          {stages.map((stage, index) => {
            const next = stages[index + 1];
            const isDimmed = stage.state === "upcoming" || stage.state === "skipped";
            return (
              <li key={stage.key} className="relative flex flex-col">
                <div className="flex items-center">
                  <StageNode stage={stage} />
                  {index < stages.length - 1 && (
                    <div
                      className={`h-0.5 flex-1 mx-2 rounded-full transition-colors duration-200 ease-out motion-reduce:transition-none ${connectorClass(
                        stage,
                        next,
                      )}`}
                    />
                  )}
                </div>
                <div className="mt-2.5 pr-2">
                  <div
                    className={`text-xs font-semibold leading-tight ${
                      stage.state === "issue"
                        ? "text-amber-700 dark:text-amber-400"
                        : stage.state === "cancelled"
                          ? "text-red-700 dark:text-red-400"
                          : stage.state === "current"
                            ? "text-primary"
                            : isDimmed
                              ? "text-muted-foreground/75"
                              : "text-foreground"
                    }`}
                  >
                    {stage.label}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                    {stage.description}
                  </div>
                  {stage.timestamp && (
                    <div className="text-[10px] font-mono tabular-nums text-muted-foreground/90 mt-1">
                      {formatOrderDate(stage.timestamp)}
                    </div>
                  )}
                  {stage.detail && (
                    <div
                      className={`text-[10px] font-mono mt-0.5 truncate ${
                        stage.state === "cancelled"
                          ? "text-red-700 dark:text-red-400"
                          : "text-foreground/80"
                      }`}
                      title={stage.detail}
                    >
                      {stage.detail}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        {/* Mobile compact vertical list */}
        <ol className="md:hidden space-y-3">
          {stages.map((stage) => {
            const isDimmed = stage.state === "upcoming" || stage.state === "skipped";
            return (
              <li key={stage.key} className="flex items-start gap-3">
                <StageNode stage={stage} />
                <div className="flex-1 min-w-0 pt-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-semibold ${
                        stage.state === "issue"
                          ? "text-amber-700 dark:text-amber-400"
                          : stage.state === "cancelled"
                            ? "text-red-700 dark:text-red-400"
                            : stage.state === "current"
                              ? "text-primary"
                              : isDimmed
                                ? "text-muted-foreground/75"
                                : "text-foreground"
                      }`}
                    >
                      {stage.label}
                    </span>
                    {stage.timestamp && (
                      <span className="text-[10px] font-mono tabular-nums text-muted-foreground shrink-0">
                        {formatOrderDate(stage.timestamp)}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {stage.description}
                  </p>
                  {stage.detail && (
                    <p className="text-[11px] font-mono text-foreground/80 mt-0.5 truncate">
                      {stage.detail}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
