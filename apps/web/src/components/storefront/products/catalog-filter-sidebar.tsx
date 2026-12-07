"use client";

import React, { useEffect, useState } from "react";
import {
  SlidersHorizontal,
  X,
  Search,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Check,
  Tag,
  Layers,
  Palette,
  Ruler,
  DollarSign,
  IndianRupee,
  Euro,
  PoundSterling,
  JapaneseYen,
} from "lucide-react";
import type { CatalogFilterFacetsDTO } from "@calcart/products";
import { useCurrency } from "../../../context/currency-context";
import { getCurrencySymbol, getPriceFilterPresets } from "../../../lib/currency";

type CatalogFacetsWithCurrency = CatalogFilterFacetsDTO & { currency?: string };

function renderPriceRangeIcon(currencyCode: string): React.ReactNode {
  switch (currencyCode) {
    case "INR":
      return <IndianRupee size={14} className="text-muted-foreground" aria-hidden="true" />;
    case "EUR":
      return <Euro size={14} className="text-muted-foreground" aria-hidden="true" />;
    case "GBP":
      return <PoundSterling size={14} className="text-muted-foreground" aria-hidden="true" />;
    case "JPY":
    case "CNY":
      return <JapaneseYen size={14} className="text-muted-foreground" aria-hidden="true" />;
    case "USD":
      return <DollarSign size={14} className="text-muted-foreground" aria-hidden="true" />;
    default:
      return (
        <span
          className="at-num text-xs font-bold leading-none text-muted-foreground"
          aria-hidden="true"
        >
          {getCurrencySymbol(currencyCode)}
        </span>
      );
  }
}

