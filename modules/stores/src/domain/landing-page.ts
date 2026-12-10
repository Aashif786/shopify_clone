export type SectionType =
  | "hero"
  | "featured_products"
  | "product_carousel"
  | "collection_showcase"
  | "promotional_banner"
  | "editorial"
  | "asymmetric_showcase"
  | "brand_story"
  | "testimonials"
  | "newsletter"
  | "spacer_divider"
  | "custom_container";

import {
  type GradientConfig,
  type GradientStop,
  type GradientType,
  type GradientRadialShape,
  serializeGradientConfig,
  parseCssGradientToConfig,
  resolveBackgroundGradientCss,
  sanitizeCssGradientString,
  isSafeCssColor,
} from "@calcart/validation/gradient";
import { getDesignTheme, normalizeDesignThemeId, type DesignThemeId } from "./design-themes.js";
export * from "./design-themes.js";
export {
  type GradientConfig,
  type GradientStop,
  type GradientType,
  type GradientRadialShape,
  serializeGradientConfig,
  parseCssGradientToConfig,
  resolveBackgroundGradientCss,
  sanitizeCssGradientString,
  isSafeCssColor,
};

export type ColorPresetId =
  | "modern-minimalist"
  | "bold-vibrant"
  | "editorial-luxury"
  | "high-tech"
  | "monochromatic"
  | "funky-pop"
  | "neo-modern";

export type LandingPageThemeMode = "light" | "dark" | "default" | "disabled";

export const THEME_MODES: {
  id: LandingPageThemeMode;
  label: string;
  subtitle: string;
  description: string;
}[] = [
  {
    id: "default",
    label: "Default Theme",
    subtitle: "Storefront Inherited",
    description: "Inherits the storefront's native color system. Automatically tracks light and dark mode toggles without forcing styles.",
  },
  {
    id: "light",
    label: "Light Mode",
    subtitle: "Forced Light Appearance",
    description: "Forces pure light backgrounds, high-contrast dark typography, and subtle slate card borders across viewports.",
  },
  {
    id: "dark",
    label: "Dark Mode",
    subtitle: "Forced Dark Appearance",
    description: "Forces sleek dark titanium backgrounds, bright luminous accents, and elevated dark cards.",
  },
  {
    id: "disabled",
    label: "Disabled",
    subtitle: "Natural Storefront Behavior",
    description: "Completely deactivates forced theme variable styling and lets the storefront operate unimpeded.",
  },
];

export const LIGHT_THEME_COLORS: ColorTokens = {
  background: "#ffffff",
  surface: "#f8fafc",
  text: "#0f172a",
  mutedText: "#64748b",
  primary: "#0f172a",
  secondary: "#3b82f6",
  border: "rgba(15, 23, 42, 0.1)",
  buttonText: "#ffffff",
};

export const DARK_THEME_COLORS: ColorTokens = {
  background: "#090b0e",
  surface: "#11141a",
  text: "#f9fafb",
  mutedText: "#94a3b8",
  primary: "#3b82f6",
  secondary: "#60a5fa",
  border: "rgba(255, 255, 255, 0.08)",
  buttonText: "#ffffff",
};

export const DEFAULT_THEME_COLORS: ColorTokens = {
  background: "var(--color-background, #fafafa)",
  surface: "var(--color-bg-surface, #ffffff)",
  text: "var(--color-foreground, #0f172a)",
  mutedText: "var(--color-muted-foreground, #64748b)",
  primary: "var(--color-primary, #0f172a)",
  secondary: "var(--color-cobalt-500, #3b82f6)",
  border: "var(--color-border, rgba(15, 23, 42, 0.08))",
  buttonText: "var(--color-primary-contrast, #ffffff)",
};

export interface ColorTokens {
  background: string;
  surface: string;
  text: string;
  mutedText: string;
  primary: string;
  secondary: string;
  border: string;
  buttonText: string;
  surfaceSecondary?: string;
  cardBackground?: string;
  cardForeground?: string;
  muted?: string;
  accent?: string;
  accentForeground?: string;
  link?: string;
}

export const FONT_WEIGHT_VALUES = [
  "thin",
  "extralight",
  "light",
  "normal",
  "medium",
  "semibold",
  "bold",
  "extrabold",
  "black",
] as const;

export type FontWeightToken = (typeof FONT_WEIGHT_VALUES)[number];

export const FONT_WEIGHT_NUMERIC_MAP: Record<FontWeightToken, number> = {
  thin: 100,
  extralight: 200,
  light: 300,
  normal: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
  extrabold: 800,
  black: 900,
};

export const NUMERIC_TO_FONT_WEIGHT_TOKEN: Record<number, FontWeightToken> = {
  100: "thin",
  200: "extralight",
  300: "light",
  400: "normal",
  500: "medium",
  600: "semibold",
  700: "bold",
  800: "extrabold",
  900: "black",
};

export const FONT_WEIGHT_LABELS: Record<FontWeightToken, string> = {
  thin: "Thin",
  extralight: "Extra Light",
  light: "Light",
  normal: "Normal",
  medium: "Medium",
  semibold: "Semibold",
  bold: "Bold",
  extrabold: "Extra Bold",
  black: "Black",
};

export interface BackgroundConfig {
  type: "color" | "image" | "gradient";
  color?: string;
  gradient?: string;
  gradientConfig?: GradientConfig;
  imageUrl?: string;
  opacity?: number; // 0 to 100
  size?: "cover" | "contain" | "auto";
  position?: "center" | "top" | "bottom" | "left" | "right";
  repeat?: "no-repeat" | "repeat";
  overlayColor?: string;
  overlayOpacity?: number; // 0 to 100
  blur?: number; // 0 to 20 px
}

export interface TypographyTokens {
  headingFont: string;
  bodyFont: string;
  scale: "sm" | "md" | "lg";
  headingWeight?: FontWeightToken;
  bodyWeight?: FontWeightToken;
  /** Distinguishes explicit merchant heading weight customization from untouched starter defaults. */
  headingWeightSource?: "theme" | "custom";
  headingColor?: string;
  bodyColor?: string;
  customFonts?: string[];
}

export interface ButtonTokens {
  shape?: "pill" | "rounded" | "sharp";
  variant?: "solid" | "outline" | "soft";
  hoverEffect?: "lift" | "glow" | "scale" | "none";
  /** Distinguishes explicit merchant button customizations from untouched starter defaults. */
  shapeSource?: "theme" | "custom";
  variantSource?: "theme" | "custom";
  hoverEffectSource?: "theme" | "custom";
}

export interface AnimationTokens {
  enabled: boolean;
  intensity: "subtle" | "medium" | "expressive";
}

export interface ThemeLayoutTokens {
  maxWidth?: "standard" | "narrow" | "wide" | "fullwidth" | "custom" | string;
  customMaxWidth?: string; // e.g. "1440px", "1600px", "100%"
  contentGutter?: "compact" | "normal" | "spacious";
  sectionSpacing?: "compact" | "normal" | "spacious";
  borderRadius?: "none" | "sm" | "md" | "lg" | "xl" | "full";
}

export interface LandingPageTheme {
  /**
   * Complete design-system theme (type, shape, surfaces, buttons, layout variants).
   * Independent of `presetId` (colour palette) and of appearance. Missing = the
   * original "rustic-heritage" look, so existing stores are unchanged.
   */
  designTheme?: DesignThemeId;
  /**
   * When true the storefront shows a light/dark toggle and remembers the visitor's
   * choice. When false/absent no toggle is shown and `mode` alone decides appearance.
   */
  appearanceToggle?: boolean;
  presetId: ColorPresetId;
  /** The merchant's default appearance: "light" | "dark" ("default" and "disabled" are legacy values). */
  mode?: LandingPageThemeMode;
  colors: ColorTokens;
  typography: TypographyTokens;
  animations: AnimationTokens;
  background?: BackgroundConfig;
  buttons?: ButtonTokens;
  layout?: ThemeLayoutTokens;
}

/**
 * Entrance presets shared by sections and elements. `slide` is kept as an alias of
 * `slide-left` so every saved landing page keeps rendering exactly as before.
 * Labels, grouping and the motion itself live in the web app's landing-page motion module.
 */
export type SharedEntrancePreset =
  | "fade-up"
  | "fade-down"
  | "fade-left"
  | "fade-right"
  | "fade-in"
  | "slide"
  | "slide-left"
  | "slide-right"
  | "slide-top"
  | "slide-bottom"
  | "scale-in"
  | "zoom-in"
  | "zoom-out"
  | "pop-in"
  | "pop-out"
  | "spring-pop"
  | "flip-up"
  | "flip-down"
  | "flip-left"
  | "flip-right"
  | "rotate-in"
  | "rotate-in-cw"
  | "rotate-in-ccw"
  | "swing"
  | "bounce"
  | "elastic"
  | "float"
  | "blur-in"
  | "rise-blur"
  | "blur-slide-up"
  | "wipe-up"
  | "wipe-down"
  | "wipe-left"
  | "wipe-right"
  | "typewriter"
  | (string & {});

export interface SectionAnimationConfig {
  preset: "none" | "stagger" | SharedEntrancePreset;
  intensity?: "subtle" | "medium" | "expressive";
  duration?: number;
  delay?: number;
}

export interface SectionStyleConfig {
  background?: BackgroundConfig;
  paddingTop?: "none" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  paddingBottom?: "none" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  alignment?: "left" | "center" | "right";
  borderRadius?: "none" | "sm" | "md" | "lg" | "xl" | "2xl" | "full";
  boxShadow?: "none" | "sm" | "md" | "lg" | "xl" | "glow";
  hideOnMobile?: boolean;
  hideOnTablet?: boolean;
  hideOnDesktop?: boolean;
}

export interface CarouselSlide {
  id: string;
  type?: "product" | "custom_image";
  productId?: string;
  imageUrl?: string;
  title?: string;
  subtitle?: string;
  badge?: string;
  ctaText?: string;
  ctaLink?: string;
  alt?: string;
}

// ==========================================
// UNIVERSAL ELEMENT SYSTEM
// ==========================================

export type ElementType =
  // Content Elements
  | "heading"
  | "paragraph"
  | "button"
  | "image"
  | "video"
  | "badge"
  | "divider"
  | "spacer"
  | "icon"
  | "testimonial"
  // Commerce Elements
  | "product_card"
  | "product_grid"
  | "product_collection"
  | "featured_product"
  | "product_carousel"
  | "collection_banner"
  | "collection_grid"
  | "category_links"
  | "promo_code"
  | "newsletter_form"
  // Layout Elements
  | "container"
  | "row"
  | "column"
  | "columns"
  | "grid"
  | "stack";

export type ElementCategory = "content" | "commerce" | "layout" | "media";

export interface ResponsiveVisibilityConfig {
  hideOnMobile?: boolean;
  hideOnTablet?: boolean;
  hideOnDesktop?: boolean;
}

export interface ElementStyleConfig {
  // Typography
  fontSize?: "xs" | "sm" | "base" | "lg" | "xl" | "2xl" | "3xl" | "4xl" | "5xl" | "6xl";
  fontWeight?: FontWeightToken;
  fontFamily?: string;
  color?: string;
  textAlign?: "left" | "center" | "right" | "justify";
  lineHeight?: "tight" | "normal" | "relaxed" | "loose";
  letterSpacing?: "tighter" | "tight" | "normal" | "wide" | "wider";
  maxWidth?: string; // e.g. "45ch", "600px", "100%"
  minWidth?: string;
  minHeight?: string;
  maxHeight?: string;

  // Sizing & Spacing
  width?: "auto" | "full" | "half" | "third" | "two_thirds" | "custom";
  customWidth?: string;
  marginTop?: "none" | "xs" | "sm" | "md" | "lg" | "xl";
  marginBottom?: "none" | "xs" | "sm" | "md" | "lg" | "xl";
  paddingTop?: "none" | "xs" | "sm" | "md" | "lg";
  paddingBottom?: "none" | "xs" | "sm" | "md" | "lg";
  paddingLeft?: "none" | "xs" | "sm" | "md" | "lg";
  paddingRight?: "none" | "xs" | "sm" | "md" | "lg";

  // Appearance
  backgroundColor?: string;
  background?: BackgroundConfig;
  borderRadius?: "none" | "sm" | "md" | "lg" | "xl" | "2xl" | "full";
  borderWidth?: "none" | "thin" | "medium";
  borderColor?: string;
  boxShadow?: "none" | "sm" | "md" | "lg" | "glow";
  opacity?: number; // 0 to 100

  // Flex/Grid Placement
  columnSpan?: number; // 1 to 12
  alignSelf?: "auto" | "start" | "center" | "end";
}

export interface ElementAnimationConfig {
  preset: "none" | SharedEntrancePreset;
  delay?: number; // seconds
  duration?: number;
}

export interface PageElement<TContent = Record<string, unknown>> {
  id: string;
  type: ElementType;
  label?: string;
  isVisible: boolean;
  content: TContent;
  style?: ElementStyleConfig;
  responsive?: ResponsiveVisibilityConfig;
  animation?: ElementAnimationConfig;
  children?: PageElement[];
}

export interface SectionLayoutConfig {
  mode: "auto" | "stack" | "row" | "columns-2" | "columns-3" | "grid";
  containerWidth?: "standard" | "narrow" | "wide" | "fullwidth";
  horizontalAlignment?: "left" | "center" | "right" | "space-between";
  verticalAlignment?: "top" | "center" | "bottom" | "stretch";
  gap?: "none" | "xs" | "sm" | "md" | "lg" | "xl";
  stackOnMobile?: boolean;
  reverseOnMobile?: boolean;
  columnsRatio?: "50_50" | "60_40" | "40_60" | "70_30" | "30_70" | "33_33_33";
  gridColumns?: number; // 1, 2, 3, 4
}

