"use client";

import React from "react";
import type { PageElement } from "@calcart/stores/landing-page";
import { pickResponsive, usePreviewDevice } from "../responsive";

interface ColumnsElementProps {
  element: PageElement;
  children?: React.ReactNode;
  isPreview?: boolean;
}

export function ColumnsElement({ element, children, isPreview = false }: ColumnsElementProps) {
  const previewDevice = usePreviewDevice();
  const content = (element.content || {}) as {
    ratio?: "50_50" | "60_40" | "40_60" | "70_30" | "30_70" | "33_33_33";
    gap?: "none" | "xs" | "sm" | "md" | "lg" | "xl";
    stackOnMobile?: boolean;
  };

  const ratio = content.ratio || "50_50";
  const gap = content.gap || "md";
  const stackOnMobile = content.stackOnMobile ?? true;

  const gapClasses: Record<string, string> = pickResponsive(
    previewDevice,
    {
      none: "gap-0",
      xs: "gap-2",
      sm: "gap-3",
      md: "gap-4",
      lg: "gap-6",
      xl: "gap-8",
    },
    {
      none: "gap-0",
      xs: "gap-2",
      sm: "gap-4",
      md: "gap-6",
      lg: "gap-8",
      xl: "gap-10",
    },
    {
      none: "gap-0",
      xs: "gap-2",
      sm: "gap-4",
      md: "gap-6 sm:gap-8",
      lg: "gap-8 sm:gap-12",
      xl: "gap-12 sm:gap-16",
    },
  );

  const ratioClass = (() => {
    if (previewDevice === "mobile") {
      if (stackOnMobile) return "grid-cols-1";
      const keepMap: Record<string, string> = {
        "50_50": "grid-cols-2",
        "60_40": "grid-cols-[3fr_2fr]",
        "40_60": "grid-cols-[2fr_3fr]",
        "70_30": "grid-cols-[7fr_3fr]",
        "30_70": "grid-cols-[3fr_7fr]",
        "33_33_33": "grid-cols-3",
      };
      return keepMap[ratio] || "grid-cols-2";
    }
    if (previewDevice === "tablet") {
      const tabMap: Record<string, string> = {
        "50_50": "grid-cols-2",
        "60_40": "grid-cols-[3fr_2fr]",
        "40_60": "grid-cols-[2fr_3fr]",
        "70_30": "grid-cols-[7fr_3fr]",
        "30_70": "grid-cols-[3fr_7fr]",
        "33_33_33": "grid-cols-3",
      };
      return tabMap[ratio] || "grid-cols-2";
    }
    if (!stackOnMobile) {
      const alwaysMap: Record<string, string> = {
        "50_50": "grid-cols-2",
        "60_40": "grid-cols-[3fr_2fr]",
        "40_60": "grid-cols-[2fr_3fr]",
        "70_30": "grid-cols-[7fr_3fr]",
        "30_70": "grid-cols-[3fr_7fr]",
        "33_33_33": "grid-cols-3",
      };
      return alwaysMap[ratio] || "grid-cols-2";
    }
    const desktopMap: Record<string, string> = {
      "50_50": "grid-cols-1 md:grid-cols-2",
      "60_40": "grid-cols-1 md:grid-cols-[3fr_2fr]",
      "40_60": "grid-cols-1 md:grid-cols-[2fr_3fr]",
      "70_30": "grid-cols-1 md:grid-cols-[7fr_3fr]",
      "30_70": "grid-cols-1 md:grid-cols-[3fr_7fr]",
      "33_33_33": "grid-cols-1 md:grid-cols-3",
    };
    return desktopMap[ratio] || "grid-cols-1 md:grid-cols-2";
  })();

  return (
    <div className={`grid w-full min-w-0 ${ratioClass} ${gapClasses[gap] || "gap-4"}`}>
      {children ? (
        children
      ) : isPreview ? (
        <>
          <div className="py-8 px-4 text-center text-xs text-muted-foreground/60 border border-dashed border-border/40 rounded-lg">
            Column 1 ({ratio.split("_")[0]}%)
          </div>
          <div className="py-8 px-4 text-center text-xs text-muted-foreground/60 border border-dashed border-border/40 rounded-lg">
            Column 2 ({ratio.split("_")[1]}%)
          </div>
        </>
      ) : null}
    </div>
  );
}
