"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Compass, Sparkles } from "lucide-react";
import { resolveStorefrontCmsLink } from "@/lib/storefront-urls";
import { pickResponsive, usePreviewDevice } from "../responsive";
import { resolveLandingButtonPresentation } from "../button-styles";
import type { StorefrontLandingSectionProps } from "../types";

export interface EditorialSectionConfig {
  heading?: string;
  eyebrow?: string;
  description?: string;
  secondaryText?: string;
  imageUrl?: string;
  imagePosition?: "left" | "right";
  ctaText?: string;
  ctaLink?: string;
}

export function EditorialSection({
  section,
  storeSlug,
  storeName,
  theme,
}: StorefrontLandingSectionProps) {
  const previewDevice = usePreviewDevice();
  const btnPresentation = resolveLandingButtonPresentation({ theme });
  const cfg = (section.config || {}) as EditorialSectionConfig;
  const heading = cfg.heading || storeName || "Our story";
  const eyebrow = cfg.eyebrow || "Our Philosophy";
  const description = cfg.description || "";
  const secondaryText = cfg.secondaryText || "";
  const imageUrl = cfg.imageUrl || "";
  const imagePosition = cfg.imagePosition || "right"; // "left" | "right"
  const ctaText = cfg.ctaText || "Explore our story";
  const resolvedCtaLink = resolveStorefrontCmsLink(cfg.ctaLink, storeSlug, "about");

  const imageOrder = previewDevice === "mobile" || previewDevice === "tablet" ? "" : imagePosition === "left" ? "lg:order-1" : "lg:order-2";
  const textOrder = previewDevice === "mobile" || previewDevice === "tablet" ? "" : imagePosition === "left" ? "lg:order-2" : "lg:order-1";
  const secPad = pickResponsive(previewDevice, "px-3", "px-6", "px-3 sm:px-6 lg:px-10 xl:px-14 2xl:px-20");
  const gridCols = pickResponsive(previewDevice, "grid-cols-1 gap-6", "grid-cols-1 gap-8", "grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14");
  const colSpan = pickResponsive(previewDevice, "", "", "lg:col-span-6");

  return (
    <section className={`storefront-editorial w-full min-w-0 ${secPad}`}>
      <div className={`grid ${gridCols} items-center`}>
        {/* Text Column */}
        <div className={`${colSpan} min-w-0 space-y-5 sm:space-y-6 ${textOrder}`}>
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--landing-primary)] inline-flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              <span>{eyebrow}</span>
            </span>
            <h2 data-heading="true" className="text-2xl sm:text-4xl tracking-tight text-[var(--landing-text)] leading-tight">
              {heading}
            </h2>
          </div>

          <div className="space-y-4 text-base sm:text-lg leading-relaxed text-[var(--landing-muted)]">
            {description && <p>{description}</p>}
            {secondaryText && (
              <p className="text-sm sm:text-base border-l-2 border-[var(--landing-primary)]/40 pl-4 py-1 italic text-[var(--landing-text)]/90">
                {secondaryText}
              </p>
            )}
          </div>

          {ctaText && (
            <div className="pt-2">
              <Link
                href={resolvedCtaLink}
                {...btnPresentation.dataAttributes}
                className={`inline-flex items-center gap-2 px-6 py-3 font-semibold text-sm ${btnPresentation.className}`}
              >
                <span>{ctaText}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>

        {/* Image Column */}
        <div className={`${colSpan} min-w-0 ${imageOrder}`}>
          <div className="relative aspect-4/3 sm:aspect-16/10 rounded-none overflow-hidden border border-[var(--landing-border)] bg-[var(--landing-surface)]">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={heading}
                className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[var(--landing-surface)] to-[var(--landing-border)]/40 text-center space-y-3">
                <Sparkles className="w-12 h-12 text-[var(--landing-primary)]/70" />
                <p className="text-xs uppercase tracking-widest text-[var(--landing-muted)]">
                  Editorial Visual Showcase
                </p>
                <div className="max-w-xs text-xs text-[var(--landing-muted)]">
                  Add custom imagery in the Landing Page Builder to spotlight studio craftsmanship.
                </div>
              </div>
            )}
            <div className="absolute inset-0 ring-1 ring-inset ring-white/10 pointer-events-none rounded-none" />
          </div>
        </div>
      </div>
    </section>
  );
}
