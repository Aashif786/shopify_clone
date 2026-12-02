"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { TopProductItem } from "@calcart/orders";
import { ArrowRight, BarChart3 } from "lucide-react";
import { formatOrderPrice } from "../../../lib/merchant-order-helpers";

interface ProductRevenueBarChartProps {
  topByRevenue: TopProductItem[];
  topByUnits: TopProductItem[];
  currency?: string;
}

export function ProductRevenueBarChart({
  topByRevenue,
  topByUnits,
  currency = "USD",
}: ProductRevenueBarChartProps) {
  const [mode, setMode] = useState<"revenue" | "units">("revenue");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const items = (mode === "revenue" ? topByRevenue : topByUnits).slice(0, 6);
  const maxVal = Math.max(
    ...items.map((item) =>
      mode === "revenue" ? item.netRevenue : item.unitsSold,
    ),
    1,
  );
  const totalMetric = items.reduce(
    (sum, item) =>
      sum + (mode === "revenue" ? item.netRevenue : item.unitsSold),
    0,
  );

  return (
    <div className="rounded-xl border border-border/60 bg-card p-4 sm:p-5 shadow-xs flex flex-col gap-4 h-full">
      {/* Header + Metric Switcher */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold text-foreground m-0 flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-primary shrink-0" />
            <span>Top Product Performance</span>
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5 mb-0">
            Ranked comparison of leading catalog items by{" "}
            {mode === "revenue" ? "net revenue" : "units sold"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="inline-flex items-center p-0.5 rounded-lg border border-border/60 bg-muted/30"
            role="tablist"
            aria-label="Top product bar metric"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "revenue"}
              onClick={() => {
                setMode("revenue");
                setHoveredIdx(null);
              }}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors duration-150 ${
                mode === "revenue"
                  ? "bg-background text-foreground shadow-xs border border-border/60"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Revenue
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "units"}
              onClick={() => {
                setMode("units");
                setHoveredIdx(null);
              }}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors duration-150 ${
                mode === "units"
                  ? "bg-background text-foreground shadow-xs border border-border/60"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Units
            </button>
          </div>

          <Link
            href="/merchant/products"
            className="btn btn-outline btn-sm text-xs inline-flex items-center gap-1"
          >
            <span>Catalog</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-8 px-4 text-center bg-muted/20 rounded-lg border border-dashed border-border/60 min-h-[200px]">
          <BarChart3 className="w-5 h-5 text-muted-foreground mb-2" />
          <div className="text-xs font-semibold text-foreground">
            No product sales recorded in this period
          </div>
          <p className="text-xs text-muted-foreground mt-1 mb-3 max-w-xs">
            Ranked revenue and volume bars appear once orders include catalog items.
          </p>
          <Link
            href="/merchant/products"
            className="btn btn-outline btn-sm text-xs inline-flex items-center gap-1"
          >
            <span>Inspect Products</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3 flex-1 justify-between">
          <div className="flex flex-col gap-2.5" role="list" aria-label="Top products bar chart">
            {items.map((item, idx) => {
              const metricValue =
                mode === "revenue" ? item.netRevenue : item.unitsSold;
              const widthPct = Math.max(
                4,
                Math.min(100, Math.round((metricValue / maxVal) * 100)),
              );
              const sharePct =
                totalMetric > 0
                  ? Math.round((metricValue / totalMetric) * 1000) / 10
                  : 0;
              const isHovered = hoveredIdx === idx;
              const barOpacity = Math.max(0.45, 1 - idx * 0.1);

              return (
                <div
                  key={`${item.productId ?? item.productName}-${idx}`}
                  role="listitem"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`rounded-lg px-2.5 py-2 border transition-colors duration-150 ${
                    isHovered
                      ? "bg-muted/50 border-border"
                      : "bg-muted/15 border-border/40"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[11px] font-mono text-muted-foreground w-4 shrink-0">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      {item.productId ? (
                        <Link
                          href={`/merchant/products/${item.productId}`}
                          className="text-xs font-medium text-foreground hover:text-primary truncate"
                        >
                          {item.productName}
                        </Link>
                      ) : (
                        <span className="text-xs font-medium text-foreground truncate">
                          {item.productName}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums text-right">
                      <span className="text-[11px] text-muted-foreground">
                        {mode === "revenue"
                          ? `${item.unitsSold.toLocaleString("en-US")} units`
                          : formatOrderPrice(item.netRevenue, currency)}
                      </span>
                      <span className="text-xs font-semibold text-foreground min-w-[68px]">
                        {mode === "revenue"
                          ? formatOrderPrice(item.netRevenue, currency)
                          : `${item.unitsSold.toLocaleString("en-US")} sold`}
                      </span>
                    </div>
                  </div>

                  {/* Proportional Vector Bar */}
                  <div className="flex items-center gap-2.5">
                    <svg
                      viewBox="0 0 240 8"
                      preserveAspectRatio="none"
                      className="w-full h-2 block rounded-full overflow-hidden"
                      role="img"
                      aria-label={`${item.productName}: ${sharePct}% of top product ${mode}`}
                    >
                      <rect
                        x={0}
                        y={0}
                        width={240}
                        height={8}
                        rx={4}
                        fill="currentColor"
                        className="text-muted/60"
                      />
                      <rect
                        x={0}
                        y={0}
                        width={(240 * widthPct) / 100}
                        height={8}
                        rx={4}
                        fill="var(--primary)"
                        opacity={isHovered ? 1 : barOpacity}
                        className="transition-[width,opacity] duration-200 ease-out"
                      />
                    </svg>
                    <span className="text-[11px] font-mono tabular-nums text-muted-foreground w-10 text-right shrink-0">
                      {sharePct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
