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
});
