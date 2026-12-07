import type { ValidationError } from "./index.js";

export const GRADIENT_TYPES = ["linear", "radial", "conic"] as const;
export type GradientType = (typeof GRADIENT_TYPES)[number];

export const GRADIENT_RADIAL_SHAPES = ["circle", "ellipse"] as const;
export type GradientRadialShape = (typeof GRADIENT_RADIAL_SHAPES)[number];

export interface GradientStop {
  /** Hex (#RRGGBB) or safe CSS color string. */
  color: string;
  /** Stop position along the gradient axis (0 to 100 percent). */
  position: number;
  /** Optional per-stop alpha opacity (0 to 100 percent). Defaults to 100. */
  opacity?: number;
}

export interface GradientConfig {
  type: GradientType;
  /** Angle in degrees (0-360) for linear gradients and conic starting angle. */
  angle?: number;
  /** Shape for radial gradients. */
  radialShape?: GradientRadialShape;
  /** Position for radial/conic center (e.g. "center", "top left", "50% 0%"). */
  radialPosition?: string;
  /** Color stops ordered or positioned along 0..100%. */
  stops: GradientStop[];
  /** Optional cached compiled CSS string. */
  css?: string;
}

export const RADIAL_POSITIONS = [
  "center",
  "top",
  "bottom",
  "left",
  "right",
  "top left",
  "top right",
  "bottom left",
  "bottom right",
] as const;

