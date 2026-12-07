import {
  hasExplicitHeadingWeightOverride,
  resolveBackgroundGradientCss,
  resolveFontWeightCss,
  type BackgroundConfig,
  type LandingPageTheme,
} from "@calcart/stores/landing-page";

export type FontCategory = "sans-serif" | "serif" | "display" | "monospace";

export interface FontDefinition {
  id: string;
  name: string;
  category: FontCategory;
  family: string;
  googleFont: string;
  weights: number[];
  sampleText: string;
  tags: string[];
  isVariable?: boolean;
}

export const FONT_LIBRARY: FontDefinition[] = [
  {
    id: "inter",
    name: "Inter",
    category: "sans-serif",
    family: "var(--font-ds-inter, 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif)",
    googleFont: "Inter:wght@300;400;500;600;700;800;900",
    weights: [300, 400, 500, 600, 700, 800, 900],
    sampleText: "High-density clean geometric commerce",
    tags: ["modern", "clean", "neutral", "tech", "readable", "versatile"],
    isVariable: true,
  },
  {
    id: "playfair-display",
    name: "Playfair Display",
    category: "serif",
    family: "'Playfair Display', Georgia, Cambria, serif",
    googleFont: "Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,600",
    weights: [400, 500, 600, 700, 800, 900],
    sampleText: "Haute Couture & Curated Luxury",
    tags: ["luxury", "editorial", "high-contrast", "fashion", "headline", "classic"],
    isVariable: true,
  },
  {
    id: "plus-jakarta-sans",
    name: "Plus Jakarta Sans",
    category: "sans-serif",
    family: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    googleFont: "Plus+Jakarta+Sans:wght@300;400;500;600;700;800",
    weights: [300, 400, 500, 600, 700, 800],
    sampleText: "Modern digital craft and fluid motion",
    tags: ["modern", "tech", "friendly", "geometric", "ui", "contemporary"],
    isVariable: true,
  },
  {
    id: "cinzel",
    name: "Cinzel",
    category: "display",
    family: "'Cinzel', 'Times New Roman', Georgia, serif",
    googleFont: "Cinzel:wght@400;500;600;700;800;900",
    weights: [400, 500, 600, 700, 800, 900],
    sampleText: "ROYAL HERITAGE & ARCHIVAL GOODS",
    tags: ["classical", "roman", "luxury", "monumental", "jewelry", "premium"],
    isVariable: true,
  },
  {
    id: "space-grotesk",
    name: "Space Grotesk",
    category: "display",
    family: "var(--font-ds-space-grotesk, 'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif)",
    googleFont: "Space+Grotesk:wght@300;400;500;600;700",
    weights: [300, 400, 500, 600, 700],
    sampleText: "Next-generation spatial electronics",
    tags: ["tech", "brutalist", "geometric", "cyber", "headline", "bold"],
    isVariable: true,
  },
  {
    id: "lora",
    name: "Lora",
    category: "serif",
    family: "'Lora', Georgia, 'Times New Roman', serif",
    googleFont: "Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500",
    weights: [400, 500, 600, 700],
    sampleText: "Thoughtful stories and organic materials",
    tags: ["literary", "editorial", "warm", "organic", "storytelling", "calligraphy"],
    isVariable: true,
  },
  {
    id: "outfit",
    name: "Outfit",
    category: "sans-serif",
    family: "'Outfit', -apple-system, BlinkMacSystemFont, sans-serif",
    googleFont: "Outfit:wght@300;400;500;600;700;800;900",
    weights: [300, 400, 500, 600, 700, 800, 900],
    sampleText: "Vibrant lifestyle and everyday essentials",
    tags: ["friendly", "vibrant", "geometric", "clean", "apparel", "modern"],
    isVariable: true,
  },
  {
    id: "cormorant-garamond",
    name: "Cormorant Garamond",
    category: "serif",
    family: "var(--font-ds-cormorant, 'Cormorant Garamond', Garamond, serif)",
    googleFont: "Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400;1,600",
    weights: [300, 400, 500, 600, 700],
    sampleText: "Archival Botanicals & Fine Fragrance",
    tags: ["renaissance", "traditional", "prestigious", "whisper", "delicate", "heritage"],
    isVariable: true,
  },
  {
    id: "jetbrains-mono",
    name: "JetBrains Mono",
    category: "monospace",
    family: "'JetBrains Mono', 'Fira Code', Menlo, monospace",
    googleFont: "JetBrains+Mono:wght@300;400;500;600;700;800",
    weights: [300, 400, 500, 600, 700, 800],
    sampleText: "SYS_REQ: 256-bit encryption verified",
    tags: ["technical", "developer", "precise", "code", "cyber", "hardware"],
    isVariable: true,
  },
  {
    id: "bricolage-grotesque",
    name: "Bricolage Grotesque",
    category: "display",
    family: "var(--font-ds-bricolage, 'Bricolage Grotesque', sans-serif)",
    googleFont: "Bricolage+Grotesque:opsz,wght@12..96,300..800",
    weights: [300, 400, 500, 600, 700, 800],
    sampleText: "Distinctive Character & Visual Punch",
    tags: ["expressive", "quirky", "character", "bold", "poster", "contemporary"],
    isVariable: true,
  },
  {
    id: "fraunces",
    name: "Fraunces",
    category: "serif",
    family: "var(--font-atelier-serif, 'Fraunces', Georgia, serif)",
    googleFont: "Fraunces:opsz,wght@9..144,300..900",
    weights: [300, 400, 500, 600, 700, 800, 900],
    sampleText: "Warm Artisanal Handcrafted Goods",
    tags: ["warm", "soft", "artisanal", "retro", "heritage", "cozy"],
    isVariable: true,
  },
  {
    id: "syne",
    name: "Syne",
    category: "display",
    family: "'Syne', -apple-system, BlinkMacSystemFont, sans-serif",
    googleFont: "Syne:wght@400;500;600;700;800",
    weights: [400, 500, 600, 700, 800],
    sampleText: "AVANT-GARDE DESIGN & CONCEPT STORE",
    tags: ["bold", "fashion", "art", "expressive", "avant-garde", "poster"],
    isVariable: true,
  },
  {
    id: "dm-sans",
    name: "DM Sans",
    category: "sans-serif",
    family: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    googleFont: "DM+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,400",
    weights: [300, 400, 500, 600, 700, 800, 900],
    sampleText: "Crisp readability across every device",
    tags: ["minimalist", "geometric", "clean", "body", "high-contrast"],
    isVariable: true,
  },
  {
    id: "merriweather",
    name: "Merriweather",
    category: "serif",
    family: "'Merriweather', Georgia, serif",
    googleFont: "Merriweather:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,300",
    weights: [300, 400, 500, 600, 700, 800, 900],
    sampleText: "Pleasant long-form reading experience",
    tags: ["readable", "editorial", "body", "classic", "robust"],
    isVariable: true,
  },
  {
    id: "space-mono",
    name: "Space Mono",
    category: "monospace",
    family: "'Space Mono', monospace",
    googleFont: "Space+Mono:ital,wght@0,400;0,700;1,400",
    weights: [400, 700],
    sampleText: "SERIAL: 8492-AX // LIMITED BATCH",
    tags: ["brutalist", "quirky", "retro", "typewriter", "monospace"],
  },
  {
    id: "montserrat",
    name: "Montserrat",
    category: "sans-serif",
    family: "'Montserrat', -apple-system, BlinkMacSystemFont, sans-serif",
    googleFont: "Montserrat:wght@300;400;500;600;700;800;900",
    weights: [300, 400, 500, 600, 700, 800, 900],
    sampleText: "Urban architectural posters and badges",
    tags: ["architectural", "clean", "urban", "modern", "solid"],
    isVariable: true,
  },
  {
    id: "jost",
    name: "Jost",
    category: "sans-serif",
    family: "var(--font-ds-jost, 'Jost', -apple-system, BlinkMacSystemFont, sans-serif)",
    googleFont: "Jost:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,400",
    weights: [300, 400, 500, 600, 700, 800, 900],
    sampleText: "Futurist geometric clarity and poise",
    tags: ["geometric", "modern", "editorial", "minimal", "futura"],
    isVariable: true,
  },
  {
    id: "fredoka",
    name: "Fredoka",
    category: "display",
    family: "var(--font-ds-fredoka, 'Fredoka', system-ui, sans-serif)",
    googleFont: "Fredoka:wght@300;400;500;600;700",
    weights: [300, 400, 500, 600, 700],
    sampleText: "Playful rounded curves and bold joy",
    tags: ["playful", "rounded", "pop", "friendly", "bubbly"],
    isVariable: true,
  },
];