export interface LandingPageSection<TConfig = Record<string, unknown>> {
  id: string;
  type: SectionType;
  title: string;
  isVisible: boolean;
  animation?: SectionAnimationConfig;
  styles?: SectionStyleConfig;
  layout?: SectionLayoutConfig;
  elements?: PageElement[];
  config: TConfig;
}

export interface StorefrontLandingPageConfig {
  version: number;
  theme: LandingPageTheme;
  sections: LandingPageSection[];
}

export interface StorefrontLandingPageRecord {
  id: string;
  storeId: string;
  draftConfig: StorefrontLandingPageConfig;
  publishedConfig: StorefrontLandingPageConfig | null;
  version: number;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StorefrontLandingPageDTO {
  id: string;
  storeId: string;
  draftConfig: StorefrontLandingPageConfig;
  publishedConfig: StorefrontLandingPageConfig | null;
  version: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaletteThemeDefinition {
  name: string;
  description: string;
  light: ColorTokens;
  dark: ColorTokens;
  colors: ColorTokens;
}

export const COLOR_PRESETS: Record<ColorPresetId, PaletteThemeDefinition> = {
  "modern-minimalist": {
    name: "Modern Minimalist",
    description: "Restrained neutrals, generous whitespace, clean typography",
    light: {
      background: "#ffffff",
      surface: "#f8fafc",
      surfaceSecondary: "#f1f5f9",
      text: "#0f172a",
      mutedText: "#64748b",
      primary: "#0f172a",
      secondary: "#2563eb",
      border: "rgba(15, 23, 42, 0.08)",
      buttonText: "#ffffff",
      cardBackground: "#ffffff",
      cardForeground: "#0f172a",
      muted: "#f1f5f9",
      accent: "#2563eb",
      accentForeground: "#ffffff",
      link: "#2563eb",
    },
    dark: {
      background: "#0d0e12",
      surface: "#16181f",
      surfaceSecondary: "#1f222b",
      text: "#f3f4f6",
      mutedText: "#9ca3af",
      primary: "#fafafa",
      secondary: "#3b82f6",
      border: "#27272a",
      buttonText: "#09090b",
      cardBackground: "#16181f",
      cardForeground: "#f3f4f6",
      muted: "#1f222b",
      accent: "#3b82f6",
      accentForeground: "#ffffff",
      link: "#60a5fa",
    },
    colors: {
      background: "#0d0e12",
      surface: "#16181f",
      text: "#f3f4f6",
      mutedText: "#9ca3af",
      primary: "#fafafa",
      secondary: "#3b82f6",
      border: "#27272a",
      buttonText: "#09090b",
    },
  },
  "bold-vibrant": {
    name: "Bold & Vibrant",
    description: "Vivid accents, high contrast, energetic highlights",
    light: {
      background: "#fafaff",
      surface: "#ffffff",
      surfaceSecondary: "#f1f2fe",
      text: "#0c0d1e",
      mutedText: "#5c6380",
      primary: "#e11d48",
      secondary: "#4f46e5",
      border: "rgba(99, 102, 241, 0.16)",
      buttonText: "#ffffff",
      cardBackground: "#ffffff",
      cardForeground: "#0c0d1e",
      muted: "#f1f2fe",
      accent: "#e11d48",
      accentForeground: "#ffffff",
      link: "#4f46e5",
    },
    dark: {
      background: "#0c0d14",
      surface: "#141724",
      surfaceSecondary: "#1c2033",
      text: "#f8fafc",
      mutedText: "#94a3b8",
      primary: "#ff3366",
      secondary: "#6366f1",
      border: "#282e4a",
      buttonText: "#ffffff",
      cardBackground: "#141724",
      cardForeground: "#f8fafc",
      muted: "#1c2033",
      accent: "#ff3366",
      accentForeground: "#ffffff",
      link: "#818cf8",
    },
    colors: {
      background: "#0c0d14",
      surface: "#141724",
      text: "#f8fafc",
      mutedText: "#94a3b8",
      primary: "#ff3366",
      secondary: "#6366f1",
      border: "#282e4a",
      buttonText: "#ffffff",
    },
  },
  "editorial-luxury": {
    name: "Editorial Luxury",
    description: "Warm sophisticated neutrals, champagne gold accents, serif elegance",
    light: {
      background: "#fbf9f5",
      surface: "#ffffff",
      surfaceSecondary: "#f4efe6",
      text: "#1c1917",
      mutedText: "#78716c",
      primary: "#926f27",
      secondary: "#78350f",
      border: "rgba(120, 53, 15, 0.14)",
      buttonText: "#ffffff",
      cardBackground: "#ffffff",
      cardForeground: "#1c1917",
      muted: "#f4efe6",
      accent: "#926f27",
      accentForeground: "#ffffff",
      link: "#926f27",
    },
    dark: {
      background: "#0f0e0c",
      surface: "#1a1815",
      surfaceSecondary: "#26231e",
      text: "#f5f3ee",
      mutedText: "#a8a29e",
      primary: "#d4af37",
      secondary: "#b45309",
      border: "#292524",
      buttonText: "#0c0a09",
      cardBackground: "#1a1815",
      cardForeground: "#f5f3ee",
      muted: "#26231e",
      accent: "#d4af37",
      accentForeground: "#0c0a09",
      link: "#eab308",
    },
    colors: {
      background: "#0f0e0c",
      surface: "#1a1815",
      text: "#f5f3ee",
      mutedText: "#a8a29e",
      primary: "#d4af37",
      secondary: "#b45309",
      border: "#292524",
      buttonText: "#0c0a09",
    },
  },
  "high-tech": {
    name: "High-Tech Premium",
    description: "Deep space navy, luminous cyber cyan, crisp technical borders",
    light: {
      background: "#f5f8fc",
      surface: "#ffffff",
      surfaceSecondary: "#e8f1fa",
      text: "#0a1128",
      mutedText: "#475569",
      primary: "#0284c7",
      secondary: "#2563eb",
      border: "rgba(2, 132, 199, 0.16)",
      buttonText: "#ffffff",
      cardBackground: "#ffffff",
      cardForeground: "#0a1128",
      muted: "#e8f1fa",
      accent: "#0284c7",
      accentForeground: "#ffffff",
      link: "#0284c7",
    },
    dark: {
      background: "#090d16",
      surface: "#0f1626",
      surfaceSecondary: "#162138",
      text: "#f1f5f9",
      mutedText: "#64748b",
      primary: "#00f0ff",
      secondary: "#3b82f6",
      border: "#1e293b",
      buttonText: "#090d16",
      cardBackground: "#0f1626",
      cardForeground: "#f1f5f9",
      muted: "#162138",
      accent: "#00f0ff",
      accentForeground: "#090d16",
      link: "#38bdf8",
    },
    colors: {
      background: "#090d16",
      surface: "#0f1626",
      text: "#f1f5f9",
      mutedText: "#64748b",
      primary: "#00f0ff",
      secondary: "#3b82f6",
      border: "#1e293b",
      buttonText: "#090d16",
    },
  },
  monochromatic: {
    name: "Contemporary Monochromatic",
    description: "Balanced single-hue tonal palette, high clarity, architectural feel",
    light: {
      background: "#f9fafb",
      surface: "#ffffff",
      surfaceSecondary: "#f3f4f6",
      text: "#111827",
      mutedText: "#6b7280",
      primary: "#111827",
      secondary: "#4b5563",
      border: "rgba(17, 24, 39, 0.1)",
      buttonText: "#ffffff",
      cardBackground: "#ffffff",
      cardForeground: "#111827",
      muted: "#f3f4f6",
      accent: "#111827",
      accentForeground: "#ffffff",
      link: "#111827",
    },
    dark: {
      background: "#121212",
      surface: "#1c1c1c",
      surfaceSecondary: "#262626",
      text: "#eeeeee",
      mutedText: "#888888",
      primary: "#ffffff",
      secondary: "#666666",
      border: "#2e2e2e",
      buttonText: "#121212",
      cardBackground: "#1c1c1c",
      cardForeground: "#eeeeee",
      muted: "#262626",
      accent: "#ffffff",
      accentForeground: "#121212",
      link: "#d1d5db",
    },
    colors: {
      background: "#121212",
      surface: "#1c1c1c",
      text: "#eeeeee",
      mutedText: "#888888",
      primary: "#ffffff",
      secondary: "#666666",
      border: "#2e2e2e",
      buttonText: "#121212",
    },
  },
  "funky-pop": {
    name: "Funky Pop",
    description: "Butter-cream canvas, hot pink, electric grape and mint, chunky grape outlines",
    light: {
      background: "#fff6d6",
      surface: "#ffffff",
      surfaceSecondary: "#ffe9a8",
      text: "#1d0b3a",
      mutedText: "#5b4b78",
      primary: "#ff3d9a",
      secondary: "#7c3aed",
      border: "#1d0b3a",
      buttonText: "#1d0b3a",
      cardBackground: "#ffffff",
      cardForeground: "#1d0b3a",
      muted: "#ffe9a8",
      accent: "#00c2a8",
      accentForeground: "#1d0b3a",
      link: "#6d28d9",
    },
    dark: {
      background: "#14082b",
      surface: "#1f0f3d",
      surfaceSecondary: "#2b1655",
      text: "#fff4d6",
      mutedText: "#c4b5e8",
      primary: "#ff5cad",
      secondary: "#a78bfa",
      border: "#e9d8ff",
      buttonText: "#14082b",
      cardBackground: "#1f0f3d",
      cardForeground: "#fff4d6",
      muted: "#2b1655",
      accent: "#2de2c4",
      accentForeground: "#14082b",
      link: "#c4b5fd",
    },
    colors: {
      background: "#14082b",
      surface: "#1f0f3d",
      text: "#fff4d6",
      mutedText: "#c4b5e8",
      primary: "#ff5cad",
      secondary: "#a78bfa",
      border: "#e9d8ff",
      buttonText: "#14082b",
    },
  },
  "neo-modern": {
    name: "Neo Modern",
    description: "Cool near-white canvas, electric indigo to teal gradients, soft glass surfaces",
    light: {
      background: "#f4f6ff",
      surface: "#ffffff",
      surfaceSecondary: "#e9edff",
      text: "#0b1020",
      mutedText: "#55607d",
      primary: "#5b4bff",
      secondary: "#0e7490",
      border: "rgba(91, 75, 255, 0.16)",
      buttonText: "#ffffff",
      cardBackground: "#ffffff",
      cardForeground: "#0b1020",
      muted: "#eceffd",
      accent: "#007f73",
      accentForeground: "#ffffff",
      link: "#4a3be0",
    },
    dark: {
      background: "#080a14",
      surface: "#111426",
      surfaceSecondary: "#1a1e38",
      text: "#eef0ff",
      mutedText: "#98a2c7",
      primary: "#8b7dff",
      secondary: "#2dd4bf",
      border: "#232848",
      buttonText: "#080a14",
      cardBackground: "#111426",
      cardForeground: "#eef0ff",
      muted: "#1a1e38",
      accent: "#2dd4bf",
      accentForeground: "#080a14",
      link: "#a5b4fc",
    },
    colors: {
      background: "#080a14",
      surface: "#111426",
      text: "#eef0ff",
      mutedText: "#98a2c7",
      primary: "#8b7dff",
      secondary: "#2dd4bf",
      border: "#232848",
      buttonText: "#080a14",
    },
  },
};

export function isDarkHex(color: string): boolean {
  if (!color || typeof color !== "string") return false;
  const clean = color.trim();
  if (clean.startsWith("#")) {
    const hex = clean.replace("#", "");
    if (hex.length === 3) {
      const r = parseInt(hex[0]! + hex[0]!, 16);
      const g = parseInt(hex[1]! + hex[1]!, 16);
      const b = parseInt(hex[2]! + hex[2]!, 16);
      return (r * 299 + g * 587 + b * 114) / 1000 < 128;
    }
    if (hex.length === 6) {
      const r = parseInt(hex.substring(0, 2), 16);
      const g = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);
      return (r * 299 + g * 587 + b * 114) / 1000 < 128;
    }
  }
  return false;
}

export function isLightHex(color: string): boolean {
  if (!color || typeof color !== "string") return false;
  return !isDarkHex(color);
}

export function getPaletteColors(
  presetId: ColorPresetId,
  mode: LandingPageThemeMode = "default",
): ColorTokens {
  const preset = COLOR_PRESETS[presetId] || COLOR_PRESETS["modern-minimalist"];
  if (mode === "light") {
    return { ...preset.light };
  }
  if (mode === "dark") {
    return { ...preset.dark };
  }
  if (mode === "default") {
    return {
      ...DEFAULT_THEME_COLORS,
      primary: preset.colors.primary,
      secondary: preset.colors.secondary,
      buttonText: preset.colors.buttonText,
    };
  }
  return { ...preset.colors };
}

export interface SemanticThemeTokens {
  storeBackground: string;
  storeForeground: string;
  storeSurface: string;
  storeSurfaceSecondary: string;
  storeCardBackground: string;
  storeCardForeground: string;
  storeMuted: string;
  storeMutedForeground: string;
  storeBorder: string;
  storePrimary: string;
  storePrimaryForeground: string;
  storeSecondary: string;
  storeAccent: string;
  storeAccentForeground: string;
  storeLink: string;
  storeButtonBackground: string;
  storeButtonForeground: string;
  cssVars: Record<string, string>;
  modeClass: "light" | "dark" | "";
}

export const HEADING_WEIGHT_MAP: Record<string, string> = {
  thin: "100",
  extralight: "200",
  light: "300",
  normal: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
  extrabold: "800",
  black: "900",
};

export const BODY_WEIGHT_MAP: Record<string, string> = {
  ...HEADING_WEIGHT_MAP,
};

export function resolveFontWeightCss(
  weight: string | number | undefined,
  fallback = "400",
): string {
  if (typeof weight === "number" && Number.isFinite(weight)) {
    const rounded = Math.round(weight);
    return rounded >= 100 && rounded <= 900 ? String(rounded) : fallback;
  }
  if (typeof weight === "string") {
    const trimmed = weight.trim().toLowerCase();
    if (trimmed in HEADING_WEIGHT_MAP) {
      return HEADING_WEIGHT_MAP[trimmed] || fallback;
    }
    if (/^[1-9]00$/.test(trimmed)) {
      return trimmed;
    }
  }
  return fallback;
}

export function hasExplicitHeadingWeightOverride(theme?: LandingPageTheme): boolean {
  const typ = theme?.typography;
  if (!typ) return false;
  if (typ.headingWeightSource === "custom") return true;
  if (typ.headingWeightSource === "theme") return false;
  return Boolean(typ.headingWeight && typ.headingWeight !== "bold");
}

export function hasExplicitButtonShapeOverride(theme?: LandingPageTheme | null): boolean {
  const btns = theme?.buttons;
  if (!btns) return false;
  if (btns.shapeSource === "custom") return true;
  if (btns.shapeSource === "theme") return false;
  return Boolean(btns.shape && btns.shape !== "rounded");
}

export function hasExplicitButtonVariantOverride(theme?: LandingPageTheme | null): boolean {
  const btns = theme?.buttons;
  if (!btns) return false;
  if (btns.variantSource === "custom") return true;
  if (btns.variantSource === "theme") return false;
  return Boolean(btns.variant && btns.variant !== "solid");
}

export function hasExplicitButtonHoverOverride(theme?: LandingPageTheme | null): boolean {
  const btns = theme?.buttons;
  if (!btns) return false;
  if (btns.hoverEffectSource === "custom") return true;
  if (btns.hoverEffectSource === "theme") return false;
  return Boolean(btns.hoverEffect && btns.hoverEffect !== "lift");
}

export function resolveEffectiveButtonConfig(theme?: LandingPageTheme | null): {
  shape: "pill" | "rounded" | "sharp";
  variant: "solid" | "outline" | "soft";
  hoverEffect: "lift" | "glow" | "scale" | "none";
  customShape: boolean;
  customVariant: boolean;
  customHover: boolean;
} {
  const designThemeDef = getDesignTheme(theme?.designTheme);
  const isCustomDesign = designThemeDef.id !== "rustic-heritage";
  const customShape = hasExplicitButtonShapeOverride(theme);
  const customVariant = hasExplicitButtonVariantOverride(theme);
  const customHover = hasExplicitButtonHoverOverride(theme);

  let shape: "pill" | "rounded" | "sharp" = theme?.buttons?.shape || "rounded";
  if (!customShape && isCustomDesign) {
    const dsRadius = designThemeDef.tokens["--ds-radius-btn"];
    shape = dsRadius === "0" || dsRadius === "0px" ? "sharp" : dsRadius === "999px" ? "pill" : "rounded";
  }

  let variant: "solid" | "outline" | "soft" = theme?.buttons?.variant || "solid";
  if (!customVariant && isCustomDesign) {
    variant = designThemeDef.tokens["--ds-btn-primary-bg"] === "transparent" ? "outline" : "solid";
  }

  const hoverEffect: "lift" | "glow" | "scale" | "none" = theme?.buttons?.hoverEffect || "lift";

  return {
    shape,
    variant,
    hoverEffect,
    customShape,
    customVariant,
    customHover,
  };
}

export function normalizeBackgroundConfig(
  bg?: BackgroundConfig,
): BackgroundConfig | undefined {
  if (!bg || typeof bg !== "object") return bg;
  if (bg.type !== "gradient") return bg;

  if (
    bg.gradientConfig &&
    Array.isArray(bg.gradientConfig.stops) &&
    bg.gradientConfig.stops.length >= 2
  ) {
    const compiled = serializeGradientConfig(bg.gradientConfig);
    return {
      ...bg,
      gradient: compiled,
      gradientConfig: { ...bg.gradientConfig, css: compiled },
    };
  }

  if (bg.gradient) {
    const parsed = parseCssGradientToConfig(bg.gradient);
    if (parsed) {
      return {
        ...bg,
        gradientConfig: parsed,
      };
    }
  }

  return bg;
}

const BTN_RADIUS_MAP: Record<string, string> = {
  sharp: "0px",
  rounded: "12px",
  pill: "9999px",
};

/**
 * Resolves a unified set of semantic design tokens from the landing-page theme configuration.
 * Adheres to precedence:
 * 1. Explicit merchant overrides (theme.colors / custom background)
 * 2. Curated palette semantic tokens (adapted for active mode)
 * 3. Theme mode defaults
 * 4. Safe fallback values
 */
export function resolveThemeSemanticTokens(theme?: LandingPageTheme): SemanticThemeTokens {
  const mode: LandingPageThemeMode = theme?.mode || "default";
  const presetId: ColorPresetId =
    theme?.presetId && theme.presetId in COLOR_PRESETS
      ? theme.presetId
      : "modern-minimalist";
  const preset = COLOR_PRESETS[presetId] || COLOR_PRESETS["modern-minimalist"];

  if (mode === "disabled") {
    return {
      storeBackground: "transparent",
      storeForeground: "inherit",
      storeSurface: "transparent",
      storeSurfaceSecondary: "transparent",
      storeCardBackground: "transparent",
      storeCardForeground: "inherit",
      storeMuted: "transparent",
      storeMutedForeground: "inherit",
      storeBorder: "transparent",
      storePrimary: "inherit",
      storePrimaryForeground: "inherit",
      storeSecondary: "inherit",
      storeAccent: "inherit",
      storeAccentForeground: "inherit",
      storeLink: "inherit",
      storeButtonBackground: "inherit",
      storeButtonForeground: "inherit",
      cssVars: {},
      modeClass: "",
    };
  }

  const customColors = theme?.colors;
  const isLight = mode === "light";
  const isDark = mode === "dark";

  let storeBackground: string;
  let storeForeground: string;
  let storeSurface: string;
  let storeSurfaceSecondary: string;
  let storeCardBackground: string;
  let storeCardForeground: string;
  let storeMuted: string;
  let storeMutedForeground: string;
  let storeBorder: string;
  let storePrimary: string;
  let storePrimaryForeground: string;
  let storeSecondary: string;
  let storeAccent: string;
  let storeAccentForeground: string;
  let storeLink: string;
  let storeButtonBackground: string;
  let storeButtonForeground: string;

  if (isLight) {
    const lightDef = preset.light;
    // Check if merchant set a custom background that is light; otherwise use palette light background
    const bgCandidate = customColors?.background;
    storeBackground =
      bgCandidate && !isDarkHex(bgCandidate) && !bgCandidate.startsWith("var(")
        ? bgCandidate
        : lightDef.background;

    const surfaceCandidate = customColors?.surface;
    storeSurface =
      surfaceCandidate && !isDarkHex(surfaceCandidate) && !surfaceCandidate.startsWith("var(")
        ? surfaceCandidate
        : lightDef.surface;

    storeSurfaceSecondary = lightDef.surfaceSecondary || "#f1f5f9";
    storeCardBackground = storeSurface;

    const textCandidate = theme?.typography?.headingColor || customColors?.text;
    storeForeground =
      textCandidate && (isDarkHex(textCandidate) || textCandidate.startsWith("var("))
        ? textCandidate
        : lightDef.text;
    storeCardForeground = storeForeground;

    const mutedCandidate = customColors?.mutedText;
    storeMutedForeground =
      mutedCandidate && isDarkHex(mutedCandidate)
        ? mutedCandidate
        : lightDef.mutedText;
    storeMuted = lightDef.muted || storeSurfaceSecondary;

    const borderCandidate = customColors?.border;
    storeBorder =
      borderCandidate && !borderCandidate.startsWith("#2") && !borderCandidate.startsWith("#1")
        ? borderCandidate
        : lightDef.border;

    storePrimary = customColors?.primary || lightDef.primary;
    storePrimaryForeground = customColors?.buttonText || lightDef.buttonText;
    storeSecondary = customColors?.secondary || lightDef.secondary;
    storeAccent = lightDef.accent || storePrimary;
    storeAccentForeground = lightDef.accentForeground || storePrimaryForeground;
    storeLink = lightDef.link || storePrimary;
    storeButtonBackground = storePrimary;
    storeButtonForeground = storePrimaryForeground;
  } else if (isDark) {
    const darkDef = preset.dark;
    const bgCandidate = customColors?.background;
    storeBackground =
      bgCandidate && isDarkHex(bgCandidate) && !bgCandidate.startsWith("var(")
        ? bgCandidate
        : darkDef.background;

    const surfaceCandidate = customColors?.surface;
    storeSurface =
      surfaceCandidate && isDarkHex(surfaceCandidate) && !surfaceCandidate.startsWith("var(")
        ? surfaceCandidate
        : darkDef.surface;

    storeSurfaceSecondary = darkDef.surfaceSecondary || "#161a22";
    storeCardBackground = storeSurface;

    const textCandidate = theme?.typography?.headingColor || customColors?.text;
    storeForeground =
      textCandidate && (!isDarkHex(textCandidate) || textCandidate.startsWith("var("))
        ? textCandidate
        : darkDef.text;
    storeCardForeground = storeForeground;

    const mutedCandidate = customColors?.mutedText;
    storeMutedForeground =
      mutedCandidate && !isDarkHex(mutedCandidate)
        ? mutedCandidate
        : darkDef.mutedText;
    storeMuted = darkDef.muted || storeSurfaceSecondary;

    const borderCandidate = customColors?.border;
    storeBorder =
      borderCandidate && borderCandidate.startsWith("rgba(255")
        ? borderCandidate
        : darkDef.border;

    storePrimary = customColors?.primary || darkDef.primary;
    storePrimaryForeground = customColors?.buttonText || darkDef.buttonText;
    storeSecondary = customColors?.secondary || darkDef.secondary;
    storeAccent = darkDef.accent || storePrimary;
    storeAccentForeground = darkDef.accentForeground || storePrimaryForeground;
    storeLink = darkDef.link || storeSecondary;
    storeButtonBackground = storePrimary;
    storeButtonForeground = storePrimaryForeground;
  } else {
    // Default Mode / unselected mode: preserves custom colors if specified or platform tokens
    storeBackground =
      customColors?.background || "var(--color-background, var(--background, #090b0e))";
    storeSurface =
      customColors?.surface || "var(--color-bg-surface, var(--card, #11141a))";
    storeSurfaceSecondary = "var(--color-bg-surface-elevated, #161a22)";
    storeCardBackground = storeSurface;
    storeForeground =
      theme?.typography?.headingColor ||
      customColors?.text ||
      "var(--color-foreground, var(--foreground, #f9fafb))";
    storeCardForeground = storeForeground;
    storeMuted = "var(--muted, var(--color-bg-surface-sunken, #161a22))";
    storeMutedForeground =
      customColors?.mutedText ||
      "var(--color-muted-foreground, var(--color-text-secondary, #94a3b8))";
    storeBorder =
      customColors?.border ||
      "var(--color-border, var(--color-border-default, rgba(255, 255, 255, 0.08)))";
    storePrimary = customColors?.primary || preset.colors.primary;
    storePrimaryForeground = customColors?.buttonText || preset.colors.buttonText;
    storeSecondary = customColors?.secondary || preset.colors.secondary;
    storeAccent = preset.dark.accent || storePrimary;
    storeAccentForeground = preset.colors.buttonText;
    storeLink = preset.dark.link || "var(--color-text-link, #38bdf8)";
    storeButtonBackground = storePrimary;
    storeButtonForeground = storePrimaryForeground;
  }

  const designThemeDef = getDesignTheme(theme?.designTheme);
  const isCustomDesign = designThemeDef.id !== "rustic-heritage";
  const headingWeight = hasExplicitHeadingWeightOverride(theme)
    ? resolveFontWeightCss(theme?.typography?.headingWeight, "700")
    : isCustomDesign
      ? designThemeDef.tokens["--ds-heading-weight"] || "400"
      : resolveFontWeightCss(theme?.typography?.headingWeight, "700");
  const bodyWeight = resolveFontWeightCss(theme?.typography?.bodyWeight, "400");
  const resolvedBtn = resolveEffectiveButtonConfig(theme);
  const btnRadius = BTN_RADIUS_MAP[resolvedBtn.shape] || "12px";

  const btnVariantVars: Record<string, string> =
    resolvedBtn.variant === "outline"
      ? {
          "--landing-btn-bg": "transparent",
          "--landing-btn-fg": "var(--landing-primary)",
          "--landing-btn-border": "var(--landing-primary)",
          "--landing-btn-border-width": "2px",
          "--landing-btn-hover-bg": "color-mix(in srgb, var(--landing-primary) 12%, transparent)",
          "--landing-btn-hover-fg": "var(--landing-primary)",
        }
      : resolvedBtn.variant === "soft"
        ? {
            "--landing-btn-bg": "color-mix(in srgb, var(--landing-primary) 15%, transparent)",
            "--landing-btn-fg": "var(--landing-primary)",
            "--landing-btn-border": "color-mix(in srgb, var(--landing-primary) 28%, transparent)",
            "--landing-btn-border-width": "1px",
            "--landing-btn-hover-bg": "color-mix(in srgb, var(--landing-primary) 24%, transparent)",
            "--landing-btn-hover-fg": "var(--landing-primary)",
          }
        : {
            "--landing-btn-bg": "var(--landing-primary)",
            "--landing-btn-fg": "var(--landing-button-text)",
            "--landing-btn-border": "transparent",
            "--landing-btn-border-width": "0px",
            "--landing-btn-hover-bg": "color-mix(in srgb, var(--landing-primary) 88%, black)",
            "--landing-btn-hover-fg": "var(--landing-button-text)",
          };

  const cssVars: Record<string, string> = {
    // 1. Semantic --store-* design tokens
    "--store-background": storeBackground,
    "--store-foreground": storeForeground,
    "--store-surface": storeSurface,
    "--store-surface-secondary": storeSurfaceSecondary,
    "--store-card-background": storeCardBackground,
    "--store-card-foreground": storeCardForeground,
    "--store-muted": storeMuted,
    "--store-muted-foreground": storeMutedForeground,
    "--store-border": storeBorder,
    "--store-primary": storePrimary,
    "--store-primary-foreground": storePrimaryForeground,
    "--store-secondary": storeSecondary,
    "--store-accent": storeAccent,
    "--store-accent-foreground": storeAccentForeground,
    "--store-link": storeLink,
    "--store-button-background": storeButtonBackground,
    "--store-button-foreground": storeButtonForeground,

    // 2. Existing --landing-* design tokens
    "--landing-bg": storeBackground,
    "--landing-background": storeBackground,
    "--landing-surface": storeSurface,
    "--landing-text": storeForeground,
    "--landing-muted": storeMutedForeground,
    "--landing-primary": storePrimary,
    "--landing-secondary": storeSecondary,
    "--landing-border": storeBorder,
    "--landing-button-text": storeButtonForeground,
    "--landing-body-color": theme?.typography?.bodyColor || storeForeground,
    "--landing-heading-weight": headingWeight,
    "--landing-body-weight": bodyWeight,
    "--landing-btn-radius": btnRadius,
    "--landing-btn-variant": resolvedBtn.variant,
    "--landing-btn-hover": resolvedBtn.hoverEffect,
    ...btnVariantVars,
    ...(resolvedBtn.customShape ? { "--ds-radius-btn": btnRadius } : {}),
    ...(resolvedBtn.customVariant
      ? {
          "--ds-btn-primary-bg": btnVariantVars["--landing-btn-bg"],
          "--ds-btn-primary-fg": btnVariantVars["--landing-btn-fg"],
          "--ds-btn-primary-border": btnVariantVars["--landing-btn-border"],
          "--ds-btn-border-width": btnVariantVars["--landing-btn-border-width"],
          "--ds-btn-primary-hover-bg": btnVariantVars["--landing-btn-hover-bg"],
          "--ds-btn-primary-hover-fg": btnVariantVars["--landing-btn-hover-fg"],
        }
      : {}),
    ...(resolvedBtn.customHover && resolvedBtn.hoverEffect === "none"
      ? {
          "--ds-btn-hover-translate": "0px",
          "--ds-btn-shadow-hover": "var(--ds-btn-shadow, none)",
        }
      : {}),
    "--landing-font-heading": theme?.typography?.headingFont || "inherit",
    "--landing-font-body": theme?.typography?.bodyFont || "inherit",

    // 3. Tailwind v4 & Shadcn semantic tokens
    "--background": storeBackground,
    "--foreground": storeForeground,
    "--card": storeCardBackground,
    "--card-foreground": storeCardForeground,
    "--popover": storeSurface,
    "--popover-foreground": storeForeground,
    "--primary": storePrimary,
    "--primary-foreground": storePrimaryForeground,
    "--secondary": storeSecondary,
    "--secondary-foreground": storeButtonForeground,
    "--muted": storeMuted,
    "--muted-foreground": storeMutedForeground,
    "--accent": storeAccent,
    "--accent-foreground": storeAccentForeground,
    "--border": storeBorder,
    "--input": storeBorder,
    "--ring": storePrimary,

    // 4. Cal Cart global color variable aliases (globals.css compatibility)
    "--color-bg-canvas": storeBackground,
    "--color-bg-surface": storeSurface,
    "--color-bg-surface-elevated": storeSurfaceSecondary,
    "--color-text-primary": storeForeground,
    "--color-text-secondary": storeMutedForeground,
    "--color-text-muted": storeMutedForeground,
    "--color-border-default": storeBorder,
    "--color-primary": storePrimary,
    "--color-primary-contrast": storePrimaryForeground,
    "--color-text-link": storeLink,
  };

  return {
    storeBackground,
    storeForeground,
    storeSurface,
    storeSurfaceSecondary,
    storeCardBackground,
    storeCardForeground,
    storeMuted,
    storeMutedForeground,
    storeBorder,
    storePrimary,
    storePrimaryForeground,
    storeSecondary,
    storeAccent,
    storeAccentForeground,
    storeLink,
    storeButtonBackground,
    storeButtonForeground,
    cssVars,
    modeClass: isLight ? "light" : isDark ? "dark" : "",
  };
}

// ==========================================
// ELEMENT FACTORY & TREE OPERATIONS
// ==========================================

export const MAX_CONTAINER_DEPTH = 6;

export function isContainerElement(type: ElementType): boolean {
  return ["container", "row", "column", "columns", "grid", "stack"].includes(type);
}

export function findElementInTree(elements: PageElement[], targetId: string): PageElement | null {
  for (const el of elements) {
    if (el.id === targetId) return el;
    if (Array.isArray(el.children) && el.children.length > 0) {
      const found = findElementInTree(el.children, targetId);
      if (found) return found;
    }
  }
  return null;
}

export function findParentInTree(
  elements: PageElement[],
  childId: string,
  parent: PageElement | null = null,
): { parent: PageElement | null; index: number; siblings: PageElement[] } | null {
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    if (!el) continue;
    if (el.id === childId) {
      return { parent, index: i, siblings: elements };
    }
    if (Array.isArray(el.children) && el.children.length > 0) {
      const found = findParentInTree(el.children, childId, el);
      if (found) return found;
    }
  }
  return null;
}

