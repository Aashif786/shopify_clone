import type {
  ValidationError,
  ValidationResult,
  Validator,
} from "@calcart/validation";
import {
  isSafeCssColor,
  validateBackgroundConfig,
  validationFailure,
  validationSuccess,
} from "@calcart/validation";
import { DESIGN_THEME_IDS, FONT_WEIGHT_VALUES } from "@calcart/stores";
import type {
  ColorPresetId,
  SectionType,
  StorefrontLandingPageConfig,
} from "@calcart/stores";

const VALID_FONT_WEIGHTS: Set<string> = new Set([
  ...FONT_WEIGHT_VALUES,
  "100",
  "200",
  "300",
  "400",
  "500",
  "600",
  "700",
  "800",
  "900",
]);

function validateElementStylesRecursive(
  elements: unknown[],
  prefix: string,
  errors: ValidationError[],
): void {
  elements.forEach((rawEl, idx) => {
    if (!rawEl || typeof rawEl !== "object" || Array.isArray(rawEl)) return;
    const el = rawEl as Record<string, unknown>;
    const elPath = `${prefix}[${idx}]`;
    const style = el.style;
    if (style && typeof style === "object" && !Array.isArray(style)) {
      const st = style as Record<string, unknown>;
      if (
        st.fontWeight !== undefined &&
        st.fontWeight !== "" &&
        (typeof st.fontWeight !== "string" || !VALID_FONT_WEIGHTS.has(st.fontWeight))
      ) {
        errors.push({
          field: `${elPath}.style.fontWeight`,
          message: "Invalid element fontWeight value",
        });
      }
      if (st.color !== undefined && st.color !== "" && !isSafeCssColor(st.color)) {
        errors.push({
          field: `${elPath}.style.color`,
          message: "Invalid element text color",
        });
      }
      if (
        st.backgroundColor !== undefined &&
        st.backgroundColor !== "" &&
        !isSafeCssColor(st.backgroundColor)
      ) {
        errors.push({
          field: `${elPath}.style.backgroundColor`,
          message: "Invalid element background color",
        });
      }
      if (st.borderColor !== undefined && st.borderColor !== "" && !isSafeCssColor(st.borderColor)) {
        errors.push({
          field: `${elPath}.style.borderColor`,
          message: "Invalid element border color",
        });
      }
      if (st.background !== undefined) {
        errors.push(...validateBackgroundConfig(st.background, `${elPath}.style.background`));
      }
    }
    if (Array.isArray(el.children)) {
      validateElementStylesRecursive(el.children, `${elPath}.children`, errors);
    }
  });
}

const VALID_SECTION_TYPES: Set<SectionType> = new Set([
  "hero",
  "featured_products",
  "product_carousel",
  "collection_showcase",
  "promotional_banner",
  "editorial",
  "asymmetric_showcase",
  "brand_story",
  "testimonials",
  "newsletter",
  "spacer_divider",
  "custom_container",
]);

const VALID_PRESETS: Set<ColorPresetId> = new Set([
  "modern-minimalist",
  "bold-vibrant",
  "editorial-luxury",
  "high-tech",
  "monochromatic",
  "funky-pop",
  "neo-modern",
]);

const VALID_DESIGN_THEMES: Set<string> = new Set(DESIGN_THEME_IDS);

const VALID_THEME_MODES: Set<string> = new Set([
  "light",
  "dark",
  "default",
  "disabled",
]);

export interface SaveLandingPageDraftInput {
  draftConfig: StorefrontLandingPageConfig;
}

export class LandingPageDraftValidator implements Validator<SaveLandingPageDraftInput> {
  validate(input: unknown): ValidationResult<SaveLandingPageDraftInput> {
    const errors: ValidationError[] = [];

    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return validationFailure([{ field: "body", message: "Request body must be an object" }]);
    }

    const obj = input as Record<string, unknown>;
    const draftConfig = obj.draftConfig;

    if (!draftConfig || typeof draftConfig !== "object" || Array.isArray(draftConfig)) {
      errors.push({ field: "draftConfig", message: "draftConfig must be an object" });
      return validationFailure(errors);
    }

    const config = draftConfig as Record<string, unknown>;