export const LEGACY_FONT_MAP: Record<string, string> = {
  display: "bricolage-grotesque",
  sans: "inter",
  serif: "fraunces",
  mono: "jetbrains-mono",
  cormorant: "cormorant-garamond",
  bricolage: "bricolage-grotesque",
};

export const ALL_FONT_WEIGHT_OPTIONS: Array<{
  token: "light" | "normal" | "medium" | "semibold" | "bold" | "extrabold" | "black";
  numeric: number;
  label: string;
}> = [
  { token: "light", numeric: 300, label: "Light (300)" },
  { token: "normal", numeric: 400, label: "Normal (400)" },
  { token: "medium", numeric: 500, label: "Medium (500)" },
  { token: "semibold", numeric: 600, label: "Semibold (600)" },
  { token: "bold", numeric: 700, label: "Bold (700)" },
  { token: "extrabold", numeric: 800, label: "Extra Bold (800)" },
  { token: "black", numeric: 900, label: "Black (900)" },
];

export function getFontById(id: string | null | undefined): FontDefinition | undefined {
  if (!id) return undefined;
  const canonicalId = LEGACY_FONT_MAP[id] || id;
  return FONT_LIBRARY.find((f) => f.id === canonicalId || f.name.toLowerCase() === canonicalId.toLowerCase());
}

