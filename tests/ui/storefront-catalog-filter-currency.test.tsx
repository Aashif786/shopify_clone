import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CatalogFilterSidebar } from "@/components/storefront/products/catalog-filter-sidebar";
import { CatalogFilterBar } from "@/components/storefront/products/catalog-filter-bar";
import { ActiveFilterChips } from "@/components/storefront/products/active-filter-chips";
import {
  formatFilterPriceBound,
  getCurrencySymbol,
  getPriceFilterPresets,
  majorToMinorUnits,
} from "@/lib/currency";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/stores/test-store/products",
}));

describe("Storefront Catalog Filter Currency Adaptation", () => {
  const noop = () => {};

  it("renders INR currency labels, icon, and INR-calibrated presets instead of USD", () => {
    const html = renderToStaticMarkup(
      <CatalogFilterSidebar
        facets={null}
        currency="INR"
        totalResults={12}
        minPrice=""
        onMinPriceChange={noop}
        maxPrice=""
        onMaxPriceChange={noop}
        inStockOnly={false}
        onInStockOnlyChange={noop}
        onSaleOnly={false}
        onOnSaleOnlyChange={noop}
        selectedSizes={[]}
        onSizeToggle={noop}
        selectedColors={[]}
        onColorToggle={noop}
        selectedMaterials={[]}
        onMaterialToggle={noop}
        selectedType=""
        onTypeChange={noop}
        selectedCategory=""
        onCategoryChange={noop}
        onClearAll={noop}
        hasActiveFilters={false}
      />,
    );

    expect(html).toContain("Min (₹)");
    expect(html).toContain("Max (₹)");
    expect(html).toContain("Under ₹500");
    expect(html).toContain("₹500 - ₹1,000");
    expect(html).toContain("₹1,000 - ₹2,500");
    expect(html).toContain("₹2,500+");
    expect(html).not.toContain("Min ($)");
    expect(html).not.toContain("Max ($)");
    expect(html).not.toContain("Under $25");
  });

  it("uses EUR and GBP symbols when configured on the store", () => {
    const eurHtml = renderToStaticMarkup(
      <CatalogFilterSidebar
        facets={{
          options: [],
          categories: [],
          productTypes: [],
          priceRange: { min: 1500, max: 9500 },
          currency: "EUR",
        }}
        totalResults={8}
        minPrice=""
        onMinPriceChange={noop}
        maxPrice=""
        onMaxPriceChange={noop}
        inStockOnly={false}
        onInStockOnlyChange={noop}
        onSaleOnly={false}
        onOnSaleOnlyChange={noop}
        selectedSizes={[]}
        onSizeToggle={noop}
        selectedColors={[]}
        onColorToggle={noop}
        selectedMaterials={[]}
        onMaterialToggle={noop}
        selectedType=""
        onTypeChange={noop}
        selectedCategory=""
        onCategoryChange={noop}
        onClearAll={noop}
        hasActiveFilters={false}
      />,
    );

    expect(eurHtml).toContain("Min (€)");
    expect(eurHtml).toContain("Max (€)");
    expect(eurHtml).toContain("Under €25");
    expect(eurHtml).toContain("€25 - €50");
    expect(eurHtml).toContain("€50 - €100");
    expect(eurHtml).toContain("€100+");

    const gbpHtml = renderToStaticMarkup(
      <CatalogFilterSidebar
        facets={null}
        currency="GBP"
        totalResults={5}
        minPrice=""
        onMinPriceChange={noop}
        maxPrice=""
        onMaxPriceChange={noop}
        inStockOnly={false}
        onInStockOnlyChange={noop}
        onSaleOnly={false}
        onOnSaleOnlyChange={noop}
        selectedSizes={[]}
        onSizeToggle={noop}
        selectedColors={[]}
        onColorToggle={noop}
        selectedMaterials={[]}
        onMaterialToggle={noop}
        selectedType=""
        onTypeChange={noop}
        selectedCategory=""
        onCategoryChange={noop}
        onClearAll={noop}
        hasActiveFilters={false}
      />,
    );

    expect(gbpHtml).toContain("Min (£)");
    expect(gbpHtml).toContain("Max (£)");
    expect(gbpHtml).toContain("Under £25");
  });

  it("formats active filter chips and catalog bar price chip in store currency without $Any", () => {
    const chipsHtml = renderToStaticMarkup(
      <ActiveFilterChips
        search=""
        onClearSearch={noop}
        currency="INR"
        minPrice="500"
        maxPrice=""
        onClearPrice={noop}
        inStockOnly={false}
        onClearInStock={noop}
        onSaleOnly={false}
        onClearOnSale={noop}
        selectedSizes={[]}
        onRemoveSize={noop}
        selectedColors={[]}
        onRemoveColor={noop}
        selectedMaterials={[]}
        onRemoveMaterial={noop}
        selectedType=""
        onClearType={noop}
        selectedCategory=""
        onClearCategory={noop}
        selectedTags={[]}
        onRemoveTag={noop}
        onClearAll={noop}
        totalResults={4}
      />,
    );

    expect(chipsHtml).toContain("Price: ₹500 - Any");
    expect(chipsHtml).not.toContain("$");

    const barHtml = renderToStaticMarkup(
      <CatalogFilterBar
        storeSlug="test-store"
        storeCurrency="INR"
        search=""
        onSearchChange={noop}
        minPrice="2500"
        onMinPriceChange={noop}
        maxPrice=""
        onMaxPriceChange={noop}
        inStockOnly={false}
        onInStockOnlyChange={noop}
        sortBy="featured"
        onSortByChange={noop}
        onClearFilters={noop}
        hasActiveFilters={true}
      />,
    );

    expect(barHtml).toContain("₹2,500 – Any");
    expect(barHtml).not.toContain("$2500");
    expect(barHtml).not.toContain("$Any");
  });

  it("adapts presets to catalog priceRange bounds and respects currency decimals", () => {
    expect(getCurrencySymbol("INR")).toBe("₹");
    expect(getCurrencySymbol("JPY")).toBe("¥");
    expect(formatFilterPriceBound("2500", "INR")).toBe("₹2,500");
    expect(majorToMinorUnits("500", "INR")).toBe(50000);
    expect(majorToMinorUnits("2500", "JPY")).toBe(2500);

    const highTicketPresets = getPriceFilterPresets("INR", {
      min: 1500000, // ₹15,000
      max: 9500000, // ₹95,000
    });
    expect(highTicketPresets.length).toBeGreaterThanOrEqual(3);
    expect(highTicketPresets[0]?.label).toContain("₹");
    expect(Number(highTicketPresets[0]?.max)).toBeGreaterThan(2500);
  });

  it("caps long facet lists with Show more, adds inline search, preserves selected trailing options, and bounds desktop height", () => {
    const colors = [
      { value: "Black", count: 1 },
      { value: "Classic Navy", count: 1 },
      { value: "Crimson Red", count: 1 },
      { value: "Heather Grey", count: 1 },
      { value: "Natural Linen", count: 1 },
      { value: "Oatmeal", count: 1 },
      { value: "Optical White", count: 1 },
      { value: "Warm Ivory", count: 1 },
      { value: "Warm Slate", count: 1 },
      { value: "Warm Taupe", count: 1 },
      { value: "Warm Terracotta", count: 1 },
    ];
    const productTypes = Array.from({ length: 8 }, (_, idx) => ({
      id: `type-${idx + 1}`,
      name: `Category Type ${idx + 1}`,
      count: 8 - idx,
    }));

    const html = renderToStaticMarkup(
      <CatalogFilterSidebar
        storeCurrency="INR"
        facets={{
          categories: [],
          productTypes,
          options: [
            { name: "Color", values: colors },
          ],
          priceRange: { min: 1000, max: 50000 },
          inStockCount: 12,
        }}
        minPrice=""
        maxPrice=""
        onPriceChange={noop}
        inStockOnly={false}
        onInStockChange={noop}
        onSaleOnly={false}
        onOnSaleChange={noop}
        selectedSizes={[]}
        onSizeToggle={noop}
        selectedColors={["Warm Terracotta"]}
        onColorToggle={noop}
        selectedMaterials={[]}
        onMaterialToggle={noop}
        selectedType=""
        onTypeChange={noop}
        selectedCategory=""
        onCategoryChange={noop}
        onClearAll={noop}
        hasActiveFilters={true}
      />,
    );

    // Viewport-bounded sticky desktop panel + non-cramped 1-column swatch rows in Color section
    expect(html).toContain("lg:max-h-[calc(100dvh-7rem)]");
    const colorSectionHtml = html.slice(html.indexOf("<span>Color</span>"));
    expect(colorSectionHtml).not.toContain("grid-cols-2");

    // Color list previews first 5 + keeps selected trailing item ("Warm Terracotta") visible
    expect(html).toContain("Natural Linen");
    expect(html).toContain("Warm Terracotta");
    expect(html).not.toContain("Optical White");
    expect(html).toContain("Show 5 more");
    expect(html).toContain('aria-label="Search colors"');

    // Product Type previews first 5 and reveals expansion + inline search
    expect(html).toContain("Category Type 5");
    expect(html).not.toContain("Category Type 8");
    expect(html).toContain("Show 3 more");
    expect(html).toContain('aria-label="Search product types"');

    // Non-slate hex colors resolved for apparel shades like Warm Terracotta & Natural Linen
    expect(html).toContain("background-color:#e2725b");
    expect(html).toContain("background-color:#eae0c8");
  });
});
