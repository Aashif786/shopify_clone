"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import type { PageElement } from "@calcart/stores/landing-page";
import type { ProductSummaryDTO } from "@calcart/products";
import { ProductCard } from "@/components/storefront/products/product-card";
import { catalogItemKey, matchesCatalogSelection } from "../catalog-item";
import { usePreviewDevice, useSectionStackOnMobile } from "../responsive";
import { ArrowRight, ShoppingBag } from "lucide-react";

interface ProductGridElementProps {
  element: PageElement;
  storeSlug: string;
  storeCurrency?: string;
  products?: ProductSummaryDTO[];
  isPreview?: boolean;
}

export function ProductGridElement({
  element,
  storeSlug,
  storeCurrency = "USD",
  products = [],
  isPreview = false,
}: ProductGridElementProps) {
  const previewDevice = usePreviewDevice();
  const sectionStackOnMobile = useSectionStackOnMobile();
  const content = (element.content || {}) as {
    columns?: number;
    limit?: number;
    showViewAll?: boolean;
    viewAllText?: string;
    viewAllLink?: string;
    productIds?: string[];
    stackOnMobile?: boolean;
  };

  const columns = Number(content.columns) || 4;
  const limit = Number(content.limit) || 8;
  const showViewAll = content.showViewAll ?? true;
  const stackOnMobile = content.stackOnMobile ?? sectionStackOnMobile ?? true;
  const viewAllText = content.viewAllText || "View all products";
  const rawLink = content.viewAllLink || "/products";
  const viewAllHref = rawLink.startsWith("http")
    ? rawLink
    : `/stores/${storeSlug}${rawLink.startsWith("/") ? rawLink : `/${rawLink}`}`;

  const selectedProductIds = Array.isArray(content.productIds) ? content.productIds : [];

  const displayProducts = useMemo(() => {
    let list = [...products];
    if (selectedProductIds.length > 0) {
      list = list.filter((p) => matchesCatalogSelection(p, selectedProductIds));
    }
    return list.slice(0, limit);
  }, [products, selectedProductIds, limit]);

  const gridClass = (() => {
    if (previewDevice === "mobile") {
      return stackOnMobile ? "grid-cols-1" : "grid-cols-2";
    }
    if (previewDevice === "tablet") {
      return columns === 2 ? "grid-cols-2" : "grid-cols-2";
    }
    if (stackOnMobile) {
      const stackedClasses: Record<number, string> = {
        2: "grid-cols-1 sm:grid-cols-2",
        3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
        4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
      };
      return stackedClasses[columns] || stackedClasses[4];
    }
    const rowClasses: Record<number, string> = {
      2: "grid-cols-2",
      3: "grid-cols-2 lg:grid-cols-3",
      4: "grid-cols-2 lg:grid-cols-4",
    };
    return rowClasses[columns] || rowClasses[4];
  })();

  const gapClass =
    previewDevice === "mobile"
      ? "gap-x-3 gap-y-6"
      : "gap-x-4 gap-y-8 sm:gap-6";

  return (
    <div className="w-full min-w-0 space-y-6">
      {displayProducts.length > 0 ? (
        <div className={`grid ${gridClass} ${gapClass}`}>
          {displayProducts.map((product) => (
            <div key={catalogItemKey(product)} className="min-w-0">
              <ProductCard
                product={product}
                storeSlug={storeSlug}
                storeCurrency={storeCurrency}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="py-12 px-6 rounded-none border border-dashed border-border text-center bg-card/20">
          <ShoppingBag className="w-8 h-8 text-muted-foreground/50 mx-auto mb-2" />
          <p className="text-sm font-semibold text-foreground">Products Catalog</p>
          <p className="text-xs text-muted-foreground mt-1">
            Products published in your store will automatically appear here.
          </p>
        </div>
      )}

      {showViewAll && displayProducts.length > 0 && (
        <div className="flex justify-center pt-2">
          {isPreview ? (
            <span
              role="button"
              tabIndex={0}
              className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline group cursor-pointer"
              onClick={(e) => e.preventDefault()}
            >
              <span>{viewAllText}</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </span>
          ) : (
            <Link
              href={viewAllHref}
              className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline group"
            >
              <span>{viewAllText}</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