/**
 * Returns the supported numeric weights for the given font id or legacy alias.
 * Unknown custom fonts default to standard 300..900 options.
 */
export function getFontSupportedWeights(id: string | null | undefined): number[] {
  if (!id) return [300, 400, 500, 600, 700, 800, 900];
  const font = getFontById(id);
  if (font) return font.weights;
  return [300, 400, 500, 600, 700, 800, 900];
}

/**
 * Snaps a requested weight to the closest supported numeric weight of the active font.
 */
export function snapFontWeightToSupported(
  fontId: string | null | undefined,
  numericWeight: number,
): number {
  const supported = getFontSupportedWeights(fontId);
  if (supported.includes(numericWeight)) return numericWeight;
  let closest = supported[0] ?? 400;
  let bestDist = Math.abs(closest - numericWeight);
  for (const w of supported) {
    const dist = Math.abs(w - numericWeight);
    // CSS font matching: break equidistant ties toward heavier weight when >= 500, lighter otherwise
    if (dist < bestDist || (dist === bestDist && (numericWeight >= 500 ? w > closest : w < closest))) {
      closest = w;
      bestDist = dist;
    }
  }
  return closest;
}

/**
 * Extracts every font id referenced anywhere in a landing page config (theme + nested elements).
 */
export function collectLandingPageFontIds(config: {
  theme?: {
    typography?: {
      headingFont?: string;
      bodyFont?: string;
      customFonts?: string[];
    };
  };
  sections?: Array<{
    elements?: Array<{
      style?: { fontFamily?: string };
      children?: unknown[];
    }>;
  }>;
}): string[] {
  const fonts = new Set<string>();
  const typ = config?.theme?.typography;
  if (typ?.headingFont) fonts.add(typ.headingFont);
  if (typ?.bodyFont) fonts.add(typ.bodyFont);
  if (Array.isArray(typ?.customFonts)) {
    for (const f of typ.customFonts) {
      if (f) fonts.add(f);
    }
  }

  const walkElements = (elements: unknown) => {
    if (!Array.isArray(elements)) return;
    for (const rawEl of elements) {
      if (!rawEl || typeof rawEl !== "object") continue;
      const el = rawEl as { style?: { fontFamily?: string }; children?: unknown[] };
      if (el.style?.fontFamily) {
        fonts.add(el.style.fontFamily);
      }
      if (Array.isArray(el.children)) {
        walkElements(el.children);
      }
    }
  };

  if (Array.isArray(config?.sections)) {
    for (const sec of config.sections) {
      walkElements(sec.elements);
    }
  }

  return Array.from(fonts);
}

export function resolveFontFamily(idOrName: string | null | undefined, fallback = "sans-serif"): string {
  if (!idOrName) return fallback;
  const font = getFontById(idOrName);
  if (font) return font.family;

  // Check legacy keywords
  if (idOrName === "serif") return "Georgia, 'Times New Roman', serif";
  if (idOrName === "mono") return "'Courier New', Courier, monospace";
  if (idOrName === "display") return "var(--font-display, var(--font-sans, sans-serif))";
  if (idOrName === "sans") return "var(--font-sans, system-ui, sans-serif)";

  return `'${idOrName}', ${fallback}`;
}

export function getGoogleFontsUrl(fontIds: Array<string | null | undefined>): string | null {
  const families: string[] = [];
  const seen = new Set<string>();

  for (const id of fontIds) {
    if (!id) continue;
    const font = getFontById(id);
    if (font && !seen.has(font.id)) {
      seen.add(font.id);
      families.push(`family=${font.googleFont}`);
    }
  }

  if (families.length === 0) return null;
  return `https://fonts.googleapis.com/css2?${families.join("&")}&display=swap`;
}

