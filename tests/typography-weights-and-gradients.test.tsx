import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

(globalThis as { React?: typeof React }).React = React;

import {
  DESIGN_THEMES,
  DESIGN_THEME_IDS,
  createDefaultLandingPageConfig,
  createNewElement,
  normalizeLandingPageConfig,
  normalizePageElement,
  resolveThemeSemanticTokens,
  type LandingPageTheme,
  type PageElement,
  type StorefrontLandingPageConfig,
} from "@calcart/stores/landing-page";
import {
  parseCssGradientToConfig,
  resolveBackgroundGradientCss,
  sanitizeCssGradientString,
  serializeGradientConfig,
  type GradientConfig,
} from "@calcart/validation";
import {
  FONT_LIBRARY,
  collectLandingPageFontIds,
  getFontSupportedWeights,
  getGoogleFontsUrl,
  snapFontWeightToSupported,
} from "@/lib/font-library";
import { LandingPageDraftValidator } from "@/lib/api/landing-page-validator";
import { StorefrontLandingRenderer } from "@/components/storefront/landing-page/storefront-landing-renderer";
import { SectionWrapper } from "@/components/storefront/landing-page/section-wrapper";
import { HeadingElement } from "@/components/storefront/landing-page/elements/heading-element";
import { ParagraphElement } from "@/components/storefront/landing-page/elements/paragraph-element";
import { ButtonElement } from "@/components/storefront/landing-page/elements/button-element";
import { BadgeElement } from "@/components/storefront/landing-page/elements/badge-element";
import { IconElement } from "@/components/storefront/landing-page/elements/icon-element";
import { ContainerElement } from "@/components/storefront/landing-page/elements/container-element";
import { ColumnsElement } from "@/components/storefront/landing-page/elements/columns-element";
import { ThemeEditor } from "@/components/merchant/landing-page/theme-editor";
import { SectionEditor } from "@/components/merchant/landing-page/section-editor";
import { ElementEditor } from "@/components/merchant/landing-page/element-editor";
import { GradientEditor } from "@/components/merchant/landing-page/gradient-editor";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";

