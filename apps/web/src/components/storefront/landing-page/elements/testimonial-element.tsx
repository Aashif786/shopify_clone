"use client";

import React from "react";
import type { PageElement } from "@calcart/stores/landing-page";
import { resolveElementFontWeight, resolveFontFamily } from "@/lib/font-library";
import { Quote, Star } from "lucide-react";

interface TestimonialElementProps {
  element: PageElement;
  isPreview?: boolean;
  isSelected?: boolean;
  onUpdateElement?: (element: PageElement) => void;
}

export function TestimonialElement({
  element,
  isPreview = false,
  isSelected = false,
  onUpdateElement,
}: TestimonialElementProps) {
  const content = (element.content || {}) as {
    quote?: string;
    author?: string;
    role?: string;
    rating?: number;
  };
  const style = element.style || {};

  const quote =
    content.quote ||
    "Outstanding craftsmanship and reliable delivery across our studio orders.";
  const author = content.author || "Verified Buyer";
  const role = content.role || "Customer";
  const rating = Math.min(5, Math.max(0, Number(content.rating) || 5));

  const explicitWeight = resolveElementFontWeight(
    style.fontWeight,
    style.fontFamily,
  );
  const bodyFont = style.fontFamily
    ? resolveFontFamily(style.fontFamily)
    : undefined;

  return (
    <div
      className="h-full p-5 sm:p-6 border border-[var(--landing-border,rgba(148,163,184,0.28))] bg-[var(--landing-surface)] flex flex-col justify-between gap-4 shadow-xs transition-colors duration-200 hover:border-[var(--landing-primary)]/45"
      style={{
        backgroundColor: style.backgroundColor || undefined,
        borderRadius: style.borderRadius ? undefined : "var(--ds-radius-card, 0.5rem)",
      }}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          {rating > 0 && (
            <div
              className="flex items-center gap-1 text-amber-400"
              aria-label={`Rated ${rating} out of 5 stars`}
            >
              {Array.from({ length: 5 }).map((_, idx) => (
                <Star
                  key={idx}
                  className={`w-3.5 h-3.5 ${
                    idx < rating
                      ? "fill-amber-400 text-amber-400"
                      : "text-muted-foreground/30"
                  }`}
                />
              ))}
            </div>
          )}
          <Quote className="w-4 h-4 text-[var(--landing-primary)]/40 shrink-0" />
        </div>

        <blockquote
          contentEditable={isPreview && isSelected}
          suppressContentEditableWarning={true}
          onBlur={(e) => {
            if (isPreview && onUpdateElement) {
              const nextQuote = e.currentTarget.textContent?.trim() || quote;
              if (nextQuote !== quote) {
                onUpdateElement({
                  ...element,
                  content: { ...content, quote: nextQuote },
                });
              }
            }
          }}
          style={{
            fontFamily: bodyFont,
            fontWeight: explicitWeight,
            color: style.color || undefined,
          }}
          className={`text-sm sm:text-base leading-relaxed text-[var(--landing-text)] m-0 outline-none ${
            isPreview && isSelected
              ? "focus:ring-1 focus:ring-primary/40 rounded px-1 -mx-1"
              : ""
          }`}
        >
          &ldquo;{quote.replace(/^["“]|["”]$/g, "")}&rdquo;
        </blockquote>
      </div>

      <div className="pt-3 border-t border-[var(--landing-border,rgba(148,163,184,0.22))] flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-[var(--landing-primary)]/15 text-[var(--landing-primary)] font-bold text-xs flex items-center justify-center shrink-0">
          {author.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="text-xs font-bold text-[var(--landing-text)] truncate">
            {author}
          </div>
          {role && (
            <div className="text-[11px] text-[var(--landing-muted)] truncate">
              {role}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
