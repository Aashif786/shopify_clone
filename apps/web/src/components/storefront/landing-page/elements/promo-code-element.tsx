"use client";

import React, { useState } from "react";
import type { PageElement } from "@calcart/stores/landing-page";
import { Check, Copy, Tag } from "lucide-react";

interface PromoCodeElementProps {
  element: PageElement;
  isPreview?: boolean;
}

export function PromoCodeElement({
  element,
  isPreview = false,
}: PromoCodeElementProps) {
  const [copied, setCopied] = useState(false);
  const content = (element.content || {}) as {
    code?: string;
    label?: string;
    copiedLabel?: string;
  };
  const style = element.style || {};

  const code = (content.code || "SAVE15").trim();
  const label = content.label || "Copy code";
  const copiedLabel = content.copiedLabel || "Copied";

  const handleCopy = async (e: React.MouseEvent) => {
    if (isPreview) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={isPreview ? `Promo Code: ${code}` : `Click to copy ${code}`}
      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-dashed border-[var(--landing-primary)]/50 bg-[var(--landing-background)] hover:bg-[var(--landing-surface)] text-xs font-bold text-[var(--landing-text)] transition-[transform,background-color,border-color] duration-150 active:scale-[0.97] cursor-pointer"
      style={{
        color: style.color || undefined,
      }}
    >
      <Tag className="w-3.5 h-3.5 text-[var(--landing-primary)] shrink-0" />
      <span className="font-mono tracking-wider text-[var(--landing-primary)]">
        {code}
      </span>
      <span className="text-[var(--landing-muted)] font-medium inline-flex items-center gap-1 pl-1 border-l border-[var(--landing-border,rgba(148,163,184,0.3))]">
        {copied ? (
          <>
            <Check className="w-3 h-3 text-emerald-500" />
            <span className="text-emerald-600 dark:text-emerald-400">
              {copiedLabel}
            </span>
          </>
        ) : (
          <>
            <Copy className="w-3 h-3" />
            <span>{label}</span>
          </>
        )}
      </span>
    </button>
  );
}
