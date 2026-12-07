"use client";

import React from "react";
import { resolveBackgroundGradientCss, type PageElement } from "@calcart/stores/landing-page";
import { resolveElementFontWeight, resolveFontFamily } from "@/lib/font-library";
import { Sparkles, Tag, Check, Flame, Shield, Award, Star } from "lucide-react";

interface BadgeElementProps {
  element: PageElement;
  isPreview?: boolean;
  isSelected?: boolean;
  onUpdateElement?: (element: PageElement) => void;
}

export function BadgeElement({
  element,
  isPreview = false,
  isSelected = false,
  onUpdateElement,
}: BadgeElementProps) {
  const content = (element.content || {}) as {
    text?: string;
    icon?: "sparkles" | "tag" | "check" | "flame" | "shield" | "award" | "star" | "none";
    variant?: "default" | "outline" | "accent" | "subtle";
  };
  const style = element.style || {};

  const text = content.text || "Badge";
  const icon = content.icon || "sparkles";
  const variant = content.variant || "default";

  const variantClasses: Record<string, string> = {
    default: "bg-primary text-primary-foreground font-semibold",
    outline: "border border-primary/40 text-primary bg-primary/5",
    accent: "bg-secondary text-secondary-foreground font-semibold",
    subtle: "bg-muted text-foreground border border-border/60",
  };

  const renderIcon = () => {
    switch (icon) {
      case "sparkles":
        return <Sparkles className="w-3 h-3 text-primary" />;
      case "tag":
        return <Tag className="w-3 h-3" />;
      case "check":
        return <Check className="w-3 h-3 text-emerald-400" />;
      case "flame":
        return <Flame className="w-3 h-3 text-amber-500" />;
      case "shield":
        return <Shield className="w-3 h-3 text-sky-400" />;
      case "award":
        return <Award className="w-3 h-3 text-purple-400" />;
      case "star":
        return <Star className="w-3 h-3 text-amber-400 fill-amber-400" />;
      default:
        return null;
    }
  };

  const alignClasses: Record<string, string> = {
    left: "justify-start",
    center: "justify-center",
    right: "justify-end",
  };

  const sizeClasses: Record<string, string> = {
    xs: "text-[11px]",
    sm: "text-xs",
    base: "text-sm",
    lg: "text-base",
    xl: "text-lg",
    "2xl": "text-xl",
  };
  const badgeSizeClass = (style.fontSize && sizeClasses[style.fontSize]) || "text-xs";
  const explicitWeight = resolveElementFontWeight(style.fontWeight, style.fontFamily);
  const badgeGradient =
    style.background?.type === "gradient" ? resolveBackgroundGradientCss(style.background) : undefined;

  return (
    <div className={`flex w-full ${alignClasses[style.textAlign || "left"] || "justify-start"}`}>
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full ${badgeSizeClass} tracking-wide transition-all ${
          variantClasses[variant] || variantClasses.default
        }`}
        style={{
          backgroundColor:
            style.background?.type === "color" && style.background.color
              ? style.background.color
              : style.backgroundColor || undefined,
          background: badgeGradient || undefined,
          color: style.color || undefined,
          fontFamily: style.fontFamily ? resolveFontFamily(style.fontFamily) : undefined,
          fontWeight: explicitWeight,
        }}
      >
        {renderIcon()}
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
          className={isPreview && isSelected ? "outline-none ring-1 ring-primary/40 rounded-xs px-1 cursor-text" : ""}
        >
          {text}
        </span>
      </span>
    </div>
  );
}