const FORBIDDEN_CSS_TOKENS_RE =
  /(?:url|expression|javascript|vbscript|data|@import|-moz-binding|behavior)\s*(?:\(|:)/i;
const UNSAFE_CSS_CHARS_RE = /[;{}`<>\\'"\r\n]|\/\*|\*\//;
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const FUNC_COLOR_RE = /^(?:rgba?|hsla?|oklch|oklab|hwb)\(\s*[a-zA-Z0-9%.,+\-/\s]+\s*\)$/i;
const COLOR_MIX_RE = /^color-mix\(\s*in\s+(?:srgb|srgb-linear|oklab|oklch|hsl|hwb)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?\s*,\s*[^;{}<>\\'"]+\s*,\s*[^;{}<>\\'"]+\s*\)$/i;
const CSS_VAR_RE = /^var\(\s*--[a-zA-Z0-9_-]{1,64}(?:\s*,\s*(?:#[0-9a-fA-F]{3,8}|transparent|[a-zA-Z]{3,20}|(?:rgba?|hsla?)\([^()]{1,64}\)))?\s*\)$/;
const NAMED_COLOR_RE = /^[a-zA-Z]{3,20}$/;

const DIRECTION_KEYWORDS: Record<string, number> = {
  top: 0,
  "top right": 45,
  "right top": 45,
  right: 90,
  "bottom right": 135,
  "right bottom": 135,
  bottom: 180,
  "bottom left": 225,
  "left bottom": 225,
  left: 270,
  "top left": 315,
  "left top": 315,
};

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Splits a string by a delimiter character only at parenthesis depth 0.
 */
function splitTopLevel(input: string, delimiter = ","): string[] | null {
  const parts: string[] = [];
  let depth = 0;
  let current = "";

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]!;
    if (ch === "(") {
      depth += 1;
      if (depth > 4) return null;
      current += ch;
    } else if (ch === ")") {
      depth -= 1;
      if (depth < 0) return null;
      current += ch;
    } else if (ch === delimiter && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }

  if (depth !== 0) return null;
  if (current.trim().length > 0) {
    parts.push(current.trim());
  }
  return parts;
}

/**
 * Returns true if the input is a safe, well-formed CSS color literal (no CSS injection).
 */
export function isSafeCssColor(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 96) return false;
  if (UNSAFE_CSS_CHARS_RE.test(trimmed) || FORBIDDEN_CSS_TOKENS_RE.test(trimmed)) {
    return false;
  }
  if (
    HEX_COLOR_RE.test(trimmed) ||
    FUNC_COLOR_RE.test(trimmed) ||
    COLOR_MIX_RE.test(trimmed) ||
    CSS_VAR_RE.test(trimmed) ||
    NAMED_COLOR_RE.test(trimmed)
  ) {
    return true;
  }
  return false;
}

/**
 * Normalizes radial/conic position keywords or coordinates cleanly.
 */
export function sanitizeRadialPosition(position?: string): string {
  if (!position || typeof position !== "string") return "center";
  const cleaned = position.trim().replace(/\s+/g, " ").toLowerCase();
  if ((RADIAL_POSITIONS as readonly string[]).includes(cleaned)) {
    return cleaned;
  }
  if (/^\d{1,3}(?:\.\d+)?%\s+\d{1,3}(?:\.\d+)?%$/.test(cleaned)) {
    return cleaned;
  }
  if (/^[a-z]+\s+\d{1,3}(?:\.\d+)?%$/.test(cleaned) || /^\d{1,3}(?:\.\d+)?%\s+[a-z]+$/.test(cleaned)) {
    return cleaned;
  }
  return "center";
}

function parseHexToRgb(hex: string): { r: number; g: number; b: number; alpha: number } | null {
  const cleaned = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]+$/.test(cleaned)) return null;
  if (cleaned.length === 3 || cleaned.length === 4) {
    const r = parseInt(cleaned[0]! + cleaned[0]!, 16);
    const g = parseInt(cleaned[1]! + cleaned[1]!, 16);
    const b = parseInt(cleaned[2]! + cleaned[2]!, 16);
    const alpha = cleaned.length === 4 ? parseInt(cleaned[3]! + cleaned[3]!, 16) / 255 : 1;
    return { r, g, b, alpha };
  }
  if (cleaned.length === 6 || cleaned.length === 8) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    const alpha = cleaned.length === 8 ? parseInt(cleaned.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, alpha };
  }
  return null;
}

/**
 * Extracts a 6-digit hex color (suitable for HTML color inputs) and 0..100 opacity
 * from any supported CSS color token.
 */
export function colorToHexAndOpacity(color: string, explicitOpacity?: number): { hex: string; opacity: number } {
  const trimmed = (color || "#000000").trim();
  const baseOpacity =
    typeof explicitOpacity === "number" && Number.isFinite(explicitOpacity)
      ? clampNumber(Math.round(explicitOpacity), 0, 100)
      : undefined;

  if (trimmed.toLowerCase() === "transparent") {
    return { hex: "#000000", opacity: baseOpacity ?? 0 };
  }

  const hexRgb = parseHexToRgb(trimmed);
  if (hexRgb) {
    const hex = `#${[hexRgb.r, hexRgb.g, hexRgb.b]
      .map((c) => c.toString(16).padStart(2, "0"))
      .join("")}`;
    return {
      hex,
      opacity: baseOpacity ?? Math.round(hexRgb.alpha * 100),
    };
  }

  const rgbMatch = trimmed.match(
    /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*(\d*(?:\.\d+)?%?))?\s*\)$/i,
  );
  if (rgbMatch) {
    const r = clampNumber(Number(rgbMatch[1]), 0, 255);
    const g = clampNumber(Number(rgbMatch[2]), 0, 255);
    const b = clampNumber(Number(rgbMatch[3]), 0, 255);
    let alpha = 1;
    if (rgbMatch[4] !== undefined) {
      alpha = rgbMatch[4].endsWith("%")
        ? clampNumber(parseFloat(rgbMatch[4]) / 100, 0, 1)
        : clampNumber(parseFloat(rgbMatch[4]), 0, 1);
    }
    const hex = `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
    return { hex, opacity: baseOpacity ?? Math.round(alpha * 100) };
  }

  return { hex: "#1e2230", opacity: baseOpacity ?? 100 };
}

/**
 * Applies a 0..100 opacity percentage onto a safe CSS color string.
 */
