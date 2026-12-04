"use client";

import React from "react";
import type { PageElement } from "@calcart/stores/landing-page";
import { resolveFontFamily } from "@/lib/font-library";
import { pickResponsive, usePreviewDevice } from "../responsive";

interface HeadingElementProps {
  element: PageElement;
  isPreview?: boolean;
  isSelected?: boolean;
  onUpdateElement?: (element: PageElement) => void;
}

export function HeadingElement({
  element,
  isPreview = false,
  isSelected = false,
  onUpdateElement,
}: HeadingElementProps) {
  const previewDevice = usePreviewDevice();
  const content = (element.content || {}) as {
    text?: string;
    level?: "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
    eyebrow?: string;
  };
  const style = element.style || {};

  const Tag = content.level || "h2";
  const text = content.text || "Heading Text";

  const sizeClasses: Record<string, string> = pickResponsive(
    previewDevice,
    {
      xs: "text-xs",
      sm: "text-sm",
      base: "text-base",
      lg: "text-lg",
      xl: "text-xl",
      "2xl": "text-xl",
      "3xl": "text-2xl",
      "4xl": "text-3xl",
      "5xl": "text-3xl",
      "6xl": "text-4xl",
    },
    {
      xs: "text-xs",
      sm: "text-sm",
      base: "text-base",
      lg: "text-xl",
      xl: "text-2xl",
      "2xl": "text-3xl",
      "3xl": "text-4xl",
      "4xl": "text-5xl",
      "5xl": "text-5xl",
      "6xl": "text-6xl",
    },
    {
      xs: "text-xs",
      sm: "text-sm",
      base: "text-base",
      lg: "text-lg md:text-xl",
      xl: "text-xl md:text-2xl",
      "2xl": "text-2xl md:text-3xl",
      "3xl": "text-2xl sm:text-3xl md:text-4xl",
      "4xl": "text-3xl sm:text-4xl md:text-5xl",
      "5xl": "text-3xl sm:text-4xl md:text-6xl",
      "6xl": "text-4xl sm:text-5xl md:text-7xl",
    },
  );

  const weightClasses: Record<string, string> = {
    normal: "font-normal",
    medium: "font-medium",
    semibold: "font-semibold",
    bold: "font-bold",
    extrabold: "font-extrabold",
  };

  const alignClasses: Record<string, string> = {
    left: "text-left",
    center: "text-center",
    right: "text-right",
    justify: "text-justify",
  };

  const fontClasses: Record<string, string> = {
    sans: "font-sans",
    serif: "font-serif",
    mono: "",
    display: "font-sans tracking-tight",
  };

  const sizeClass = style.fontSize ? sizeClasses[style.fontSize] || sizeClasses["3xl"] : sizeClasses["3xl"];
  const weightClass = style.fontWeight ? weightClasses[style.fontWeight] || weightClasses["bold"] : weightClasses["bold"];
  const alignClass = style.textAlign ? alignClasses[style.textAlign] || alignClasses["left"] : alignClasses["left"];
  const fontClass = style.fontFamily ? fontClasses[style.fontFamily] || "" : "";

  const marginClass =
    style.textAlign === "center"
      ? "mx-auto"
      : style.textAlign === "right"
        ? "ml-auto"
        : "";

  // A font-relative width ("16ch") is a measure of the HEADING's own type. Applied to the
  // wrapper it resolved against the wrapper's body-size font, squeezing a display heading
  // into a few characters per line (one word per line on a phone).
  const fontRelativeWidth = /(ch|em|ex)$/.test(style.maxWidth?.trim() ?? "");

  const handleBlur = (e: React.FocusEvent<HTMLElement>) => {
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
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      (e.currentTarget as HTMLElement).blur();
    }
  };

  const clampedMaxWidth = style.maxWidth ? `min(100%, ${style.maxWidth})` : undefined;

  return (
    <div
      className={`w-full min-w-0 max-w-full ${alignClass} ${marginClass}`}
      style={{ maxWidth: fontRelativeWidth ? undefined : clampedMaxWidth }}
    >
      {content.eyebrow && (
        <span className="inline-block text-xs font-semibold tracking-wider uppercase text-primary mb-2 opacity-90">
          {content.eyebrow}
        </span>
      )}
      <Tag
        contentEditable={isPreview && isSelected}
        suppressContentEditableWarning={true}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className={`tracking-tight leading-tight break-words [overflow-wrap:break-word] ${sizeClass} ${weightClass} ${fontClass} ${fontRelativeWidth ? marginClass : ""} transition-colors duration-150 ${
          isPreview && isSelected ? "outline-none ring-1 ring-primary/40 rounded-xs px-1 cursor-text" : ""
        }`}
        style={{
          maxWidth: fontRelativeWidth ? clampedMaxWidth : undefined,
          color: style.color || "var(--landing-text, inherit)",
          fontFamily: style.fontFamily ? resolveFontFamily(style.fontFamily) : "var(--landing-font-heading, inherit)",
        }}
      >
        {text}
      </Tag>
    </div>
  );
}
