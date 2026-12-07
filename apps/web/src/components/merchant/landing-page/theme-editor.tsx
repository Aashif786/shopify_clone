"use client";

import React, { useState } from "react";
import { FontPickerModal } from "./font-picker-modal";
import {
  ALL_FONT_WEIGHT_OPTIONS,
  FONT_LIBRARY,
  getFontById,
  getFontSupportedWeights,
  snapFontWeightToSupported,
} from "@/lib/font-library";
import type {
  LandingPageTheme,
  LandingPageThemeMode,
  ColorPresetId,
  ColorTokens,
  BackgroundConfig,
  TypographyTokens,
  ButtonTokens,
  ThemeLayoutTokens,
} from "@calcart/stores/landing-page";
import {
  COLOR_PRESETS,
  DESIGN_THEMES,
  getPaletteColors,
  getDefaultAppearance,
  normalizeDesignThemeId,
  hasExplicitHeadingWeightOverride,
  resolveEffectiveButtonConfig,
  resolveFontWeightCss,
  serializeGradientConfig,
} from "@calcart/stores/landing-page";
import { GradientEditor, GRADIENT_PRESETS } from "./gradient-editor";
import {
  Check,
  Palette,
  Type,
  Wand2,
  Image as ImageIcon,
  MousePointerClick,
  Maximize2,
  SlidersHorizontal,
  Search,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  ChevronsUpDown,
  X,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { AppearanceSettings, DesignThemeSelector } from "./design-theme-selector";
import { Input } from "@/components/ui/input";
import { BackgroundImageUploader } from "./background-image-uploader";

interface ThemeEditorProps {
  theme: LandingPageTheme;
  onUpdateTheme: (updated: LandingPageTheme) => void;
  storeId?: string;
  initialCategory?: ThemeCategoryFilter;
}

type ThemeSectionId =
  | "theme"
  | "typography"
  | "colors"
  | "background"
  | "layout"
  | "buttons-motion";

type ThemeCategoryFilter = "all" | ThemeSectionId;

const THEME_CATEGORY_TABS: { id: ThemeCategoryFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "theme", label: "Theme & Mode" },
  { id: "typography", label: "Typography" },
  { id: "colors", label: "Colors" },
  { id: "background", label: "Background" },
  { id: "layout", label: "Layout" },
  { id: "buttons-motion", label: "Buttons & Motion" },
];

const SECTION_KEYWORDS: Record<ThemeSectionId, string[]> = {
  theme: ["design", "theme", "preset", "style", "mode", "light", "dark", "appearance", "toggle"],
  typography: [
    "typography",
    "font",
    "fonts",
    "heading",
    "body",
    "text",
    "weight",
    "scale",
    "size",
    "serif",
    "sans",
    "mono",
    "library",
  ],
  colors: [
    "color",
    "colors",
    "palette",
    "palettes",
    "accent",
    "primary",
    "secondary",
    "surface",
    "border",
    "hex",
    "token",
    "tokens",
  ],
  background: ["background", "wallpaper", "image", "upload", "texture", "gradient", "overlay", "opacity"],
  layout: ["layout", "width", "max width", "gutter", "margin", "spacing", "rhythm", "radius", "corners"],
  "buttons-motion": [
    "button",
    "buttons",
    "pill",
    "rounded",
    "sharp",
    "variant",
    "hover",
    "motion",
    "animation",
    "animations",
    "transition",
    "intensity",
  ],
};

const INITIAL_OPEN_SECTIONS: Record<ThemeSectionId, boolean> = {
  theme: true,
  typography: true,
  colors: false,
  background: false,
  layout: false,
  "buttons-motion": false,
};