export function applyColorOpacity(color: string, opacity?: number): string {
  const safe = isSafeCssColor(color) ? color.trim() : "#000000";
  if (opacity === undefined || !Number.isFinite(opacity) || opacity >= 100) {
    return safe;
  }
  const pct = clampNumber(opacity, 0, 100);
  if (safe.toLowerCase() === "transparent") return "transparent";

  const hexRgb = parseHexToRgb(safe);
  if (hexRgb) {
    const alpha = roundTo(hexRgb.alpha * (pct / 100), 2);
    if (alpha >= 1) {
      return `#${[hexRgb.r, hexRgb.g, hexRgb.b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
    }
    return `rgba(${hexRgb.r}, ${hexRgb.g}, ${hexRgb.b}, ${alpha})`;
  }

  const rgbMatch = safe.match(
    /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*(\d*(?:\.\d+)?%?))?\s*\)$/i,
  );
  if (rgbMatch) {
    const baseAlpha =
      rgbMatch[4] === undefined
        ? 1
        : rgbMatch[4].endsWith("%")
          ? parseFloat(rgbMatch[4]) / 100
          : parseFloat(rgbMatch[4]);
    const finalAlpha = roundTo(clampNumber(baseAlpha * (pct / 100), 0, 1), 2);
    return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${finalAlpha})`;
  }

  if (pct <= 0) return "transparent";
  return `color-mix(in srgb, ${safe} ${roundTo(pct, 1)}%, transparent)`;
}

/**
 * Serializes a structured GradientConfig into a deterministic CSS gradient string.
 */
export function serializeGradientConfig(config: GradientConfig): string {
  const rawStops = Array.isArray(config?.stops) && config.stops.length >= 2
    ? config.stops
    : [
        { color: "#1e2230", position: 0 },
        { color: "#0d0e12", position: 100 },
      ];

  const sortedStops = [...rawStops]
    .map((stop) => ({
      color: applyColorOpacity(stop.color, stop.opacity),
      position: roundTo(clampNumber(Number(stop.position), 0, 100), 1),
    }))
    .sort((a, b) => a.position - b.position);

  const stopsCss = sortedStops.map((s) => `${s.color} ${s.position}%`).join(", ");

  if (config.type === "radial") {
    const shape = config.radialShape === "ellipse" ? "ellipse" : "circle";
    const pos = sanitizeRadialPosition(config.radialPosition);
    return `radial-gradient(${shape} at ${pos}, ${stopsCss})`;
  }

  if (config.type === "conic") {
    const angle = roundTo(((Number(config.angle ?? 0) % 360) + 360) % 360, 1);
    const pos = sanitizeRadialPosition(config.radialPosition);
    return `conic-gradient(from ${angle}deg at ${pos}, ${stopsCss})`;
  }

  const angle = roundTo(((Number(config.angle ?? 135) % 360) + 360) % 360, 1);
  return `linear-gradient(${angle}deg, ${stopsCss})`;
}

/**
 * Splits a single color-stop argument into its color expression and optional trailing position tokens.
 */
function parseGradientStopToken(rawStop: string): { color: string; positions: string[] } | null {
  const trimmed = rawStop.trim();
  if (!trimmed) return null;

  let color = "";
  let rest = "";

  if (/^[a-zA-Z-]+\(/.test(trimmed)) {
    let depth = 0;
    let closeIdx = -1;
    for (let i = 0; i < trimmed.length; i += 1) {
      if (trimmed[i] === "(") depth += 1;
      else if (trimmed[i] === ")") {
        depth -= 1;
        if (depth === 0) {
          closeIdx = i;
          break;
        }
      }
    }
    if (closeIdx === -1) return null;
    color = trimmed.slice(0, closeIdx + 1).trim();
    rest = trimmed.slice(closeIdx + 1).trim();
  } else {
    const tokens = trimmed.split(/\s+/);
    color = tokens[0] || "";
    rest = tokens.slice(1).join(" ").trim();
  }

  if (!isSafeCssColor(color)) return null;

  if (!rest) {
    return { color, positions: [] };
  }

  const posTokens = rest.split(/\s+/).filter(Boolean);
  if (posTokens.length > 2) return null;
  for (const pos of posTokens) {
    if (!/^-?\d+(?:\.\d+)?(?:%|px|em|rem|deg|rad|turn|grad)?$/.test(pos)) {
      return null;
    }
  }

  return { color, positions: posTokens };
}

function isValidGradientGeometryHeader(type: GradientType, rawHeader: string): boolean {
  const header = rawHeader.trim().toLowerCase().replace(/\s+/g, " ");
  if (!header) return false;

  if (type === "linear") {
    if (/^-?\d+(?:\.\d+)?(?:deg|rad|grad|turn)$/.test(header)) return true;
    if (/^to\s+(?:top|bottom|left|right)(?:\s+(?:top|bottom|left|right))?$/.test(header)) {
      return true;
    }
    if (/^in\s+(?:srgb|srgb-linear|oklab|oklch|hsl|hwb)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?$/.test(header)) {
      return true;
    }
    return false;
  }

  if (type === "radial") {
    return /^(?:(?:circle|ellipse|closest-side|closest-corner|farthest-side|farthest-corner|\d+(?:\.\d+)?(?:px|%|em|rem))(?:\s+(?:circle|ellipse|closest-side|closest-corner|farthest-side|farthest-corner|\d+(?:\.\d+)?(?:px|%|em|rem)))?\s*)?(?:at\s+[a-z0-9%.\s-]+)?(?:\s+in\s+[a-z0-9-]+)?$/.test(
      header,
    );
  }

  // conic
  return /^(?:from\s+-?\d+(?:\.\d+)?(?:deg|rad|grad|turn)\s*)?(?:at\s+[a-z0-9%.\s-]+)?(?:\s+in\s+[a-z0-9-]+)?$/.test(
    header,
  );
}

/**
 * Validates and sanitizes an arbitrary CSS gradient string (supports single or layered
 * linear/radial/conic gradients and rejects all non-gradient / injection syntax).
 */
export function sanitizeCssGradientString(
  raw: unknown,
): { valid: boolean; value?: string; error?: string } {
  if (typeof raw !== "string") {
    return { valid: false, error: "Gradient must be a string" };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: "Gradient string cannot be empty" };
  }
  if (trimmed.length > 1024) {
    return { valid: false, error: "Gradient string exceeds 1024 characters" };
  }
  if (UNSAFE_CSS_CHARS_RE.test(trimmed) || FORBIDDEN_CSS_TOKENS_RE.test(trimmed)) {
    return { valid: false, error: "Gradient contains disallowed characters or CSS functions" };
  }

  const layers = splitTopLevel(trimmed, ",");
  if (!layers || layers.length === 0 || layers.length > 4) {
    return { valid: false, error: "Invalid gradient syntax or too many gradient layers" };
  }

  for (const layer of layers) {
    const match = layer.match(/^(?:repeating-)?(linear|radial|conic)-gradient\(([\s\S]+)\)$/i);
    if (!match) {
      return {
        valid: false,
        error: "Gradient must use linear-gradient(...), radial-gradient(...), or conic-gradient(...)",
      };
    }

    const type = match[1]!.toLowerCase() as GradientType;
    const args = splitTopLevel(match[2]!, ",");
    if (!args || args.length < 2) {
      return { valid: false, error: "Gradient must include at least two color stops" };
    }

    let stopStartIdx = 0;
    if (!parseGradientStopToken(args[0]!)) {
      if (!isValidGradientGeometryHeader(type, args[0]!)) {
        return { valid: false, error: `Invalid ${type}-gradient geometry/direction syntax` };
      }
      stopStartIdx = 1;
    }

    const stopArgs = args.slice(stopStartIdx);
    if (stopArgs.length < 2 || stopArgs.length > 12) {
      return { valid: false, error: "Gradient must define between 2 and 12 valid color stops" };
    }

    for (const stopArg of stopArgs) {
      if (!parseGradientStopToken(stopArg)) {
        return { valid: false, error: `Invalid gradient color stop: ${stopArg}` };
      }
    }
  }

  return { valid: true, value: trimmed };
}

/**
 * Parses a legacy CSS gradient string into a structured GradientConfig for the visual editor.
 * Returns null for multi-layer or non-standard CSS gradients so callers can preserve the raw CSS.
 */
export function parseCssGradientToConfig(css: string | null | undefined): GradientConfig | null {
  if (!css || typeof css !== "string") return null;
  const sanitized = sanitizeCssGradientString(css);
  if (!sanitized.valid || !sanitized.value) return null;

  const layers = splitTopLevel(sanitized.value, ",");
  if (!layers || layers.length !== 1) return null;

  const match = layers[0]!.match(/^(linear|radial|conic)-gradient\(([\s\S]+)\)$/i);
  if (!match) return null;

  const type = match[1]!.toLowerCase() as GradientType;
  const args = splitTopLevel(match[2]!, ",");
  if (!args || args.length < 2) return null;

  let angle: number | undefined = type === "linear" ? 180 : type === "conic" ? 0 : undefined;
  let radialShape: GradientRadialShape = "circle";
  let radialPosition = "center";
  let stopStartIdx = 0;

  if (!parseGradientStopToken(args[0]!)) {
    const header = args[0]!.trim().toLowerCase().replace(/\s+/g, " ");
    stopStartIdx = 1;

    if (type === "linear") {
      if (header.startsWith("to ")) {
        const dirKey = header.slice(3).trim();
        angle = DIRECTION_KEYWORDS[dirKey] ?? 180;
      } else {
        const degMatch = header.match(/^(-?\d+(?:\.\d+)?)deg$/);
        const turnMatch = header.match(/^(-?\d+(?:\.\d+)?)turn$/);
        if (degMatch) {
          angle = ((parseFloat(degMatch[1]!) % 360) + 360) % 360;
        } else if (turnMatch) {
          angle = ((parseFloat(turnMatch[1]!) * 360) % 360 + 360) % 360;
        } else {
          return null;
        }
      }
    } else if (type === "radial") {
      if (header.includes("ellipse")) radialShape = "ellipse";
      else radialShape = "circle";
      const atIdx = header.indexOf("at ");
      if (atIdx !== -1) {
        radialPosition = sanitizeRadialPosition(header.slice(atIdx + 3));
      }
    } else if (type === "conic") {
      const fromMatch = header.match(/from\s+(-?\d+(?:\.\d+)?)deg/);
      angle = fromMatch ? ((parseFloat(fromMatch[1]!) % 360) + 360) % 360 : 0;
      const atIdx = header.indexOf("at ");
      if (atIdx !== -1) {
        radialPosition = sanitizeRadialPosition(header.slice(atIdx + 3));
      }
    }
  }

  const rawStops = args.slice(stopStartIdx);
  if (rawStops.length < 2) return null;

  const parsedStops: GradientStop[] = [];
  for (let i = 0; i < rawStops.length; i += 1) {
    const parsed = parseGradientStopToken(rawStops[i]!);
    if (!parsed) return null;

    const { hex, opacity } = colorToHexAndOpacity(parsed.color);
    let position: number;
    if (parsed.positions[0] && parsed.positions[0].endsWith("%")) {
      position = clampNumber(parseFloat(parsed.positions[0]), 0, 100);
    } else {
      position = Math.round((i / (rawStops.length - 1)) * 100);
    }

    parsedStops.push({
      color: parsed.color.startsWith("var(") ? parsed.color : hex,
      position,
      ...(opacity < 100 ? { opacity } : {}),
    });
  }

  const config: GradientConfig = {
    type,
    stops: parsedStops,
    ...(type === "linear" || type === "conic" ? { angle: roundTo(angle ?? 0, 1) } : {}),
    ...(type === "radial" ? { radialShape } : {}),
    ...(type === "radial" || type === "conic" ? { radialPosition } : {}),
  };

  return {
    ...config,
    css: serializeGradientConfig(config),
  };
}

/**
 * Resolves a BackgroundConfig's effective CSS gradient string, preferring structured
 * `gradientConfig` when present and falling back to sanitized legacy `gradient` CSS.
 */
export function resolveBackgroundGradientCss(
  background?: { gradient?: string; gradientConfig?: GradientConfig } | null,
): string | undefined {
  if (!background) return undefined;
  if (
    background.gradientConfig &&
    Array.isArray(background.gradientConfig.stops) &&
    background.gradientConfig.stops.length >= 2
  ) {
    return serializeGradientConfig(background.gradientConfig);
  }
  if (background.gradient) {
    const checked = sanitizeCssGradientString(background.gradient);
    return checked.valid ? checked.value : undefined;
  }
  return undefined;
}

export function validateStructuredGradientConfig(
  input: unknown,
  fieldPath: string,
): ValidationError[] {
  const errors: ValidationError[] = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    errors.push({ field: fieldPath, message: "gradientConfig must be an object" });
    return errors;
  }

  const cfg = input as Record<string, unknown>;
  if (
    typeof cfg.type !== "string" ||
    !(GRADIENT_TYPES as readonly string[]).includes(cfg.type)
  ) {
    errors.push({
      field: `${fieldPath}.type`,
      message: "Gradient type must be 'linear', 'radial', or 'conic'",
    });
  }

  if (cfg.angle !== undefined && (typeof cfg.angle !== "number" || !Number.isFinite(cfg.angle))) {
    errors.push({ field: `${fieldPath}.angle`, message: "Gradient angle must be a finite number" });
  }

  if (
    cfg.radialShape !== undefined &&
    (typeof cfg.radialShape !== "string" ||
      !(GRADIENT_RADIAL_SHAPES as readonly string[]).includes(cfg.radialShape))
  ) {
    errors.push({
      field: `${fieldPath}.radialShape`,
      message: "radialShape must be 'circle' or 'ellipse'",
    });
  }

  if (
    cfg.radialPosition !== undefined &&
    (typeof cfg.radialPosition !== "string" || UNSAFE_CSS_CHARS_RE.test(cfg.radialPosition))
  ) {
    errors.push({
      field: `${fieldPath}.radialPosition`,
      message: "radialPosition must be a safe position keyword or coordinate",
    });
  }

  if (!Array.isArray(cfg.stops) || cfg.stops.length < 2 || cfg.stops.length > 12) {
    errors.push({
      field: `${fieldPath}.stops`,
      message: "Gradient must contain between 2 and 12 color stops",
    });
  } else {
    cfg.stops.forEach((stop, idx) => {
      const stopPath = `${fieldPath}.stops[${idx}]`;
      if (!stop || typeof stop !== "object" || Array.isArray(stop)) {
        errors.push({ field: stopPath, message: "Gradient stop must be an object" });
        return;
      }
      const s = stop as Record<string, unknown>;
      if (!isSafeCssColor(s.color)) {
        errors.push({
          field: `${stopPath}.color`,
          message: "Gradient stop color must be a valid safe CSS color",
        });
      }
      if (
        typeof s.position !== "number" ||
        !Number.isFinite(s.position) ||
        s.position < 0 ||
        s.position > 100
      ) {
        errors.push({
          field: `${stopPath}.position`,
          message: "Gradient stop position must be between 0 and 100",
        });
      }
      if (
        s.opacity !== undefined &&
        (typeof s.opacity !== "number" ||
          !Number.isFinite(s.opacity) ||
          s.opacity < 0 ||
          s.opacity > 100)
      ) {
        errors.push({
          field: `${stopPath}.opacity`,
          message: "Gradient stop opacity must be between 0 and 100",
        });
      }
    });
  }

  if (cfg.css !== undefined) {
    const cssRes = sanitizeCssGradientString(cfg.css);
    if (!cssRes.valid) {
      errors.push({
        field: `${fieldPath}.css`,
        message: cssRes.error || "Invalid gradient CSS string",
      });
    }
  }

  return errors;
}