export interface CatalogFilterSidebarProps {
  facets: CatalogFacetsWithCurrency | null;
  currency?: string;
  totalResults: number;
  // State
  minPrice: string;
  onMinPriceChange: (val: string) => void;
  maxPrice: string;
  onMaxPriceChange: (val: string) => void;
  inStockOnly: boolean;
  onInStockOnlyChange: (val: boolean) => void;
  onSaleOnly: boolean;
  onOnSaleOnlyChange: (val: boolean) => void;
  selectedSizes: string[];
  onSizeToggle: (size: string) => void;
  selectedColors: string[];
  onColorToggle: (color: string) => void;
  selectedMaterials: string[];
  onMaterialToggle: (material: string) => void;
  selectedType: string;
  onTypeChange: (typeId: string) => void;
  selectedCategory: string;
  onCategoryChange: (categoryId: string) => void;
  onClearAll: () => void;
  hasActiveFilters: boolean;
  // Mobile drawer controls
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

// Color name to CSS color mapping (specific fashion/apparel shades checked before broad tones)
const COLOR_MAP: Record<string, string> = {
  black: "#0a0a0a",
  onyx: "#111827",
  obsidian: "#0f172a",
  ebony: "#1c1917",
  jet: "#09090b",
  white: "#ffffff",
  optical: "#fbfbf9",
  "off-white": "#f8f8f2",
  "off white": "#f8f8f2",
  ivory: "#fffff0",
  alabaster: "#fafafa",
  chalk: "#f5f5f4",
  pearl: "#f4f1ea",
  bone: "#e3dac9",
  natural: "#eae0c8",
  ecru: "#e6dec8",
  oatmeal: "#d9ccb4",
  linen: "#faf0e6",
  cream: "#fffdd0",
  champagne: "#f7e7ce",
  beige: "#f5f5dc",
  sand: "#c2b280",
  stone: "#a8a29e",
  taupe: "#8b7d6b",
  khaki: "#c3b091",
  tan: "#d2b48c",
  camel: "#c19a6b",
  grey: "#6b7280",
  gray: "#6b7280",
  heather: "#9ca3af",
  ash: "#b2beb5",
  slate: "#64748b",
  pewter: "#71717a",
  graphite: "#4b5563",
  charcoal: "#374151",
  silver: "#d1d5db",
  navy: "#1e3a8a",
  midnight: "#172554",
  cobalt: "#0047ab",
  royal: "#1d4ed8",
  denim: "#3b5998",
  blue: "#2563eb",
  sky: "#38bdf8",
  aqua: "#22d3ee",
  turquoise: "#14b8a6",
  teal: "#0d9488",
  cyan: "#06b6d4",
  mint: "#98e2c6",
  seafoam: "#86efac",
  sage: "#9caf88",
  olive: "#556b2f",
  moss: "#4d5d33",
  hunter: "#166534",
  pine: "#1b4d3e",
  green: "#16a34a",
  emerald: "#059669",
  forest: "#14532d",
  yellow: "#eab308",
  saffron: "#f59e0b",
  ochre: "#cc7722",
  mustard: "#ca8a04",
  gold: "#d4af37",
  bronze: "#b45309",
  copper: "#b87333",
  amber: "#d97706",
  orange: "#ea580c",
  peach: "#ffb085",
  apricot: "#fb923c",
  coral: "#ff6b6b",
  terracotta: "#e2725b",
  rust: "#b7410e",
  brick: "#9a3412",
  red: "#dc2626",
  crimson: "#991b1b",
  maroon: "#800000",
  wine: "#722f37",
  burgundy: "#701a75",
  plum: "#581c87",
  mauve: "#b784a7",
  blush: "#f4c2c2",
  pink: "#ec4899",
  rose: "#f43f5e",
  lavender: "#b57edc",
  lilac: "#c8a2c8",
  periwinkle: "#818cf8",
  purple: "#9333ea",
  violet: "#7c3aed",
  indigo: "#4f46e5",
  brown: "#78350f",
  caramel: "#a16207",
  cocoa: "#6f4e37",
  chocolate: "#5c3317",
  espresso: "#4b3621",
};

// Sort keys longest-first so compound shades (e.g. "off white", "terracotta") match accurately
const SORTED_COLOR_ENTRIES = Object.entries(COLOR_MAP).sort(
  ([a], [b]) => b.length - a.length
);

function resolveColorHex(colorName: string): string {
  const normalized = colorName.trim().toLowerCase();
  if (COLOR_MAP[normalized]) {
    return COLOR_MAP[normalized];
  }
  const tokens = normalized.split(/[\s/_-]+/).filter(Boolean);
  for (const token of tokens) {
    if (COLOR_MAP[token]) {
      return COLOR_MAP[token];
    }
  }
  for (const [key, hex] of SORTED_COLOR_ENTRIES) {
    if (normalized.includes(key)) {
      return hex;
    }
  }
  return "#94a3b8";
}

function isLightHexColor(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance > 186;
}

type FacetListKey = "size" | "color" | "material" | "category" | "type";

const FACET_PREVIEW_LIMITS: Record<FacetListKey, number> = {
  size: 8,
  color: 5,
  material: 5,
  category: 5,
  type: 5,
};

const FACET_SEARCH_THRESHOLD = 6;

function prepareFacetItems<T>(
  items: T[],
  getLabel: (item: T) => string,
  isSelected: (item: T) => boolean,
  defaultLimit: number,
  isExpanded: boolean,
  query: string
) {
  const normalizedQuery = query.trim().toLowerCase();
  const matching = normalizedQuery
    ? items.filter((item) => getLabel(item).toLowerCase().includes(normalizedQuery))
    : items;

  const isFiltering = normalizedQuery.length > 0;
  let visibleItems = matching;
  let hiddenCount = 0;

  if (!isFiltering && !isExpanded && matching.length > defaultLimit) {
    const initialSlice = matching.slice(0, defaultLimit);
    const trailingSelected = matching.slice(defaultLimit).filter(isSelected);
    visibleItems = [...initialSlice, ...trailingSelected];
    hiddenCount = matching.length - visibleItems.length;
  }

  return {
    visibleItems,
    hiddenCount,
    totalCount: items.length,
    isFiltering,
    showSearch: items.length > FACET_SEARCH_THRESHOLD,
  };
}

export function CatalogFilterSidebar({
  facets,
  currency,
  totalResults,
  minPrice,
  onMinPriceChange,
  maxPrice,
  onMaxPriceChange,
  inStockOnly,
  onSaleOnly,
  selectedSizes,
  onSizeToggle,
  selectedColors,
  onColorToggle,
  selectedMaterials,
  onMaterialToggle,
  selectedType,
  onTypeChange,
  selectedCategory,
  onCategoryChange,
  onClearAll,
  hasActiveFilters,
  isOpenMobile = false,
  onCloseMobile,
}: CatalogFilterSidebarProps) {
  // Collapsible section toggles
  const [openSections, setOpenSections] = useState({
    price: true,
    availability: true,
    size: true,
    color: true,
    material: true,
    category: true,
    type: true,
  });

  // Per-facet expansion ("Show X more") and inline search queries
  const [expandedLists, setExpandedLists] = useState<Record<FacetListKey, boolean>>({
    size: false,
    color: false,
    material: false,
    category: false,
    type: false,
  });
  const [sectionQueries, setSectionQueries] = useState<Record<FacetListKey, string>>({
    size: "",
    color: "",
    material: "",
    category: "",
    type: "",
  });

  // The phone filter panel behaves like the other storefront dialogs: Escape closes it and
  // the page behind it does not scroll while it is open.
  useEffect(() => {
    if (!isOpenMobile) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile?.();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpenMobile, onCloseMobile]);

  const toggleSection = (section: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const toggleListExpand = (key: FacetListKey) => {
    setExpandedLists((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updateSectionQuery = (key: FacetListKey, value: string) => {
    setSectionQueries((prev) => ({ ...prev, [key]: value }));
  };

  const renderFacetSearch = (key: FacetListKey, label: string, showSearch: boolean) => {
    if (!showSearch) return null;
    const query = sectionQueries[key];
    return (
      <div className="relative mb-2">
        <Search
          size={12}
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => updateSectionQuery(key, e.target.value)}
          placeholder={`Search ${label}...`}
          aria-label={`Search ${label}`}
          className="w-full h-8 pl-7 pr-7 text-xs bg-muted/30 border border-[color:var(--at-hairline)] rounded-[var(--ds-radius-btn,0)] text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-1 focus:ring-primary/40"
        />
        {query && (
          <button
            type="button"
            onClick={() => updateSectionQuery(key, "")}
            aria-label={`Clear ${label} search`}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X size={12} />
          </button>
        )}
      </div>
    );
  };

  const renderFacetFooter = (
    key: FacetListKey,
    hiddenCount: number,
    isFiltering: boolean,
    visibleCount: number,
    emptyLabel: string
  ) => {
    if (isFiltering && visibleCount === 0) {
      return (
        <div className="flex items-center justify-between py-2 text-[11px] text-muted-foreground">
          <span>No matching {emptyLabel}</span>
          <button
            type="button"
            onClick={() => updateSectionQuery(key, "")}
            className="font-medium text-primary hover:underline cursor-pointer"
          >
            Clear
          </button>
        </div>
      );
    }

    if (isFiltering || (hiddenCount <= 0 && !expandedLists[key])) {
      return null;
    }

    const isExpanded = expandedLists[key];
    return (
      <button
        type="button"
        onClick={() => toggleListExpand(key)}
        aria-expanded={isExpanded}
        className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:text-primary/80 transition-colors cursor-pointer"
      >
        {isExpanded ? (
          <>
            <span>Show less</span>
            <ChevronUp size={12} />
          </>
        ) : (
          <>
            <span>Show {hiddenCount} more</span>
            <ChevronDown size={12} />
          </>
        )}
      </button>
    );
  };

  const activeFiltersCount =
    (minPrice ? 1 : 0) +
    (maxPrice ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (onSaleOnly ? 1 : 0) +
    selectedSizes.length +
    selectedColors.length +
    selectedMaterials.length +
    (selectedType ? 1 : 0) +
    (selectedCategory ? 1 : 0);

  const { baseCurrency } = useCurrency();
  const resolvedCurrency = (currency || facets?.currency || baseCurrency || "USD")
    .trim()
    .toUpperCase() || "USD";
  const currencySymbol = getCurrencySymbol(resolvedCurrency);

  // Price presets adapted dynamically to the store's default currency and catalog bounds
  const pricePresets = getPriceFilterPresets(resolvedCurrency, facets?.priceRange);

  // Derive size, color, material options from facets
  const sizeOption = facets?.options?.find(
    (o) => o.name.toLowerCase() === "size" || o.name.toLowerCase() === "sizes",
  );
  const colorOption = facets?.options?.find(
    (o) =>
      o.name.toLowerCase() === "color" ||
      o.name.toLowerCase() === "colour" ||
      o.name.toLowerCase() === "colors",
  );
  const materialOption = facets?.options?.find(
    (o) =>
      o.name.toLowerCase() === "material" ||
      o.name.toLowerCase() === "fabric" ||
      o.name.toLowerCase() === "materials",
  );

  const filterHeader = (
    <div className="flex items-center justify-between pb-3 border-b border-[color:var(--at-hairline)] shrink-0">
      <div className="flex items-center gap-2">
        <SlidersHorizontal size={16} className="text-primary" />
        <span className="font-bold text-sm tracking-tight text-foreground">Filters</span>
        {activeFiltersCount > 0 && (
          <span className="px-2 py-0.5 rounded-[var(--ds-radius-badge,9999px)] text-[10px] font-bold bg-primary text-primary-foreground">
            {activeFiltersCount}
          </span>
        )}
      </div>
      {hasActiveFilters && (
        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground font-medium transition-colors cursor-pointer"
        >
          <RotateCcw size={12} />
          <span>Reset All</span>
        </button>
      )}
    </div>
  );

  const filterSections = (
    <div className="space-y-4">
      {/* 1. Price Range */}
      <div className="pt-3">
        <button
          type="button"
          onClick={() => toggleSection("price")}
          className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-foreground pb-3 cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            {renderPriceRangeIcon(resolvedCurrency)}
            <span>Price Range</span>
          </span>
          {openSections.price ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {openSections.price && (
          <div className="space-y-3 pt-1">
            {/* Min / Max Inputs */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="catalog-filter-min-price"
                  className="text-[10px] text-muted-foreground block mb-1"
                >
                  Min ({currencySymbol})
                </label>
                <input
                  id="catalog-filter-min-price"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  aria-label={`Minimum price in ${resolvedCurrency}`}
                  value={minPrice}
                  onChange={(e) => onMinPriceChange(e.target.value)}
                  className="input at-num w-full px-3 py-2 rounded-[var(--ds-radius-input,0)] bg-transparent border border-[color:var(--at-hairline)] text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 focus:border-primary transition-all"
                  data-testid="filter-min-price-input"
                />
              </div>
              <div>
                <label
                  htmlFor="catalog-filter-max-price"
                  className="text-[10px] text-muted-foreground block mb-1"
                >
                  Max ({currencySymbol})
                </label>
                <input
                  id="catalog-filter-max-price"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Any"
                  aria-label={`Maximum price in ${resolvedCurrency}`}
                  value={maxPrice}
                  onChange={(e) => onMaxPriceChange(e.target.value)}
                  className="input at-num w-full px-3 py-2 rounded-[var(--ds-radius-input,0)] bg-transparent border border-[color:var(--at-hairline)] text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 focus:border-primary transition-all"
                  data-testid="filter-max-price-input"
                />
              </div>
            </div>

            {/* Price Presets */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {pricePresets.map((preset) => {
                const isActive = minPrice === preset.min && maxPrice === preset.max;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      if (isActive) {
                        onMinPriceChange("");
                        onMaxPriceChange("");
                      } else {
                        onMinPriceChange(preset.min);
                        onMaxPriceChange(preset.max);
                      }
                    }}
                    className={`at-press at-num px-3 py-2 lg:px-2.5 lg:py-1 rounded-[var(--ds-radius-btn,0)] text-xs lg:text-[11px] font-medium transition-all cursor-pointer ${
                      isActive
                        ? "bg-foreground text-background font-bold "
                        : "bg-transparent hover:bg-muted text-muted-foreground hover:text-foreground border border-border/40"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 2. Sizes */}
      {sizeOption && sizeOption.values && sizeOption.values.length > 0 && (
        <div className="border-t border-[color:var(--at-hairline)] pt-4">
          <button
            type="button"
            onClick={() => toggleSection("size")}
            className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-foreground pb-3 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Ruler size={14} className="text-muted-foreground" />
              <span>Size</span>
              {selectedSizes.length > 0 && (
                <span className="text-[10px] text-primary lowercase font-normal">
                  ({selectedSizes.length} selected)
                </span>
              )}
            </span>
            {openSections.size ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {openSections.size &&
            (() => {
              const sizeState = prepareFacetItems(
                sizeOption.values,
                (s) => s.value,
                (s) => selectedSizes.includes(s.value),
                FACET_PREVIEW_LIMITS.size,
                expandedLists.size,
                sectionQueries.size
              );
              return (
                <div className="pt-1">
                  {renderFacetSearch("size", "sizes", sizeState.showSearch)}
                  <div
                    className={`flex flex-wrap gap-1.5 ${
                      sizeState.isFiltering || expandedLists.size
                        ? "max-h-44 overflow-y-auto overscroll-contain pr-1"
                        : ""
                    }`}
                  >
                    {sizeState.visibleItems.map((s) => {
                      const isSelected = selectedSizes.includes(s.value);
                      return (
                        <button
                          key={s.value}
                          type="button"
                          onClick={() => onSizeToggle(s.value)}
                          className={`min-w-9 px-2.5 py-1.5 rounded-[var(--ds-radius-btn,0)] text-xs font-semibold transition-colors active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer border ${
                            isSelected
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-transparent hover:bg-muted text-foreground border-[color:var(--at-hairline)]"
                          }`}
                        >
                          <span>{s.value}</span>
                          <span className="text-[9px] opacity-70 tabular-nums">({s.count})</span>
                        </button>
                      );
                    })}
                  </div>
                  {renderFacetFooter(
                    "size",
                    sizeState.hiddenCount,
                    sizeState.isFiltering,
                    sizeState.visibleItems.length,
                    "sizes"
                  )}
                </div>
              );
            })()}
        </div>
      )}

      {/* 3. Colors */}
      {colorOption && colorOption.values && colorOption.values.length > 0 && (
        <div className="border-t border-[color:var(--at-hairline)] pt-4">
          <button
            type="button"
            onClick={() => toggleSection("color")}
            className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-foreground pb-3 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Palette size={14} className="text-muted-foreground" />
              <span>Color</span>
              {selectedColors.length > 0 && (
                <span className="text-[10px] text-primary lowercase font-normal">
                  ({selectedColors.length} selected)
                </span>
              )}
            </span>
            {openSections.color ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {openSections.color &&
            (() => {
              const colorState = prepareFacetItems(
                colorOption.values,
                (c) => c.value,
                (c) => selectedColors.includes(c.value),
                FACET_PREVIEW_LIMITS.color,
                expandedLists.color,
                sectionQueries.color
              );
              return (
                <div className="pt-1">
                  {renderFacetSearch("color", "colors", colorState.showSearch)}
                  <div
                    className={`space-y-1 ${
                      colorState.isFiltering || expandedLists.color
                        ? "max-h-52 overflow-y-auto overscroll-contain pr-1"
                        : ""
                    }`}
                  >
                    {colorState.visibleItems.map((c) => {
                      const isSelected = selectedColors.includes(c.value);
                      const hex = resolveColorHex(c.value);
                      const isLight = isLightHexColor(hex);
                      return (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() => onColorToggle(c.value)}
                          className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-[var(--ds-radius-btn,0)] border text-left transition-colors active:scale-[0.99] cursor-pointer ${
                            isSelected
                              ? "border-primary bg-primary/10 font-semibold text-foreground"
                              : "border-transparent hover:border-[color:var(--at-hairline)] hover:bg-muted/40 text-foreground"
                          }`}
                        >
                          <span
                            className={`h-4 w-4 rounded-full shrink-0 flex items-center justify-center ${
                              isLight ? "border border-[color:var(--at-hairline)]" : ""
                            }`}
                            style={{ backgroundColor: hex }}
                          >
                            {isSelected && (
                              <Check
                                size={10}
                                className={isLight ? "text-foreground" : "text-white"}
                              />
                            )}
                          </span>
                          <span className="text-xs leading-snug flex-1 min-w-0 break-words">
                            {c.value}
                          </span>
                          <span className="text-[10px] text-muted-foreground shrink-0 tabular-nums">
                            ({c.count})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {renderFacetFooter(
                    "color",
                    colorState.hiddenCount,
                    colorState.isFiltering,
                    colorState.visibleItems.length,
                    "colors"
                  )}
                </div>
              );
            })()}
        </div>
      )}

      {/* 4-6. Choice Facets (Material, Category, Product Type) */}
      {(
        [
          materialOption?.values?.length
            ? {
                key: "material" as const,
                label: "Material",
                searchLabel: "materials",
                emptyLabel: "materials",
                icon: <Layers size={14} className="text-muted-foreground" />,
                inputType: "checkbox" as const,
                inputName: undefined,
                items: materialOption.values.map((m) => ({
                  id: m.value,
                  label: m.value,
                  count: m.count,
                  selected: selectedMaterials.includes(m.value),
                })),
                onToggle: onMaterialToggle,
              }
            : null,
          facets?.categories?.length
            ? {
                key: "category" as const,
                label: "Category",
                searchLabel: "categories",
                emptyLabel: "categories",
                icon: <Tag size={14} className="text-muted-foreground" />,
                inputType: "radio" as const,
                inputName: "facet-category",
                items: facets.categories.map((cat) => ({
                  id: cat.id,
                  label: cat.name,
                  count: cat.count,
                  selected: selectedCategory === cat.id,
                })),
                onToggle: (id: string) => onCategoryChange(selectedCategory === id ? "" : id),
              }
            : null,
          facets?.productTypes?.length
            ? {
                key: "type" as const,
                label: "Product Type",
                searchLabel: "product types",
                emptyLabel: "product types",
                icon: <Tag size={14} className="text-muted-foreground" />,
                inputType: "radio" as const,
                inputName: "facet-type",
                items: facets.productTypes.map((t) => ({
                  id: t.id,
                  label: t.name,
                  count: t.count,
                  selected: selectedType === t.id,
                })),
                onToggle: (id: string) => onTypeChange(selectedType === id ? "" : id),
              }
            : null,
        ] as const
      ).map((group) => {
        if (!group) return null;
        const state = prepareFacetItems(
          group.items,
          (item) => item.label,
          (item) => item.selected,
          FACET_PREVIEW_LIMITS[group.key],
          expandedLists[group.key],
          sectionQueries[group.key]
        );
        return (
          <div key={group.key} className="border-t border-[color:var(--at-hairline)] pt-4">
            <button
              type="button"
              onClick={() => toggleSection(group.key)}
              className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-foreground pb-3 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                {group.icon}
                <span>{group.label}</span>
              </span>
              {openSections[group.key] ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            {openSections[group.key] && (
              <div className="pt-1">
                {renderFacetSearch(group.key, group.searchLabel, state.showSearch)}
                <div
                  className={`space-y-1 ${
                    state.isFiltering || expandedLists[group.key]
                      ? "max-h-52 overflow-y-auto overscroll-contain pr-1"
                      : ""
                  }`}
                >
                  {state.visibleItems.map((item) => (
                    <label
                      key={item.id}
                      className="flex items-center justify-between gap-2 text-xs p-1.5 rounded-[var(--ds-radius-btn,0)] hover:bg-muted/30 cursor-pointer select-none"
                    >
                      <span className="flex items-center gap-2 min-w-0 flex-1">
                        <input
                          type={group.inputType}
                          name={group.inputName}
                          checked={item.selected}
                          onChange={() => group.onToggle(item.id)}
                          className={`h-3.5 w-3.5 shrink-0 border-border text-primary focus:ring-primary cursor-pointer ${
                            group.inputType === "checkbox" ? "rounded" : ""
                          }`}
                        />
                        <span
                          className={`leading-snug break-words ${
                            item.selected ? "font-bold text-foreground" : "text-foreground/90"
                          }`}
                        >
                          {item.label}
                        </span>
                      </span>
                      <span className="text-[10px] text-muted-foreground shrink-0 tabular-nums">
                        ({item.count})
                      </span>
                    </label>
                  ))}
                </div>
                {renderFacetFooter(
                  group.key,
                  state.hiddenCount,
                  state.isFiltering,
                  state.visibleItems.length,
                  group.emptyLabel
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 xl:w-72 shrink-0">
        <div className="card sticky top-24 lg:max-h-[calc(100dvh-7rem)] lg:flex lg:flex-col rounded-[var(--ds-radius-card,0)] border border-border/80 bg-card/60 backdrop-blur-md p-5">
          {filterHeader}
          <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pr-1">
            {filterSections}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Filter catalog">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          {/* Slide-over panel */}
          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-background text-foreground border-l border-[color:var(--at-hairline)] flex flex-col">
              {/* Drawer Top */}
              <div className="p-4 sm:p-6 border-b border-[color:var(--at-hairline)] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal size={18} className="text-primary" />
                  <h2 className="at-title font-[family-name:var(--ds-font-heading)] text-base font-bold text-foreground">Filter Catalog</h2>
                </div>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                  aria-label="Close filters drawer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                {filterHeader}
                <div className="mt-4">{filterSections}</div>
              </div>

              {/* Drawer Bottom Actions */}
              <div className="p-4 sm:p-6 border-t border-[color:var(--at-hairline)] bg-muted/20 flex items-center gap-3">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={onClearAll}
                    className="btn btn-outline btn-md flex-1 rounded-[var(--ds-radius-btn,0)] text-xs font-bold"
                  >
                    Reset All
                  </button>
                )}
                <button
                  type="button"
                  onClick={onCloseMobile}
                  className="btn btn-primary btn-md flex-1 rounded-[var(--ds-radius-btn,0)] text-xs font-bold shadow-primary/20"
                >
                  Show {totalResults} {totalResults === 1 ? "Result" : "Results"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
