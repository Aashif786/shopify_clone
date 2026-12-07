"use client";

import React, { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  resolveBackgroundGradientCss,
  type LandingPageSection,
  type LandingPageTheme,
  type PageElement,
} from "@calcart/stores/landing-page";
import type { ProductSummaryDTO } from "@calcart/products";
import { EyeOff, Smartphone, Tablet, Monitor } from "lucide-react";
import { SectionElementsLayout } from "./elements/section-elements-layout";
import { StaggerRevealContext, getSectionMotion, resolveIntensity } from "./motion";
import { getResponsiveVisibilityClasses, pickResponsive, usePreviewDevice } from "./responsive";
import { resolveFirstPartyAssetUrl } from "../../../lib/image-origins";

export interface SectionWrapperProps {
  section: LandingPageSection;
  children: React.ReactNode;
  isPreview?: boolean;
  isSelected?: boolean;
  selectedElementId?: string | null;
  onSelect?: (sectionId: string) => void;
  onSelectElement?: (sectionId: string, elementId: string) => void;
  onOpenAddElement?: (sectionId: string, parentElementId?: string) => void;
  onMoveElement?: (
    sectionId: string,
    sourceId: string,
    targetId: string,
    position: "before" | "after" | "inside" | "beside-left" | "beside-right",
  ) => void;
  onUpdateElement?: (element: PageElement, sectionId?: string) => void;
  theme?: LandingPageTheme;
  storeSlug?: string;
  storeName?: string;
  storeCurrency?: string;
  products?: ProductSummaryDTO[];
  collections?: Array<{ id: string; name: string; slug?: string; imageUrl?: string; productCount?: number }>;
}