const VALID_BACKGROUND_TYPES = new Set(["color", "image", "gradient"]);

export function validateBackgroundConfig(
  input: unknown,
  fieldPath: string,
): ValidationError[] {
  const errors: ValidationError[] = [];
  if (input === undefined || input === null) return errors;
  if (typeof input !== "object" || Array.isArray(input)) {
    errors.push({ field: fieldPath, message: "Background configuration must be an object" });
    return errors;
  }

  const bg = input as Record<string, unknown>;
  if (bg.type !== undefined && (typeof bg.type !== "string" || !VALID_BACKGROUND_TYPES.has(bg.type))) {
    errors.push({
      field: `${fieldPath}.type`,
      message: "Background type must be 'color', 'image', or 'gradient'",
    });
  }

  if (bg.color !== undefined && bg.color !== "" && !isSafeCssColor(bg.color)) {
    errors.push({
      field: `${fieldPath}.color`,
      message: "Background color must be a valid safe CSS color",
    });
  }

  if (bg.overlayColor !== undefined && bg.overlayColor !== "" && !isSafeCssColor(bg.overlayColor)) {
    errors.push({
      field: `${fieldPath}.overlayColor`,
      message: "Overlay color must be a valid safe CSS color",
    });
  }

  if (
    bg.opacity !== undefined &&
    (typeof bg.opacity !== "number" || !Number.isFinite(bg.opacity) || bg.opacity < 0 || bg.opacity > 100)
  ) {
    errors.push({
      field: `${fieldPath}.opacity`,
      message: "Background opacity must be between 0 and 100",
    });
  }

  if (
    bg.overlayOpacity !== undefined &&
    (typeof bg.overlayOpacity !== "number" ||
      !Number.isFinite(bg.overlayOpacity) ||
      bg.overlayOpacity < 0 ||
      bg.overlayOpacity > 100)
  ) {
    errors.push({
      field: `${fieldPath}.overlayOpacity`,
      message: "Overlay opacity must be between 0 and 100",
    });
  }

  if (bg.gradient !== undefined && bg.gradient !== "") {
    const gradRes = sanitizeCssGradientString(bg.gradient);
    if (!gradRes.valid) {
      errors.push({
        field: `${fieldPath}.gradient`,
        message: gradRes.error || "Invalid CSS gradient",
      });
    }
  }

  if (bg.gradientConfig !== undefined) {
    errors.push(...validateStructuredGradientConfig(bg.gradientConfig, `${fieldPath}.gradientConfig`));
  }

  return errors;
}