/**
 * Resolves theme-level heading & body weight CSS variables with font capability snapping.
 * Preserves design-theme default weights unless the merchant explicitly overrode headingWeight.
 */
export function resolveTypographyCssVars(
  theme: LandingPageTheme | undefined,
  semanticCssVars: Record<string, string>,
  designThemeTokens: Record<string, string>,
): {
  headingWeight: string;
  bodyWeight: string;
  explicitHeadingWeight: boolean;
  vars: Record<string, string>;
} {
  if (theme?.mode === "disabled") {
    return {
      headingWeight: "700",
      bodyWeight: "400",
      explicitHeadingWeight: false,
      vars: {},
    };
  }

  const headingFontId = theme?.typography?.headingFont;
  const bodyFontId = theme?.typography?.bodyFont;
  const explicitHeadingWeight = hasExplicitHeadingWeightOverride(theme);

  const rawHeadingNum = Number(
    semanticCssVars["--landing-heading-weight"] ??
      designThemeTokens["--ds-heading-weight"] ??
      "700",
  );
  const headingWeight =
    headingFontId && explicitHeadingWeight
      ? String(snapFontWeightToSupported(headingFontId, rawHeadingNum))
      : semanticCssVars["--landing-heading-weight"] ??
        designThemeTokens["--ds-heading-weight"] ??
        "700";

  const rawBodyNum = Number(semanticCssVars["--landing-body-weight"] ?? "400");
  const bodyWeight =
    bodyFontId && theme?.typography?.bodyWeight
      ? String(snapFontWeightToSupported(bodyFontId, rawBodyNum))
      : semanticCssVars["--landing-body-weight"] ?? "400";

  const vars: Record<string, string> = {
    "--landing-heading-weight": headingWeight,
    "--landing-body-weight": bodyWeight,
    ...(explicitHeadingWeight ? { "--ds-heading-weight": headingWeight } : {}),
  };

  return { headingWeight, bodyWeight, explicitHeadingWeight, vars };
}

/**
 * Resolves an element-level fontWeight into a numeric weight (100..900),
 * snapping to the closest weight supported by the element's custom font family if set.
 */
export function resolveElementFontWeight(
  fontWeight: string | undefined,
  fontFamily?: string,
): number | undefined {
  if (!fontWeight) return undefined;
  const resolved = resolveFontWeightCss(fontWeight, "");
  if (!resolved) return undefined;
  const numeric = Number(resolved);
  if (!Number.isFinite(numeric) || numeric < 100 || numeric > 900) {
    return undefined;
  }
  return fontFamily ? snapFontWeightToSupported(fontFamily, numeric) : numeric;
}

export function getBackgroundPresentation(
  bg?: BackgroundConfig | null,
  fallbackColor?: string,
): {
  outerStyle: { background?: string; backgroundColor?: string };
  backdropStyle?: {
    background?: string;
    backgroundColor?: string;
    backgroundImage?: string;
    backgroundSize?: string;
    backgroundPosition?: string;
    backgroundRepeat?: string;
    opacity?: number;
    filter?: string;
  };
  overlayStyle?: { backgroundColor: string; opacity: number };
} {
  const opacityRatio = typeof bg?.opacity === "number" ? Math.min(100, Math.max(0, bg.opacity)) / 100 : 1;

  if (bg?.type === "gradient") {
    const grad = resolveBackgroundGradientCss(bg);
    if (grad) {
      if (opacityRatio < 1) {
        return { outerStyle: {}, backdropStyle: { background: grad, opacity: opacityRatio } };
      }
      return { outerStyle: { background: grad } };
    }
  }

  if (bg?.type === "image" && bg.imageUrl) {
    return {
      outerStyle: {},
      backdropStyle: {
        backgroundImage: `url(${bg.imageUrl})`,
        backgroundSize: bg.size || "cover",
        backgroundPosition: bg.position || "center",
        backgroundRepeat: bg.repeat || "no-repeat",
        opacity: opacityRatio,
        filter: bg.blur ? `blur(${bg.blur}px)` : undefined,
      },
      ...(bg.overlayColor
        ? {
            overlayStyle: {
              backgroundColor: bg.overlayColor,
              opacity: typeof bg.overlayOpacity === "number" ? bg.overlayOpacity / 100 : 0.4,
            },
          }
        : {}),
    };
  }

  const color = bg?.type === "color" ? bg.color || fallbackColor : fallbackColor;
  if (color) {
    if (opacityRatio < 1) {
      return { outerStyle: {}, backdropStyle: { backgroundColor: color, opacity: opacityRatio } };
    }
    return { outerStyle: { backgroundColor: color } };
  }

  return { outerStyle: {} };
}
