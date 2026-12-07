"use client";

import React from "react";
import Link from "next/link";
import { resolveBackgroundGradientCss, type PageElement } from "@calcart/stores/landing-page";
import { resolveElementFontWeight, resolveFontFamily } from "@/lib/font-library";
import { resolveStorefrontCmsLink } from "@/lib/storefront-urls";
import { ArrowRight, ShoppingBag, Sparkles, ExternalLink } from "lucide-react";

interface ButtonElementProps {
  element: PageElement;
  storeSlug: string;
  isPreview?: boolean;
  isSelected?: boolean;
  onUpdateElement?: (element: PageElement) => void;
}

export function ButtonElement({
  element,
  storeSlug,
  isPreview = false,
  isSelected = false,
  onUpdateElement,
}: ButtonElementProps) {
  const rawContent = (element.content || {}) as Record<string, unknown>;
  const content = rawContent as {
    text?: string;
    label?: string;
    link?: string;
    variant?: "solid" | "outline" | "soft" | "ghost";
    shape?: "pill" | "rounded" | "sharp";
    size?: "sm" | "md" | "lg";
    icon?: "none" | "arrow" | "cart" | "sparkles" | "external";
    showArrow?: boolean;
    isFullWidth?: boolean;
    openInNewTab?: boolean;
  };
  const style = element.style || {};

  const text = content.text || content.label || "Click Here";
  const href = resolveStorefrontCmsLink(content.link, storeSlug, "products");

  const variant = content.variant || "solid";
  const shape = content.shape || "rounded";
  const size = content.size || "md";
  const icon = content.icon || (content.showArrow === false ? "none" : "arrow");

  const sizeClasses: Record<string, string> = {
    sm: "px-3.5 py-1.5 text-xs font-medium gap-1.5",
    md: "px-5 py-2.5 text-sm font-semibold gap-2",
    lg: "px-7 py-3.5 text-base font-semibold gap-2.5",
  };

  const shapeClasses: Record<string, string> = {
    sharp: "rounded-none",
    rounded: "rounded-[var(--landing-btn-radius,0.75rem)]",
    pill: "rounded-full",
  };

  const variantClasses: Record<string, string> = {
    solid: "bg-primary text-primary-foreground hover:opacity-95 shadow-xs hover:shadow-md",
    outline: "border-2 border-primary text-primary hover:bg-primary/10 shadow-xs",
    soft: "bg-primary/15 text-primary hover:bg-primary/25",
    ghost: "text-primary hover:bg-primary/10",
  };

  const alignClasses: Record<string, string> = {
    left: "justify-start",
    center: "justify-center",
    right: "justify-end",
  };

  const explicitWeight = resolveElementFontWeight(style.fontWeight, style.fontFamily);
  const buttonGradient =
    style.background?.type === "gradient" ? resolveBackgroundGradientCss(style.background) : undefined;

  const renderIcon = () => {
    switch (icon) {
      case "arrow":
        return <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />;
      case "cart":
        return <ShoppingBag className="w-4 h-4" />;
      case "sparkles":
        return <Sparkles className="w-4 h-4" />;
      case "external":
        return <ExternalLink className="w-4 h-4" />;
      default:
        return null;
    }
  };

  const isFractionalOrFull =
    style.width === "full" ||
    style.width === "half" ||
    style.width === "third" ||
    style.width === "two_thirds" ||
    content.isFullWidth === true;

  const containerWidthClass = isFractionalOrFull ? "w-full" : "w-auto inline-flex";

  const buttonClass = `group inline-flex items-center justify-center transition-all duration-200 active:scale-[0.98] select-none ${
    content.isFullWidth ? "w-full" : "w-auto"
  } ${sizeClasses[size] || sizeClasses.md} ${shapeClasses[shape] || shapeClasses.rounded} ${
    variantClasses[variant] || variantClasses.solid
  }`;

  const customStyle: React.CSSProperties = {
    backgroundColor:
      style.background?.type === "color" && style.background.color
        ? style.background.color
        : style.backgroundColor || undefined,
    background: buttonGradient || undefined,
    color: style.color || undefined,
    fontFamily: style.fontFamily ? resolveFontFamily(style.fontFamily) : undefined,
    fontWeight: explicitWeight,
  };

  return (
    <div className={`flex ${containerWidthClass} ${alignClasses[style.textAlign || "left"] || "justify-start"}`}>
      {isPreview ? (
        <span
          role="button"
          tabIndex={0}
          aria-label={text}
          className={`${buttonClass} cursor-pointer`}
          style={customStyle}
          onClick={(e) => {
            // Prevent browser navigation; event continues bubbling to ElementRenderer for selection
            e.preventDefault();
          }}
        >
          <span
            contentEditable={isPreview && isSelected}
            suppressContentEditableWarning={true}
            onBlur={(e) => {
              if (!isPreview || !onUpdateElement) return;
              const newText = e.currentTarget.textContent || "";
              if (newText !== text) {
                onUpdateElement({
                  ...element,
                  content: {
                    ...(element.content as Record<string, unknown>),
                    text: newText,
                    label: newText,
                  },
                });
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                (e.currentTarget as HTMLElement).blur();
              }
            }}
            className={isPreview && isSelected ? "outline-none ring-1 ring-primary-foreground/50 rounded-xs px-1 cursor-text" : ""}
          >
            {text}
          </span>
          {renderIcon()}
        </span>
      ) : (
        <Link
          href={href}
          target={content.openInNewTab ? "_blank" : undefined}
          rel={content.openInNewTab ? "noopener noreferrer" : undefined}
          className={buttonClass}
          style={customStyle}
        >
          <span>{text}</span>
          {renderIcon()}
        </Link>
      )}
    </div>
  );
}
