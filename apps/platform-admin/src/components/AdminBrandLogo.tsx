import React from "react";

export const ADMIN_BRAND_LOGO_SRC = "/brand/calcart-logo.png";

export type AdminBrandLogoSize = "sm" | "md" | "lg";

const SIZE_CLASSES: Record<AdminBrandLogoSize, string> = {
  sm: "h-8 w-8",
  md: "h-9 w-9",
  lg: "h-12 w-12",
};

export interface AdminBrandLogoProps {
  size?: AdminBrandLogoSize;
  showWordmark?: boolean;
  wordmark?: string;
  subtitle?: string;
  className?: string;
}

export function AdminBrandLogo({
  size = "md",
  showWordmark = true,
  wordmark = "CALCart",
  subtitle = "Control Center",
  className = "",
}: AdminBrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 overflow-hidden ${className}`.trim()}>
      <span
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1 ring-1 ring-white/20 shadow-lg shadow-blue-950/30 ${SIZE_CLASSES[size]}`.trim()}
      >
        <img
          src={ADMIN_BRAND_LOGO_SRC}
          alt={showWordmark ? "" : wordmark}
          aria-hidden={showWordmark ? true : undefined}
          loading="eager"
          decoding="async"
          className="h-full w-full object-contain select-none"
        />
      </span>
      {showWordmark && (
        <span className="flex flex-col min-w-0">
          <span className="text-sm font-semibold tracking-tight text-white truncate">
            {wordmark}
          </span>
          {subtitle ? (
            <span className="text-[10px] font-mono text-blue-400 uppercase tracking-widest truncate">
              {subtitle}
            </span>
          ) : null}
        </span>
      )}
    </span>
  );
}
