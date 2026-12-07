import {
  resolveEffectiveButtonConfig,
  type LandingPageTheme,
} from "@calcart/stores/landing-page";

export type ButtonShapeValue = "pill" | "rounded" | "sharp";
export type ButtonVariantValue = "solid" | "outline" | "soft" | "ghost";
export type ButtonHoverValue = "lift" | "glow" | "scale" | "none";

export interface LandingButtonPresentation {
  shape: ButtonShapeValue;
  variant: ButtonVariantValue;
  hoverEffect: ButtonHoverValue;
  inheritsThemeShape: boolean;
  inheritsThemeVariant: boolean;
  inheritsThemeHover: boolean;
  shapeClass: string;
  variantClass: string;
  hoverClass: string;
  className: string;
  dataAttributes: Record<string, string | undefined>;
}

const SHAPE_CLASSES: Record<ButtonShapeValue, string> = {
  sharp: "rounded-none",
  rounded: "rounded-[var(--landing-btn-radius,0.75rem)]",
  pill: "rounded-full",
};

const VARIANT_CLASSES: Record<ButtonVariantValue, string> = {
  solid: "bg-primary text-primary-foreground border border-transparent hover:opacity-95 shadow-xs",
  outline: "border-2 border-primary bg-transparent text-primary hover:bg-primary/10 shadow-xs",
  soft: "border border-primary/25 bg-primary/15 text-primary hover:bg-primary/25",
  ghost: "border border-transparent bg-transparent text-primary hover:bg-primary/10",
};

const HOVER_CLASSES: Record<ButtonHoverValue, string> = {
  lift: "hover:-translate-y-0.5 hover:shadow-md",
  glow: "hover:shadow-[0_0_24px_color-mix(in_srgb,var(--primary)_48%,transparent)]",
  scale: "hover:scale-[1.03]",
  none: "",
};

function isShapeValue(value: unknown): value is ButtonShapeValue {
  return value === "pill" || value === "rounded" || value === "sharp";
}

function isVariantValue(value: unknown): value is ButtonVariantValue {
  return value === "solid" || value === "outline" || value === "soft" || value === "ghost";
}

function isHoverValue(value: unknown): value is ButtonHoverValue {
  return value === "lift" || value === "glow" || value === "scale" || value === "none";
}

/**
 * Resolves coherent shape, variant, and hover styling for storefront CTA buttons,
 * inheriting global `Buttons & Motion` settings unless overridden on an individual element.
 */
export function resolveLandingButtonPresentation(options?: {
  theme?: LandingPageTheme | null;
  shape?: unknown;
  variant?: unknown;
  hoverEffect?: unknown;
}): LandingButtonPresentation {
  const effective = resolveEffectiveButtonConfig(options?.theme);

  const inheritsThemeShape = !isShapeValue(options?.shape);
  const inheritsThemeVariant = !isVariantValue(options?.variant);
  const inheritsThemeHover = !isHoverValue(options?.hoverEffect);

  const shape: ButtonShapeValue = inheritsThemeShape ? effective.shape : (options?.shape as ButtonShapeValue);
  const variant: ButtonVariantValue = inheritsThemeVariant
    ? effective.variant
    : (options?.variant as ButtonVariantValue);
  const hoverEffect: ButtonHoverValue = inheritsThemeHover
    ? effective.hoverEffect
    : (options?.hoverEffect as ButtonHoverValue);

  const shapeClass = SHAPE_CLASSES[shape];
  const variantClass = VARIANT_CLASSES[variant];
  const hoverClass = HOVER_CLASSES[hoverEffect];

  return {
    shape,
    variant,
    hoverEffect,
    inheritsThemeShape,
    inheritsThemeVariant,
    inheritsThemeHover,
    shapeClass,
    variantClass,
    hoverClass,
    className: `landing-theme-btn transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-200 ease-out active:scale-[0.98] ${shapeClass} ${variantClass} ${hoverClass}`.trim(),
    dataAttributes: {
      "data-btn-shape": shape,
      "data-btn-variant": variant,
      "data-btn-hover": hoverEffect,
      "data-btn-inherit-shape": inheritsThemeShape ? "true" : undefined,
      "data-btn-inherit-variant": inheritsThemeVariant ? "true" : undefined,
      "data-btn-inherit-hover": inheritsThemeHover ? "true" : undefined,
    },
  };
}
