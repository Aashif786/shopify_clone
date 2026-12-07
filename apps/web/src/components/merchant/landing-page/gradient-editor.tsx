"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  colorToHexAndOpacity,
  parseCssGradientToConfig,
  RADIAL_POSITIONS,
  sanitizeCssGradientString,
  serializeGradientConfig,
  type GradientConfig,
  type GradientRadialShape,
  type GradientStop,
  type GradientType,
} from "@calcart/validation/gradient";
import { Input } from "@/components/ui/input";
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";

export interface GradientPreset {
  label: string;
  config: GradientConfig;
}

export const GRADIENT_PRESETS: GradientPreset[] = [
  {
    label: "Radial Void",
    config: {
      type: "radial",
      radialShape: "circle",
      radialPosition: "top",
      stops: [
        { color: "#3b4266", position: 0 },
        { color: "#171a26", position: 55 },
        { color: "#090b10", position: 100 },
      ],
    },
  },
  {
    label: "Champagne Glow",
    config: {
      type: "linear",
      angle: 135,
      stops: [
        { color: "#f3e3c3", position: 0 },
        { color: "#c8a265", position: 48 },
        { color: "#3d2c19", position: 100 },
      ],
    },
  },
  {
    label: "Cyber Cyan",
    config: {
      type: "linear",
      angle: 180,
      stops: [
        { color: "#0ea5e9", position: 0 },
        { color: "#0f4c75", position: 48 },
        { color: "#091324", position: 100 },
      ],
    },
  },
  {
    label: "Rose Quartz",
    config: {
      type: "linear",
      angle: 135,
      stops: [
        { color: "#f4c6d7", position: 0 },
        { color: "#a24e6e", position: 50 },
        { color: "#24101a", position: 100 },
      ],
    },
  },
  {
    label: "Warm Alabaster",
    config: {
      type: "linear",
      angle: 145,
      stops: [
        { color: "#fffdf8", position: 0 },
        { color: "#f3e4cd", position: 52 },
        { color: "#dfc5a4", position: 100 },
      ],
    },
  },
  {
    label: "Ocean Mist",
    config: {
      type: "radial",
      radialShape: "ellipse",
      radialPosition: "top left",
      stops: [
        { color: "#bae6fd", position: 0 },
        { color: "#e0f2fe", position: 45 },
        { color: "#cbd5e1", position: 100 },
      ],
    },
  },
  {
    label: "Amber Dusk",
    config: {
      type: "linear",
      angle: 120,
      stops: [
        { color: "#b45309", position: 0 },
        { color: "#6b2416", position: 52 },
        { color: "#180d12", position: 100 },
      ],
    },
  },
  {
    label: "Emerald Glass",
    config: {
      type: "conic",
      angle: 135,
      radialPosition: "center",
      stops: [
        { color: "#10b981", position: 0 },
        { color: "#064e3b", position: 45 },
        { color: "#0f172a", position: 100 },
      ],
    },
  },
];

const DEFAULT_GRADIENT_CONFIG: GradientConfig = GRADIENT_PRESETS[0]!.config;

const DIRECTION_COMPASS: Array<{ angle: number; label: string; glyph: string }> = [
  { angle: 315, label: "Top left (315deg)", glyph: "↖" },
  { angle: 0, label: "Top (0deg)", glyph: "↑" },
  { angle: 45, label: "Top right (45deg)", glyph: "↗" },
  { angle: 270, label: "Left (270deg)", glyph: "←" },
  { angle: 135, label: "Diagonal default (135deg)", glyph: "↘" },
  { angle: 90, label: "Right (90deg)", glyph: "→" },
  { angle: 225, label: "Bottom left (225deg)", glyph: "↙" },
  { angle: 180, label: "Bottom (180deg)", glyph: "↓" },
  { angle: 135, label: "Bottom right (135deg)", glyph: "↘" },
];

const CHECKERBOARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(45deg, rgba(128,128,128,0.16) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.16) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.16) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.16) 75%)",
  backgroundSize: "12px 12px",
  backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0",
};

