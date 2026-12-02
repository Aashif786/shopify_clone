"use client";

import React, { useMemo, useState } from "react";
import { PieChart } from "lucide-react";

export interface DonutSegment {
  id: string;
  label: string;
  value: number;
  formattedValue?: string;
  subLabel?: string;
  color: string;
}

export interface DonutChartView {
  id: string;
  label: string;
  subtitle: string;
  centerLabel: string;
  centerValue: string;
  segments: DonutSegment[];
  emptyMessage?: string;
}

interface DonutChartCardProps {
  title: string;
  subtitle?: string;
  views: DonutChartView[];
  defaultViewId?: string;
  icon?: React.ReactNode;
}

const SVG_SIZE = 180;
const CENTER = SVG_SIZE / 2;
const RADIUS = 64;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface ArcSegment extends DonutSegment {
  pct: number;
  dashLength: number;
  dashOffset: number;
}

function buildArcSegments(segments: DonutSegment[]): {
  arcs: ArcSegment[];
  total: number;
} {
  const positive = segments.filter((s) => s.value > 0);
  const total = positive.reduce((sum, s) => sum + s.value, 0);

  if (total <= 0) {
    return { arcs: [], total: 0 };
  }

  const gap = positive.length > 1 ? 2.5 : 0;
  let offset = 0;

  const arcs: ArcSegment[] = positive.map((segment) => {
    const fraction = segment.value / total;
    const rawLength = fraction * CIRCUMFERENCE;
    const dashLength = Math.max(1.5, rawLength - gap);
    const arc: ArcSegment = {
      ...segment,
      pct: Math.round(fraction * 1000) / 10,
      dashLength,
      dashOffset: -offset,
    };
    offset += rawLength;
    return arc;
  });

  return { arcs, total };
}

