"use client";

import React from "react";
import type { PageElement } from "@calcart/stores/landing-page";
import { getBackgroundPresentation } from "@/lib/font-library";
import { Plus } from "lucide-react";
import { RowStackingContext, pickResponsive, usePreviewDevice } from "../responsive";

interface ContainerElementProps {
  element: PageElement;
  children?: React.ReactNode;
  isPreview?: boolean;
  onOpenAddElement?: () => void;
}

export function ContainerElement({ element, children, isPreview = false, onOpenAddElement }: ContainerElementProps) {
  const previewDevice = usePreviewDevice();
  const content = (element.content || {}) as {
    layoutMode?: "auto" | "stack" | "row" | "columns" | "grid";
    gap?: "none" | "xs" | "sm" | "md" | "lg" | "xl";
    columns?: number;
    horizontalAlignment?: "start" | "center" | "end" | "space-between";
    verticalAlignment?: "start" | "center" | "end" | "stretch";
    wrap?: boolean;
    stackOnMobile?: boolean;
    containerWidth?: "standard" | "narrow" | "wide" | "fullwidth";
    paddingY?: "none" | "sm" | "md" | "lg" | "xl";
    backgroundColor?: string;
    borderRadius?: "none" | "sm" | "md" | "lg" | "xl" | "2xl" | "full";
    borderWidth?: number;
    borderColor?: string;
    boxShadow?: "none" | "sm" | "md" | "lg" | "glow";
  };
  const style = element.style || {};
  const stackOnMobile = content.stackOnMobile ?? true;

  const widthClasses: Record<string, string> = {
    standard: "w-full max-w-[1536px] mx-auto",
    narrow: "w-full max-w-4xl mx-auto",
    wide: "w-full max-w-[1800px] mx-auto",
    fullwidth: "w-full",
  };

  const gapClasses: Record<string, string> = pickResponsive(
    previewDevice,
    {
      none: "gap-0",
      xs: "gap-2",
      sm: "gap-3",
      md: "gap-4",
      lg: "gap-5",
      xl: "gap-6",
    },
    {
      none: "gap-0",
      xs: "gap-2",
      sm: "gap-3",
      md: "gap-5",
      lg: "gap-6",
      xl: "gap-8",
    },
    {
      none: "gap-0",
      xs: "gap-2",
      sm: "gap-3",
      md: "gap-4 sm:gap-6",
      lg: "gap-6 sm:gap-8",
      xl: "gap-8 sm:gap-12",
    },
  );

  const pyClasses: Record<string, string> = pickResponsive(
    previewDevice,
    {
      none: "py-0 px-0",
      sm: "py-2.5 px-2.5",
      md: "py-4 px-3",
      lg: "py-6 px-4",
      xl: "py-8 px-4",
    },
    {
      none: "py-0 px-0",
      sm: "py-3 px-4",
      md: "py-6 px-5",
      lg: "py-8 px-6",
      xl: "py-12 px-8",
    },
    {
      none: "py-0 px-0",
      sm: "py-3 px-3 sm:px-4",
      md: "py-6 px-4 sm:px-6",
      lg: "py-10 px-6 sm:px-8",
      xl: "py-14 px-8 sm:px-12",
    },
  );

  const radiusClasses: Record<string, string> = {
    none: "rounded-none",
    sm: "rounded-sm",
    md: "rounded-md",
    lg: "rounded-lg",
    xl: "rounded-xl",
    "2xl": "rounded-2xl",
    full: "rounded-full",
  };

  const shadowClasses: Record<string, string> = {
    none: "shadow-none",
    sm: "shadow-xs",
    md: "shadow-md",
    lg: "shadow-xl",
    glow: "shadow-[0_0_30px_rgba(var(--landing-primary,59,130,246),0.2)]",
  };

  const width = content.containerWidth ? widthClasses[content.containerWidth] || "w-full" : "w-full";
  const py = pyClasses[content.paddingY || (style.paddingTop as string) || "md"] || "py-4 px-3";
  const radius = radiusClasses[content.borderRadius || style.borderRadius || "xl"] || "rounded-xl";
  const shadow = shadowClasses[content.boxShadow || style.boxShadow || "none"] || "";
  const gap = gapClasses[content.gap || "md"] || gapClasses.md;

  // Alignments
  const hAlignClass =
    content.horizontalAlignment === "center"
      ? "justify-center"
      : content.horizontalAlignment === "end"
        ? "justify-end"
        : content.horizontalAlignment === "space-between"
          ? "justify-between"
          : "justify-start";

  const vAlignClass =
    content.verticalAlignment === "center"
      ? "items-center"
      : content.verticalAlignment === "end"
        ? "items-end"
        : content.verticalAlignment === "stretch"
          ? "items-stretch"
          : "items-start";

  const mdVAlignClass =
    content.verticalAlignment === "center"
      ? "md:items-center"
      : content.verticalAlignment === "end"
        ? "md:items-end"
        : content.verticalAlignment === "stretch"
          ? "md:items-stretch"
          : "md:items-start";

  // Determine layout classes based on element type or layoutMode
  const mode =
    content.layoutMode ||
    (element.type === "row"
      ? "row"
      : element.type === "grid"
        ? "grid"
        : element.type === "column"
          ? "stack"
          : "stack");
  const isRowMode = mode === "row" || element.type === "row";

  let layoutClass = `flex flex-col ${gap} ${hAlignClass} ${vAlignClass}`;
  if (isRowMode) {
    const wrapClass = content.wrap !== false ? "flex-wrap" : "flex-nowrap";
    if (previewDevice === "mobile") {
      layoutClass = stackOnMobile
        ? `flex flex-col ${wrapClass} ${gap} ${hAlignClass} items-stretch`
        : `flex flex-row ${wrapClass} ${gap} ${hAlignClass} ${vAlignClass}`;
    } else if (previewDevice === "tablet") {
      layoutClass = `flex flex-row ${wrapClass} ${gap} ${hAlignClass} ${vAlignClass}`;
    } else {
      layoutClass = stackOnMobile
        ? `flex flex-col md:flex-row ${wrapClass} ${gap} ${hAlignClass} items-stretch ${mdVAlignClass}`
        : `flex flex-row ${wrapClass} ${gap} ${hAlignClass} ${vAlignClass}`;
    }
  } else if (mode === "grid" || element.type === "grid") {
    const cols = Number(content.columns) || 3;
    if (previewDevice === "mobile") {
      layoutClass = stackOnMobile || cols <= 1 ? `grid grid-cols-1 ${gap}` : `grid grid-cols-2 ${gap}`;
    } else if (previewDevice === "tablet") {
      layoutClass = cols <= 1 ? `grid grid-cols-1 ${gap}` : `grid grid-cols-2 ${gap}`;
    } else if (!stackOnMobile) {
      layoutClass =
        cols === 2
          ? `grid grid-cols-2 ${gap}`
          : cols === 4
            ? `grid grid-cols-2 md:grid-cols-4 ${gap}`
            : `grid grid-cols-2 md:grid-cols-3 ${gap}`;
    } else {
      layoutClass =
        cols === 2
          ? `grid grid-cols-1 sm:grid-cols-2 ${gap}`
          : cols === 4
            ? `grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 ${gap}`
            : `grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 ${gap}`;
    }
  } else if (mode === "columns" || element.type === "columns") {
    if (previewDevice === "mobile") {
      layoutClass = stackOnMobile ? `grid grid-cols-1 ${gap}` : `grid grid-cols-2 ${gap}`;
    } else if (previewDevice === "tablet") {
      layoutClass = `grid grid-cols-2 ${gap}`;
    } else {
      layoutClass = stackOnMobile
        ? `grid grid-cols-1 md:grid-cols-2 ${gap}`
        : `grid grid-cols-2 ${gap}`;
    }
  }

  const bgPres = getBackgroundPresentation(
    style.background,
    content.backgroundColor || style.backgroundColor,
  );

  const containerNode = (
    <div
      className={`w-full min-w-0 max-w-full ${bgPres.backdropStyle ? "relative isolate overflow-hidden" : ""} ${width} ${py} ${radius} ${shadow} ${layoutClass} transition-all`}
      style={{
        ...bgPres.outerStyle,
        borderStyle:
          content.borderWidth || (style.borderWidth && style.borderWidth !== "none")
            ? "solid"
            : undefined,
        borderWidth: content.borderWidth ? `${content.borderWidth}px` : style.borderWidth === "thin" ? "1px" : style.borderWidth === "medium" ? "2px" : undefined,
        borderColor:
          content.borderColor ||
          style.borderColor ||
          (content.borderWidth || (style.borderWidth && style.borderWidth !== "none")
            ? "var(--landing-border, rgba(148, 163, 184, 0.28))"
            : undefined),
        minWidth: previewDevice === "mobile" ? undefined : style.minWidth || undefined,
        maxWidth: style.maxWidth ? `min(100%, ${style.maxWidth})` : undefined,
        minHeight: style.minHeight || undefined,
        maxHeight: style.maxHeight || undefined,
      }}
    >
      {bgPres.backdropStyle && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
          style={bgPres.backdropStyle}
        >
          {bgPres.overlayStyle && <div className="absolute inset-0" style={bgPres.overlayStyle} />}
        </div>
      )}
      {children ? (
        children
      ) : isPreview ? (
        <div
          onClick={(e) => {
            if (onOpenAddElement) {
              e.stopPropagation();
              onOpenAddElement();
            }
          }}
          className="w-full py-8 px-4 text-center border-2 border-dashed border-primary/30 hover:border-primary/60 hover:bg-primary/5 rounded-none cursor-pointer flex flex-col items-center justify-center space-y-2 transition-all group"
        >
          <div className="w-8 h-8 rounded-full bg-primary/10 group-hover:bg-primary/20 flex items-center justify-center text-primary transition-transform group-hover:scale-110">
            <Plus className="w-4 h-4" />
          </div>
          <p className="text-xs font-semibold text-foreground">Empty {element.label || element.type}</p>
          <p className="text-[11px] text-muted-foreground">Drag elements here or click to add</p>
        </div>
      ) : null}
    </div>
  );

  if (isRowMode) {
    return (
      <RowStackingContext.Provider value={stackOnMobile ? "stack-column" : "keep-row"}>
        {containerNode}
      </RowStackingContext.Provider>
    );
  }

  return containerNode;
}