export function getElementDepth(elements: PageElement[], targetId: string, currentDepth = 1): number {
  for (const el of elements) {
    if (el.id === targetId) return currentDepth;
    if (Array.isArray(el.children) && el.children.length > 0) {
      const depth = getElementDepth(el.children, targetId, currentDepth + 1);
      if (depth !== -1) return depth;
    }
  }
  return -1;
}

export function isDescendantOf(elements: PageElement[], parentId: string, potentialChildId: string): boolean {
  if (parentId === potentialChildId) return true;
  const parent = findElementInTree(elements, parentId);
  if (!parent || !Array.isArray(parent.children) || parent.children.length === 0) {
    return false;
  }
  return findElementInTree(parent.children, potentialChildId) !== null;
}

export function extractElementFromTree(
  elements: PageElement[],
  targetId: string,
): { elements: PageElement[]; extracted: PageElement | null } {
  let extracted: PageElement | null = null;
  function recurse(list: PageElement[]): PageElement[] {
    const result: PageElement[] = [];
    for (const item of list) {
      if (item.id === targetId) {
        extracted = item;
      } else {
        const copy = { ...item };
        if (Array.isArray(copy.children) && copy.children.length > 0) {
          copy.children = recurse(copy.children);
        }
        result.push(copy);
      }
    }
    return result;
  }
  const elementsWithoutTarget = recurse(elements);
  return { elements: elementsWithoutTarget, extracted };
}

