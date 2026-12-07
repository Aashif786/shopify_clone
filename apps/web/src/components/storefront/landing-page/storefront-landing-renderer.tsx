"use client";

import React, { useMemo } from "react";
import {
  type StorefrontLandingPageConfig,
  type LandingPageThemeMode,
  type PageElement,
  DEFAULT_THEME_COLORS,
  resolveBackgroundGradientCss,
  resolveDesignThemeTokens,
  resolveEffectiveButtonConfig,
  resolveThemeSemanticTokens,
} from "@calcart/stores/landing-page";
import "../design-themes.css";
import { designThemeFontClassName } from "../../../lib/design-theme-fonts";
import { FontLoader } from "./font-loader";
import {
  collectLandingPageFontIds,
  resolveFontFamily,
  resolveTypographyCssVars,
} from "../../../lib/font-library";
import { useStorefrontAppearance } from "../../../lib/storefront-appearance";
import type { ProductSummaryDTO } from "@calcart/products";
import { SECTION_REGISTRY } from "./registry";
import { SectionWrapper } from "./section-wrapper";
import { usePreviewDevice } from "./responsive";
import { resolveFirstPartyAssetUrl } from "../../../lib/image-origins";

export interface StorefrontLandingRendererProps {
  config: StorefrontLandingPageConfig;
  storeSlug: string;
  storeName?: string;
  storeCurrency?: string;
  products?: ProductSummaryDTO[];
  collections?: Array<{ id: string; name: string; slug?: string; imageUrl?: string; productCount?: number }>;
  isPreview?: boolean;
  selectedSectionId?: string;
  selectedElementId?: string | null;
  onSelectSection?: (sectionId: string) => void;
  onSelectElement?: (sectionId: string, elementId: string) => void;
  onOpenAddElement?: (sectionId: string, parentElementId?: string) => void;
  onMoveElement?: (
    sectionId: string,
    sourceId: string,
    targetId: string,
    position: "before" | "after" | "inside" | "beside-left" | "beside-right",
  ) => void;
  onUpdateElement?: (element: PageElement, sectionId?: string) => void;
}

