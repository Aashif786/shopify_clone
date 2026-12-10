"use client";

import React from "react";
import Link from "next/link";
import type { PageElement } from "@calcart/stores/landing-page";
import { buildStorefrontPath, resolveStorefrontCmsLink } from "@/lib/storefront-urls";
import { usePreviewDevice, useSectionStackOnMobile } from "../responsive";
import { StorefrontImage } from "../../storefront-image";
import { ArrowRight, ArrowUpRight, Layers } from "lucide-react";

interface CollectionItem {
  id: string;
  name: string;
  slug?: string;
  imageUrl?: string;
  productCount?: number;
  description?: string;
}

interface CollectionGridElementProps {
  element: PageElement;
  storeSlug: string;
  collections?: CollectionItem[];
  isPreview?: boolean;
}

export function CollectionGridElement({
  element,
  storeSlug,
  collections = [],
  isPreview = false,
}: CollectionGridElementProps) {
  const previewDevice = usePreviewDevice();
  const sectionStackOnMobile = useSectionStackOnMobile();
  const content = (element.content || {}) as {
    columns?: number;
    limit?: number;
    showCount?: boolean;
    showViewAll?: boolean;
    viewAllLink?: string;
    stackOnMobile?: boolean;
    items?: CollectionItem[];
  };

  const columns = Number(content.columns) || 3;
  const limit = Number(content.limit) || 6;
  const showCount = content.showCount ?? true;
  const showViewAll = content.showViewAll ?? false;
  const stackOnMobile = content.stackOnMobile ?? sectionStackOnMobile ?? true;
  const viewAllHref = resolveStorefrontCmsLink(
    content.viewAllLink,
    storeSlug,
    "collections",
  );

  const sourceList =
    collections.length > 0
      ? collections
      : Array.isArray(content.items) && content.items.length > 0
        ? content.items
        : [];
  const displayCollections = sourceList.slice(0, limit);

  const gridClass = (() => {
    if (previewDevice === "mobile") {
      return stackOnMobile ? "grid-cols-1" : "grid-cols-2";
    }
    if (previewDevice === "tablet") {
      return "grid-cols-2";
    }
    if (!stackOnMobile) {
      return columns === 2
        ? "grid-cols-2"
        : columns === 4
          ? "grid-cols-2 lg:grid-cols-4"
          : "grid-cols-2 lg:grid-cols-3";
    }
    return columns === 2
      ? "grid-cols-1 sm:grid-cols-2"
      : columns === 4
        ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
        : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
  })();

  if (displayCollections.length === 0) {
    return (
      <div className="py-10 px-6 border border-dashed border-[var(--landing-border,rgba(148,163,184,0.35))] bg-[var(--landing-surface)]/40 text-center space-y-1.5">
        <Layers className="w-7 h-7 mx-auto text-[var(--landing-muted)]" />
        <p className="text-sm font-semibold text-[var(--landing-text)] m-0">
          Collections Grid
        </p>
        <p className="text-xs text-[var(--landing-muted)] m-0">
          Create collections in Merchant Admin &rarr; Collections to showcase departments here.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className={`grid ${gridClass} gap-5 sm:gap-6`}>
        {displayCollections.map((col, idx) => {
          const slug = col.slug || col.id || "all";
          const href = `${buildStorefrontPath(storeSlug)}/collections/${encodeURIComponent(slug)}`;

          const cardInner = (
            <div className="group relative overflow-hidden border border-[var(--landing-border,rgba(148,163,184,0.28))] bg-[var(--landing-surface)] transition-colors duration-200 hover:border-[var(--landing-primary)]/50">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted/40">
                <StorefrontImage
                  src={col.imageUrl || ""}
                  alt={col.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  fallback={
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[var(--landing-surface)] to-[var(--landing-primary)]/10 text-[var(--landing-primary)]/40">
                      <Layers className="w-10 h-10" strokeWidth={1.25} />
                    </div>
                  }
                />
              </div>

              <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <h3
                    data-heading="true"
                    className="text-base font-bold text-[var(--landing-text)] truncate m-0 group-hover:text-[var(--landing-primary)] transition-colors"
                  >
                    {col.name}
                  </h3>
                  {showCount && col.productCount !== undefined && (
                    <p className="text-xs text-[var(--landing-muted)] font-mono m-0">
                      {col.productCount}{" "}
                      {col.productCount === 1 ? "product" : "products"}
                    </p>
                  )}
                </div>
                <span className="w-8 h-8 rounded-full border border-[var(--landing-border,rgba(148,163,184,0.28))] flex items-center justify-center text-[var(--landing-text)] group-hover:bg-[var(--landing-primary)] group-hover:text-[var(--landing-button-text)] group-hover:border-transparent transition-colors shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
            </div>
          );

          if (isPreview) {
            return (
              <div key={col.id || idx} className="min-w-0">
                {cardInner}
              </div>
            );
          }

          return (
            <Link key={col.id || idx} href={href} className="min-w-0 block">
              {cardInner}
            </Link>
          );
        })}
      </div>

      {showViewAll && !isPreview && (
        <div className="pt-2 flex justify-center">
          <Link
            href={viewAllHref}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--landing-primary)] hover:underline"
          >
            <span>Browse all collections</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}