export function DonutChartCard({
  title,
  subtitle,
  views,
  defaultViewId,
  icon,
}: DonutChartCardProps) {
  const [selectedViewId, setSelectedViewId] = useState<string>(
    defaultViewId ?? views[0]?.id ?? "",
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const activeView = useMemo(
    () => views.find((v) => v.id === selectedViewId) ?? views[0],
    [views, selectedViewId],
  );

  const { arcs, total } = useMemo(
    () => buildArcSegments(activeView?.segments ?? []),
    [activeView],
  );

  if (!activeView) {
    return null;
  }

  const activeSegment =
    hoveredId !== null ? arcs.find((a) => a.id === hoveredId) ?? null : null;

  const displayCenterValue = activeSegment
    ? activeSegment.formattedValue ?? activeSegment.value.toLocaleString("en-US")
    : activeView.centerValue;

  const displayCenterLabel = activeSegment
    ? `${activeSegment.label} (${activeSegment.pct}%)`
    : activeView.centerLabel;

  return (
    <div className="rounded-xl border border-border/60 bg-card p-4 sm:p-5 shadow-xs flex flex-col gap-4 h-full">
      {/* Header + View Switcher */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground m-0 flex items-center gap-1.5">
            {icon ?? <PieChart className="w-4 h-4 text-primary shrink-0" />}
            <span className="truncate">{title}</span>
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5 mb-0">
            {subtitle ?? activeView.subtitle}
          </p>
        </div>

        {views.length > 1 && (
          <div
            className="inline-flex items-center p-0.5 rounded-lg border border-border/60 bg-muted/30 shrink-0"
            role="tablist"
            aria-label={`${title} breakdown views`}
          >
            {views.map((view) => {
              const isSelected = view.id === activeView.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setSelectedViewId(view.id);
                    setHoveredId(null);
                  }}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors duration-150 ${
                    isSelected
                      ? "bg-background text-foreground shadow-xs border border-border/60"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {view.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {total <= 0 ? (
        <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-4 py-4 px-3 bg-muted/20 rounded-lg border border-dashed border-border/60 min-h-[200px]">
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            className="w-32 h-32 shrink-0 text-border"
            role="img"
            aria-label={`${activeView.label} empty donut chart`}
          >
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth={18}
              strokeDasharray="5 5"
            />
            <text
              x={CENTER}
              y={CENTER - 2}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="currentColor"
              className="text-muted-foreground font-mono text-base font-bold"
            >
              {activeView.centerValue}
            </text>
            <text
              x={CENTER}
              y={CENTER + 16}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="currentColor"
              className="text-muted-foreground text-[10px] uppercase tracking-wider"
            >
              No data
            </text>
          </svg>
          <div className="text-center sm:text-left max-w-[220px]">
            <div className="text-xs font-semibold text-foreground">
              No activity recorded
            </div>
            <p className="text-xs text-muted-foreground mt-1 mb-0 leading-relaxed">
              {activeView.emptyMessage ??
                "Data will populate automatically as orders and customer payments come in."}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-[164px_1fr] items-center gap-4">
          {/* Interactive SVG Donut */}
          <div className="relative flex items-center justify-center mx-auto w-[164px] h-[164px]">
            <svg
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              className="w-full h-full block"
              role="img"
              aria-label={`${title} — ${activeView.label} pie chart`}
            >
              {/* Track Ring */}
              <circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="none"
                stroke="currentColor"
                className="text-muted/40"
                strokeWidth={22}
              />

              {/* Arc Slices */}
              <g transform={`rotate(-90 ${CENTER} ${CENTER})`}>
                {arcs.map((arc) => {
                  const isHovered = hoveredId === arc.id;
                  const isDimmed = hoveredId !== null && !isHovered;

                  return (
                    <circle
                      key={arc.id}
                      cx={CENTER}
                      cy={CENTER}
                      r={RADIUS}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth={isHovered ? 26 : 22}
                      strokeDasharray={`${arc.dashLength} ${CIRCUMFERENCE}`}
                      strokeDashoffset={arc.dashOffset}
                      strokeLinecap="butt"
                      opacity={isDimmed ? 0.35 : 1}
                      className="cursor-pointer transition-[opacity,stroke-width] duration-150 ease-out focus:outline-none"
                      tabIndex={0}
                      onMouseEnter={() => setHoveredId(arc.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      onFocus={() => setHoveredId(arc.id)}
                      onBlur={() => setHoveredId(null)}
                    >
                      <title>{`${arc.label}: ${arc.formattedValue ?? arc.value} (${arc.pct}%)`}</title>
                    </circle>
                  );
                })}
              </g>
            </svg>

            {/* Center Readout */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              <span className="text-lg font-bold font-mono tabular-nums text-foreground leading-tight max-w-full truncate">
                {displayCenterValue}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mt-0.5 max-w-full truncate">
                {displayCenterLabel}
              </span>
            </div>
          </div>

          {/* Segment Legend Table */}
          <div className="flex flex-col gap-1.5 min-w-0">
            {arcs.map((arc) => {
              const isHovered = hoveredId === arc.id;
              return (
                <button
                  key={arc.id}
                  type="button"
                  onMouseEnter={() => setHoveredId(arc.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(arc.id)}
                  onBlur={() => setHoveredId(null)}
                  className={`w-full text-left flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border transition-colors duration-150 ${
                    isHovered
                      ? "bg-muted/60 border-border"
                      : "bg-muted/20 border-border/40 hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: arc.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-foreground truncate">
                        {arc.label}
                      </div>
                      {arc.subLabel && (
                        <div className="text-[11px] text-muted-foreground font-mono truncate">
                          {arc.subLabel}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 text-right font-mono tabular-nums">
                    <span className="text-xs font-semibold text-foreground">
                      {arc.formattedValue ?? arc.value.toLocaleString("en-US")}
                    </span>
                    <span className="text-[11px] text-muted-foreground min-w-[38px]">
                      {arc.pct}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