    // 1. Theme validation
    if (!config.theme || typeof config.theme !== "object") {
      errors.push({ field: "draftConfig.theme", message: "Theme configuration is required" });
    } else {
      const theme = config.theme as Record<string, unknown>;
      if (!theme.presetId || typeof theme.presetId !== "string" || !VALID_PRESETS.has(theme.presetId as ColorPresetId)) {
        errors.push({ field: "draftConfig.theme.presetId", message: "Invalid or missing color preset ID" });
      }
      if (theme.mode !== undefined && (typeof theme.mode !== "string" || !VALID_THEME_MODES.has(theme.mode))) {
        errors.push({ field: "draftConfig.theme.mode", message: "Invalid theme mode. Must be 'light', 'dark', 'default', or 'disabled'" });
      }
      if (
        theme.designTheme !== undefined &&
        (typeof theme.designTheme !== "string" || !VALID_DESIGN_THEMES.has(theme.designTheme))
      ) {
        errors.push({
          field: "draftConfig.theme.designTheme",
          message: `Invalid design theme. Must be one of: ${Array.from(VALID_DESIGN_THEMES).join(", ")}`,
        });
      }
      if (theme.appearanceToggle !== undefined && typeof theme.appearanceToggle !== "boolean") {
        errors.push({
          field: "draftConfig.theme.appearanceToggle",
          message: "appearanceToggle must be a boolean",
        });
      }
      if (!theme.colors || typeof theme.colors !== "object") {
        errors.push({ field: "draftConfig.theme.colors", message: "Theme colors object is required" });
      }
      if (theme.background !== undefined) {
        errors.push(...validateBackgroundConfig(theme.background, "draftConfig.theme.background"));
      }
      if (theme.typography !== undefined) {
        if (!theme.typography || typeof theme.typography !== "object" || Array.isArray(theme.typography)) {
          errors.push({ field: "draftConfig.theme.typography", message: "typography must be an object" });
        } else {
          const typ = theme.typography as Record<string, unknown>;
          if (
            typ.headingWeight !== undefined &&
            typ.headingWeight !== "" &&
            (typeof typ.headingWeight !== "string" || !VALID_FONT_WEIGHTS.has(typ.headingWeight))
          ) {
            errors.push({
              field: "draftConfig.theme.typography.headingWeight",
              message: "Invalid heading fontWeight",
            });
          }
          if (
            typ.bodyWeight !== undefined &&
            typ.bodyWeight !== "" &&
            (typeof typ.bodyWeight !== "string" || !VALID_FONT_WEIGHTS.has(typ.bodyWeight))
          ) {
            errors.push({
              field: "draftConfig.theme.typography.bodyWeight",
              message: "Invalid body fontWeight",
            });
          }
          if (
            typ.headingWeightSource !== undefined &&
            typ.headingWeightSource !== "theme" &&
            typ.headingWeightSource !== "custom"
          ) {
            errors.push({
              field: "draftConfig.theme.typography.headingWeightSource",
              message: "headingWeightSource must be 'theme' or 'custom'",
            });
          }
          if (typ.headingColor !== undefined && typ.headingColor !== "" && !isSafeCssColor(typ.headingColor)) {
            errors.push({
              field: "draftConfig.theme.typography.headingColor",
              message: "Invalid typography headingColor",
            });
          }
          if (typ.bodyColor !== undefined && typ.bodyColor !== "" && !isSafeCssColor(typ.bodyColor)) {
            errors.push({
              field: "draftConfig.theme.typography.bodyColor",
              message: "Invalid typography bodyColor",
            });
          }
        }
      }

      if (theme.buttons !== undefined) {
        if (!theme.buttons || typeof theme.buttons !== "object" || Array.isArray(theme.buttons)) {
          errors.push({ field: "draftConfig.theme.buttons", message: "theme.buttons must be an object" });
        } else {
          const btns = theme.buttons as Record<string, unknown>;
          if (btns.shape !== undefined && !["pill", "rounded", "sharp"].includes(String(btns.shape))) {
            errors.push({ field: "draftConfig.theme.buttons.shape", message: "Invalid button shape" });
          }
          if (btns.variant !== undefined && !["solid", "outline", "soft"].includes(String(btns.variant))) {
            errors.push({ field: "draftConfig.theme.buttons.variant", message: "Invalid button variant" });
          }
          if (btns.hoverEffect !== undefined && !["lift", "glow", "scale", "none"].includes(String(btns.hoverEffect))) {
            errors.push({ field: "draftConfig.theme.buttons.hoverEffect", message: "Invalid button hoverEffect" });
          }
          for (const srcKey of ["shapeSource", "variantSource", "hoverEffectSource"] as const) {
            if (btns[srcKey] !== undefined && btns[srcKey] !== "theme" && btns[srcKey] !== "custom") {
              errors.push({
                field: `draftConfig.theme.buttons.${srcKey}`,
                message: `${srcKey} must be 'theme' or 'custom'`,
              });
            }
          }
        }
      }
    }

    // 2. Sections validation
    if (!Array.isArray(config.sections)) {
      errors.push({ field: "draftConfig.sections", message: "Sections must be an array" });
    } else {
      config.sections.forEach((sec, idx) => {
        if (!sec || typeof sec !== "object") {
          errors.push({ field: `draftConfig.sections[${idx}]`, message: "Section must be an object" });
          return;
        }
        const s = sec as Record<string, unknown>;
        if (!s.id || typeof s.id !== "string") {
          errors.push({ field: `draftConfig.sections[${idx}].id`, message: "Section id is required" });
        }
        if (!s.type || typeof s.type !== "string" || !VALID_SECTION_TYPES.has(s.type as SectionType)) {
          errors.push({ field: `draftConfig.sections[${idx}].type`, message: `Invalid section type: ${s.type}` });
        }
        if (typeof s.isVisible !== "boolean") {
          errors.push({ field: `draftConfig.sections[${idx}].isVisible`, message: "Section isVisible must be boolean" });
        }
        if (!s.config || typeof s.config !== "object") {
          errors.push({ field: `draftConfig.sections[${idx}].config`, message: "Section config must be an object" });
        }
        if (s.styles && typeof s.styles === "object" && !Array.isArray(s.styles)) {
          const styles = s.styles as Record<string, unknown>;
          if (styles.background !== undefined) {
            errors.push(
              ...validateBackgroundConfig(styles.background, `draftConfig.sections[${idx}].styles.background`),
            );
          }
        }
        if (s.elements !== undefined && !Array.isArray(s.elements)) {
          errors.push({ field: `draftConfig.sections[${idx}].elements`, message: "Section elements must be an array" });
        } else if (Array.isArray(s.elements)) {
          validateElementStylesRecursive(
            s.elements,
            `draftConfig.sections[${idx}].elements`,
            errors,
          );
        }
      });
    }

    if (errors.length > 0) {
      return validationFailure(errors);
    }

    return validationSuccess({
      draftConfig: draftConfig as StorefrontLandingPageConfig,
    });
  }
}

export const landingPageDraftValidator = new LandingPageDraftValidator();