export function StorefrontLandingRenderer({
  config,
  storeSlug,
  storeName,
  storeCurrency = "USD",
  products = [],
  collections = [],
  isPreview = false,
  selectedSectionId,
  selectedElementId,
  onSelectSection,
  onSelectElement,
  onOpenAddElement,
  onMoveElement,
  onUpdateElement,
}: StorefrontLandingRendererProps) {
  // On the live storefront the visitor's appearance (when the merchant enabled the toggle)
  // is applied; the editor preview always shows the merchant's own configuration.
  const appearance = useStorefrontAppearance(isPreview ? undefined : config?.theme, storeSlug);
  const previewDevice = usePreviewDevice();
  const theme = isPreview ? config?.theme : (appearance.theme ?? config?.theme);
  const designTheme = useMemo(() => resolveDesignThemeTokens(theme?.designTheme), [theme?.designTheme]);
  const isCustomDesign = designTheme.id !== "rustic-heritage";
  const explicitMode = theme?.mode;
  const mode: LandingPageThemeMode = explicitMode || "default";
  const colors = theme?.colors;
  const globalBg = theme?.background;
  const typography = theme?.typography;

  // Compute centralized semantic design tokens
  const semanticTheme = useMemo(() => {
    return resolveThemeSemanticTokens(theme);
  }, [theme]);

  const typoVars = useMemo(
    () => resolveTypographyCssVars(theme, semanticTheme.cssVars, designTheme.cssVars),
    [theme, semanticTheme.cssVars, designTheme.cssVars],
  );

  const pageFontIds = useMemo(
    () => collectLandingPageFontIds({ ...config, theme }),
    [config, theme],
  );

  const globalGradientCss = useMemo(
    () => (globalBg?.type === "gradient" ? resolveBackgroundGradientCss(globalBg) : undefined),
    [globalBg],
  );
  const hasOpaqueGlobalGradient = Boolean(
    globalBg?.type === "gradient" &&
      globalGradientCss &&
      (typeof globalBg.opacity !== "number" || globalBg.opacity >= 100),
  );
  const buttonConfig = useMemo(() => resolveEffectiveButtonConfig(theme), [theme]);

  const resolvedHeadingFamily = useMemo(
    () => resolveFontFamily(typography?.headingFont, "inherit"),
    [typography?.headingFont],
  );
  const resolvedBodyFamily = useMemo(
    () => resolveFontFamily(typography?.bodyFont, "inherit"),
    [typography?.bodyFont],
  );

  const fontClass = useMemo(() => {
    const heading = typography?.headingFont;
    if (heading === "serif") return "font-serif";
    if (heading === "mono") return "";
    return "font-sans";
  }, [typography?.headingFont]);

  const modeClass = semanticTheme.modeClass;
  const sections = config?.sections || [];

  const layout = theme?.layout;
  const maxWidthSetting = layout?.maxWidth || "standard";

  const resolvedMaxWidth = useMemo(() => {
    switch (maxWidthSetting) {
      case "narrow":
        return "1024px";
      case "standard":
        return "1536px";
      case "wide":
        return "1800px";
      case "fullwidth":
        return "100%";
      case "custom":
        return layout?.customMaxWidth?.trim() || "1440px";
      default:
        return typeof maxWidthSetting === "string" && maxWidthSetting !== "standard"
          ? maxWidthSetting
          : "1536px";
    }
  }, [maxWidthSetting, layout?.customMaxWidth]);

  const resolvedGutter = useMemo(() => {
    if (previewDevice === "mobile") {
      return "0.25rem";
    }
    switch (layout?.contentGutter) {
      case "compact":
        return "1rem";
      case "spacious":
        return "3rem";
      case "normal":
      default:
        return "1.5rem";
    }
  }, [layout?.contentGutter, previewDevice]);

  const resolvedSectionGap = useMemo(() => {
    switch (layout?.sectionSpacing) {
      case "compact":
        return "1.5rem";
      case "spacious":
        return "5rem";
      case "normal":
      default:
        return "3rem";
    }
  }, [layout?.sectionSpacing]);

  const handleClickCapture = (e: React.MouseEvent) => {
    if (isPreview) {
      const target = e.target as HTMLElement | null;
      if (target?.closest("a, button, [role='button'], form, input[type='submit']")) {
        e.preventDefault();
      }
    }
  };

  const handleSubmitCapture = (e: React.FormEvent) => {
    if (isPreview) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const resolvedBackgroundColor = useMemo(() => {
    if (globalBg?.type === "color" && globalBg.color) {
      return globalBg.color;
    }
    if (explicitMode === "light" || explicitMode === "dark") {
      return "var(--landing-bg)";
    }
    if (explicitMode === "disabled") {
      return "transparent";
    }
    if (colors?.background && colors.background !== DEFAULT_THEME_COLORS.background) {
      return colors.background;
    }
    return globalBg ? undefined : "transparent";
  }, [globalBg, explicitMode, colors?.background]);

  const resolvedTextColor = useMemo(() => {
    if (explicitMode === "disabled") {
      return "inherit";
    }
    if (explicitMode === "light" || explicitMode === "dark") {
      return "var(--landing-text)";
    }
    if (colors?.text && colors.text !== DEFAULT_THEME_COLORS.text) {
      return colors.text;
    }
    return "inherit";
  }, [explicitMode, colors?.text]);

  return (
    <div
      onClickCapture={handleClickCapture}
      onSubmitCapture={handleSubmitCapture}
      className={`storefront-landing-root relative w-full min-h-screen transition-colors duration-300 ${modeClass ? modeClass + " " : ""}overflow-x-clip ${fontClass} ${designThemeFontClassName} min-h-full shrink-0 flex-1 flex flex-col`.trim()}
      data-theme-mode={mode}
      {...designTheme.dataAttributes}
      data-ds-custom={isCustomDesign ? "true" : undefined}
      data-btn-shape={buttonConfig.shape}
      data-btn-variant={buttonConfig.variant}
      data-btn-hover={buttonConfig.hoverEffect}
      data-btn-shape-custom={buttonConfig.customShape ? "true" : undefined}
      data-btn-variant-custom={buttonConfig.customVariant ? "true" : undefined}
      data-btn-hover-custom={buttonConfig.customHover ? "true" : undefined}
      style={{
        ...(designTheme.cssVars as React.CSSProperties),
        ...(semanticTheme.cssVars as React.CSSProperties),
        ...typoVars.vars,
        "--landing-font-heading": resolvedHeadingFamily,
        "--landing-font-body": resolvedBodyFamily,
        "--landing-max-width": resolvedMaxWidth,
        "--landing-gutter": resolvedGutter,
        "--landing-section-spacing": resolvedSectionGap,
        ...(layout?.borderRadius
          ? {
              "--landing-radius":
                layout.borderRadius === "none"
                  ? "0px"
                  : layout.borderRadius === "sm"
                    ? "4px"
                    : layout.borderRadius === "md"
                      ? "8px"
                      : layout.borderRadius === "lg"
                        ? "12px"
                        : layout.borderRadius === "xl"
                          ? "16px"
                          : "9999px",
            }
          : {}),
        fontFamily: resolvedBodyFamily,
        ...(explicitMode !== "disabled" ? { fontWeight: Number(typoVars.bodyWeight) } : {}),
        ...(typography?.headingFont ? { "--ds-font-heading": resolvedHeadingFamily } : {}),
        ...(typography?.bodyFont ? { "--ds-font-body": resolvedBodyFamily } : {}),
        // Preserve design-theme button radius unless the merchant customized Buttons & Motion.
        ...(isCustomDesign && !buttonConfig.customShape ? { "--landing-btn-radius": "var(--ds-radius-btn)" } : {}),
        backgroundColor: hasOpaqueGlobalGradient ? undefined : resolvedBackgroundColor,
        color: resolvedTextColor,
      } as React.CSSProperties}
    >
      {/* Dynamic Font Loader & Typography Styling */}
      <FontLoader fonts={pageFontIds} />
      <style dangerouslySetInnerHTML={{ __html: `
        .storefront-landing-root h1,
        .storefront-landing-root h2,
        .storefront-landing-root h3,
        .storefront-landing-root h4,
        .storefront-landing-root h5,
        .storefront-landing-root h6,
        .storefront-landing-root [data-heading] {
          font-family: var(--landing-font-heading, inherit);
          font-weight: var(--ds-heading-weight, var(--landing-heading-weight, 700));
        }
        .storefront-landing-root:not([data-ds-custom]) :is(h1, h2, h3, h4, h5, h6, [data-heading]) {
          font-weight: var(--landing-heading-weight, 700);
        }
      ` }} />

      {/* Global Background Layers - full height page coverage */}
      {globalBg && globalBg.type === "color" && globalBg.color && (
        <div
          className="pointer-events-none z-0 overflow-hidden absolute inset-0"
          style={{
            backgroundColor: globalBg.color,
            opacity: typeof globalBg.opacity === "number" ? globalBg.opacity / 100 : 1,
          }}
          aria-hidden="true"
        />
      )}

      {globalBg && globalBg.type === "image" && globalBg.imageUrl && (
        <div
          className={`pointer-events-none z-0 overflow-hidden ${isPreview ? "absolute inset-0" : "fixed inset-0"}`}
          aria-hidden="true"
        >
          <div
            className="w-full h-full"
            style={{
              backgroundImage: `url(${resolveFirstPartyAssetUrl(globalBg.imageUrl)})`,
              backgroundPosition: globalBg.position || "center",
              backgroundSize: globalBg.size || "cover",
              backgroundRepeat: globalBg.repeat || "no-repeat",
                            opacity: typeof globalBg.opacity === "number" ? globalBg.opacity / 100 : 1,
              filter: globalBg.blur ? `blur(${globalBg.blur}px)` : undefined,
            }}
          />
          {globalBg.overlayColor && (
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: globalBg.overlayColor,
                opacity: typeof globalBg.overlayOpacity === "number" ? globalBg.overlayOpacity / 100 : 0.4,
              }}
            />
          )}
        </div>
      )}

      {globalBg && globalBg.type === "gradient" && globalGradientCss && (
        <div
          className={`pointer-events-none z-0 overflow-hidden ${isPreview ? "absolute inset-0" : "fixed inset-0"}`}
          style={{
            background: globalGradientCss,
            opacity: typeof globalBg.opacity === "number" ? globalBg.opacity / 100 : 1,
          }}
          aria-hidden="true"
        />
      )}

      {/* Sections Flow */}
      <div
        className="storefront-landing-sections relative z-10 w-full min-w-0 flex flex-col mx-auto transition-all duration-300"
        style={{
          maxWidth: resolvedMaxWidth,
          paddingLeft: maxWidthSetting === "fullwidth" ? undefined : `max(var(--landing-gutter, 1rem), env(safe-area-inset-left))`,
          paddingRight: maxWidthSetting === "fullwidth" ? undefined : `max(var(--landing-gutter, 1rem), env(safe-area-inset-right))`,
        }}
      >
        {sections.map((section) => {
          const def = SECTION_REGISTRY[section.type];
          if (!def) {
            return null;
          }

          const SectionComponent = def.component;
          const isSelected = isPreview && selectedSectionId === section.id;

          return (
            <SectionWrapper
              key={section.id}
              section={section}
              isPreview={isPreview}
              isSelected={isSelected}
              selectedElementId={selectedElementId}
              onSelect={onSelectSection}
              onSelectElement={onSelectElement}
              onOpenAddElement={onOpenAddElement}
              onMoveElement={onMoveElement}
              onUpdateElement={onUpdateElement}
              theme={theme}
              storeSlug={storeSlug}
              storeName={storeName}
              storeCurrency={storeCurrency}
              products={products}
              collections={collections}
            >
              <SectionComponent
                section={section}
                storeSlug={storeSlug}
                storeName={storeName}
                storeCurrency={storeCurrency}
                products={products}
                collections={collections}
                isPreview={isPreview}
                isSelected={isSelected}
                onSelect={onSelectSection}
                theme={theme}
              />
            </SectionWrapper>
          );
        })}
      </div>
    </div>
  );
}
