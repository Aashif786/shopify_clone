"use client";

import React, { useMemo, useState } from "react";
import type { OrderDTO, ShipmentDTO } from "@calcart/orders";
import type { OrderRefundSummaryDTO } from "@calcart/payments";
import type { ReturnRequestDTO } from "@calcart/returns";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@calcart/ui";
import {
  CreditCard,
  History,
  Package,
  Receipt,
  RotateCcw,
  Truck,
} from "lucide-react";
import {
  buildUnifiedOrderTimeline,
  formatOrderDate,
  type OrderPaymentSummary,
  type UnifiedTimelineCategory,
  type UnifiedTimelineEvent,
  type UnifiedTimelineTone,
} from "../../../lib/merchant-order-helpers";

export interface OrderUnifiedTimelineProps {
  order: OrderDTO;
  shipment?: ShipmentDTO | null;
  refundSummary?: OrderRefundSummaryDTO | null;
  paymentSummary?: OrderPaymentSummary | null;
  returns?: ReturnRequestDTO[];
  actorNames?: Record<string, string>;
}

const FILTER_TABS: ReadonlyArray<{
  key: UnifiedTimelineCategory | "all";
  label: string;
}> = [
  { key: "all", label: "All Events" },
  { key: "order", label: "Order" },
  { key: "payment", label: "Payment" },
  { key: "shipment", label: "Shipment" },
  { key: "refund", label: "Refunds" },
  { key: "return", label: "Returns" },
];

function CategoryIcon({ category }: { category: UnifiedTimelineCategory }) {
  switch (category) {
    case "payment":
      return <CreditCard className="w-3.5 h-3.5" />;
    case "shipment":
      return <Truck className="w-3.5 h-3.5" />;
    case "refund":
      return <Receipt className="w-3.5 h-3.5" />;
    case "return":
      return <RotateCcw className="w-3.5 h-3.5" />;
    case "order":
    default:
      return <Package className="w-3.5 h-3.5" />;
  }
}

function toneClasses(tone: UnifiedTimelineTone): {
  node: string;
  badge: "neutral" | "info" | "success" | "warning" | "danger";
} {
  switch (tone) {
    case "success":
      return {
        node: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
        badge: "success",
      };
    case "warning":
      return {
        node: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
        badge: "warning",
      };
    case "danger":
      return {
        node: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
        badge: "danger",
      };
    case "info":
      return {
        node: "bg-primary/10 text-primary border-primary/25",
        badge: "info",
      };
    case "neutral":
    default:
      return {
        node: "bg-muted text-muted-foreground border-border",
        badge: "neutral",
      };
  }
}

export function OrderUnifiedTimeline({
  order,
  shipment,
  refundSummary,
  paymentSummary,
  returns,
  actorNames,
}: OrderUnifiedTimelineProps) {
  const [selectedCategory, setSelectedCategory] = useState<
    UnifiedTimelineCategory | "all"
  >("all");

  const allEvents = useMemo(
    () =>
      buildUnifiedOrderTimeline({
        order,
        shipment,
        refundSummary,
        paymentSummary,
        returns,
        actorNames,
      }),
    [order, shipment, refundSummary, paymentSummary, returns, actorNames],
  );

  const counts = useMemo(() => {
    const map: Record<UnifiedTimelineCategory | "all", number> = {
      all: allEvents.length,
      order: 0,
      payment: 0,
      shipment: 0,
      refund: 0,
      return: 0,
    };
    for (const ev of allEvents) {
      map[ev.category] += 1;
    }
    return map;
  }, [allEvents]);

  const visibleEvents = useMemo(() => {
    if (selectedCategory === "all") return allEvents;
    return allEvents.filter((ev) => ev.category === selectedCategory);
  }, [allEvents, selectedCategory]);

  return (
    <Card
      className="rounded-xl border border-border/60 bg-card shadow-xs"
      data-testid="order-unified-timeline"
    >
      <CardHeader className="p-4 sm:p-5 pb-3 border-b border-border/60">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-muted-foreground" />
            <CardTitle className="text-base font-semibold text-foreground">
              Order Lifecycle &amp; Audit Timeline
            </CardTitle>
          </div>
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter order timeline events"
          >
            {FILTER_TABS.map((tab) => {
              const count = counts[tab.key];
              if (tab.key !== "all" && count === 0) return null;
              const isActive = selectedCategory === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedCategory(tab.key)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors duration-150 ease-out motion-reduce:transition-none inline-flex items-center gap-1.5 border ${
                    isActive
                      ? "bg-primary/10 text-primary border-primary/30 font-semibold"
                      : "bg-transparent text-muted-foreground border-border/50 hover:bg-muted/50 hover:text-foreground"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-80">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5">
        {visibleEvents.length === 0 ? (
          <div className="text-sm text-muted-foreground py-3">
            No lifecycle events recorded yet for this filter.
          </div>
        ) : (
          <div className="space-y-4">
            {visibleEvents.map((entry: UnifiedTimelineEvent, idx: number) => {
              const styles = toneClasses(entry.tone);
              const isLast = idx === visibleEvents.length - 1;
              return (
                <div
                  key={entry.id}
                  className="relative pl-9 pb-1"
                  data-testid="timeline-event-row"
                >
                  {!isLast && (
                    <span
                      className="absolute left-[13px] top-7 bottom-0 w-px bg-border/60"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`absolute left-0 top-0.5 w-7 h-7 rounded-full border flex items-center justify-center ${styles.node}`}
                    aria-hidden="true"
                  >
                    <CategoryIcon category={entry.category} />
                  </span>

                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1.5">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {entry.title}
                        </span>
                        {entry.badgeText && (
                          <Badge
                            variant={styles.badge}
                            size="sm"
                            className="text-[10px] font-mono uppercase"
                          >
                            {entry.badgeText}
                          </Badge>
                        )}
                      </div>
                      {entry.subtitle && (
                        <p className="text-xs text-muted-foreground break-words">
                          {entry.subtitle}
                        </p>
                      )}
                      <div className="text-[11px] text-muted-foreground">
                        Actor:{" "}
                        <span className="font-medium text-foreground/85">
                          {entry.actorLabel}
                        </span>
                      </div>
                    </div>
                    <time
                      dateTime={entry.timestamp}
                      className="text-[11px] font-mono tabular-nums text-muted-foreground shrink-0"
                    >
                      {formatOrderDate(entry.timestamp)}
                    </time>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