const PRESET_BACKGROUND_IMAGES = [
  { label: "Dark Studio", url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1920&q=80" },
  { label: "Warm Linen", url: "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=1920&q=80" },
  { label: "Slate Granite", url: "https://images.unsplash.com/photo-1518640467707-6811f4a6ab73?auto=format&fit=crop&w=1920&q=80" },
  { label: "Cyber Mesh", url: "https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1920&q=80" },
];

interface ThemeAccordionSectionProps {
  id: ThemeSectionId;
  title: string;
  summary: string;
  summarySwatches?: string[];
  icon: React.ReactNode;
  isVisible: boolean;
  isOpen: boolean;
  showHeaderToggle?: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

function ThemeAccordionSection({
  id,
  title,
  summary,
  summarySwatches,
  icon,
  isVisible,
  isOpen,
  showHeaderToggle = true,
  onToggle,
  children,
}: ThemeAccordionSectionProps) {
  return (
    <section
      data-theme-section={id}
      aria-hidden={!isVisible || undefined}
      className={
        isVisible
          ? "rounded-xl border border-border/80 bg-card/60 shadow-2xs transition-colors"
          : "hidden"
      }
    >
      {showHeaderToggle ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/40 transition-colors rounded-xl cursor-pointer active:scale-[0.995]"
        >
          <span className="flex items-center gap-2 min-w-0">
            <span className="text-primary shrink-0">{icon}</span>
            <span className="text-xs font-bold uppercase tracking-wider text-foreground truncate">
              {title}
            </span>
          </span>

          <span className="flex items-center gap-2 shrink-0 min-w-0">
            {summarySwatches && summarySwatches.length > 0 && (
              <span className="hidden @[360px]:inline-flex items-center gap-1" aria-hidden="true">
                {summarySwatches.map((hex, index) => (
                  <span
                    key={`${id}-swatch-${index}`}
                    className="w-3 h-3 rounded-full border border-border/60 shrink-0"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </span>
            )}
            <span className="text-[11px] font-mono text-muted-foreground truncate max-w-[140px] @[460px]:max-w-[200px]">
              {summary}
            </span>
            {isOpen ? (
              <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
            )}
          </span>
        </button>
      ) : (
        <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-border/60">
          <span className="flex items-center gap-2 min-w-0">
            <span className="text-primary shrink-0">{icon}</span>
            <span className="text-xs font-bold uppercase tracking-wider text-foreground">
              {title}
            </span>
          </span>
          <span className="text-[11px] font-mono text-muted-foreground truncate">{summary}</span>
        </div>
      )}

      <div className={isOpen ? "px-4 pb-4 pt-3 border-t border-border/60 space-y-4" : "hidden"}>
        {children}
      </div>
    </section>
  );
}

export function ThemeEditor({
  theme,
  onUpdateTheme,
  storeId,
  initialCategory = "all",
}: ThemeEditorProps) {
  const [isFontModalOpen, setIsFontModalOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<ThemeCategoryFilter>(initialCategory);
  const [searchQuery, setSearchQuery] = useState("");
  const [openSections, setOpenSections] = useState<Record<ThemeSectionId, boolean>>(
    INITIAL_OPEN_SECTIONS,
  );

  const currentMode: LandingPageThemeMode = theme?.mode || "default";
  const currentPresetId = theme?.presetId || "modern-minimalist";
  const designThemeId = normalizeDesignThemeId(theme?.designTheme);
  const designThemeDef = DESIGN_THEMES[designThemeId];
  const colors = theme?.colors || COLOR_PRESETS["modern-minimalist"].colors;
  const typography = theme?.typography || {
    headingFont: "display",
    bodyFont: "sans",
    scale: "md",
    headingWeight: "bold",
  };
  const animations = theme?.animations || { enabled: true, intensity: "medium" };
  const background = theme?.background || {
    type: "color",
    opacity: 100,
    size: "cover",
    position: "center",
  };
  const buttons = theme?.buttons || { shape: "rounded", variant: "solid", hoverEffect: "lift" };
  const effectiveButtons = resolveEffectiveButtonConfig(theme);
  const layout: ThemeLayoutTokens = theme?.layout || {
    maxWidth: "standard",
    contentGutter: "normal",
    sectionSpacing: "normal",
    borderRadius: "md",
  };

  const handleLayoutChange = (key: keyof ThemeLayoutTokens, value: unknown) => {
    onUpdateTheme({
      ...theme,
      layout: {
        ...layout,
        [key]: value,
      },
    });
  };

  const effectiveAppearance =
    currentMode === "light" || currentMode === "dark"
      ? currentMode
      : getDefaultAppearance(theme);

  const handleApplyPreset = (presetId: ColorPresetId) => {
    const nextColors = getPaletteColors(presetId, effectiveAppearance);

    onUpdateTheme({
      ...theme,
      presetId,
      colors: nextColors,
      background: {
        ...background,
        color: nextColors.background,
      },
    });
  };

  const handleSolidBackgroundChange = (value: string) => {
    onUpdateTheme({
      ...theme,
      background: {
        ...background,
        type: "color",
        color: value,
      },
      colors: {
        ...colors,
        background: value,
      },
    });
  };

  const handleColorChange = (key: keyof ColorTokens, value: string) => {
    onUpdateTheme({
      ...theme,
      colors: {
        ...colors,
        [key]: value,
      },
      ...(key === "background" && background.type === "color"
        ? {
            background: {
              ...background,
              color: value,
            },
          }
        : {}),
    });
  };

  const handleBackgroundChange = (key: keyof BackgroundConfig, value: unknown) => {
    const updatedBg: BackgroundConfig = {
      ...background,
      [key]: value,
    };
    if (key === "type" && value === "gradient" && !updatedBg.gradient && !updatedBg.gradientConfig) {
      const preset = GRADIENT_PRESETS[0]!.config;
      const css = serializeGradientConfig(preset);
      updatedBg.gradientConfig = { ...preset, css };
      updatedBg.gradient = css;
    }
    if (key === "type" && value === "color" && !updatedBg.color) {
      updatedBg.color = colors.background;
    }
    onUpdateTheme({
      ...theme,
      background: updatedBg,
    });
  };

  const handleGradientBackgroundChange = (next: {
    gradient: string;
    gradientConfig?: BackgroundConfig["gradientConfig"];
  }) => {
    onUpdateTheme({
      ...theme,
      background: {
        ...background,
        type: "gradient",
        gradient: next.gradient,
        gradientConfig: next.gradientConfig,
        opacity: background.opacity === 0 ? 100 : background.opacity,
      },
    });
  };

  const handleTypographyChange = (key: keyof TypographyTokens, value: unknown) => {
    onUpdateTheme({
      ...theme,
      typography: {
        ...typography,
        [key]: value,
      },
    });
  };

  const handleHeadingWeightSelect = (value: string) => {
    if (value === "theme") {
      onUpdateTheme({
        ...theme,
        typography: {
          ...typography,
          headingWeightSource: "theme",
        },
      });
      return;
    }
    onUpdateTheme({
      ...theme,
      typography: {
        ...typography,
        headingWeight: value as TypographyTokens["headingWeight"],
        headingWeightSource: "custom",
      },
    });
  };

  const handleButtonChange = (key: keyof ButtonTokens, value: unknown) => {
    const sourceKey =
      key === "shape"
        ? "shapeSource"
        : key === "variant"
          ? "variantSource"
          : key === "hoverEffect"
            ? "hoverEffectSource"
            : undefined;
    onUpdateTheme({
      ...theme,
      buttons: {
        ...buttons,
        [key]: value,
        ...(sourceKey ? { [sourceKey]: "custom" } : {}),
      },
    });
  };

  const handleResetButtonsToTheme = () => {
    onUpdateTheme({
      ...theme,
      buttons: {
        shape: "rounded",
        variant: "solid",
        hoverEffect: "lift",
        shapeSource: "theme",
        variantSource: "theme",
        hoverEffectSource: "theme",
      },
    });
  };

  const handleAnimationChange = (key: string, value: unknown) => {
    onUpdateTheme({
      ...theme,
      animations: {
        ...animations,
        [key]: value,
      },
    });
  };

  const toggleSection = (id: ThemeSectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;

  const isSectionVisible = (id: ThemeSectionId) => {
    if (isSearching) {
      return SECTION_KEYWORDS[id].some((kw) => kw.includes(normalizedQuery));
    }
    return activeCategory === "all" || activeCategory === id;
  };

  const isSectionOpen = (id: ThemeSectionId) => {
    if (isSearching || activeCategory !== "all") return true;
    return openSections[id];
  };

  const visibleCount = (Object.keys(SECTION_KEYWORDS) as ThemeSectionId[]).filter((id) =>
    isSearching
      ? SECTION_KEYWORDS[id].some((kw) => kw.includes(normalizedQuery))
      : activeCategory === "all" || activeCategory === id,
  ).length;

  const areAllExpanded = (Object.keys(openSections) as ThemeSectionId[]).every(
    (id) => openSections[id],
  );

  const toggleAllSections = () => {
    const next = !areAllExpanded;
    setOpenSections({
      theme: next,
      typography: next,
      colors: next,
      background: next,
      layout: next,
      "buttons-motion": next,
    });
  };

  const colorFields: { key: keyof ColorTokens; label: string }[] = [
    { key: "background", label: "Page Background" },
    { key: "surface", label: "Card / Surface" },
    { key: "text", label: "Primary Text" },
    { key: "mutedText", label: "Secondary / Muted Text" },
    { key: "primary", label: "Accent / Primary" },
    { key: "secondary", label: "Secondary Accent" },
    { key: "border", label: "Border / Divider" },
    { key: "buttonText", label: "Primary Button Text" },
  ];

  const headingFontLabel = getFontById(typography.headingFont)?.name || typography.headingFont || "Display";
  const bodyFontLabel = getFontById(typography.bodyFont)?.name || typography.bodyFont || "Sans";
  const maxWidthSummary =
    layout.maxWidth === "custom"
      ? layout.customMaxWidth || "Custom"
      : layout.maxWidth === "fullwidth"
        ? "100% Fluid"
        : layout.maxWidth === "wide"
          ? "1800px"
          : layout.maxWidth === "narrow"
            ? "1024px"
            : "1536px";
  const backgroundSummary =
    background.type === "image"
      ? "Image"
      : background.type === "gradient"
        ? "Gradient"
        : background.color || colors.background;

  return (
    <div className="@container p-4 sm:p-5 space-y-4 text-foreground">
      {/* Quick Category Navigation + Setting Search */}
      <div className="space-y-2.5 pb-3 border-b border-border/80">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Theme control categories"
        >
          {THEME_CATEGORY_TABS.map((tab) => {
            const selected = !isSearching && activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setSearchQuery("");
                  setActiveCategory(tab.id);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer active:scale-[0.98] ${
                  selected
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-3.5 h-3.5 text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Quick find settings (e.g. font, color, radius, motion)..."
              aria-label="Quick find theme settings"
              className="w-full h-8 pl-8 pr-7 text-xs rounded-lg border border-border bg-background/70 text-foreground placeholder:text-muted-foreground/75 focus:outline-hidden focus:ring-1 focus:ring-primary/50"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear theme settings search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {!isSearching && activeCategory === "all" && (
            <button
              type="button"
              onClick={toggleAllSections}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-border bg-card text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0 cursor-pointer active:scale-[0.98]"
            >
              <ChevronsUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{areAllExpanded ? "Collapse all" : "Expand all"}</span>
            </button>
          )}
        </div>

        {isSearching && visibleCount === 0 && (
          <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/40 text-xs text-muted-foreground">
            <span>No theme controls matching &ldquo;{searchQuery}&rdquo;</span>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="font-semibold text-primary hover:underline cursor-pointer"
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {/* 1. Design Theme & Mode */}
      <ThemeAccordionSection
        id="theme"
        title="Design Theme & Mode"
        summary={`${designThemeDef.name} · ${effectiveAppearance}`}
        icon={<LayoutGrid className="w-4 h-4" aria-hidden="true" />}
        isVisible={isSectionVisible("theme")}
        isOpen={isSectionOpen("theme")}
        showHeaderToggle={activeCategory === "all" && !isSearching}
        onToggle={() => toggleSection("theme")}
      >
        <DesignThemeSelector theme={theme} onUpdateTheme={onUpdateTheme} />
        <AppearanceSettings theme={theme} onUpdateTheme={onUpdateTheme} />
      </ThemeAccordionSection>

      {/* 2. Typography (promoted directly under Theme & Mode + 1 click via Typography tab) */}
      <ThemeAccordionSection
        id="typography"
        title="Typography System"
        summary={`${headingFontLabel} / ${bodyFontLabel} · ${typography.scale || "md"}`}
        icon={<Type className="w-4 h-4" aria-hidden="true" />}
        isVisible={isSectionVisible("typography")}
        isOpen={isSectionOpen("typography")}
        showHeaderToggle={activeCategory === "all" && !isSearching}
        onToggle={() => toggleSection("typography")}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground">
            Heading and body fonts apply globally when supported by the active theme.
          </p>
          <button
            type="button"
            onClick={() => setIsFontModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-primary/10 border border-primary/20 text-primary hover:bg-primary/15 transition-colors shrink-0 cursor-pointer"
          >
            <Search className="w-3 h-3" />
            Browse Font Library
          </button>
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold">Primary Font (Headings)</label>
              <span className="text-[11px] text-muted-foreground font-mono">
                {headingFontLabel}
              </span>
            </div>
            <select
              value={typography.headingFont || "display"}
              onChange={(e) => handleTypographyChange("headingFont", e.target.value)}
              className="w-full h-8 text-xs rounded-md border border-input bg-background px-2.5 text-foreground"
            >
              <optgroup label="Website Fonts">
                <option value="display">Display Grotesk (Default)</option>
                <option value="serif">Editorial Serif</option>
                <option value="sans">Geometric Sans</option>
                <option value="mono">Technical Monospace</option>
                {(typography.customFonts || []).map((fId) => {
                  const fDef = getFontById(fId);
                  return (
                    <option key={fId} value={fId}>
                      {fDef?.name || fId} ({fDef?.category || "custom"})
                    </option>
                  );
                })}
              </optgroup>
              <optgroup label="Curated Library Fonts">
                {FONT_LIBRARY.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} — {f.tags[0] || f.category}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="grid grid-cols-1 @[360px]:grid-cols-2 gap-3">
            {(() => {
              const headingFontId = typography.headingFont || "display";
              const headingSupported = getFontSupportedWeights(headingFontId);
              const isCustomHeadingWeight = hasExplicitHeadingWeightOverride(theme);
              const headingSelectVal = isCustomHeadingWeight
                ? (typography.headingWeight || "bold")
                : "theme";
              const headingNum = Number(
                isCustomHeadingWeight
                  ? resolveFontWeightCss(typography.headingWeight, "700")
                  : designThemeDef.tokens["--ds-heading-weight"] || "700",
              );
              const snappedHeading = snapFontWeightToSupported(headingFontId, headingNum);
              const headingSnapped = isCustomHeadingWeight && snappedHeading !== headingNum;

              return (
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold">Heading Weight</label>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {headingSupported[0]}–{headingSupported[headingSupported.length - 1]}
                    </span>
                  </div>
                  <select
                    value={headingSelectVal}
                    onChange={(e) => handleHeadingWeightSelect(e.target.value)}
                    aria-label="Heading Weight"
                    className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 text-foreground"
                  >
                    <option value="theme">
                      Theme Default ({designThemeDef.tokens["--ds-heading-weight"] || "700"})
                    </option>
                    {ALL_FONT_WEIGHT_OPTIONS.map((opt) => {
                      const supported = headingSupported.includes(opt.numeric);
                      return (
                        <option key={opt.token} value={opt.token} disabled={!supported}>
                          {opt.label}{!supported ? " (Unsupported)" : ""}
                        </option>
                      );
                    })}
                  </select>
                  {headingSnapped && (
                    <p className="text-[10px] text-amber-500 leading-tight">
                      Active font snaps {headingNum} to {snappedHeading}.
                    </p>
                  )}
                </div>
              );
            })()}

            <div className="space-y-1">
              <label className="text-xs font-semibold">Type Scale</label>
              <select
                value={typography.scale || "md"}
                onChange={(e) => handleTypographyChange("scale", e.target.value)}
                className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 text-foreground"
              >
                <option value="sm">Compact</option>
                <option value="md">Balanced</option>
                <option value="lg">Prominent</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 @[360px]:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold">Secondary Font (Body)</label>
                <span className="text-[11px] text-muted-foreground font-mono truncate">
                  {bodyFontLabel}
                </span>
              </div>
              <select
                value={typography.bodyFont || "sans"}
                onChange={(e) => handleTypographyChange("bodyFont", e.target.value)}
                className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 text-foreground"
              >
                <optgroup label="Website Fonts">
                  <option value="sans">System Sans (Default)</option>
                  <option value="mono">Clean Mono</option>
                  {(typography.customFonts || []).map((fId) => {
                    const fDef = getFontById(fId);
                    return (
                      <option key={fId} value={fId}>
                        {fDef?.name || fId}
                      </option>
                    );
                  })}
                </optgroup>
                <optgroup label="Curated Library Fonts">
                  {FONT_LIBRARY.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} — {f.tags[0] || f.category}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {(() => {
              const bodyFontId = typography.bodyFont || "sans";
              const bodySupported = getFontSupportedWeights(bodyFontId);
              const bodyWeightNum = Number(resolveFontWeightCss(typography.bodyWeight, "400"));
              const snappedBody = snapFontWeightToSupported(bodyFontId, bodyWeightNum);
              const bodySnapped = Boolean(typography.bodyWeight && snappedBody !== bodyWeightNum);

              return (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold">Body Weight</label>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {bodySupported[0]}–{bodySupported[bodySupported.length - 1]}
                    </span>
                  </div>
                  <select
                    value={typography.bodyWeight || "normal"}
                    onChange={(e) => handleTypographyChange("bodyWeight", e.target.value)}
                    aria-label="Body Weight"
                    className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 text-foreground"
                  >
                    {ALL_FONT_WEIGHT_OPTIONS.map((opt) => {
                      const supported = bodySupported.includes(opt.numeric);
                      return (
                        <option key={opt.token} value={opt.token} disabled={!supported}>
                          {opt.label}{!supported ? " (Unsupported)" : ""}
                        </option>
                      );
                    })}
                  </select>
                  {bodySnapped && (
                    <p className="text-[10px] text-amber-500 leading-tight">
                      Active font snaps {bodyWeightNum} to {snappedBody}.
                    </p>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Active / Added Fonts Pill Cloud */}
          <div className="pt-1">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold text-muted-foreground">
                Active Website Fonts
              </span>
              <button
                type="button"
                onClick={() => setIsFontModalOpen(true)}
                className="text-[11px] text-primary hover:underline font-semibold cursor-pointer"
              >
                + Add Fonts
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                typography.headingFont || "display",
                typography.bodyFont || "sans",
                ...(typography.customFonts || []),
              ]
                .filter((v, i, a) => a.indexOf(v) === i)
                .map((fId) => {
                  const fontDef = getFontById(fId);
                  const isHeading = (typography.headingFont || "display") === fId;
                  const isBody = (typography.bodyFont || "sans") === fId;
                  return (
                    <span
                      key={fId}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-muted/60 border border-border text-foreground font-medium"
                    >
                      {fontDef?.name || fId}
                      {isHeading && <span className="text-[9px] text-primary font-bold">(H)</span>}
                      {isBody && <span className="text-[9px] text-emerald-500 font-bold">(B)</span>}
                    </span>
                  );
                })}
            </div>
          </div>
        </div>
      </ThemeAccordionSection>

      {/* 3. Colors & Palettes */}
      <ThemeAccordionSection
        id="colors"
        title="Colors & Palettes"
        summary={COLOR_PRESETS[currentPresetId]?.name || currentPresetId}
        summarySwatches={[colors.background, colors.surface, colors.primary, colors.text]}
        icon={<Palette className="w-4 h-4" aria-hidden="true" />}
        isVisible={isSectionVisible("colors")}
        isOpen={isSectionOpen("colors")}
        showHeaderToggle={activeCategory === "all" && !isSearching}
        onToggle={() => toggleSection("colors")}
      >
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Curated Color Palettes
          </h3>

          <div className="grid grid-cols-1 @[440px]:grid-cols-2 gap-2">
            {(Object.entries(COLOR_PRESETS) as [ColorPresetId, (typeof COLOR_PRESETS)[ColorPresetId]][]).map(
              ([pId, pData]) => {
                const isSelected = currentPresetId === pId;
                const previewColors = getPaletteColors(pId, effectiveAppearance);
                return (
                  <button
                    key={pId}
                    type="button"
                    onClick={() => handleApplyPreset(pId)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? "border-primary bg-primary/10 shadow-xs ring-1 ring-primary/40"
                        : "border-border/70 bg-card/60 hover:bg-card hover:border-border"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold text-foreground truncate">
                        {pData.name}
                      </span>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-primary shrink-0">
                          <Check className="w-3 h-3" />
                          <span>Active</span>
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-muted-foreground mb-2 leading-snug line-clamp-2">
                      {pData.description}
                    </p>

                    <div className="flex items-center gap-1.5 p-1 rounded-lg bg-background/80 border border-border/50 w-fit">
                      {[
                        { color: previewColors.background, title: "Background" },
                        { color: previewColors.surface, title: "Surface" },
                        { color: previewColors.text, title: "Text" },
                        { color: previewColors.primary, title: "Primary Accent" },
                        { color: previewColors.border, title: "Border" },
                      ].map((swatch) => (
                        <div
                          key={swatch.title}
                          className="w-4 h-4 rounded-sm border border-border/40 shrink-0"
                          style={{ backgroundColor: swatch.color }}
                          title={swatch.title}
                        />
                      ))}
                    </div>
                  </button>
                );
              },
            )}
          </div>
        </div>

        <div className="space-y-2.5 pt-3 border-t border-border/60">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Custom Color Tokens
          </h3>

          <div className="grid grid-cols-1 @[440px]:grid-cols-2 gap-x-4 gap-y-2.5">
            {colorFields.map(({ key, label }) => (
              <div key={key} className="flex items-center justify-between gap-2 min-w-0">
                <span className="text-xs text-muted-foreground font-medium truncate">
                  {label}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="color"
                    value={colors[key] || "#ffffff"}
                    onChange={(e) => handleColorChange(key, e.target.value)}
                    aria-label={`${label} color picker`}
                    className="w-6 h-6 rounded-md border border-border cursor-pointer bg-transparent p-0"
                  />
                  <Input
                    value={colors[key] || ""}
                    onChange={(e) => handleColorChange(key, e.target.value)}
                    aria-label={`${label} hex value`}
                    className="w-22 h-7 text-[11px] font-mono uppercase px-2"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </ThemeAccordionSection>

      {/* 4. Global Storefront Background */}
      <ThemeAccordionSection
        id="background"
        title="Global Storefront Background"
        summary={backgroundSummary}
        summarySwatches={background.type === "color" ? [background.color || colors.background] : undefined}
        icon={<ImageIcon className="w-4 h-4" aria-hidden="true" />}
        isVisible={isSectionVisible("background")}
        isOpen={isSectionOpen("background")}
        showHeaderToggle={activeCategory === "all" && !isSearching}
        onToggle={() => toggleSection("background")}
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold">Background Type</label>
            <div className="grid grid-cols-3 gap-2">
              {(["color", "image", "gradient"] as const).map((bgType) => (
                <button
                  key={bgType}
                  type="button"
                  onClick={() => handleBackgroundChange("type", bgType)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md border capitalize transition-colors cursor-pointer ${
                    background.type === bgType
                      ? "border-primary bg-primary/10 text-primary font-bold"
                      : "border-input bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {bgType}
                </button>
              ))}
            </div>
          </div>

          {/* Solid Color Background */}
          {background.type === "color" && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">Color</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={background.color || colors.background}
                    onChange={(e) => handleSolidBackgroundChange(e.target.value)}
                    className="w-6 h-6 rounded-md border border-border cursor-pointer bg-transparent p-0"
                  />
                  <Input
                    value={background.color || colors.background}
                    onChange={(e) => handleSolidBackgroundChange(e.target.value)}
                    className="w-24 h-7 text-[11px] font-mono uppercase px-2"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Color Opacity</span>
                  <span className="font-mono text-muted-foreground">{background.opacity ?? 100}%</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="100"
                  step="5"
                  value={background.opacity ?? 100}
                  onChange={(e) => handleBackgroundChange("opacity", Number(e.target.value))}
                  className="w-full accent-primary h-1.5 bg-muted rounded-lg cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* Image Background */}
          {background.type === "image" && (
            <div className="space-y-3 pt-1">
              <BackgroundImageUploader
                imageUrl={background.imageUrl || ""}
                onImageUrlChange={(url) => handleBackgroundChange("imageUrl", url)}
                storeId={storeId}
                label="Storefront Background Image"
              />

              <div className="space-y-1">
                <span className="text-[11px] text-muted-foreground font-medium">Sample Textures</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {PRESET_BACKGROUND_IMAGES.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handleBackgroundChange("imageUrl", preset.url)}
                      className={`text-[11px] py-1 px-2 rounded-md border truncate text-left transition-all cursor-pointer ${
                        background.imageUrl === preset.url
                          ? "border-primary bg-primary/10 text-primary font-bold"
                          : "border-border/60 hover:bg-muted/50 text-muted-foreground"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold">Image Opacity</span>
                  <span className="font-mono text-muted-foreground">{background.opacity ?? 100}%</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="100"
                  step="5"
                  value={background.opacity ?? 100}
                  onChange={(e) => handleBackgroundChange("opacity", Number(e.target.value))}
                  className="w-full accent-primary h-1.5 bg-muted rounded-lg cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Scale Mode</label>
                  <select
                    value={background.size || "cover"}
                    onChange={(e) => handleBackgroundChange("size", e.target.value)}
                    className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 text-foreground"
                  >
                    <option value="cover">Cover (Full Bleed)</option>
                    <option value="contain">Contain (Fit)</option>
                    <option value="auto">Original Size</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Alignment</label>
                  <select
                    value={background.position || "center"}
                    onChange={(e) => handleBackgroundChange("position", e.target.value)}
                    className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 text-foreground"
                  >
                    <option value="center">Center</option>
                    <option value="top">Top</option>
                    <option value="bottom">Bottom</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-border/60">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold">Color Overlay</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={background.overlayColor || "#000000"}
                      onChange={(e) => handleBackgroundChange("overlayColor", e.target.value)}
                      className="w-6 h-6 rounded-md border border-border cursor-pointer bg-transparent p-0"
                    />
                    <Input
                      value={background.overlayColor || "#000000"}
                      onChange={(e) => handleBackgroundChange("overlayColor", e.target.value)}
                      className="w-24 h-7 text-[11px] font-mono uppercase px-2"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Overlay Opacity</span>
                    <span className="font-mono text-muted-foreground">{background.overlayOpacity ?? 40}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={background.overlayOpacity ?? 40}
                    onChange={(e) => handleBackgroundChange("overlayOpacity", Number(e.target.value))}
                    className="w-full accent-primary h-1.5 bg-muted rounded-lg cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Gradient Background */}
          {background.type === "gradient" && (
            <div className="pt-1">
              <GradientEditor
                gradient={background.gradient}
                gradientConfig={background.gradientConfig}
                opacity={background.opacity ?? 100}
                showOpacity={true}
                onChange={handleGradientBackgroundChange}
                onOpacityChange={(op) => handleBackgroundChange("opacity", op)}
                onReset={() =>
                  onUpdateTheme({
                    ...theme,
                    background: {
                      ...background,
                      type: "color",
                      color: colors.background,
                      opacity: 100,
                    },
                  })
                }
                resetLabel="Reset"
              />
            </div>
          )}
        </div>
      </ThemeAccordionSection>

      {/* 5. Global Page Layout & Max Width */}
      <ThemeAccordionSection
        id="layout"
        title="Global Page Layout & Max Width"
        summary={`${maxWidthSummary} · ${layout.borderRadius || "md"}`}
        icon={<Maximize2 className="w-4 h-4" aria-hidden="true" />}
        isVisible={isSectionVisible("layout")}
        isOpen={isSectionOpen("layout")}
        showHeaderToggle={activeCategory === "all" && !isSearching}
        onToggle={() => toggleSection("layout")}
      >
        <div className="space-y-2">
          <label className="text-xs font-semibold text-foreground flex items-center justify-between gap-2">
            <span>Landing Page Max Width</span>
            <span className="text-[11px] font-mono text-primary font-normal">
              {layout.maxWidth === "custom"
                ? layout.customMaxWidth || "Custom"
                : layout.maxWidth === "fullwidth"
                  ? "100% Fluid (Full Viewport)"
                  : layout.maxWidth === "wide"
                    ? "1800px (Expansive Wide)"
                    : layout.maxWidth === "narrow"
                      ? "1024px (Focused Narrow)"
                      : "1536px (Standard Balanced)"}
            </span>
          </label>

          <div className="grid grid-cols-2 @[460px]:grid-cols-4 gap-2">
            {[
              { id: "standard", label: "Standard", sub: "1536px", desc: "Balanced container with comfortable side margins" },
              { id: "wide", label: "Wide", sub: "1800px", desc: "Modern spacious layout for large desktop screens" },
              { id: "fullwidth", label: "Full Width", sub: "100%", desc: "Edge-to-edge fluid viewport without artificial boundaries" },
              { id: "narrow", label: "Narrow", sub: "1024px", desc: "Editorial, compact reading or single-column layout" },
            ].map((opt) => {
              const isSelected = (layout.maxWidth || "standard") === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleLayoutChange("maxWidth", opt.id)}
                  className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                    isSelected
                      ? "border-primary bg-primary/10 shadow-xs ring-1 ring-primary/40 text-foreground"
                      : "border-border/60 bg-card hover:bg-muted/50 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold">{opt.label}</span>
                    <span className="text-[10px] font-mono opacity-80">{opt.sub}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1 line-clamp-2 leading-tight">
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => handleLayoutChange("maxWidth", "custom")}
              className={`text-xs inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer ${
                layout.maxWidth === "custom"
                  ? "border-primary bg-primary/10 text-primary font-semibold ring-1 ring-primary/40"
                  : "border-border/70 bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>Or set custom width</span>
            </button>
            {layout.maxWidth === "custom" && (
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="text"
                  value={layout.customMaxWidth || ""}
                  onChange={(e) => handleLayoutChange("customMaxWidth", e.target.value)}
                  placeholder="e.g. 1440px, 1600px, 92vw"
                  className="w-full max-w-xs px-3 py-1.5 text-xs font-mono rounded-lg border border-border bg-card/60 text-foreground focus:outline-hidden"
                />
                <span className="text-[11px] text-muted-foreground">e.g. 1440px, 1600px, 90vw</span>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 @[420px]:grid-cols-3 gap-3 pt-2 border-t border-border/50">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-muted-foreground">
              Side Margins / Gutters
            </label>
            <select
              value={layout.contentGutter || "normal"}
              onChange={(e) => handleLayoutChange("contentGutter", e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-border bg-card text-foreground focus:outline-hidden"
            >
              <option value="compact">Compact (16px / 1rem)</option>
              <option value="normal">Normal (24-32px / 1.5rem)</option>
              <option value="spacious">Spacious (48-64px / 3rem)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-muted-foreground">
              Section Vertical Rhythm
            </label>
            <select
              value={layout.sectionSpacing || "normal"}
              onChange={(e) => handleLayoutChange("sectionSpacing", e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-border bg-card text-foreground focus:outline-hidden"
            >
              <option value="compact">Compact (32px)</option>
              <option value="normal">Standard (64px)</option>
              <option value="spacious">Spacious (96px)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-muted-foreground">
              Card & Surface Radius
            </label>
            <select
              value={layout.borderRadius || "md"}
              onChange={(e) => handleLayoutChange("borderRadius", e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-border bg-card text-foreground focus:outline-hidden"
            >
              <option value="none">Sharp (0px)</option>
              <option value="sm">Small (4px)</option>
              <option value="md">Medium (8px)</option>
              <option value="lg">Large (12px)</option>
              <option value="xl">Extra Large (16px)</option>
              <option value="full">Pill / Full</option>
            </select>
          </div>
        </div>
      </ThemeAccordionSection>

      {/* 6. Button Appearance & Global Motion */}
      <ThemeAccordionSection
        id="buttons-motion"
        title="Buttons & Motion"
        summary={`${effectiveButtons.shape} · ${effectiveButtons.variant} · ${animations.enabled ? `${animations.intensity || "medium"} motion` : "motion off"}`}
        icon={<MousePointerClick className="w-4 h-4" aria-hidden="true" />}
        isVisible={isSectionVisible("buttons-motion")}
        isOpen={isSectionOpen("buttons-motion")}
        showHeaderToggle={activeCategory === "all" && !isSearching}
        onToggle={() => toggleSection("buttons-motion")}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Button Appearance
            </h3>
            {(effectiveButtons.customShape ||
              effectiveButtons.customVariant ||
              effectiveButtons.customHover) && (
              <button
                type="button"
                onClick={handleResetButtonsToTheme}
                className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
              >
                Reset to theme default
              </button>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold">Button Shape</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "pill", label: "Pill", radius: "rounded-full" },
                { id: "rounded", label: "Rounded", radius: "rounded-xl" },
                { id: "sharp", label: "Sharp", radius: "rounded-none" },
              ].map((s) => {
                const selected = effectiveButtons.shape === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={selected}
                    data-testid={`theme-btn-shape-${s.id}`}
                    onClick={() => handleButtonChange("shape", s.id)}
                    className={`py-1.5 px-2 text-xs font-medium border transition-colors active:scale-[0.98] cursor-pointer ${s.radius} ${
                      selected
                        ? "border-primary bg-primary/10 text-primary font-bold"
                        : "border-input bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold" htmlFor="theme-btn-variant">
                Button Variant
              </label>
              <select
                id="theme-btn-variant"
                data-testid="theme-btn-variant"
                value={effectiveButtons.variant}
                onChange={(e) => handleButtonChange("variant", e.target.value)}
                className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 text-foreground"
              >
                <option value="solid">Solid Fill</option>
                <option value="outline">Border Outline</option>
                <option value="soft">Soft Tint</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold" htmlFor="theme-btn-hover">
                Hover Effect
              </label>
              <select
                id="theme-btn-hover"
                data-testid="theme-btn-hover"
                value={effectiveButtons.hoverEffect}
                onChange={(e) => handleButtonChange("hoverEffect", e.target.value)}
                className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 text-foreground"
              >
                <option value="lift">Tactile Lift</option>
                <option value="glow">Ambient Glow</option>
                <option value="scale">Slight Scale</option>
                <option value="none">None</option>
              </select>
            </div>
          </div>

          {/* Interactive Live Button Preview */}
          <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5 flex items-center justify-between gap-3">
            <span className="text-[11px] font-medium text-muted-foreground">
              Preview ({effectiveButtons.shape} · {effectiveButtons.variant} · {effectiveButtons.hoverEffect})
            </span>
            <span
              data-testid="theme-btn-preview"
              data-btn-shape={effectiveButtons.shape}
              data-btn-variant={effectiveButtons.variant}
              data-btn-hover={effectiveButtons.hoverEffect}
              className={`inline-flex items-center px-3.5 py-1.5 text-xs font-semibold transition-[transform,box-shadow,background-color] duration-200 select-none ${
                effectiveButtons.shape === "pill"
                  ? "rounded-full"
                  : effectiveButtons.shape === "sharp"
                    ? "rounded-none"
                    : "rounded-xl"
              } ${
                effectiveButtons.hoverEffect === "lift"
                  ? "hover:-translate-y-0.5 hover:shadow-md"
                  : effectiveButtons.hoverEffect === "glow"
                    ? "hover:shadow-[0_0_20px_var(--btn-preview-primary)]"
                    : effectiveButtons.hoverEffect === "scale"
                      ? "hover:scale-[1.03]"
                      : ""
              }`}
              style={
                {
                  "--btn-preview-primary": colors.primary || "#2563eb",
                  backgroundColor:
                    effectiveButtons.variant === "outline"
                      ? "transparent"
                      : effectiveButtons.variant === "soft"
                        ? `color-mix(in srgb, ${colors.primary || "#2563eb"} 16%, transparent)`
                        : colors.primary || "#2563eb",
                  color:
                    effectiveButtons.variant === "solid"
                      ? colors.buttonText || "#ffffff"
                      : colors.primary || "#2563eb",
                  border:
                    effectiveButtons.variant === "outline"
                      ? `2px solid ${colors.primary || "#2563eb"}`
                      : effectiveButtons.variant === "soft"
                        ? `1px solid color-mix(in srgb, ${colors.primary || "#2563eb"} 30%, transparent)`
                        : "1px solid transparent",
                } as React.CSSProperties
              }
            >
              Shop Collection
            </span>
          </div>
        </div>

        <div className="space-y-3 pt-3 border-t border-border/60">
          <div className="flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-primary" aria-hidden="true" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Motion &amp; Transitions
            </h3>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold">Enable Animations</span>
              <p className="text-[11px] text-muted-foreground">
                Smooth scroll triggers and section entrance motion
              </p>
            </div>
            <Switch
              checked={animations.enabled}
              onCheckedChange={(checked) => handleAnimationChange("enabled", checked)}
            />
          </div>

          {animations.enabled && (
            <div className="space-y-1">
              <label className="text-xs font-semibold">Global Intensity</label>
              <select
                value={animations.intensity || "medium"}
                onChange={(e) => handleAnimationChange("intensity", e.target.value)}
                className="w-full h-8 text-xs rounded-md border border-input bg-background px-2.5 text-foreground"
              >
                <option value="subtle">Subtle (Restrained, gentle fade)</option>
                <option value="medium">Medium (Standard balanced motion)</option>
                <option value="expressive">Expressive (Bold glide & scale)</option>
              </select>
            </div>
          )}
        </div>
      </ThemeAccordionSection>

      <FontPickerModal
        isOpen={isFontModalOpen}
        onClose={() => setIsFontModalOpen(false)}
        activeHeadingFont={typography.headingFont || "display"}
        activeBodyFont={typography.bodyFont || "sans"}
        activeHeadingWeight={typography.headingWeight || "bold"}
        activeBodyWeight={typography.bodyWeight || "normal"}
        customFonts={typography.customFonts || []}
        onSelectHeading={(fId) => {
          handleTypographyChange("headingFont", fId);
        }}
        onSelectBody={(fId) => {
          handleTypographyChange("bodyFont", fId);
        }}
        onAddFontToWebsite={(fId) => {
          const current = typography.customFonts || [];
          if (!current.includes(fId)) {
            handleTypographyChange("customFonts", [...current, fId]);
          }
        }}
        onRemoveFontFromWebsite={(fId) => {
          const current = typography.customFonts || [];
          handleTypographyChange(
            "customFonts",
            current.filter((id) => id !== fId),
          );
        }}
      />
    </div>
  );
}