describe("Task 1 — Font Weight Controls, Capabilities & Propagation", () => {
  it("exposes design-theme fonts and expanded weight capabilities in FONT_LIBRARY", () => {
    const ids = new Set(FONT_LIBRARY.map((f) => f.id));
    expect(ids.has("jost")).toBe(true);
    expect(ids.has("fredoka")).toBe(true);

    expect(getFontSupportedWeights("cormorant-garamond")).toEqual([300, 400, 500, 600, 700]);
    expect(getFontSupportedWeights("playfair-display")).toContain(500);
    expect(getFontSupportedWeights("playfair-display")).toContain(900);
    expect(getFontSupportedWeights("cinzel")).toContain(500);
    expect(getFontSupportedWeights("syne")).toContain(400);
    expect(getFontSupportedWeights("space-mono")).toEqual([400, 700]);

    // Snapping respects true font weight capabilities
    expect(snapFontWeightToSupported("space-mono", 800)).toBe(700);
    expect(snapFontWeightToSupported("space-mono", 300)).toBe(400);
    expect(snapFontWeightToSupported("inter", 900)).toBe(900);

    const url = getGoogleFontsUrl(["cormorant-garamond", "jost", "fredoka"]);
    expect(url).toContain("0,700");
    expect(url).toContain("family=Jost");
    expect(url).toContain("family=Fredoka");
  });

  it("collects fonts recursively from nested section elements for FontLoader", () => {
    const config = createDefaultLandingPageConfig("Studio");
    config.sections.push({
      id: "sec_custom_fonts",
      type: "custom_container",
      isVisible: true,
      config: {},
      elements: [
        {
          id: "el_wrap",
          type: "container",
          isVisible: true,
          content: {},
          children: [
            {
              id: "el_nested_head",
              type: "heading",
              isVisible: true,
              content: { text: "Archival Drop", level: "h2" },
              style: { fontFamily: "space-mono", fontWeight: "bold" },
            },
          ],
        },
      ],
    });

    const fonts = collectLandingPageFontIds(config);
    expect(fonts).toContain("space-mono");

    const html = renderToStaticMarkup(
      <StorefrontLandingRenderer config={config} storeSlug="studio" />,
    );
    expect(html).toContain("Space+Mono");
  });

  it("preserves design theme default --ds-heading-weight when uncustomized, and overrides cleanly on custom merchant choice", () => {
    for (const id of DESIGN_THEME_IDS) {
      const baseConfig = createDefaultLandingPageConfig("Preset Check");
      baseConfig.theme.designTheme = id;
      const html = renderToStaticMarkup(
        <StorefrontLandingRenderer config={baseConfig} storeSlug="preset-check" isPreview={true} />,
      );
      expect(html).toContain(`--ds-heading-weight:${DESIGN_THEMES[id].tokens["--ds-heading-weight"]}`);
    }

    // Explicit merchant override on Luxury Editorial (preset default is 400 -> override to 800)
    const customConfig = createDefaultLandingPageConfig("Custom Weight");
    customConfig.theme.designTheme = "luxury-editorial";
    customConfig.theme.typography = {
      headingFont: "inter",
      bodyFont: "inter",
      scale: "md",
      headingWeight: "extrabold",
      headingWeightSource: "custom",
      bodyWeight: "semibold",
    };

    const html = renderToStaticMarkup(
      <StorefrontLandingRenderer config={customConfig} storeSlug="custom-weight" />,
    );
    expect(html).toContain("--ds-heading-weight:800");
    expect(html).toContain("--landing-heading-weight:800");
    expect(html).toContain("--landing-body-weight:600");
    expect(html).toContain("font-weight:600");

    // StorefrontShell propagates both customized weights
    const shellHtml = renderToStaticMarkup(
      <StorefrontShell storeName="Custom Weight" storeSlug="custom-weight" theme={customConfig.theme}>
        <div>Body</div>
      </StorefrontShell>,
    );
    expect(shellHtml).toContain("--ds-heading-weight:800");
    expect(shellHtml).toContain("--landing-body-weight:600");
  });

  it("snaps incompatible theme heading/body weights to supported weights of active fonts", () => {
    const config = createDefaultLandingPageConfig("Mono Store");
    config.theme.designTheme = "modern-minimal";
    config.theme.typography = {
      headingFont: "space-mono",
      bodyFont: "space-mono",
      scale: "md",
      headingWeight: "black",
      headingWeightSource: "custom",
      bodyWeight: "light",
    };

    const html = renderToStaticMarkup(
      <StorefrontLandingRenderer config={config} storeSlug="mono-store" />,
    );
    // Space Mono only supports 400 and 700 -> 900 snaps to 700, 300 snaps to 400
    expect(html).toContain("--landing-heading-weight:700");
    expect(html).toContain("--ds-heading-weight:700");
    expect(html).toContain("--landing-body-weight:400");
  });

  it("applies style.fontWeight and theme body-weight fallbacks across storefront elements", () => {
    const headingCustom = createNewElement("heading");
    headingCustom.style = { fontFamily: "space-mono", fontWeight: "extrabold" };
    const headingHtml = renderToStaticMarkup(<HeadingElement element={headingCustom} />);
    expect(headingHtml).toContain("font-weight:700");
    expect(headingHtml).toContain('data-heading="true"');

    // Heading without explicit weight relies on CSS var cascade (does not hardcode inline fontWeight)
    const headingDefault = createNewElement("heading");
    const headingDefHtml = renderToStaticMarkup(<HeadingElement element={headingDefault} />);
    expect(headingDefHtml).toContain('data-heading="true"');
    expect(headingDefHtml).not.toContain("font-weight:");

    const paraDefault = createNewElement("paragraph");
    const paraDefHtml = renderToStaticMarkup(<ParagraphElement element={paraDefault} />);
    expect(paraDefHtml).toContain("var(--landing-body-weight, 400)");

    const paraCustom = createNewElement("paragraph");
    paraCustom.style = { fontWeight: "bold" };
    const paraCustHtml = renderToStaticMarkup(<ParagraphElement element={paraCustom} />);
    expect(paraCustHtml).toContain("font-weight:700");

    const btn = createNewElement("button");
    btn.style = { fontWeight: "light", fontFamily: "inter" };
    const btnHtml = renderToStaticMarkup(<ButtonElement element={btn} storeSlug="demo" />);
    expect(btnHtml).toContain("font-weight:300");

    const badge = createNewElement("badge");
    badge.style = { fontWeight: "black", fontSize: "sm", fontFamily: "inter" };
    const badgeHtml = renderToStaticMarkup(<BadgeElement element={badge} />);
    expect(badgeHtml).toContain("font-weight:900");
    expect(badgeHtml).toContain("text-xs");

    const icon = createNewElement("icon");
    icon.style = { fontWeight: "light", fontFamily: "inter" };
    const iconHtml = renderToStaticMarkup(<IconElement element={icon} />);
    expect(iconHtml).toContain("font-weight:300");
  });

  it("disables unsupported weights in ThemeEditor & ElementEditor UI", () => {
    const theme: LandingPageTheme = {
      ...createDefaultLandingPageConfig("Editor UI").theme,
      typography: {
        headingFont: "space-mono",
        bodyFont: "inter",
        scale: "md",
        headingWeight: "black",
        headingWeightSource: "custom",
        bodyWeight: "light",
      },
    };
    const themeMarkup = renderToStaticMarkup(<ThemeEditor theme={theme} onUpdateTheme={() => {}} />);
    expect(themeMarkup).toContain("Unsupported");
    expect(themeMarkup).toContain("Active font snaps 900 to 700.");
    expect(themeMarkup).toContain("Light (300)");

    const el = createNewElement("heading");
    el.style = { fontFamily: "space-mono", fontWeight: "extrabold" };
    const section = createDefaultLandingPageConfig("Editor UI").sections[0]!;
    const elMarkup = renderToStaticMarkup(
      <ElementEditor
        element={el}
        section={section}
        initialTab="style"
        onUpdate={() => {}}
        onDelete={() => {}}
        onDuplicate={() => {}}
        onBackToSection={() => {}}
      />,
    );
    expect(elMarkup).toContain("unavailable");
    expect(elMarkup).toContain("does not include weight 800");
  });
});