export function insertElementIntoTree(
  elements: PageElement[],
  targetId: string,
  elementToInsert: PageElement,
  position: "before" | "after" | "inside",
): PageElement[] {
  // Circular nesting guard & depth limit check
  if (position === "inside") {
    if (elementToInsert.id === targetId || isDescendantOf(elements, elementToInsert.id, targetId)) {
      return elements;
    }
    const currentDepth = getElementDepth(elements, targetId);
    if (currentDepth !== -1 && currentDepth >= MAX_CONTAINER_DEPTH) {
      return elements;
    }
  }

  const result: PageElement[] = [];
  for (const item of elements) {
    if (item.id === targetId) {
      if (position === "inside") {
        const copy = {
          ...item,
          children: [...(item.children || []), elementToInsert],
        };
        result.push(copy);
      } else if (position === "before") {
        result.push(elementToInsert);
        result.push(item);
      } else {
        result.push(item);
        result.push(elementToInsert);
      }
    } else {
      const copy = { ...item };
      if (Array.isArray(copy.children) && copy.children.length > 0) {
        copy.children = insertElementIntoTree(copy.children, targetId, elementToInsert, position);
      }
      result.push(copy);
    }
  }
  return result;
}

export function deleteElementFromTree(
  elements: PageElement[],
  targetId: string,
  unwrapChildren = false,
): PageElement[] {
  const result: PageElement[] = [];
  for (const item of elements) {
    if (item.id === targetId) {
      if (unwrapChildren && Array.isArray(item.children) && item.children.length > 0) {
        result.push(...item.children);
      }
    } else {
      const copy = { ...item };
      if (Array.isArray(copy.children) && copy.children.length > 0) {
        copy.children = deleteElementFromTree(copy.children, targetId, unwrapChildren);
      }
      result.push(copy);
    }
  }
  return result;
}

export function duplicateElementInTree(
  elements: PageElement[],
  targetId: string,
): { elements: PageElement[]; newId: string | null } {
  let newId: string | null = null;

  function cloneWithNewIds(el: PageElement): PageElement {
    const cloneId = `el_${el.type}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    if (!newId) newId = cloneId;
    return {
      ...JSON.parse(JSON.stringify(el)),
      id: cloneId,
      label: `${el.label || el.type} (Copy)`,
      children: Array.isArray(el.children) ? el.children.map(cloneWithNewIds) : undefined,
    };
  }

  function recurse(list: PageElement[]): PageElement[] {
    const res: PageElement[] = [];
    for (const item of list) {
      res.push(item);
      if (item.id === targetId) {
        const cloned = cloneWithNewIds(item);
        res.push(cloned);
      } else if (Array.isArray(item.children) && item.children.length > 0) {
        item.children = recurse(item.children);
      }
    }
    return res;
  }

  const result = recurse(elements);
  return { elements: result, newId };
}

export function updateElementInTree(elements: PageElement[], updated: PageElement): PageElement[] {
  return elements.map((el) => {
    if (el.id === updated.id) {
      return updated;
    }
    if (Array.isArray(el.children) && el.children.length > 0) {
      return {
        ...el,
        children: updateElementInTree(el.children, updated),
      };
    }
    return el;
  });
}

export function moveElementInTree(
  elements: PageElement[],
  sourceId: string,
  targetId: string,
  position: "before" | "after" | "inside" | "beside-left" | "beside-right",
): { elements: PageElement[]; success: boolean; error?: string } {
  if (sourceId === targetId) {
    return { elements, success: false, error: "Cannot move element onto itself" };
  }

  // Prevent circular nesting
  if (isDescendantOf(elements, sourceId, targetId)) {
    return { elements, success: false, error: "Cannot move container inside its own descendant" };
  }

  // If moving inside, verify container type and depth limit
  if (position === "inside") {
    const targetEl = findElementInTree(elements, targetId);
    if (!targetEl || !isContainerElement(targetEl.type)) {
      return { elements, success: false, error: "Target is not a container" };
    }
    const targetDepth = getElementDepth(elements, targetId);
    if (targetDepth >= MAX_CONTAINER_DEPTH) {
      return { elements, success: false, error: `Maximum container depth (${MAX_CONTAINER_DEPTH}) reached` };
    }
  }

  // Extract source from tree
  const { elements: withoutSource, extracted } = extractElementFromTree(elements, sourceId);
  if (!extracted) {
    return { elements, success: false, error: "Source element not found" };
  }

  const insertPos: "before" | "after" | "inside" =
    position === "inside" ? "inside" : position === "before" || position === "beside-left" ? "before" : "after";

  const targetEl = findElementInTree(withoutSource, targetId);
  if (!targetEl) {
    return { elements: withoutSource, success: false, error: "Target element not found" };
  }

  const modifiedSource = { ...extracted };

  if (position === "beside-left" || position === "beside-right") {
    const parentInfo = findParentInTree(withoutSource, targetId);
    const parentIsRow =
      Boolean(
        parentInfo?.parent &&
          (parentInfo.parent.type === "row" ||
            (parentInfo.parent.content as Record<string, unknown>)?.layoutMode === "row"),
      );

    // Case 1: Target's parent is ALREADY a Row container!
    // Simply insert modifiedSource before/after targetId inside that Row.
    if (parentIsRow) {
      const isButtons = targetEl.type === "button" && modifiedSource.type === "button";
      if (isButtons) {
        modifiedSource.style = { ...modifiedSource.style, width: "auto" };
      } else if (!modifiedSource.style?.width || modifiedSource.style.width === "full") {
        modifiedSource.style = { ...modifiedSource.style, width: "half" };
      }
      const result = insertElementIntoTree(
        withoutSource,
        targetId,
        modifiedSource,
        position === "beside-left" ? "before" : "after",
      );
      return { elements: result, success: true };
    }

    // Case 2: Target is NOT inside a Row.
    // Wrap target and modifiedSource together in a new Row container so they sit truly side-by-side!
    const isButtons = targetEl.type === "button" && modifiedSource.type === "button";
    const rowId = `el_row_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const preparedTarget: PageElement = {
      ...targetEl,
      style: {
        ...targetEl.style,
        width: isButtons
          ? "auto"
          : !targetEl.style?.width || targetEl.style.width === "full"
            ? "half"
            : targetEl.style.width,
      },
    };

    const preparedSource: PageElement = {
      ...modifiedSource,
      style: {
        ...modifiedSource.style,
        width: isButtons
          ? "auto"
          : !modifiedSource.style?.width || modifiedSource.style.width === "full"
            ? "half"
            : modifiedSource.style.width,
      },
    };

    const rowContainer: PageElement = {
      id: rowId,
      type: "row",
      label: isButtons ? "Button Group" : "Row",
      isVisible: true,
      content: {
        layoutMode: "row",
        gap: isButtons ? "sm" : "md",
        wrap: true,
        stackOnMobile: !isButtons,
        horizontalAlignment: isButtons
          ? targetEl.style?.textAlign === "center"
            ? "center"
            : targetEl.style?.textAlign === "right"
              ? "end"
              : "start"
          : "start",
        verticalAlignment: "center",
      },
      style: {
        width: "full",
        marginTop: "none",
        marginBottom: "none",
      },
      children:
        position === "beside-left"
          ? [preparedSource, preparedTarget]
          : [preparedTarget, preparedSource],
    };

    const replaceInTree = (list: PageElement[]): PageElement[] => {
      return list.map((item) => {
        if (item.id === targetId) {
          return rowContainer;
        }
        if (Array.isArray(item.children) && item.children.length > 0) {
          return {
            ...item,
            children: replaceInTree(item.children),
          };
        }
        return item;
      });
    };

    return { elements: replaceInTree(withoutSource), success: true };
  }

  const result = insertElementIntoTree(withoutSource, targetId, modifiedSource, insertPos);
  return { elements: result, success: true };
}

