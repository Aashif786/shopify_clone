"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";
import { ProductCard } from "@/components/storefront/products/product-card";
import { resolveStorefrontCmsLink } from "@/lib/storefront-urls";
import { catalogItemKey, matchesCatalogSelection } from "../catalog-item";
import { pickResponsive, usePreviewDevice } from "../responsive";
import type { StorefrontLandingSectionProps } from "../types";

export interface FeaturedProductsSectionConfig {
  heading?: string;
  subtitle?: string;
  columns?: number;
  limit?: number;
  viewAllLink?: string;
  productIds?: string[];
  stackOnMobile?: boolean;
}

export function FeaturedProductsSection({
  section,
  storeSlug,
  storeCurrency,
  products = [],
}: StorefrontLandingSectionProps) {
  const previewDevice = usePreviewDevice();
  const cfg = (section.config || {}) as FeaturedProductsSectionConfig;
  const heading = cfg.heading || "Favourites, for good reason.";
  const subtitle = cfg.subtitle || "Explore our most sought-after pieces and latest releases.";
  const columns = Number(cfg.columns) || 4;
  const limit = Number(cfg.limit) || 8;
  const stackOnMobile = cfg.stackOnMobile ?? section.layout?.stackOnMobile ?? true;
  const resolvedViewAllLink = resolveStorefrontCmsLink(cfg.viewAllLink, storeSlug, "products");
  const selectedProductIds: string[] = Array.isArray(cfg.productIds) ? cfg.productIds : [];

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
      return "grid-cols-2";
    }
    if (stackOnMobile) {
      return columns === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : columns === 3
          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
          : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";
    }
    return columns === 2
      ? "grid-cols-2"
      : columns === 3
        ? "grid-cols-2 lg:grid-cols-3"
        : "grid-cols-2 lg:grid-cols-4";
  })();

  const sectionPadding = pickResponsive(
    previewDevice,
    "px-3",
    "px-6",
    "px-3 sm:px-6 lg:px-10 xl:px-14 2xl:px-20",
  );
  const headerLayout = pickResponsive(
    previewDevice,
    "flex flex-col gap-3 pb-4 border-b border-[var(--landing-border)]",
    "flex flex-row items-end justify-between gap-4 pb-4 border-b border-[var(--landing-border)]",
    "flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[var(--landing-border)]",
  );
  const headingSize = pickResponsive(
    previewDevice,
    "text-2xl",
    "text-3xl",
    "text-2xl sm:text-3xl",
  );

  return (
    <section className={`storefront-featured w-full min-w-0 ${sectionPadding} space-y-6 sm:space-y-8`}>
      <div className={headerLayout}>
        <div className="space-y-1 min-w-0">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--landing-primary)]">
            Featured Collection
          </span>
          <h2 data-heading="true" className={`${headingSize} tracking-tight break-words text-[var(--landing-text)]`}>
            {heading}
          </h2>
          {subtitle && (
            <p className="text-sm text-[var(--landing-muted)] break-words">{subtitle}</p>
          )}
        </div>
        {resolvedViewAllLink && (
          <Link
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--landing-primary)] hover:underline shrink-0"
            href={resolvedViewAllLink}
          >
            <span>View all products</span>
            <ArrowRight size={15} />
          </Link>
        )}
      </div>

      {displayProducts.length > 0 ? (
        <div className={`grid ${gridClass} gap-x-4 gap-y-8 sm:gap-8`}>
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
        <div className="max-w-md mx-auto py-16 text-center space-y-3">
          <Star size={28} className="mx-auto text-[var(--landing-muted)] opacity-50" aria-hidden="true" />
          <p className="text-sm font-medium text-[var(--landing-muted)]">
            Products will appear here once added to your store catalog.
          </p>
        </div>
      )}
    </section>
  );
}