interface GradientEditorProps {
  gradient?: string;
  gradientConfig?: GradientConfig;
  opacity?: number;
  showOpacity?: boolean;
  onChange: (next: { gradient: string; gradientConfig?: GradientConfig }) => void;
  onOpacityChange?: (opacity: number) => void;
  onReset?: () => void;
  resetLabel?: string;
  compact?: boolean;
}

export function GradientEditor({
  gradient,
  gradientConfig,
  opacity = 100,
  showOpacity = true,
  onChange,
  onOpacityChange,
  onReset,
  resetLabel = "Reset",
  compact = false,
}: GradientEditorProps) {
  const resolved = useMemo<{
    config: GradientConfig;
    isComplexLegacyCss: boolean;
    effectiveCss: string;
  }>(() => {
    if (gradientConfig && Array.isArray(gradientConfig.stops) && gradientConfig.stops.length >= 2) {
      const css = serializeGradientConfig(gradientConfig);
      return {
        config: { ...gradientConfig, css },
        isComplexLegacyCss: false,
        effectiveCss: css,
      };
    }

    if (gradient) {
      const parsed = parseCssGradientToConfig(gradient);
      if (parsed) {
        return {
          config: parsed,
          isComplexLegacyCss: false,
          effectiveCss: serializeGradientConfig(parsed),
        };
      }
      const checked = sanitizeCssGradientString(gradient);
      return {
        config: DEFAULT_GRADIENT_CONFIG,
        isComplexLegacyCss: Boolean(checked.valid),
        effectiveCss: checked.valid && checked.value ? checked.value : serializeGradientConfig(DEFAULT_GRADIENT_CONFIG),
      };
    }

    const fallbackCss = serializeGradientConfig(DEFAULT_GRADIENT_CONFIG);
    return {
      config: { ...DEFAULT_GRADIENT_CONFIG, css: fallbackCss },
      isComplexLegacyCss: false,
      effectiveCss: fallbackCss,
    };
  }, [gradient, gradientConfig]);

  const activeConfig = resolved.config;
  const [selectedStopIdx, setSelectedStopIdx] = useState<number>(0);
  const [showAdvancedCss, setShowAdvancedCss] = useState<boolean>(false);
  const [customCssDraft, setCustomCssDraft] = useState<string | null>(null);
  const [cssError, setCssError] = useState<string | null>(null);
  const [draggingStopIdx, setDraggingStopIdx] = useState<number | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const clampedSelectedIdx = Math.min(selectedStopIdx, activeConfig.stops.length - 1);
  const selectedStop = activeConfig.stops[clampedSelectedIdx] ?? activeConfig.stops[0]!;
  const selectedStopColor = colorToHexAndOpacity(selectedStop.color, selectedStop.opacity);

  const commitConfig = (nextConfig: GradientConfig) => {
    const clonedStops = nextConfig.stops.map((stop) => ({ ...stop }));
    const clonedConfig: GradientConfig = {
      ...nextConfig,
      stops: clonedStops,
    };
    const css = serializeGradientConfig(clonedConfig);
    setSelectedStopIdx((idx) => Math.min(idx, Math.max(0, clonedStops.length - 1)));
    setCustomCssDraft(null);
    setCssError(null);
    onChange({
      gradient: css,
      gradientConfig: { ...clonedConfig, css },
    });
  };

  const handleTypeChange = (type: GradientType) => {
    commitConfig({
      ...activeConfig,
      type,
      angle:
        type === "linear"
          ? activeConfig.angle ?? 135
          : type === "conic"
            ? activeConfig.angle ?? 0
            : undefined,
      radialShape: type === "radial" ? activeConfig.radialShape ?? "circle" : undefined,
      radialPosition:
        type === "radial" || type === "conic" ? activeConfig.radialPosition ?? "center" : undefined,
    });
  };

  const handleStopPatch = (idx: number, patch: Partial<GradientStop>) => {
    const nextStops = activeConfig.stops.map((stop, sIdx) =>
      sIdx === idx ? { ...stop, ...patch } : stop,
    );
    commitConfig({ ...activeConfig, stops: nextStops });
  };

  const handleAddStop = () => {
    if (activeConfig.stops.length >= 12) return;
    const sorted = [...activeConfig.stops].sort((a, b) => a.position - b.position);
    // Insert midpoint in largest gap between stops
    let bestPos = 50;
    let bestColor = "#6366f1";
    let maxGap = -1;
    for (let i = 0; i < sorted.length - 1; i += 1) {
      const gap = sorted[i + 1]!.position - sorted[i]!.position;
      if (gap > maxGap) {
        maxGap = gap;
        bestPos = Math.round((sorted[i]!.position + sorted[i + 1]!.position) / 2);
        bestColor = sorted[i]!.color;
      }
    }
    const nextStops = [...activeConfig.stops, { color: bestColor, position: bestPos }];
    setSelectedStopIdx(nextStops.length - 1);
    commitConfig({ ...activeConfig, stops: nextStops });
  };

  const handleRemoveStop = (idx: number) => {
    if (activeConfig.stops.length <= 2) return;
    const nextStops = activeConfig.stops.filter((_, sIdx) => sIdx !== idx);
    setSelectedStopIdx(Math.max(0, Math.min(idx, nextStops.length - 1)));
    commitConfig({ ...activeConfig, stops: nextStops });
  };

  const handleReverseStops = () => {
    const nextStops = activeConfig.stops.map((stop) => ({
      ...stop,
      position: Math.max(0, Math.min(100, 100 - stop.position)),
    }));
    commitConfig({ ...activeConfig, stops: nextStops });
  };

  const updateStopFromClientX = (idx: number, clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = Math.round(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
    handleStopPatch(idx, { position: pct });
  };

  const handleCustomCssInput = (value: string) => {
    setCustomCssDraft(value);
    if (!value.trim()) {
      setCssError("Enter a valid linear-gradient, radial-gradient, or conic-gradient");
      return;
    }
    const checked = sanitizeCssGradientString(value);
    if (!checked.valid || !checked.value) {
      setCssError(checked.error || "Invalid or unsafe CSS gradient");
      return;
    }
    setCssError(null);
    const parsed = parseCssGradientToConfig(checked.value);
    onChange({
      gradient: checked.value,
      gradientConfig: parsed ?? undefined,
    });
  };

  const linearTrackPreview = useMemo(
    () => serializeGradientConfig({ ...activeConfig, type: "linear", angle: 90 }),
    [activeConfig],
  );

  return (
    <div className="space-y-3 rounded-xl border border-border/70 bg-card/40 p-3" data-testid="visual-gradient-editor">
      {/* Live Swatch Preview + Summary */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Gradient Builder
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono tabular-nums text-muted-foreground">
              {resolved.isComplexLegacyCss
                ? "Custom CSS"
                : `${activeConfig.type}${activeConfig.type !== "radial" ? ` · ${activeConfig.angle ?? 135}°` : ` · ${activeConfig.radialShape ?? "circle"}`} · ${activeConfig.stops.length} stops`}
            </span>
            {onReset && (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/60 active:scale-[0.97] transition-transform duration-150 cursor-pointer"
                title={resetLabel}
              >
                <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                <span>{resetLabel}</span>
              </button>
            )}
          </div>
        </div>

        <div
          className="relative h-14 w-full rounded-lg border border-border/80 overflow-hidden shadow-inner"
          style={CHECKERBOARD_STYLE}
        >
          <div
            className="absolute inset-0 transition-opacity duration-150"
            style={{
              background: resolved.effectiveCss,
              opacity: Math.max(0, Math.min(100, opacity)) / 100,
            }}
          />
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-muted/60 border border-border/60" role="tablist" aria-label="Gradient mode">
        {(["linear", "radial", "conic"] as const).map((mode) => {
          const isActive = !resolved.isComplexLegacyCss && activeConfig.type === mode;
          return (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleTypeChange(mode)}
              className={`py-1 px-2 rounded-md text-[11px] font-semibold capitalize transition-colors duration-150 active:scale-[0.98] cursor-pointer ${
                isActive
                  ? "bg-background text-foreground shadow-xs border border-border/60"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {mode}
            </button>
          );
        })}
      </div>

      {resolved.isComplexLegacyCss && (
        <div className="rounded-lg border border-border/70 bg-muted/40 px-2.5 py-2 text-[11px] text-muted-foreground flex items-center justify-between gap-2">
          <span>Multi-layer CSS gradient active. Edit below or pick a mode/preset to customize visually.</span>
        </div>
      )}

      {/* Angle / Direction OR Radial Position */}
      {!resolved.isComplexLegacyCss && (
        <div className="space-y-2.5">
          {(activeConfig.type === "linear" || activeConfig.type === "conic") && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold">
                  {activeConfig.type === "conic" ? "Start Angle" : "Angle"}
                </label>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="number"
                    min={0}
                    max={360}
                    value={activeConfig.angle ?? (activeConfig.type === "conic" ? 0 : 135)}
                    onChange={(e) =>
                      commitConfig({
                        ...activeConfig,
                        angle: Math.max(0, Math.min(360, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-16 h-7 text-[11px] font-mono tabular-nums px-2"
                    aria-label="Gradient angle in degrees"
                  />
                  <span className="text-[11px] text-muted-foreground font-mono">deg</span>
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={activeConfig.angle ?? (activeConfig.type === "conic" ? 0 : 135)}
                onChange={(e) =>
                  commitConfig({ ...activeConfig, angle: Number(e.target.value) })
                }
                className="w-full accent-primary h-1.5 bg-muted rounded-lg cursor-pointer"
                aria-label="Gradient angle slider"
              />

              {activeConfig.type === "linear" && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-muted-foreground">Quick directions</span>
                  <div className="flex items-center gap-1 flex-wrap">
                    {[
                      { angle: 0, label: "↑" },
                      { angle: 45, label: "↗" },
                      { angle: 90, label: "→" },
                      { angle: 135, label: "↘" },
                      { angle: 180, label: "↓" },
                      { angle: 225, label: "↙" },
                      { angle: 270, label: "←" },
                      { angle: 315, label: "↖" },
                    ].map((dir) => {
                      const active = Math.round(activeConfig.angle ?? 135) === dir.angle;
                      return (
                        <button
                          key={dir.angle}
                          type="button"
                          title={DIRECTION_COMPASS.find((d) => d.angle === dir.angle)?.label}
                          aria-label={`Set gradient direction ${dir.angle} degrees`}
                          onClick={() => commitConfig({ ...activeConfig, angle: dir.angle })}
                          className={`w-6 h-6 rounded text-xs font-mono flex items-center justify-center border transition-colors active:scale-[0.95] cursor-pointer ${
                            active
                              ? "border-primary bg-primary/15 text-primary font-bold"
                              : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {dir.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {(activeConfig.type === "radial" || activeConfig.type === "conic") && (
            <div className="grid grid-cols-2 gap-2">
              {activeConfig.type === "radial" && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Shape</label>
                  <select
                    value={activeConfig.radialShape ?? "circle"}
                    onChange={(e) =>
                      commitConfig({
                        ...activeConfig,
                        radialShape: e.target.value as GradientRadialShape,
                      })
                    }
                    className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 text-foreground"
                  >
                    <option value="circle">Circle</option>
                    <option value="ellipse">Ellipse</option>
                  </select>
                </div>
              )}

              <div className={`space-y-1 ${activeConfig.type === "conic" ? "col-span-2" : ""}`}>
                <label className="text-xs font-semibold">Focal Position</label>
                <select
                  value={activeConfig.radialPosition ?? "center"}
                  onChange={(e) =>
                    commitConfig({ ...activeConfig, radialPosition: e.target.value })
                  }
                  className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 text-foreground capitalize"
                >
                  {RADIAL_POSITIONS.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Color Stops Track */}
      <div className="space-y-2 pt-1 border-t border-border/60">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold">Color Stops</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleReverseStops}
              title="Reverse stop positions"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-border/70 bg-background/70 hover:bg-muted/60 text-[11px] font-medium text-muted-foreground hover:text-foreground active:scale-[0.97] transition-transform duration-150 cursor-pointer"
            >
              <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
              <span>Flip</span>
            </button>
            <button
              type="button"
              onClick={handleAddStop}
              disabled={activeConfig.stops.length >= 12}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-primary/30 bg-primary/10 hover:bg-primary/15 text-[11px] font-semibold text-primary disabled:opacity-40 active:scale-[0.97] transition-transform duration-150 cursor-pointer"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>Add Stop</span>
            </button>
          </div>
        </div>

        {/* Visual Track with Stop Handles */}
        <div className="pt-1 pb-2 px-1">
          <div
            ref={trackRef}
            className="relative h-6 rounded-md border border-border shadow-inner cursor-crosshair select-none"
            style={{ background: linearTrackPreview }}
            onClick={(e) => {
              if (e.target !== trackRef.current) return;
              const rect = trackRef.current.getBoundingClientRect();
              if (rect.width <= 0 || activeConfig.stops.length >= 12) return;
              const pct = Math.round(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)));
              const nextStops = [...activeConfig.stops, { color: selectedStopColor.hex, position: pct }];
              setSelectedStopIdx(nextStops.length - 1);
              commitConfig({ ...activeConfig, stops: nextStops });
            }}
          >
            {activeConfig.stops.map((stop, idx) => {
              const isSelected = idx === clampedSelectedIdx;
              const chipColor = colorToHexAndOpacity(stop.color, stop.opacity).hex;
              return (
                <button
                  key={`stop-handle-${idx}`}
                  type="button"
                  aria-label={`Gradient stop ${idx + 1} at ${stop.position}%`}
                  aria-pressed={isSelected}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedStopIdx(idx);
                    setDraggingStopIdx(idx);
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    if (draggingStopIdx !== idx) return;
                    updateStopFromClientX(idx, e.clientX);
                  }}
                  onPointerUp={() => {
                    if (draggingStopIdx === idx) setDraggingStopIdx(null);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedStopIdx(idx);
                  }}
                  style={{ left: `${stop.position}%` }}
                  className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-7 rounded-sm border-2 transition-transform cursor-grab active:cursor-grabbing ${
                    isSelected
                      ? "border-primary scale-110 shadow-md z-20 ring-2 ring-primary/40"
                      : "border-white shadow-xs z-10 hover:scale-105"
                  }`}
                >
                  <span
                    className="block w-full h-full rounded-[1px]"
                    style={{ backgroundColor: chipColor }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Stop Selector Pills */}
        <div className="flex flex-wrap gap-1">
          {activeConfig.stops.map((stop, idx) => {
            const isSelected = idx === clampedSelectedIdx;
            const chip = colorToHexAndOpacity(stop.color, stop.opacity);
            return (
              <button
                key={`stop-pill-${idx}`}
                type="button"
                onClick={() => setSelectedStopIdx(idx)}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                  isSelected
                    ? "border-primary bg-primary/10 text-foreground font-semibold"
                    : "border-border/60 bg-background/60 text-muted-foreground hover:text-foreground"
                }`}
              >
                <span
                  className="w-3 h-3 rounded-xs border border-border/80 shrink-0"
                  style={{ backgroundColor: chip.hex, opacity: chip.opacity / 100 }}
                />
                <span>{stop.position}%</span>
              </button>
            );
          })}
        </div>

        {/* Selected Stop Inspector */}
        <div className="rounded-lg border border-border/60 bg-background/50 p-2.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-foreground">
              Stop {clampedSelectedIdx + 1} of {activeConfig.stops.length}
            </span>
            {activeConfig.stops.length > 2 && (
              <button
                type="button"
                onClick={() => handleRemoveStop(clampedSelectedIdx)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-destructive hover:underline cursor-pointer"
                aria-label={`Remove stop ${clampedSelectedIdx + 1}`}
              >
                <Trash2 className="w-3 h-3" aria-hidden="true" />
                <span>Remove</span>
              </button>
            )}
          </div>

          <div className={`grid ${compact ? "grid-cols-1" : "grid-cols-2"} gap-2`}>
            <div className="space-y-1">
              <label className="text-[11px] text-muted-foreground">Color</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={selectedStopColor.hex}
                  onChange={(e) => handleStopPatch(clampedSelectedIdx, { color: e.target.value })}
                  className="w-7 h-7 rounded border border-border cursor-pointer bg-transparent p-0 shrink-0"
                  aria-label="Selected stop color picker"
                />
                <Input
                  value={selectedStop.color}
                  onChange={(e) => handleStopPatch(clampedSelectedIdx, { color: e.target.value })}
                  className="h-7 text-[11px] font-mono px-2"
                  aria-label="Selected stop color value"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">Position</span>
                <span className="font-mono tabular-nums text-foreground">{selectedStop.position}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={selectedStop.position}
                onChange={(e) =>
                  handleStopPatch(clampedSelectedIdx, { position: Number(e.target.value) })
                }
                className="w-full accent-primary h-1.5 bg-muted rounded-lg cursor-pointer mt-1.5"
                aria-label="Selected stop position slider"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">Stop Opacity</span>
              <span className="font-mono tabular-nums text-foreground">
                {selectedStop.opacity ?? selectedStopColor.opacity}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={selectedStop.opacity ?? selectedStopColor.opacity}
              onChange={(e) =>
                handleStopPatch(clampedSelectedIdx, { opacity: Number(e.target.value) })
              }
              className="w-full accent-primary h-1.5 bg-muted rounded-lg cursor-pointer"
              aria-label="Selected stop opacity slider"
            />
          </div>
        </div>
      </div>

      {/* Overall Gradient Background Opacity */}
      {showOpacity && onOpacityChange && (
        <div className="space-y-1 pt-2 border-t border-border/60">
          <div className="flex justify-between text-xs">
            <span className="font-semibold">Layer Opacity</span>
            <span className="font-mono tabular-nums text-muted-foreground">{opacity}%</span>
          </div>
          <input
            type="range"
            min={5}
            max={100}
            step={5}
            value={opacity}
            onChange={(e) => onOpacityChange(Number(e.target.value))}
            className="w-full accent-primary h-1.5 bg-muted rounded-lg cursor-pointer"
            aria-label="Gradient layer opacity"
          />
        </div>
      )}

      {/* Curated Presets */}
      <div className="space-y-1.5 pt-2 border-t border-border/60">
        <span className="text-[11px] font-semibold text-muted-foreground">Curated Presets</span>
        <div className="grid grid-cols-2 gap-1.5">
          {GRADIENT_PRESETS.map((preset) => {
            const presetCss = serializeGradientConfig(preset.config);
            const active = resolved.effectiveCss === presetCss;
            const slug = preset.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={active}
                data-testid={`gradient-preset-${slug}`}
                onClick={() => commitConfig(preset.config)}
                className={`flex items-center gap-2 text-[11px] py-1.5 px-2 rounded-md border text-left transition-colors active:scale-[0.98] cursor-pointer ${
                  active
                    ? "border-primary bg-primary/10 text-primary font-bold ring-1 ring-primary/30"
                    : "border-border/60 hover:bg-muted/50 text-muted-foreground hover:text-foreground"
                }`}
              >
                <span
                  className="w-5 h-5 rounded-sm border border-border/80 shrink-0 shadow-2xs"
                  style={{ background: presetCss }}
                  aria-hidden="true"
                />
                <span className="truncate flex-1">{preset.label}</span>
                {active && <Check className="w-3 h-3 shrink-0 text-primary" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional Advanced CSS Input */}
      <div className="pt-2 border-t border-border/60">
        <button
          type="button"
          onClick={() => setShowAdvancedCss((prev) => !prev)}
          aria-expanded={showAdvancedCss}
          className="w-full flex items-center justify-between text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer py-0.5"
        >
          <span className="inline-flex items-center gap-1.5">
            <Code2 className="w-3 h-3" aria-hidden="true" />
            <span>Custom CSS Gradient</span>
          </span>
          {showAdvancedCss ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>

        {showAdvancedCss && (
          <div className="mt-2 space-y-1.5">
            <Input
              value={customCssDraft ?? gradient ?? resolved.effectiveCss}
              onChange={(e) => handleCustomCssInput(e.target.value)}
              placeholder="linear-gradient(135deg, #1e2230 0%, #0d0e12 100%)"
              aria-label="Custom CSS Gradient"
              className="h-8 text-[11px] font-mono"
            />
            {cssError ? (
              <p className="text-[11px] text-destructive" role="alert">
                {cssError}
              </p>
            ) : (
              <p className="text-[10px] text-muted-foreground">
                Supports validated <code className="font-mono">linear-gradient</code>,{" "}
                <code className="font-mono">radial-gradient</code>, and{" "}
                <code className="font-mono">conic-gradient</code> CSS.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
