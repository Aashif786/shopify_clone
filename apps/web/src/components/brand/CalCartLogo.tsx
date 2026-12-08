import React from "react";
import { APP_BASE_PATH } from "@/lib/storefront-urls";

export const CALCART_LOGO_SRC = `${APP_BASE_PATH}/brand/calcart-logo.png`;

export type CalCartLogoSize = "xs" | "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<CalCartLogoSize, string> = {
  xs: "h-7 w-7",
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
  xl: "h-14 w-14",
};

export interface CalCartLogoProps {
  size?: CalCartLogoSize;
  showWordmark?: boolean;
  wordmark?: string;
  subtitle?: string;
  surface?: "badge" | "plain";
  className?: string;
  badgeClassName?: string;
  wordmarkWrapperClassName?: string;
  wordmarkClassName?: string;
  subtitleClassName?: string;
}

export function CalCartLogo({
  size = "md",
  showWordmark = true,
  wordmark = "CALCart",
  subtitle,
  surface = "badge",
  className = "",
  badgeClassName = "",
  wordmarkWrapperClassName = "",
  wordmarkClassName = "text-sm font-bold tracking-tight text-foreground leading-none",
  subtitleClassName = "text-[11px] font-medium text-muted-foreground mt-1 block",
}: CalCartLogoProps) {
  const surfaceClasses =
    surface === "badge"
      ? "bg-white p-1 ring-1 ring-black/10 dark:ring-white/15 shadow-2xs"
      : "";
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`.trim()}>
      <span
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg ${SIZE_CLASSES[size]} ${surfaceClasses} ${badgeClassName}`.trim()}
      >
        <img
          src={CALCART_LOGO_SRC}
          alt={showWordmark ? "" : wordmark}
          aria-hidden={showWordmark ? true : undefined}
          loading="eager"
          decoding="async"
          className="h-full w-full object-contain select-none"
        />
      </span>
      {showWordmark && (
        <span className={`flex flex-col min-w-0 ${wordmarkWrapperClassName}`.trim()}>
          <span className={wordmarkClassName}>{wordmark}</span>
          {subtitle ? <span className={subtitleClassName}>{subtitle}</span> : null}
        </span>
      )}
    </span>
  );
}

export const MerchantLogo = CalCartLogo;