describe("Task 4 — Visual Gradient Editor, Validation & Container Surfaces", () => {
  it("serializes, parses, and round-trips linear, radial, and conic GradientConfigs cleanly", () => {
    const configs: GradientConfig[] = [
      {
        type: "linear",
        angle: 135,
        stops: [
          { color: "#ff5500", position: 10, opacity: 80 },
          { color: "#1e2230", position: 90 },
        ],
      },
      {
        type: "radial",
        radialShape: "ellipse",
        radialPosition: "top left",
        stops: [
          { color: "#f8fafc", position: 0 },
          { color: "#0f172a", position: 100 },
        ],
      },
      {
        type: "conic",
        angle: 45,
        radialPosition: "center",
        stops: [
          { color: "#065f46", position: 0 },
          { color: "#0f172a", position: 50 },
          { color: "#10b981", position: 100 },
        ],
      },
    ];

    for (const cfg of configs) {
      const css = serializeGradientConfig(cfg);
      expect(sanitizeCssGradientString(css).valid).toBe(true);
      const parsed = parseCssGradientToConfig(css);
      expect(parsed).not.toBeNull();
      expect(parsed?.type).toBe(cfg.type);
      expect(parsed?.stops).toHaveLength(cfg.stops.length);
    }
  });

  it("maintains backward compatibility when normalizing legacy CSS gradients", () => {
    const legacyConfig: StorefrontLandingPageConfig = {
      ...createDefaultLandingPageConfig("Legacy Gradient"),
      theme: {
        ...createDefaultLandingPageConfig("Legacy Gradient").theme,
        background: {
          type: "gradient",
          gradient: "linear-gradient(to right, #111827 0%, #374151 100%)",
          opacity: 85,
        },
      },
    };
    const normalized = normalizeLandingPageConfig(legacyConfig);
    expect(normalized.theme.background?.gradient).toBe(
      "linear-gradient(to right, #111827 0%, #374151 100%)",
    );
    expect(normalized.theme.background?.gradientConfig?.type).toBe("linear");
    expect(normalized.theme.background?.gradientConfig?.angle).toBe(90);

    // Multi-layer CSS gradient passes validator safely and preserves raw CSS
    const multiLayer = "radial-gradient(circle at top, #1e2230 0%, transparent 50%), linear-gradient(180deg, #090d16 0%, #11141a 100%)";
    expect(sanitizeCssGradientString(multiLayer).valid).toBe(true);
    expect(parseCssGradientToConfig(multiLayer)).toBeNull();
    expect(resolveBackgroundGradientCss({ gradient: multiLayer })).toBe(multiLayer);
  });

  it("rejects malicious CSS injection payloads in gradient sanitizer and LandingPageDraftValidator", () => {
    const validator = new LandingPageDraftValidator();
    const base = createDefaultLandingPageConfig("Security");

    const badPayloads = [
      "url(https://evil.example/track.png)",
      "linear-gradient(135deg, #000 0%, #fff 100%); background-image: url(https://evil.example/x)",
      "expression(alert(1))",
      "linear-gradient(135deg, #000 0%, javascript:alert(1) 100%)",
      "not-a-gradient",
    ];

    for (const payload of badPayloads) {
      expect(sanitizeCssGradientString(payload).valid).toBe(false);
      const res = validator.validate({
        draftConfig: {
          ...base,
          theme: {
            ...base.theme,
            background: { type: "gradient", gradient: payload },
          },
        },
      });
      expect(res.success).toBe(false);
    }

    // Also validates nested element style background & unsafe colors
    const badElResult = validator.validate({
      draftConfig: {
        ...base,
        sections: [
          {
            id: "sec_bad",
            type: "custom_container",
            isVisible: true,
            config: {},
            elements: [
              {
                id: "c1",
                type: "container",
                isVisible: true,
                content: {},
                style: {
                  background: { type: "gradient", gradient: "url(javascript:alert(1))" },
                },
              },
            ],
          },
        ],
      },
    });
    expect(badElResult.success).toBe(false);
  });

  it("renders gradients and opacity backdrops on page, section, container, and columns", () => {
    const config = createDefaultLandingPageConfig("Gradient Store");
    config.theme.background = {
      type: "gradient",
      opacity: 90,
      gradientConfig: {
        type: "linear",
        angle: 120,
        stops: [
          { color: "#0f172a", position: 0 },
          { color: "#312e81", position: 100 },
        ],
      },
    };
    const pageHtml = renderToStaticMarkup(
      <StorefrontLandingRenderer config={config} storeSlug="gradient-store" />,
    );
    expect(pageHtml).toContain("linear-gradient(120deg, #0f172a 0%, #312e81 100%)");

    // Section gradient with <100% opacity renders an isolated backdrop layer
    const sec = {
      ...config.sections[0]!,
      elements: [],
      styles: {
        background: {
          type: "gradient" as const,
          gradient: "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)",
          opacity: 50,
        },
      },
    };
    const secHtml = renderToStaticMarkup(
      <SectionWrapper section={sec} storeSlug="gradient-store">
        <div>Child Content</div>
      </SectionWrapper>,
    );
    expect(secHtml).toContain("linear-gradient(135deg, #1e293b 0%, #0f172a 100%)");
    expect(secHtml).toContain("opacity:0.5");

    // ContainerElement + ColumnsElement gradients & opacity
    const cont: PageElement = {
      id: "cont_grad",
      type: "container",
      isVisible: true,
      content: {},
      style: {
        background: {
          type: "gradient",
          opacity: 75,
          gradientConfig: {
            type: "radial",
            radialShape: "circle",
            radialPosition: "center",
            stops: [
              { color: "#1e1b4b", position: 0 },
              { color: "#090d16", position: 100 },
            ],
          },
        },
      },
    };
    const contHtml = renderToStaticMarkup(<ContainerElement element={cont} />);
    expect(contHtml).toContain("radial-gradient(circle at center, #1e1b4b 0%, #090d16 100%)");
    expect(contHtml).toContain("opacity:0.75");

    const cols: PageElement = {
      id: "cols_grad",
      type: "columns",
      isVisible: true,
      content: { ratio: "50_50" },
      style: {
        background: {
          type: "gradient",
          gradient: "linear-gradient(90deg, #111827 0%, #1f2937 100%)",
          opacity: 100,
        },
      },
    };
    const colsHtml = renderToStaticMarkup(<ColumnsElement element={cols} />);
    expect(colsHtml).toContain("linear-gradient(90deg, #111827 0%, #1f2937 100%)");
  });

  it("renders visual GradientEditor across ThemeEditor, SectionEditor, and container ElementEditor", () => {
    const gradEditorHtml = renderToStaticMarkup(
      <GradientEditor
        gradient="linear-gradient(135deg, #1e2230 0%, #0d0e12 100%)"
        onChange={() => {}}
      />,
    );
    expect(gradEditorHtml).toContain('data-testid="visual-gradient-editor"');
    expect(gradEditorHtml).toContain("Gradient Builder");
    expect(gradEditorHtml).toContain("Add Stop");

    const theme = createDefaultLandingPageConfig("UI").theme;
    theme.background = {
      type: "gradient",
      gradient: "linear-gradient(135deg, #1e2230 0%, #0d0e12 100%)",
    };
    const themeHtml = renderToStaticMarkup(
      <ThemeEditor theme={theme} initialCategory="background" onUpdateTheme={() => {}} />,
    );
    expect(themeHtml).toContain('data-testid="visual-gradient-editor"');

    const contEl = createNewElement("container");
    contEl.style = {
      background: {
        type: "gradient",
        gradient: "linear-gradient(135deg, #1e2230 0%, #0d0e12 100%)",
      },
    };
    const section = createDefaultLandingPageConfig("UI").sections[0]!;
    const elHtml = renderToStaticMarkup(
      <ElementEditor
        element={contEl}
        section={section}
        initialTab="style"
        onUpdate={() => {}}
        onDelete={() => {}}
        onDuplicate={() => {}}
        onBackToSection={() => {}}
      />,
    );
    expect(elHtml).toContain("Inherit");
    expect(elHtml).toContain("Gradient");
    expect(elHtml).toContain('data-testid="visual-gradient-editor"');

    const secEditorHtml = renderToStaticMarkup(
      <SectionEditor
        section={{
          ...section,
          styles: {
            background: {
              type: "gradient",
              gradient: "linear-gradient(135deg, #1e2230 0%, #0d0e12 100%)",
            },
          },
        }}
        initialTab="style"
        onUpdateSection={() => {}}
      />,
    );
    expect(secEditorHtml).toContain("Section Background");
    expect(secEditorHtml).toContain("Gradient");
    expect(secEditorHtml).toContain('data-testid="visual-gradient-editor"');
  });

  it("keeps resolveThemeSemanticTokens --landing-body-weight and --landing-heading-weight consistent", () => {
    const cfg = createDefaultLandingPageConfig("Tokens");
    cfg.theme.typography = {
      headingFont: "inter",
      bodyFont: "inter",
      scale: "md",
      headingWeight: "medium",
      bodyWeight: "light",
    };
    const normalized = normalizeLandingPageConfig(cfg);
    const tokens = resolveThemeSemanticTokens(normalized.theme);
    expect(tokens.cssVars["--landing-heading-weight"]).toBe("500");
    expect(tokens.cssVars["--landing-body-weight"]).toBe("300");

    const normalizedEl = normalizePageElement({
      id: "cont_legacy",
      type: "container",
      isVisible: true,
      content: {},
      style: {
        background: {
          type: "gradient",
          gradient: "linear-gradient(180deg, #111827 0%, #000000 100%)",
        },
      },
    });
    expect(normalizedEl.style?.background?.gradientConfig?.type).toBe("linear");
  });
});
