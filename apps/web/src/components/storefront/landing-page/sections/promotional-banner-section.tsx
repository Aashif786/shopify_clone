"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, Tag } from "lucide-react";
import { resolveStorefrontCmsLink } from "@/lib/storefront-urls";
import { pickResponsive, usePreviewDevice } from "../responsive";
import { resolveLandingButtonPresentation } from "../button-styles";
import type { StorefrontLandingSectionProps } from "../types";

export interface PromotionalBannerSectionConfig {
  bannerText?: string;
  highlightCode?: string;
  badgeText?: string;
  link?: string;
  style?: "accent" | "minimal" | "gradient";
}

export function PromotionalBannerSection({
  section,
  storeSlug,
  theme,
}: StorefrontLandingSectionProps) {
  const previewDevice = usePreviewDevice();
  const btnPresentation = resolveLandingButtonPresentation({ theme });
  const [copied, setCopied] = useState(false);
  const stackOnMobile = section.layout?.stackOnMobile ?? true;
  const cfg = (section.config || {}) as PromotionalBannerSectionConfig;
  const bannerText = cfg.bannerText?.trim() || "";
  const highlightCode = cfg.highlightCode?.trim() || "";
  const badgeText = cfg.badgeText || "LIMITED OFFER";
  const style = cfg.style || "accent"; // "accent" | "minimal" | "gradient"

  const handleCopyCode = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!highlightCode) return;
    try {
      await navigator.clipboard.writeText(highlightCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  // Never invent an offer: render nothing until the merchant has written one.
  if (!bannerText) return null;

  const resolvedLink = resolveStorefrontCmsLink(cfg.link, storeSlug, "products");

  const secPad = pickResponsive(previewDevice, "px-3", "px-6", "px-3 sm:px-6 lg:px-10 xl:px-14 2xl:px-20");
  const outerDir = pickResponsive(
    previewDevice,
    stackOnMobile ? "flex-col" : "flex-row flex-wrap",
    "flex-row",
    stackOnMobile ? "flex-col md:flex-row" : "flex-row flex-wrap",
  );
  const innerDir = pickResponsive(
    previewDevice,
    stackOnMobile ? "flex-col text-center" : "flex-row text-left",
    "flex-row text-left",
    stackOnMobile ? "flex-col sm:flex-row text-center sm:text-left" : "flex-row text-left",
  );

  return (
    <section className={`storefront-promo w-full min-w-0 ${secPad}`}>
      <div
        className={`relative overflow-hidden rounded-none border border-[var(--landing-border)] px-4 py-5 sm:px-8 sm:py-8 flex ${outerDir} items-center justify-between gap-4 sm:gap-6 transition-all duration-300 ${
          style === "accent"
            ? "bg-[var(--landing-surface)]"
            : style === "gradient"
              ? "bg-gradient-to-r from-[var(--landing-surface)] via-[var(--landing-border)]/30 to-[var(--landing-surface)] shadow-md"
              : "bg-[var(--landing-surface)]/60"
        }`}
      >
        {/* Decorative corner accent */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--landing-primary)]/10 rounded-full blur-2xl pointer-events-none -mr-10 -mt-10" />

        <div className={`flex ${innerDir} items-center gap-3 sm:gap-4 z-10 min-w-0`}>
          {badgeText && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[var(--landing-primary)] text-[var(--landing-button-text)] shrink-0">
              <Tag className="w-3 h-3" />
              <span>{badgeText}</span>
            </span>
          )}
          <p className="text-base sm:text-lg font-medium text-[var(--landing-text)]">
            {bannerText}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 shrink-0 z-10">
          {highlightCode && (
            <button
              type="button"
              onClick={handleCopyCode}
              title="Click to copy code"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-dashed border-[var(--landing-primary)]/50 bg-[var(--landing-background)] hover:bg-[var(--landing-surface)] text-xs font-bold text-[var(--landing-text)] transition-colors active:scale-95 cursor-pointer"
            >
              <span className="text-[var(--landing-primary)] tracking-wider">
                {highlightCode}
              </span>
              {copied ? (
                <span className="inline-flex items-center text-emerald-400 gap-1 text-[11px] font-sans font-semibold">
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied</span>
                </span>
              ) : (
                <Copy className="w-3.5 h-3.5 text-[var(--landing-muted)] hover:text-[var(--landing-text)]" />
              )}
            </button>
          )}

          {resolvedLink && (
            <Link
              href={resolvedLink}
              {...btnPresentation.dataAttributes}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold ${btnPresentation.className}`}
            >
              <span>Explore collection</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
