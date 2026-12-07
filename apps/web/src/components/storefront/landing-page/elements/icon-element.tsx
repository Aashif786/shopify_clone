"use client";

import React from "react";
import type { PageElement } from "@calcart/stores/landing-page";
import { resolveElementFontWeight, resolveFontFamily } from "@/lib/font-library";
import {
  Sparkles,
  CheckCircle2,
  Truck,
  ShieldCheck,
  Star,
  Flame,
  Award,
  Heart,
  Clock,
  RotateCcw,
} from "lucide-react";

interface IconElementProps {
  element: PageElement;
}

export function IconElement({ element }: IconElementProps) {
  const rawContent = (element.content || {}) as Record<string, unknown>;
  const content = rawContent as {
    icon?: string;
    name?: string;
    title?: string;
    description?: string;
    layout?: "vertical" | "horizontal" | "stacked";
  };
  const style = element.style || {};

  const iconName = content.icon || content.name || "sparkles";
  const title = content.title || "Feature Title";
  const description = content.description || "Brief description of this benefit or feature.";
  const layout = (content.layout === "stacked" ? "vertical" : content.layout) || "vertical";

  const titleSizeClasses: Record<string, string> = {
    xs: "text-xs",
    sm: "text-sm",
    base: "text-base",
    lg: "text-lg",
    xl: "text-xl",
    "2xl": "text-2xl",
  };
  const titleSizeClass = (style.fontSize && titleSizeClasses[style.fontSize]) || "text-sm";
  const explicitWeight = resolveElementFontWeight(style.fontWeight, style.fontFamily);
  const titleStyle: React.CSSProperties = {
    fontFamily: style.fontFamily ? resolveFontFamily(style.fontFamily) : undefined,
    fontWeight: explicitWeight,
    color: style.color || undefined,
  };
  const bodyStyle: React.CSSProperties = {
    fontFamily: style.fontFamily ? resolveFontFamily(style.fontFamily) : undefined,
  };

  const renderIcon = () => {
    const iconProps = { className: "w-5 h-5 text-primary" };
    switch (iconName) {
      case "check":
        return <CheckCircle2 {...iconProps} />;
      case "truck":
        return <Truck {...iconProps} />;
      case "shield":
        return <ShieldCheck {...iconProps} />;
      case "star":
        return <Star {...iconProps} />;
      case "flame":
        return <Flame {...iconProps} />;
      case "award":
        return <Award {...iconProps} />;
      case "heart":
        return <Heart {...iconProps} />;
      case "clock":
        return <Clock {...iconProps} />;
      case "return":
        return <RotateCcw {...iconProps} />;
      case "sparkles":
      default:
        return <Sparkles {...iconProps} />;
    }
  };

  if (layout === "horizontal") {
    return (
      <div className="flex items-start gap-3.5 p-3 rounded-none border border-border/40 bg-card/40 transition-colors">
        <div className="p-2 rounded-lg bg-primary/10 flex-shrink-0 mt-0.5">{renderIcon()}</div>
        <div>
          <h4
            className={`${titleSizeClass} ${explicitWeight ? "" : "font-semibold"} tracking-tight text-foreground`}
            style={titleStyle}
          >
            {title}
          </h4>
          {description && (
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed" style={bodyStyle}>
              {description}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col p-4 rounded-none border border-border/40 bg-card/40 transition-colors ${
        style.textAlign === "center" ? "items-center text-center" : "items-start text-left"
      }`}
    >
      <div className="p-2.5 rounded-none bg-primary/10 mb-3">{renderIcon()}</div>
      <h4
        className={`${titleSizeClass} ${explicitWeight ? "" : "font-semibold"} tracking-tight text-foreground`}
        style={titleStyle}
      >
        {title}
      </h4>
      {description && (
        <p className="text-xs text-muted-foreground mt-1 leading-relaxed max-w-[40ch]" style={bodyStyle}>
          {description}
        </p>
      )}
    </div>
  );
}