export function SectionWrapper({
  section,
  children,
  isPreview = false,
  isSelected = false,
  selectedElementId,
  onSelect,
  onSelectElement,
  onOpenAddElement,
  onMoveElement,
  onUpdateElement,
  theme,
  storeSlug = "",
  storeName,
  storeCurrency = "USD",
  products = [],
  collections = [],
}: SectionWrapperProps) {
  const shouldReduceMotion = useReducedMotion();
  const previewDevice = usePreviewDevice();
  const animationsEnabled = theme?.animations?.enabled ?? true;
  const animationPreset = section.animation?.preset || "none";
  const intensity = section.animation?.intensity || theme?.animations?.intensity || "medium";
  const styles = section.styles;
  const secBg = styles?.background;

  // Responsive hide rules
  const hideOnMobile = styles?.hideOnMobile ?? false;
  const hideOnTablet = styles?.hideOnTablet ?? false;
  const hideOnDesktop = styles?.hideOnDesktop ?? false;

  // Entrance motion is resolved by the shared module so Studio and live match.
  const hasElementTree = Array.isArray(section.elements) && section.elements.length > 0;
  const sectionMotion = useMemo(
    () =>
      getSectionMotion({
        preset: section.animation?.preset,
        intensity: resolveIntensity(section.animation?.intensity, theme?.animations?.intensity),
        enabled: animationsEnabled,
        reduced: shouldReduceMotion,
        hasElements: hasElementTree,
        isPreview,
      }),
    [
      section.animation?.preset,
      section.animation?.intensity,
      theme?.animations?.intensity,
      animationsEnabled,
      shouldReduceMotion,
      hasElementTree,
      isPreview,
    ],
  );
  if (!section.isVisible && !isPreview) {
    return null;
  }

  // Live storefront hide
  if (!isPreview) {
    if (hideOnMobile && hideOnTablet && hideOnDesktop) return null;
  }

  // Padding classes
  const ptMap: Record<string, string> = pickResponsive(
    previewDevice,
    {
      none: "pt-0",
      xs: "pt-2",
      sm: "pt-4",
      md: "pt-6",
      lg: "pt-8",
      xl: "pt-10",
      "2xl": "pt-14",
    },
    {
      none: "pt-0",
      xs: "pt-3",
      sm: "pt-6",
      md: "pt-10",
      lg: "pt-16",
      xl: "pt-20",
      "2xl": "pt-28",
    },
    {
      none: "pt-0",
      xs: "pt-2 sm:pt-4",
      sm: "pt-4 sm:pt-8",
      md: "pt-8 sm:pt-12",
      lg: "pt-12 sm:pt-20",
      xl: "pt-16 sm:pt-28",
      "2xl": "pt-24 sm:pt-36",
    },
  );
  const pbMap: Record<string, string> = pickResponsive(
    previewDevice,
    {
      none: "pb-0",
      xs: "pb-2",
      sm: "pb-4",
      md: "pb-6",
      lg: "pb-8",
      xl: "pb-10",
      "2xl": "pb-14",
    },
    {
      none: "pb-0",
      xs: "pb-3",
      sm: "pb-6",
      md: "pb-10",
      lg: "pb-16",
      xl: "pb-20",
      "2xl": "pb-28",
    },
    {
      none: "pb-0",
      xs: "pb-2 sm:pb-4",
      sm: "pb-4 sm:pb-8",
      md: "pb-8 sm:pb-12",
      lg: "pb-12 sm:pb-20",
      xl: "pb-16 sm:pb-28",
      "2xl": "pb-24 sm:pb-36",
    },
  );

  // Determine whether to render dynamic elements layout or legacy section component
  const hasElements = Array.isArray(section.elements) && section.elements.length > 0;
  const isCustomContainer = section.type === "custom_container";

  // Section-type contextual default padding when not overridden by merchant styles:
  // - hero: "lg" (generous top & bottom breathing room)
  // - promotional_banner: "xs" (compact announcement bar)
  // - spacer_divider: "none" (vertical height controlled by spacer configuration)
  // - all others: "md" (standard balanced rhythm)
  const defaultPadding =
    section.type === "hero"
      ? "lg"
      : section.type === "promotional_banner"
        ? "xs"
        : section.type === "spacer_divider"
          ? "none"
          : "md";

  const effectivePaddingTop = styles?.paddingTop ?? defaultPadding;
  const effectivePaddingBottom = styles?.paddingBottom ?? defaultPadding;

  const ptClass = effectivePaddingTop !== "none" ? ptMap[effectivePaddingTop] || "" : "";
  const pbClass = effectivePaddingBottom !== "none" ? pbMap[effectivePaddingBottom] || "" : "";

  // Radius & Shadow
  const radiusMap: Record<string, string> = {
    none: "rounded-none",
    sm: "rounded-sm",
    md: "rounded-md",
    lg: "rounded-lg",
    xl: "rounded-xl",
    "2xl": "rounded-2xl",
    full: "rounded-full",
  };
  const radiusClass = styles?.borderRadius ? radiusMap[styles.borderRadius] || "" : "";

  const shadowMap: Record<string, string> = {
    none: "shadow-none",
    sm: "shadow-xs",
    md: "shadow-md",
    lg: "shadow-lg",
    xl: "shadow-2xl",
    glow: "shadow-[0_0_40px_rgba(var(--landing-primary),0.2)]",
  };
  const shadowClass = styles?.boxShadow ? shadowMap[styles.boxShadow] || "" : "";

  // Alignment
  const alignClass =
    styles?.alignment === "center"
      ? "text-center"
      : styles?.alignment === "right"
        ? "text-right"
        : "";

  // Responsive display classes (standardized across sections and elements)
  const responsiveClasses = getResponsiveVisibilityClasses(
    hideOnMobile,
    hideOnTablet,
    hideOnDesktop,
    isPreview,
  );

  const renderedContent =
    hasElements || isCustomContainer ? (
      <SectionElementsLayout
        section={section}
        storeSlug={storeSlug}
        storeName={storeName}
        storeCurrency={storeCurrency}
        products={products}
        collections={collections}
        isPreview={isPreview}
        selectedElementId={selectedElementId}
        onSelectElement={onSelectElement}
        onOpenAddElement={onOpenAddElement}
        onMoveElement={onMoveElement}
        onUpdateElement={(element) => onUpdateElement?.(element, section.id)}
        theme={theme}
      />
    ) : (
      children
    );

  const handleClickCapture = (e: React.MouseEvent) => {
    if (isPreview) {
      const target = e.target as HTMLElement | null;
      if (target?.closest("a, button, [role='button'], form, input[type='submit']")) {
        e.preventDefault();
      }
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    if (isPreview && onSelect) {
      e.preventDefault();
      onSelect(section.id);
    }
  };

  const secGradientCss = useMemo(
    () => (secBg?.type === "gradient" ? resolveBackgroundGradientCss(secBg) : undefined),
    [secBg],
  );
  const secBgOpacity = typeof secBg?.opacity === "number" ? secBg.opacity / 100 : 1;
  const hasOpacityLayer = secBgOpacity < 1;

  return (
    <div
      id={`section-${section.id}`}
      data-section-id={section.id}
      data-section-type={section.type}
      onClick={handleClick}
      onClickCapture={handleClickCapture}
      className={`relative w-full transition-all duration-200 overflow-hidden ${ptClass} ${pbClass} ${radiusClass} ${shadowClass} ${alignClass} ${responsiveClasses} ${
        isPreview ? "cursor-pointer group select-none" : ""
      } ${
        isPreview && isSelected
          ? "ring-2 ring-primary ring-offset-2 ring-offset-background z-20"
          : isPreview
            ? "hover:ring-1 hover:ring-primary/50"
            : ""
      } ${!section.isVisible && isPreview ? "opacity-45 bg-muted/20 border-y border-dashed border-border" : ""}`}
      style={{
        backgroundColor:
          secBg?.type === "color" && secBg.color && !hasOpacityLayer ? secBg.color : undefined,
      }}
    >
      {/* Section-level Color Layer (when opacity < 100 so foreground stays opaque) */}
      {secBg && secBg.type === "color" && secBg.color && hasOpacityLayer && (
        <div
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
          style={{
            backgroundColor: secBg.color,
            opacity: secBgOpacity,
          }}
          aria-hidden="true"
        />
      )}

      {/* Section-level Gradient Background Layer */}
      {secBg && secBg.type === "gradient" && secGradientCss && (
        <div
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
          style={{
            background: secGradientCss,
            opacity: secBgOpacity,
          }}
          aria-hidden="true"
        />
      )}

      {/* Section-level Image Background Layer */}
      {secBg && secBg.type === "image" && secBg.imageUrl && (
        <div
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
          aria-hidden="true"
        >
          <div
            className="w-full h-full"
            style={{
              backgroundImage: `url(${resolveFirstPartyAssetUrl(secBg.imageUrl)})`,
              backgroundPosition: secBg.position || "center",
              backgroundSize: secBg.size || "cover",
              backgroundRepeat: secBg.repeat || "no-repeat",
              opacity: typeof secBg.opacity === "number" ? secBg.opacity / 100 : 1,
              filter: secBg.blur ? `blur(${secBg.blur}px)` : undefined,
            }}
          />
          {secBg.overlayColor && (
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: secBg.overlayColor,
                opacity: typeof secBg.overlayOpacity === "number" ? secBg.overlayOpacity / 100 : 0.4,
              }}
            />
          )}
        </div>
      )}

      {/* Visual Editor Hover / Selected Badge in Preview Mode */}
      {isPreview && (
        <div
          className={`absolute top-2 right-2 z-30 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide transition-opacity duration-150 ${
            isSelected
              ? "bg-primary text-primary-foreground shadow-md opacity-100"
              : "bg-background/90 text-foreground border border-border shadow-xs opacity-0 group-hover:opacity-100"
          }`}
        >
          {!section.isVisible && (
            <span className="flex items-center gap-1 text-amber-500 font-normal">
              <EyeOff className="w-3 h-3" />
              <span>Hidden</span>
              <span>•</span>
            </span>
          )}
          {hideOnMobile && (
            <span className="flex items-center gap-0.5 text-amber-400 font-normal" title="Hidden on mobile">
              <Smartphone className="w-2.5 h-2.5" />
              <span>Desk only</span>
              <span>•</span>
            </span>
          )}
          {hideOnTablet && (
            <span className="flex items-center gap-0.5 text-purple-400 font-normal" title="Hidden on tablet">
              <Tablet className="w-2.5 h-2.5" />
              <span>Tab hidden</span>
              <span>•</span>
            </span>
          )}
          {hideOnDesktop && (
            <span className="flex items-center gap-0.5 text-sky-400 font-normal" title="Hidden on desktop">
              <Monitor className="w-2.5 h-2.5" />
              <span>Mob only</span>
              <span>•</span>
            </span>
          )}
          <span>{section.title || section.type}</span>
          {isSelected && <span className="opacity-75 text-[10px] uppercase ">(Editing)</span>}
        </div>
      )}

      {/* Animated or Standard Section Body */}
      <div className="relative z-10 w-full">
        {sectionMotion ? (
          // The key remounts (replays) only when the merchant edits the section's
          // motion settings; ordinary re-renders never replay the reveal.
          <motion.div key={`sec-anim-${section.id}-${animationPreset}-${intensity}`} {...sectionMotion.props}>
            <StaggerRevealContext.Provider value={sectionMotion.stagger}>
              {renderedContent}
            </StaggerRevealContext.Provider>
          </motion.div>
        ) : (
          <div>{renderedContent}</div>
        )}
      </div>
    </div>
  );
}
