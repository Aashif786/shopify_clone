"use client";

import { createContext, useContext } from "react";

export type PreviewDevice = "desktop" | "tablet" | "mobile";
export type RowMobileBehavior = "stack-column" | "keep-row" | null;

/**
 * Provides the active Studio preview viewport ("desktop" | "tablet" | "mobile").
 * Returns `null` on the live storefront and in SSR/unit tests so standard responsive
 * Tailwind breakpoint classes (`sm:`, `md:`, `lg:`) remain untouched.
 */
export const PreviewViewportContext = createContext<PreviewDevice | null>(null);

export function usePreviewDevice(): PreviewDevice | null {
  return useContext(PreviewViewportContext);
}

/**
 * Communicates whether an enclosing row/section arranges its row-aligned children
 * into a column on mobile viewports (`"stack-column"`) or keeps them side by side (`"keep-row"`).
 */
export const RowStackingContext = createContext<RowMobileBehavior>(null);

export function useRowMobileBehavior(): RowMobileBehavior {
  return useContext(RowStackingContext);
}

/**
 * Communicates the enclosing section's `stackOnMobile` preference down to nested
 * elements such as `product_grid` when they have not set an element-level override.
 */
export const SectionStackingContext = createContext<boolean | undefined>(undefined);

export function useSectionStackOnMobile(): boolean | undefined {
  return useContext(SectionStackingContext);
}

/**
 * Selects viewport-exact classes inside Studio Mobile (390px) and Tablet (768px)
 * preview frames, while keeping normal responsive Tailwind classes for Desktop and
 * the live storefront.
 */
export function pickResponsive<T>(
  previewDevice: PreviewDevice | null,
  mobile: T,
  tablet: T,
  desktop: T,
): T {
  if (previewDevice === "mobile") return mobile;
  if (previewDevice === "tablet") return tablet;
  return desktop;
}

/**
 * Standardized responsive visibility utility for sections and elements.
 *
 * Device Breakpoints:
 * - Mobile:  < 640px (sm)
 * - Tablet:  640px - 1023px (sm to lg)
 * - Desktop: >= 1024px (lg)
 *
 * Generates non-conflicting Tailwind classes without cascade precedence issues.
 */
export function getResponsiveVisibilityClasses(
  hideMobile?: boolean,
  hideTablet?: boolean,
  hideDesktop?: boolean,
  isPreview?: boolean,
): string {
  if (isPreview) {
    return [
      hideMobile ? "opacity-75 ring-1 ring-amber-500/30" : "",
      hideTablet ? "opacity-75 ring-1 ring-purple-500/30" : "",
      hideDesktop ? "opacity-75 ring-1 ring-sky-500/30" : "",
    ]
      .filter(Boolean)
      .join(" ");
  }

  const m = Boolean(hideMobile);
  const t = Boolean(hideTablet);
  const d = Boolean(hideDesktop);

  if (m && t && d) return "hidden";
  if (m && t) return "hidden lg:block";
  if (m && d) return "hidden sm:block lg:hidden";
  if (t && d) return "sm:hidden";
  if (m) return "hidden sm:block";
  if (t) return "sm:hidden lg:block";
  if (d) return "lg:hidden";
  return "";
}