export function createNewElement(type: ElementType): PageElement {
  const id = `el_${type}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  switch (type) {
    case "heading":
      return {
        id,
        type: "heading",
        label: "Heading",
        isVisible: true,
        content: {
          text: "Headline That Captivates",
          level: "h2",
        },
        style: {
          fontSize: "3xl",
          textAlign: "left",
        },
      };

    case "paragraph":
      return {
        id,
        type: "paragraph",
        label: "Paragraph",
        isVisible: true,
        content: {
          text: "Thoughtfully crafted details and sustainable materials create enduring pieces designed for modern life.",
        },
        style: {
          fontSize: "base",
          textAlign: "left",
          lineHeight: "relaxed",
          maxWidth: "60ch",
        },
      };

    case "button":
      return {
        id,
        type: "button",
        label: "Call to Action",
        isVisible: true,
        content: {
          text: "Shop Now",
          label: "Shop Now",
          link: "/products",
          variant: "solid",
          shape: "rounded",
          size: "md",
          icon: "arrow",
          showArrow: true,
          isFullWidth: false,
        },
        style: {
          width: "auto",
        },
      };

    case "image":
      return {
        id,
        type: "image",
        label: "Image",
        isVisible: true,
        content: {
          imageUrl: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80",
          url: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80",
          alt: "Curated display",
          aspectRatio: "16/9",
          fit: "cover",
          borderRadius: "xl",
        },
        style: {
          borderRadius: "xl",
        },
      };

    case "video":
      return {
        id,
        type: "video",
        label: "Video",
        isVisible: true,
        content: {
          videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
          url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
          aspectRatio: "16/9",
          autoplay: false,
          controls: true,
        },
        style: {
          borderRadius: "xl",
        },
      };

    case "badge":
      return {
        id,
        type: "badge",
        label: "Badge",
        isVisible: true,
        content: {
          text: "NEW SEASONAL ESSENTIALS",
          icon: "sparkles",
          variant: "accent",
        },
        style: {
          fontSize: "xs",
          fontWeight: "bold",
        },
      };

    case "divider":
      return {
        id,
        type: "divider",
        label: "Divider",
        isVisible: true,
        content: {
          style: "solid",
          thickness: "thin",
        },
        style: {
          marginTop: "md",
          marginBottom: "md",
        },
      };

    case "spacer":
      return {
        id,
        type: "spacer",
        label: "Spacer",
        isVisible: true,
        content: {
          height: "md",
        },
      };

    case "icon":
      return {
        id,
        type: "icon",
        label: "Feature Icon & Text",
        isVisible: true,
        content: {
          icon: "sparkles",
          name: "sparkles",
          title: "Considered Quality",
          description: "Engineered with architectural precision.",
          layout: "vertical",
        },
      };

    case "testimonial":
      return {
        id,
        type: "testimonial",
        label: "Testimonial Card",
        isVisible: true,
        content: {
          quote:
            "Consistent hardware tolerances and instant customer support made upgrading our studio setup effortless.",
          author: "Verified Buyer",
          role: "Customer Review",
          rating: 5,
        },
      };

    case "promo_code":
      return {
        id,
        type: "promo_code",
        label: "Promo Code Pill",
        isVisible: true,
        content: {
          code: "SAVE15",
          label: "Copy code",
          copiedLabel: "Copied",
        },
      };

    case "collection_grid":
      return {
        id,
        type: "collection_grid",
        label: "Collections Grid",
        isVisible: true,
        content: {
          columns: 3,
          limit: 6,
          showCount: true,
          showViewAll: false,
          viewAllLink: "/collections",
          stackOnMobile: true,
        },
      };

    case "newsletter_form":
      return {
        id,
        type: "newsletter_form",
        label: "Newsletter Signup Form",
        isVisible: true,
        content: {
          heading: "Early access & restock alerts",
          description: "Receive batch release updates and member-only offers.",
          placeholder: "Enter your email address...",
          buttonText: "Subscribe",
          disclaimer: "Zero spam. Unsubscribe anytime.",
          showHeader: true,
          align: "center",
        },
      };

    case "product_card":
      return {
        id,
        type: "product_card",
        label: "Featured Product Card",
        isVisible: true,
        content: {
          showPrice: true,
          showBadge: true,
          showAddToCart: true,
          aspectRatio: "4:3",
        },
      };

    case "product_grid":
      return {
        id,
        type: "product_grid",
        label: "Product Grid",
        isVisible: true,
        content: {
          columns: 4,
          limit: 8,
          showPrice: true,
          showBadge: true,
          viewAllLink: "/products",
        },
      };

    case "product_carousel":
      return {
        id,
        type: "product_carousel",
        label: "Product Carousel",
        isVisible: true,
        content: {
          heading: "Trending Selections",
          limit: 8,
          layout: "standard",
          aspectRatio: "16:9",
          autoplay: false,
          showArrows: true,
          showPagination: true,
        },
      };

    case "product_collection":
      return {
        id,
        type: "product_collection",
        label: "Collection Showcase",
        isVisible: true,
        content: {
          columns: 3,
          showCount: true,
        },
      };

    case "featured_product":
      return {
        id,
        type: "featured_product",
        label: "Spotlight Product",
        isVisible: true,
        content: {
          layout: "split",
          showDescription: true,
          showPrice: true,
          showAddToCart: true,
        },
      };

    case "collection_banner":
      return {
        id,
        type: "collection_banner",
        label: "Collection Banner",
        isVisible: true,
        content: {
          title: "Seasonal Archival Collection",
          subtitle: "Explore small batch limited pieces",
          ctaText: "Shop Collection",
          ctaLink: "/collections",
          imageUrl: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1200&q=80",
        },
        style: {
          borderRadius: "2xl",
        },
      };

    case "category_links":
      return {
        id,
        type: "category_links",
        label: "Category Quick Links",
        isVisible: true,
        content: {
          links: [
            { label: "All Items", href: "/products" },
            { label: "New Arrivals", href: "/products?sort=new" },
            { label: "Accessories", href: "/collections/accessories" },
            { label: "Apparel", href: "/collections/apparel" },
          ],
        },
      };

    case "container":
      return {
        id,
        type: "container",
        label: "Container",
        isVisible: true,
        content: {
          layoutMode: "stack",
          gap: "md",
        },
        style: {
          paddingTop: "md",
          paddingBottom: "md",
          borderRadius: "xl",
        },
        children: [],
      };

    case "row":
      return {
        id,
        type: "row",
        label: "Row",
        isVisible: true,
        content: {
          layoutMode: "row",
          gap: "md",
          wrap: true,
          horizontalAlignment: "start",
          verticalAlignment: "center",
          stackOnMobile: true,
        },
        children: [],
      };

    case "column":
      return {
        id,
        type: "column",
        label: "Column",
        isVisible: true,
        content: {
          layoutMode: "stack",
          gap: "md",
          verticalAlignment: "start",
        },
        style: {
          width: "auto",
        },
        children: [],
      };

    case "columns":
      return {
        id,
        type: "columns",
        label: "Columns (2 Columns)",
        isVisible: true,
        content: {
          ratio: "50_50",
          stackOnMobile: true,
        },
        children: [],
      };

    case "grid":
      return {
        id,
        type: "grid",
        label: "Grid Layout",
        isVisible: true,
        content: {
          columns: 3,
          gap: "md",
        },
        children: [],
      };

    case "stack":
      return {
        id,
        type: "stack",
        label: "Stack Layout",
        isVisible: true,
        content: {
          direction: "vertical",
          gap: "md",
        },
        children: [],
      };

    default:
      return {
        id,
        type: "paragraph",
        label: "Text",
        isVisible: true,
        content: { text: "Element content" },
      };
  }
}

function sanitizeElementIdPrefix(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
  return cleaned || "sec";
}

/**
 * Converts a classic section's config into a tree of modular, editable PageElements.
 * Preserves merchant copy, imagery, perks, testimonials, promo codes, product/collection views,
 * and forms without falling back to placeholder dummy content.
 */
export function convertSectionToElements(
  section: LandingPageSection,
  storeName?: string,
): PageElement[] {
  const cfg = (section.config || {}) as Record<string, unknown>;
  const prefix = sanitizeElementIdPrefix(section.id);
  let seq = 0;
  const nextId = (kind: string): string => {
    seq += 1;
    return `el_${prefix}_${kind}_${seq}`;
  };

  switch (section.type) {
    case "custom_container":
      return Array.isArray(section.elements) ? section.elements : [];

    case "hero": {
      const copyChildren: PageElement[] = [];
      const eyebrowText = cfg.eyebrow ? String(cfg.eyebrow) : cfg.badge ? String(cfg.badge) : "";
      if (eyebrowText) {
        copyChildren.push({
          id: nextId("eyebrow"),
          type: "badge",
          label: "Hero Eyebrow",
          isVisible: true,
          content: { text: eyebrowText, icon: "sparkles", variant: "outline" },
          style: { fontSize: "xs", fontWeight: "bold" },
        });
      }
      if (cfg.headline) {
        copyChildren.push({
          id: nextId("headline"),
          type: "heading",
          label: "Hero Headline",
          isVisible: true,
          content: { text: String(cfg.headline), level: "h1" },
          style: {
            fontSize: "5xl",
            textAlign: cfg.layout === "centered" ? "center" : "left",
          },
        });
      }
      if (cfg.subheading) {
        copyChildren.push({
          id: nextId("subheading"),
          type: "paragraph",
          label: "Hero Subheading",
          isVisible: true,
          content: { text: String(cfg.subheading) },
          style: {
            fontSize: "lg",
            lineHeight: "relaxed",
            maxWidth: "60ch",
            textAlign: cfg.layout === "centered" ? "center" : "left",
          },
        });
      }

      const ctaButtons: PageElement[] = [];
      if (cfg.ctaText) {
        ctaButtons.push({
          id: nextId("cta_primary"),
          type: "button",
          label: "Primary CTA",
          isVisible: true,
          content: {
            text: String(cfg.ctaText),
            label: String(cfg.ctaText),
            link: String(cfg.ctaLink || "/products"),
            icon: "arrow",
            showArrow: true,
            variant: "solid",
            size: "lg",
          },
        });
      }
      if (cfg.cta2Text) {
        ctaButtons.push({
          id: nextId("cta_secondary"),
          type: "button",
          label: "Secondary CTA",
          isVisible: true,
          content: {
            text: String(cfg.cta2Text),
            label: String(cfg.cta2Text),
            link: String(cfg.cta2Link || "/collections"),
            icon: "arrow",
            showArrow: true,
            variant: "outline",
            size: "lg",
          },
        });
      }
      if (ctaButtons.length === 1 && ctaButtons[0]) {
        copyChildren.push(ctaButtons[0]);
      } else if (ctaButtons.length > 1) {
        copyChildren.push({
          id: nextId("cta_row"),
          type: "row",
          label: "Hero Actions",
          isVisible: true,
          content: {
            layoutMode: "row",
            gap: "md",
            wrap: true,
            stackOnMobile: false,
            horizontalAlignment: cfg.layout === "centered" ? "center" : "start",
            verticalAlignment: "center",
          },
          children: ctaButtons,
        });
      }

      const isSplit = cfg.layout === "split";
      if (!isSplit) {
        return copyChildren;
      }

      const spotlightChildren: PageElement[] = [];
      spotlightChildren.push({
        id: nextId("spot_top_row"),
        type: "row",
        label: "Spotlight Header",
        isVisible: true,
        content: {
          layoutMode: "row",
          gap: "sm",
          wrap: true,
          stackOnMobile: false,
          horizontalAlignment: "space-between",
          verticalAlignment: "center",
        },
        children: [
          {
            id: nextId("spot_badge"),
            type: "badge",
            label: "Guarantee Badge",
            isVisible: true,
            content: {
              text: String(cfg.badge || "VERIFIED STORE"),
              icon: "shield",
              variant: "outline",
            },
            style: { fontSize: "xs", fontWeight: "bold" },
          },
          {
            id: nextId("spot_est"),
            type: "badge",
            label: "Edition Tag",
            isVisible: true,
            content: {
              text: "SERIES 01",
              icon: "none",
              variant: "subtle",
            },
            style: { fontSize: "xs" },
          },
        ],
      });

      spotlightChildren.push({
        id: nextId("spot_icon"),
        type: "icon",
        label: "Spotlight Highlight",
        isVisible: true,
        content: {
          icon: "sparkles",
          name: "sparkles",
          title: storeName || String(cfg.eyebrow || "Collection Spotlight"),
          description: "Verified hardware showcase with direct variant selection.",
          layout: "vertical",
        },
      });

      spotlightChildren.push({
        id: nextId("spot_cta"),
        type: "button",
        label: "Spotlight Action",
        isVisible: true,
        content: {
          text: String(cfg.ctaText || "Explore Store"),
          label: String(cfg.ctaText || "Explore Store"),
          link: String(cfg.ctaLink || "/products"),
          icon: "arrow",
          showArrow: true,
          variant: "soft",
          size: "md",
          isFullWidth: true,
        },
      });

      return [
        {
          id: nextId("split"),
          type: "columns",
          label: "Hero Split Layout",
          isVisible: true,
          content: {
            ratio: "60_40",
            gap: "xl",
            stackOnMobile: true,
          },
          children: [
            {
              id: nextId("left_col"),
              type: "column",
              label: "Hero Copy Column",
              isVisible: true,
              content: { layoutMode: "stack", gap: "lg" },
              children: copyChildren,
            },
            {
              id: nextId("right_col"),
              type: "column",
              label: "Hero Spotlight Column",
              isVisible: true,
              content: { layoutMode: "stack", gap: "md" },
              children: [
                {
                  id: nextId("spot_card"),
                  type: "container",
                  label: "Spotlight Card",
                  isVisible: true,
                  content: {
                    layoutMode: "stack",
                    gap: "lg",
                    paddingY: "lg",
                    borderRadius: "2xl",
                    borderWidth: 1,
                    boxShadow: "md",
                  },
                  children: spotlightChildren,
                },
              ],
            },
          ],
        },
      ];
    }

    case "testimonials": {
      const elements: PageElement[] = [];
      const rawBadges = Array.isArray(cfg.badges)
        ? (cfg.badges as Array<{ icon?: string; title?: string; description?: string }>)
        : [];
      const rawItems = Array.isArray(cfg.items)
        ? (cfg.items as Array<{ quote?: string; author?: string; role?: string; rating?: number }>)
        : [];

      if (rawBadges.length > 0) {
        elements.push({
          id: nextId("badges_grid"),
          type: "grid",
          label: "Guarantee Badges Grid",
          isVisible: true,
          content: {
            columns: Math.min(4, Math.max(1, rawBadges.length)),
            gap: "md",
            stackOnMobile: true,
          },
          children: rawBadges.map((badge, idx) => ({
            id: nextId(`perk_${idx + 1}`),
            type: "icon",
            label: badge.title || `Guarantee ${idx + 1}`,
            isVisible: true,
            content: {
              icon: badge.icon || "sparkles",
              name: badge.icon || "sparkles",
              title: badge.title || "Guaranteed Quality",
              description: badge.description || "",
              layout: "horizontal",
            },
          })),
        });
      }

      if (cfg.heading) {
        elements.push({
          id: nextId("heading"),
          type: "heading",
          label: "Testimonials Heading",
          isVisible: true,
          content: { text: String(cfg.heading), level: "h2" },
          style: { fontSize: "3xl", textAlign: "center", marginTop: rawBadges.length > 0 ? "lg" : "none" },
        });
      }

      if (cfg.subtitle) {
        elements.push({
          id: nextId("subtitle"),
          type: "paragraph",
          label: "Testimonials Subtitle",
          isVisible: true,
          content: { text: String(cfg.subtitle) },
          style: { fontSize: "base", textAlign: "center", maxWidth: "60ch" },
        });
      }

      if (rawItems.length > 0) {
        elements.push({
          id: nextId("reviews_grid"),
          type: "grid",
          label: "Customer Reviews Grid",
          isVisible: true,
          content: {
            columns: Math.min(3, Math.max(1, rawItems.length)),
            gap: "md",
            stackOnMobile: true,
          },
          children: rawItems.map((rev, idx) => ({
            id: nextId(`review_${idx + 1}`),
            type: "testimonial",
            label: rev.author ? `Review · ${rev.author}` : `Review ${idx + 1}`,
            isVisible: true,
            content: {
              quote: rev.quote || "",
              author: rev.author || "Verified Buyer",
              role: rev.role || "Customer",
              rating: Number(rev.rating) || 5,
            },
          })),
        });
      }

      return elements;
    }

    case "collection_showcase": {
      const elements: PageElement[] = [];
      const headerChildren: PageElement[] = [];

      headerChildren.push({
        id: nextId("header_text"),
        type: "stack",
        label: "Department Header Text",
        isVisible: true,
        content: { direction: "vertical", gap: "xs" },
        children: [
          {
            id: nextId("heading"),
            type: "heading",
            label: "Showcase Heading",
            isVisible: true,
            content: { text: String(cfg.heading || "Shop by Department"), level: "h2" },
            style: { fontSize: "3xl" },
          },
          ...(cfg.subtitle
            ? [
                {
                  id: nextId("subtitle"),
                  type: "paragraph" as ElementType,
                  label: "Showcase Subtitle",
                  isVisible: true,
                  content: { text: String(cfg.subtitle) },
                  style: { fontSize: "base" as const, maxWidth: "65ch" },
                },
              ]
            : []),
        ],
      });

      if (cfg.viewAllLink) {
        headerChildren.push({
          id: nextId("view_all"),
          type: "button",
          label: "View All Collections",
          isVisible: true,
          content: {
            text: "View all collections",
            label: "View all collections",
            link: String(cfg.viewAllLink),
            icon: "arrow",
            showArrow: true,
            variant: "outline",
            size: "sm",
          },
        });
      }

      elements.push({
        id: nextId("header_row"),
        type: "row",
        label: "Department Header",
        isVisible: true,
        content: {
          layoutMode: "row",
          gap: "md",
          wrap: true,
          stackOnMobile: true,
          horizontalAlignment: "space-between",
          verticalAlignment: "end",
        },
        children: headerChildren,
      });

      elements.push({
        id: nextId("collections_grid"),
        type: "collection_grid",
        label: "Departments Grid",
        isVisible: true,
        content: {
          columns: Number(cfg.columns) || 3,
          limit: 6,
          showCount: true,
          showViewAll: false,
          viewAllLink: String(cfg.viewAllLink || "/collections"),
          stackOnMobile: section.layout?.stackOnMobile ?? true,
          ...(Array.isArray(cfg.items) ? { items: cfg.items } : {}),
        },
      });

      return elements;
    }

    case "featured_products": {
      const elements: PageElement[] = [
        {
          id: nextId("heading"),
          type: "heading",
          label: "Grid Heading",
          isVisible: true,
          content: { text: String(cfg.heading || "Featured Products"), level: "h2" },
          style: { fontSize: "3xl" },
        },
      ];
      if (cfg.subtitle) {
        elements.push({
          id: nextId("subtitle"),
          type: "paragraph",
          label: "Grid Subtitle",
          isVisible: true,
          content: { text: String(cfg.subtitle) },
          style: { fontSize: "base", maxWidth: "65ch" },
        });
      }
      elements.push({
        id: nextId("grid"),
        type: "product_grid",
        label: "Product Grid",
        isVisible: true,
        content: {
          columns: Number(cfg.columns) || 4,
          limit: Number(cfg.limit) || 8,
          showPrice: Boolean(cfg.showPrice ?? true),
          showBadge: Boolean(cfg.showBadge ?? true),
          showViewAll: true,
          viewAllLink: String(cfg.viewAllLink || "/products"),
          stackOnMobile: Boolean(cfg.stackOnMobile ?? section.layout?.stackOnMobile ?? true),
          ...(Array.isArray(cfg.productIds) ? { productIds: cfg.productIds } : {}),
        },
      });
      return elements;
    }

    case "promotional_banner": {
      const leftChildren: PageElement[] = [];
      if (cfg.badgeText) {
        leftChildren.push({
          id: nextId("badge"),
          type: "badge",
          label: "Offer Tag",
          isVisible: true,
          content: { text: String(cfg.badgeText), icon: "tag", variant: "default" },
          style: { fontSize: "xs", fontWeight: "bold" },
        });
      }
      leftChildren.push({
        id: nextId("copy"),
        type: "paragraph",
        label: "Offer Details",
        isVisible: true,
        content: { text: String(cfg.bannerText || "Exclusive store promotion") },
        style: { fontSize: "base", fontWeight: "semibold" },
      });

      const rightChildren: PageElement[] = [];
      if (cfg.highlightCode) {
        rightChildren.push({
          id: nextId("code"),
          type: "promo_code",
          label: "Promo Code Pill",
          isVisible: true,
          content: {
            code: String(cfg.highlightCode),
            label: "Copy code",
            copiedLabel: "Copied",
          },
        });
      }
      rightChildren.push({
        id: nextId("cta"),
        type: "button",
        label: "Promo CTA",
        isVisible: true,
        content: {
          text: "Shop Offer",
          label: "Shop Offer",
          link: String(cfg.link || "/products"),
          icon: "arrow",
          showArrow: true,
          variant: "solid",
          size: "sm",
        },
      });

      return [
        {
          id: nextId("banner_box"),
          type: "container",
          label: "Promo Banner Bar",
          isVisible: true,
          content: {
            layoutMode: "row",
            gap: "md",
            wrap: true,
            stackOnMobile: true,
            horizontalAlignment: "space-between",
            verticalAlignment: "center",
            paddingY: "md",
            borderRadius: "xl",
            borderWidth: 1,
          },
          children: [
            {
              id: nextId("banner_left"),
              type: "row",
              label: "Offer Message Group",
              isVisible: true,
              content: {
                layoutMode: "row",
                gap: "sm",
                wrap: true,
                stackOnMobile: true,
                horizontalAlignment: "start",
                verticalAlignment: "center",
              },
              children: leftChildren,
            },
            {
              id: nextId("banner_right"),
              type: "row",
              label: "Offer Action Group",
              isVisible: true,
              content: {
                layoutMode: "row",
                gap: "sm",
                wrap: true,
                stackOnMobile: false,
                horizontalAlignment: "end",
                verticalAlignment: "center",
              },
              children: rightChildren,
            },
          ],
        },
      ];
    }

    case "product_carousel": {
      const elements: PageElement[] = [
        {
          id: nextId("heading"),
          type: "heading",
          label: "Carousel Heading",
          isVisible: true,
          content: { text: String(cfg.heading || "Trending Releases"), level: "h2" },
          style: { fontSize: "3xl" },
        },
      ];
      if (cfg.subtitle) {
        elements.push({
          id: nextId("subtitle"),
          type: "paragraph",
          label: "Carousel Subtitle",
          isVisible: true,
          content: { text: String(cfg.subtitle) },
          style: { fontSize: "base", maxWidth: "65ch" },
        });
      }
      elements.push({
        id: nextId("carousel"),
        type: "product_carousel",
        label: "Curated Carousel",
        isVisible: true,
        content: {
          heading: String(cfg.heading || "Trending Releases"),
          subtitle: String(cfg.subtitle || ""),
          sourceType: cfg.sourceType || "products",
          slides: cfg.slides || [],
          limit: Number(cfg.limit) || 8,
          layout: cfg.layout || "standard",
          aspectRatio: cfg.aspectRatio || "16:9",
          autoplay: Boolean(cfg.autoplay ?? false),
          showArrows: Boolean(cfg.showArrows ?? true),
          showPagination: Boolean(cfg.showPagination ?? true),
          ...(Array.isArray(cfg.productIds) ? { productIds: cfg.productIds } : {}),
        },
      });
      if (cfg.viewAllLink) {
        elements.push({
          id: nextId("view_all"),
          type: "button",
          label: "Carousel CTA",
          isVisible: true,
          content: {
            text: "Browse all products",
            label: "Browse all products",
            link: String(cfg.viewAllLink),
            icon: "arrow",
            showArrow: true,
            variant: "outline",
            size: "sm",
          },
        });
      }
      return elements;
    }

    case "editorial": {
      const copyChildren: PageElement[] = [];
      if (cfg.eyebrow) {
        copyChildren.push({
          id: nextId("eyebrow"),
          type: "badge",
          label: "Editorial Eyebrow",
          isVisible: true,
          content: { text: String(cfg.eyebrow), icon: "sparkles", variant: "outline" },
          style: { fontSize: "xs", fontWeight: "bold" },
        });
      }
      copyChildren.push({
        id: nextId("heading"),
        type: "heading",
        label: "Editorial Heading",
        isVisible: true,
        content: { text: String(cfg.heading || storeName || "Our Philosophy"), level: "h2" },
        style: { fontSize: "4xl" },
      });
      if (cfg.description) {
        copyChildren.push({
          id: nextId("body"),
          type: "paragraph",
          label: "Primary Story",
          isVisible: true,
          content: { text: String(cfg.description) },
          style: { fontSize: "lg", lineHeight: "relaxed" },
        });
      }
      if (cfg.secondaryText) {
        copyChildren.push({
          id: nextId("callout"),
          type: "paragraph",
          label: "Engineering Highlight",
          isVisible: true,
          content: { text: String(cfg.secondaryText) },
          style: { fontSize: "sm", lineHeight: "relaxed", fontWeight: "medium" },
        });
      }
      if (cfg.ctaText) {
        copyChildren.push({
          id: nextId("cta"),
          type: "button",
          label: "Editorial CTA",
          isVisible: true,
          content: {
            text: String(cfg.ctaText),
            label: String(cfg.ctaText),
            link: String(cfg.ctaLink || "/products"),
            icon: "arrow",
            showArrow: true,
            variant: "solid",
            size: "md",
          },
        });
      }

      const imageCol: PageElement = {
        id: nextId("media_col"),
        type: "column",
        label: "Editorial Media Column",
        isVisible: true,
        content: { layoutMode: "stack", gap: "sm" },
        children: [
          {
            id: nextId("image"),
            type: "image",
            label: "Editorial Visual",
            isVisible: true,
            content: {
              imageUrl: String(
                cfg.imageUrl ||
                  "https://images.unsplash.com/photo-1518640467707-6811f4a6ab73?auto=format&fit=crop&w=1200&q=80",
              ),
              url: String(
                cfg.imageUrl ||
                  "https://images.unsplash.com/photo-1518640467707-6811f4a6ab73?auto=format&fit=crop&w=1200&q=80",
              ),
              alt: String(cfg.heading || "Editorial spotlight"),
              aspectRatio: "4/3",
              fit: "cover",
            },
            style: { borderRadius: "xl" },
          },
        ],
      };

      const textCol: PageElement = {
        id: nextId("text_col"),
        type: "column",
        label: "Editorial Story Column",
        isVisible: true,
        content: { layoutMode: "stack", gap: "md" },
        children: copyChildren,
      };

      const imageFirst = cfg.imagePosition === "left";
      return [
        {
          id: nextId("columns"),
          type: "columns",
          label: "Editorial Split",
          isVisible: true,
          content: { ratio: "50_50", gap: "xl", stackOnMobile: true },
          children: imageFirst ? [imageCol, textCol] : [textCol, imageCol],
        },
      ];
    }

    case "newsletter": {
      const boxChildren: PageElement[] = [
        {
          id: nextId("badge"),
          type: "badge",
          label: "Alert Tag",
          isVisible: true,
          content: { text: "DROP ALERTS", icon: "sparkles", variant: "outline" },
          style: { fontSize: "xs", fontWeight: "bold", textAlign: "center" },
        },
        {
          id: nextId("heading"),
          type: "heading",
          label: "Newsletter Heading",
          isVisible: true,
          content: { text: String(cfg.heading || "Stay in the loop"), level: "h2" },
          style: { fontSize: "3xl", textAlign: "center" },
        },
      ];
      if (cfg.description) {
        boxChildren.push({
          id: nextId("description"),
          type: "paragraph",
          label: "Newsletter Description",
          isVisible: true,
          content: { text: String(cfg.description) },
          style: { fontSize: "base", textAlign: "center", maxWidth: "56ch" },
        });
      }
      boxChildren.push({
        id: nextId("form"),
        type: "newsletter_form",
        label: "Email Signup Form",
        isVisible: true,
        content: {
          heading: String(cfg.heading || "Stay in the loop"),
          description: String(cfg.description || ""),
          placeholder: String(cfg.placeholder || "Enter your email address..."),
          buttonText: String(cfg.buttonText || "Subscribe"),
          disclaimer: String(cfg.disclaimer || "Zero spam. Unsubscribe anytime."),
          showHeader: false,
          align: "center",
        },
      });

      return [
        {
          id: nextId("newsletter_card"),
          type: "container",
          label: "Newsletter Card",
          isVisible: true,
          content: {
            layoutMode: "stack",
            gap: "md",
            horizontalAlignment: "center",
            paddingY: "lg",
            borderRadius: "xl",
            borderWidth: 1,
          },
          children: boxChildren,
        },
      ];
    }

    case "brand_story": {
      const elements: PageElement[] = [];
      elements.push({
        id: nextId("heading"),
        type: "heading",
        label: "Story Heading",
        isVisible: true,
        content: { text: String(cfg.heading || `The Story Behind ${storeName || "Our Brand"}`), level: "h2" },
        style: { fontSize: "3xl", textAlign: "center" },
      });
      if (cfg.quote) {
        elements.push({
          id: nextId("quote"),
          type: "testimonial",
          label: "Brand Quote",
          isVisible: true,
          content: {
            quote: String(cfg.quote),
            author: String(cfg.quoteAuthor || storeName || "Founder"),
            role: String(cfg.quoteAuthorRole || "Founder's Note"),
            rating: 5,
          },
        });
      }
      const storyTexts: string[] =
        typeof cfg.storyText === "string" && cfg.storyText
          ? [cfg.storyText]
          : Array.isArray(cfg.storyParagraphs)
            ? cfg.storyParagraphs.filter((p): p is string => typeof p === "string" && p.length > 0)
            : [];
      storyTexts.forEach((p, idx) => {
        elements.push({
          id: nextId(`para_${idx + 1}`),
          type: "paragraph",
          label: `Story Paragraph ${idx + 1}`,
          isVisible: true,
          content: { text: p },
          style: { fontSize: "base", textAlign: "center", maxWidth: "65ch" },
        });
      });
      const pillars = Array.isArray(cfg.pillars)
        ? (cfg.pillars as Array<{ title?: string; desc?: string }>).filter((p) => p?.title)
        : [];
      if (pillars.length > 0) {
        elements.push({
          id: nextId("pillars_grid"),
          type: "grid",
          label: "Brand Pillars",
          isVisible: true,
          content: { columns: Math.min(3, pillars.length), gap: "md", stackOnMobile: true },
          children: pillars.map((p, idx) => ({
            id: nextId(`pillar_${idx + 1}`),
            type: "icon",
            label: p.title || `Pillar ${idx + 1}`,
            isVisible: true,
            content: {
              icon: "sparkles",
              name: "sparkles",
              title: p.title || "",
              description: p.desc || "",
              layout: "vertical",
            },
          })),
        });
      }
      return elements;
    }

    case "asymmetric_showcase": {
      const elements: PageElement[] = [];
      if (cfg.heading) {
        elements.push({
          id: nextId("heading"),
          type: "heading",
          label: "Showcase Heading",
          isVisible: true,
          content: { text: String(cfg.heading), level: "h2" },
          style: { fontSize: "3xl" },
        });
      }
      if (cfg.subtitle) {
        elements.push({
          id: nextId("subtitle"),
          type: "paragraph",
          label: "Showcase Subtitle",
          isVisible: true,
          content: { text: String(cfg.subtitle) },
          style: { fontSize: "base", maxWidth: "60ch" },
        });
      }
      elements.push({
        id: nextId("spotlight"),
        type: "featured_product",
        label: "Signature Spotlight",
        isVisible: true,
        content: {
          layout: "split",
          showDescription: true,
          showPrice: true,
          showAddToCart: true,
          ctaText: "Explore Spotlight",
        },
      });
      return elements;
    }

    case "spacer_divider":
      return [
        {
          id: nextId("divider"),
          type: "divider",
          label: "Section Divider",
          isVisible: true,
          content: {
            style: String(cfg.style || "solid"),
            width: "full",
          },
        },
        {
          id: nextId("spacer"),
          type: "spacer",
          label: "Vertical Spacer",
          isVisible: true,
          content: {
            height: String(cfg.height || "md"),
          },
        },
      ];

    default:
      return [
        {
          id: nextId("heading"),
          type: "heading",
          label: "Section Title",
          isVisible: true,
          content: { text: section.title, level: "h2" },
          style: { fontSize: "3xl" },
        },
      ];
  }
}

/**
 * Converts a single section to modular element mode while preserving section
 * container width, padding, and animation configuration cleanly.
 */
export function convertSectionWithLayoutToElements(
  section: LandingPageSection,
  storeName?: string,
): LandingPageSection {
  if (Array.isArray(section.elements) && section.elements.length > 0) {
    return section;
  }

  const elements = convertSectionToElements(section, storeName);
  return {
    ...section,
    elements,
    layout: {
      containerWidth: section.layout?.containerWidth || "standard",
      gap: section.layout?.gap || "md",
      ...section.layout,
      // Top-level converted trees supply their own columns/row/grid wrappers, so avoid wrapping in a conflicting parent mode
      mode: "stack",
    },
  };
}

/**
 * Converts every eligible template section in a landing page config into editable modular elements.
 */
export function convertLandingConfigToElements(
  config: StorefrontLandingPageConfig,
  storeName?: string,
): StorefrontLandingPageConfig {
  if (!config || !Array.isArray(config.sections)) return config;
  return {
    ...config,
    sections: config.sections.map((sec) =>
      convertSectionWithLayoutToElements(sec, storeName),
    ),
  };
}

function collectElementsByType(
  elements: PageElement[] | undefined,
  types: ElementType[],
  found: PageElement[] = [],
): PageElement[] {
  if (!Array.isArray(elements)) return found;
  for (const el of elements) {
    if (el.isVisible === false) continue;
    if (types.includes(el.type)) found.push(el);
    if (Array.isArray(el.children)) {
      collectElementsByType(el.children, types, found);
    }
  }
  return found;
}

/**
 * Extracts the top announcement bar copy from either template promotional_banner
 * config or its converted PageElement children (`paragraph`/`heading` + `promo_code`).
 */
export function extractLandingAnnouncementText(
  config: StorefrontLandingPageConfig | null | undefined,
): string | undefined {
  if (!config?.sections) return undefined;
  const promo = config.sections.find(
    (s) => s.type === "promotional_banner" && s.isVisible,
  );
  if (!promo) return undefined;

  if (Array.isArray(promo.elements) && promo.elements.length > 0) {
    const textEl = collectElementsByType(promo.elements, [
      "paragraph",
      "heading",
    ])[0];
    const codeEl = collectElementsByType(promo.elements, ["promo_code"])[0];
    const bannerCopy =
      typeof (textEl?.content as Record<string, unknown> | undefined)?.text ===
      "string"
        ? String((textEl?.content as Record<string, unknown>).text).trim()
        : "";
    const codeCopy =
      typeof (codeEl?.content as Record<string, unknown> | undefined)?.code ===
      "string"
        ? String((codeEl?.content as Record<string, unknown>).code).trim()
        : "";
    if (bannerCopy) {
      return codeCopy ? `${bannerCopy} • Code: ${codeCopy}` : bannerCopy;
    }
  }

  const pcfg = (promo.config || {}) as {
    bannerText?: string;
    highlightCode?: string;
  };
  if (pcfg.bannerText) {
    return pcfg.highlightCode
      ? `${pcfg.bannerText} • Code: ${pcfg.highlightCode}`
      : pcfg.bannerText;
  }
  return undefined;
}

/**
 * Normalizes element properties to ensure canonical keys while preserving legacy compatibility.
 */
export function normalizePageElement(element: PageElement): PageElement {
  if (!element || typeof element !== "object") return element;
  const content = { ...(element.content || {}) } as Record<string, unknown>;

  // Button normalizations
  if (element.type === "button") {
    if (!content.text && content.label) {
      content.text = content.label;
    }
    if (!content.label && content.text) {
      content.label = content.text;
    }
    if (!content.icon) {
      if (content.showArrow === false) {
        content.icon = "none";
      } else {
        content.icon = "arrow";
      }
    }
    if (content.showArrow === undefined) {
      content.showArrow = content.icon !== "none";
    }
  }

  // Image normalizations
  if (element.type === "image") {
    if (!content.imageUrl && content.url) {
      content.imageUrl = content.url;
    }
    if (!content.url && content.imageUrl) {
      content.url = content.imageUrl;
    }
    if (content.aspectRatio === "16:9") {
      content.aspectRatio = "16/9";
    } else if (content.aspectRatio === "4:3") {
      content.aspectRatio = "4/3";
    } else if (content.aspectRatio === "1:1") {
      content.aspectRatio = "1/1";
    } else if (content.aspectRatio === "21:9") {
      content.aspectRatio = "21/9";
    }
  }

  // Video normalizations
  if (element.type === "video") {
    if (!content.videoUrl && content.url) {
      content.videoUrl = content.url;
    }
    if (!content.url && content.videoUrl) {
      content.url = content.videoUrl;
    }
    if (content.aspectRatio === "16:9") {
      content.aspectRatio = "16/9";
    }
  }

  // Icon normalizations
  if (element.type === "icon") {
    if (!content.icon && content.name) {
      content.icon = content.name;
    }
    if (!content.name && content.icon) {
      content.name = content.icon;
    }
    if (content.layout === "stacked") {
      content.layout = "vertical";
    }
  }

  const style = { ...(element.style || {}) };
  if (style.maxWidth === "16ch" || style.maxWidth === "55ch") {
    delete style.maxWidth;
  }
  if (style.background) {
    style.background = normalizeBackgroundConfig(style.background);
  }

  const normalizedChildren = Array.isArray(element.children)
    ? element.children.map(normalizePageElement)
    : undefined;

  return {
    ...element,
    content,
    style,
    ...(normalizedChildren !== undefined ? { children: normalizedChildren } : {}),
  };
}

/**
 * Normalizes all elements and theme in a landing page configuration for forward and backward compatibility.
 */
export function normalizeLandingPageConfig(config: StorefrontLandingPageConfig): StorefrontLandingPageConfig {
  if (!config || !Array.isArray(config.sections)) return config;

  const rawTheme = config.theme;
  const normalizedPresetId: ColorPresetId =
    rawTheme?.presetId && rawTheme.presetId in COLOR_PRESETS
      ? rawTheme.presetId
      : "modern-minimalist";
  const normalizedMode: LandingPageThemeMode =
    rawTheme?.mode && ["light", "dark", "default", "disabled"].includes(rawTheme.mode)
      ? rawTheme.mode
      : "default";

  const defaultColors = getPaletteColors(normalizedPresetId, normalizedMode);
  const normalizedColors: ColorTokens = {
    ...defaultColors,
    ...(rawTheme?.colors || {}),
  };

  const normalizedTheme: LandingPageTheme = {
    designTheme: normalizeDesignThemeId(rawTheme?.designTheme),
    appearanceToggle: rawTheme?.appearanceToggle === true,
    presetId: normalizedPresetId,
    mode: normalizedMode,
    colors: normalizedColors,
    typography: rawTheme?.typography || {
      headingFont: "display",
      bodyFont: "sans",
      scale: "md",
      headingWeight: "bold",
      bodyWeight: "normal",
    },
    animations: rawTheme?.animations || {
      enabled: true,
      intensity: "medium",
    },
    buttons: rawTheme?.buttons || {
      shape: "rounded",
      variant: "solid",
      hoverEffect: "lift",
    },
    background: normalizeBackgroundConfig(rawTheme?.background),
    layout: rawTheme?.layout,
  };

  return {
    ...config,
    theme: normalizedTheme,
    sections: config.sections.map((section) => ({
      ...section,
      ...(section.styles
        ? {
            styles: {
              ...section.styles,
              ...(section.styles.background
                ? { background: normalizeBackgroundConfig(section.styles.background) }
                : {}),
            },
          }
        : {}),
      elements: Array.isArray(section.elements)
        ? section.elements.map(normalizePageElement)
        : section.elements,
    })),
  };
}

export function createDefaultLandingPageConfig(storeName: string): StorefrontLandingPageConfig {
  return {
    version: 2,
    theme: {
      designTheme: "rustic-heritage",
      appearanceToggle: false,
      mode: "default",
      presetId: "modern-minimalist",
      colors: { ...DEFAULT_THEME_COLORS },
      typography: {
        headingFont: "display",
        bodyFont: "sans",
        scale: "md",
        headingWeight: "bold",
        bodyWeight: "normal",
      },
      animations: {
        enabled: true,
        intensity: "medium",
      },
      buttons: {
        shape: "rounded",
        variant: "solid",
        hoverEffect: "lift",
      },
    },
    sections: [
      {
        id: "hero_default",
        type: "hero",
        title: "Hero Banner",
        isVisible: true,
        animation: { preset: "fade-up", intensity: "medium" },
        styles: {
          paddingTop: "xl",
          paddingBottom: "xl",
          alignment: "left",
        },
        layout: {
          mode: "auto",
          containerWidth: "standard",
          horizontalAlignment: "left",
          gap: "md",
        },
        elements: [
          {
            id: "el_hero_badge",
            type: "badge",
            label: "Eyebrow Badge",
            isVisible: true,
            content: { text: "NEW SEASONAL ESSENTIALS", icon: "sparkles", variant: "accent" },
            style: { fontSize: "xs", fontWeight: "bold" },
          },
          {
            id: "el_hero_headline",
            type: "heading",
            label: "Main Headline",
            isVisible: true,
            content: { text: `${storeName} made memorable.`, level: "h1" },
            style: { fontSize: "5xl", textAlign: "left" },
          },
          {
            id: "el_hero_subheading",
            type: "paragraph",
            label: "Subheading Paragraph",
            isVisible: true,
            content: {
              text: "Thoughtful pieces, beautiful details, and lasting craftsmanship. Handcrafted in small batches with sustainable materials.",
            },
            style: { fontSize: "lg", lineHeight: "relaxed" },
          },
          {
            id: "el_hero_cta",
            type: "button",
            label: "Shop Now Button",
            isVisible: true,
            content: { label: "Shop the collection", link: "/products", showArrow: true },
          },
        ],
        config: {
          headline: `${storeName} made memorable.`,
          subheading: "Thoughtful pieces, beautiful details, and lasting craftsmanship.",
          eyebrow: "Curated for the everyday",
          ctaText: "Shop the collection",
          ctaLink: "/products",
          badge: "NEW SEASONAL ESSENTIALS",
        },
      },
      {
        id: "trust_default",
        type: "testimonials",
        title: "Trust Badges & Quotes",
        isVisible: true,
        animation: { preset: "fade-up", intensity: "subtle" },
        styles: {
          paddingTop: "md",
          paddingBottom: "md",
        },
        layout: {
          mode: "stack",
          containerWidth: "standard",
          horizontalAlignment: "center",
          gap: "lg",
        },
        elements: [
          {
            id: "el_trust_heading",
            type: "heading",
            label: "Trust Title",
            isVisible: true,
            content: { text: "Why customers choose us", level: "h2" },
            style: { fontSize: "3xl", textAlign: "center" },
          },
          {
            id: "el_trust_sub",
            type: "paragraph",
            label: "Trust Subtitle",
            isVisible: true,
            content: { text: "Uncompromising standards from studio to doorstep" },
            style: { fontSize: "base", textAlign: "center" },
          },
        ],
        config: {
          heading: "Why customers choose us",
          subtitle: "Uncompromising standards from studio to doorstep",
          badges: [
            { icon: "sparkles", title: "Considered Design", description: "Thoughtfully engineered with clean lines." },
            { icon: "check", title: "Small-Batch Quality", description: "Produced in limited quantities." },
            { icon: "truck", title: "Delivered With Care", description: "Fast tracked shipping in eco-friendly packaging." },
            { icon: "shield", title: "Verified & Secure", description: "Instant order confirmation backed by encrypted checkout." },
          ],
          items: [
            {
              quote: "The kind of shop that makes you want to refresh your whole space.",
              author: "A happy customer",
              role: "Verified Buyer",
              rating: 5,
            },
          ],
        },
      },
      {
        id: "featured_products_default",
        type: "featured_products",
        title: "Featured Products Grid",
        isVisible: true,
        animation: { preset: "stagger", intensity: "medium" },
        styles: {
          paddingTop: "lg",
          paddingBottom: "lg",
        },
        layout: {
          mode: "stack",
          containerWidth: "standard",
          gap: "md",
        },
        elements: [
          {
            id: "el_featured_heading",
            type: "heading",
            label: "Grid Header",
            isVisible: true,
            content: { text: "Favourites, for good reason.", level: "h2" },
            style: { fontSize: "3xl" },
          },
          {
            id: "el_featured_grid",
            type: "product_grid",
            label: "Catalog Grid",
            isVisible: true,
            content: { columns: 4, limit: 8, showPrice: true, showBadge: true, viewAllLink: "/products" },
          },
        ],
        config: {
          heading: "Favourites, for good reason.",
          subtitle: "Explore our most sought-after pieces and latest releases.",
          source: "all",
          columns: 4,
          limit: 8,
          showPrice: true,
          showBadge: true,
          viewAllLink: "/products",
        },
      },
      {
        id: "promo_banner_default",
        type: "promotional_banner",
        title: "Announcement Strip",
        isVisible: true,
        animation: { preset: "fade-in", intensity: "subtle" },
        styles: {
          paddingTop: "sm",
          paddingBottom: "sm",
        },
        layout: {
          mode: "row",
          containerWidth: "standard",
          horizontalAlignment: "space-between",
          verticalAlignment: "center",
          gap: "md",
        },
        elements: [
          {
            id: "el_promo_badge",
            type: "badge",
            label: "Limited Tag",
            isVisible: true,
            content: { text: "LIMITED TIME", variant: "accent" },
          },
          {
            id: "el_promo_text",
            type: "heading",
            label: "Promo Message",
            isVisible: true,
            content: { text: "Complimentary shipping on orders over $75 • Use code WELCOME20", level: "h4" },
            style: { fontSize: "base", fontWeight: "semibold" },
          },
          {
            id: "el_promo_btn",
            type: "button",
            label: "Shop Now Button",
            isVisible: true,
            content: { label: "Shop Sale", link: "/products" },
          },
        ],
        config: {
          bannerText: "Complimentary shipping on orders over $75",
          highlightCode: "WELCOME20",
          badgeText: "LIMITED TIME",
          link: "/products",
          style: "accent",
        },
      },
      {
        id: "editorial_default",
        type: "editorial",
        title: "Editorial Story",
        isVisible: true,
        animation: { preset: "fade-up", intensity: "medium" },
        styles: {
          paddingTop: "xl",
          paddingBottom: "xl",
        },
        layout: {
          mode: "columns-2",
          containerWidth: "standard",
          columnsRatio: "50_50",
          verticalAlignment: "center",
          gap: "xl",
        },
        elements: [
          {
            id: "el_editorial_heading",
            type: "heading",
            label: "Story Title",
            isVisible: true,
            content: { text: "Crafted with Intention & Care", level: "h2" },
            style: { fontSize: "4xl" },
          },
          {
            id: "el_editorial_para",
            type: "paragraph",
            label: "Story Body",
            isVisible: true,
            content: {
              text: "We partner with local artisans and sustainable suppliers to ensure every material is responsibly harvested and constructed to endure daily life.",
            },
            style: { fontSize: "base", lineHeight: "relaxed" },
          },
        ],
        config: {
          heading: "Crafted with Intention & Care",
          description: "We partner with local artisans and sustainable suppliers to ensure every material is responsibly harvested and constructed to endure daily life.",
          secondaryText: "From tactile textures to durable finishes, our collection is curated to bring balance and warmth into your rituals.",
          imagePosition: "right",
          imageAspectRatio: "portrait",
          ctaText: "Explore our story",
          ctaLink: "/about",
        },
      },
      {
        id: "newsletter_default",
        type: "newsletter",
        title: "Newsletter Subscription",
        isVisible: true,
        animation: { preset: "fade-up", intensity: "subtle" },
        styles: {
          paddingTop: "lg",
          paddingBottom: "lg",
        },
        layout: {
          mode: "stack",
          containerWidth: "narrow",
          horizontalAlignment: "center",
          gap: "md",
        },
        elements: [
          {
            id: "el_news_heading",
            type: "heading",
            label: "Newsletter Heading",
            isVisible: true,
            content: { text: "Stay in the loop", level: "h2" },
            style: { fontSize: "3xl", textAlign: "center" },
          },
          {
            id: "el_news_sub",
            type: "paragraph",
            label: "Newsletter Subtitle",
            isVisible: true,
            content: { text: "Be the first to hear about small-batch drops, private sales, and seasonal lookbooks." },
            style: { fontSize: "base", textAlign: "center" },
          },
        ],
        config: {
          heading: "Stay in the loop",
          description: "Be the first to hear about small-batch drops, private sales, and seasonal lookbooks.",
          placeholder: "Enter your email address...",
          buttonText: "Subscribe",
          disclaimer: "No spam, unsubscribe anytime with one click.",
        },
      },
    ],
  };
}


// ---------------------------------------------------------------------------
// Appearance (light/dark) resolution
// ---------------------------------------------------------------------------

export type StorefrontAppearance = "light" | "dark";

export function isStorefrontAppearance(value: unknown): value is StorefrontAppearance {
  return value === "light" || value === "dark";
}

/**
 * The appearance a visitor sees before they have chosen anything: the merchant's
 * configured default, or the theme's own default when the merchant left it on a legacy
 * value ("default" / "disabled").
 */
export function getDefaultAppearance(theme?: LandingPageTheme): StorefrontAppearance {
  if (theme?.mode === "light" || theme?.mode === "dark") {
    return theme.mode;
  }
  return getDesignTheme(theme?.designTheme).defaultAppearance;
}

/**
 * Chooses the appearance to render. The visitor's choice and the system preference
 * are honoured only when the merchant enabled the appearance toggle; otherwise the
 * merchant default always wins.
 */
export function resolveAppearance(
  theme: LandingPageTheme | undefined,
  visitorChoice?: StorefrontAppearance | null,
  systemPreference?: StorefrontAppearance | null,
): StorefrontAppearance {
  if (theme?.appearanceToggle === true) {
    if (isStorefrontAppearance(visitorChoice)) return visitorChoice;
    if (isStorefrontAppearance(systemPreference)) return systemPreference;
  }
  return getDefaultAppearance(theme);
}

function sameColors(a: ColorTokens | undefined, b: ColorTokens): boolean {
  if (!a) return false;
  return (Object.keys(b) as (keyof ColorTokens)[]).every((key) => a[key] === b[key]);
}

/**
 * Returns the theme re-expressed for a given appearance. Palette colours that are still
 * the curated preset values are swapped for the preset's other variant; a merchant's own
 * brand colours (primary, secondary, button text) are kept and only the neutral surfaces
 * follow the appearance. The design theme itself never changes.
 */
export function applyAppearanceToTheme(
  theme: LandingPageTheme,
  appearance: StorefrontAppearance,
): LandingPageTheme {
  const currentMode: StorefrontAppearance = getDefaultAppearance(theme);
  if (theme.mode === appearance) {
    return theme;
  }

  const presetId = theme.presetId in COLOR_PRESETS ? theme.presetId : "modern-minimalist";
  const target = getPaletteColors(presetId, appearance);
  const current = getPaletteColors(presetId, theme.mode === "light" || theme.mode === "dark" ? theme.mode : currentMode);
  const pristine = sameColors(theme.colors, current) || sameColors(theme.colors, getPaletteColors(presetId, theme.mode));

  // A value that points at a platform variable (the legacy "default" palette stores
  // `var(--color-primary, ...)`) is not a merchant brand colour. Carrying it over would
  // make the storefront follow the platform's own light/dark tokens instead of the
  // appearance being resolved here, so it falls back to the palette.
  const brand = (value: string | undefined, fallback: string): string =>
    value && !value.trim().startsWith("var(") ? value : fallback;

  const colors: ColorTokens = pristine
    ? target
    : {
        ...target,
        primary: brand(theme.colors.primary, target.primary),
        secondary: brand(theme.colors.secondary, target.secondary),
        buttonText: brand(theme.colors.buttonText, target.buttonText),
      };

  return { ...theme, mode: appearance, colors };
}

/**
 * Switches the design theme of a landing-page theme without touching any content.
 *
 * Sections, products, text and images live outside `theme`, so they are untouched by
 * construction. Within the theme only the palette may change: when the merchant is still
 * on an untouched curated palette it moves to the new theme's recommended one (in the
 * appearance already in effect); a customised palette is always left exactly as is.
 * Rustic Heritage carries no recommended palette, so selecting it changes nothing else.
 */
export function applyDesignThemeToTheme(
  theme: LandingPageTheme,
  designThemeId: DesignThemeId,
): LandingPageTheme {
  const definition = getDesignTheme(designThemeId);
  const next: LandingPageTheme = { ...theme, designTheme: definition.id };

  const palette = definition.recommendedPalette;
  if (!palette) {
    return next;
  }

  const currentPreset: ColorPresetId = theme.presetId in COLOR_PRESETS ? theme.presetId : "modern-minimalist";
  const appearance: StorefrontAppearance =
    theme.mode === "light" || theme.mode === "dark" ? theme.mode : definition.defaultAppearance;
  const pristine =
    sameColors(theme.colors, getPaletteColors(currentPreset, theme.mode ?? "default")) ||
    sameColors(theme.colors, getPaletteColors(currentPreset, appearance));

  if (!pristine) {
    return next;
  }

  return {
    ...next,
    presetId: palette,
    mode: appearance,
    colors: getPaletteColors(palette, appearance),
  };
}
