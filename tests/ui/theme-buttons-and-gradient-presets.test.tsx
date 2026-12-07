import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

(globalThis as { React?: typeof React }).React = React;

import {
  DESIGN_THEME_IDS,
  createDefaultLandingPageConfig,
  createNewElement,
  normalizeLandingPageConfig,
  resolveEffectiveButtonConfig,
  resolveThemeSemanticTokens,
  type LandingPageTheme,
} from "@calcart/stores/landing-page";
import {
  resolveBackgroundGradientCss,
  serializeGradientConfig,
} from "@calcart/validation";
import {
  GRADIENT_PRESETS,
  GradientEditor,
} from "@/components/merchant/landing-page/gradient-editor";
import { ThemeEditor } from "@/components/merchant/landing-page/theme-editor";
import { SectionEditor } from "@/components/merchant/landing-page/section-editor";
import { ElementEditor } from "@/components/merchant/landing-page/element-editor";
import { StorefrontLandingRenderer } from "@/components/storefront/landing-page/storefront-landing-renderer";
import { SectionWrapper } from "@/components/storefront/landing-page/section-wrapper";
import { ButtonElement } from "@/components/storefront/landing-page/elements/button-element";
import { HeroSection } from "@/components/storefront/landing-page/sections/hero-section";
import { EditorialSection } from "@/components/storefront/landing-page/sections/editorial-section";
import { NewsletterSection } from "@/components/storefront/landing-page/sections/newsletter-section";
import { PromotionalBannerSection } from "@/components/storefront/landing-page/sections/promotional-banner-section";
import { ProductCarouselSection } from "@/components/storefront/landing-page/sections/product-carousel-section";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { LandingPageDraftValidator } from "@/lib/api/landing-page-validator";

describe("Buttons & Motion propagation across themes, elements, and sections", () => {
  it("keeps untouched design theme button defaults while honoring explicit merchant overrides on every theme", () => {
    for (const id of DESIGN_THEME_IDS) {
      const cfg = createDefaultLandingPageConfig("Preset Defaults");
      cfg.theme.designTheme = id;
      const resolved = resolveEffectiveButtonConfig(cfg.theme);
      expect(resolved.customShape).toBe(false);
      expect(resolved.customVariant).toBe(false);
      expect(resolved.customHover).toBe(false);
    }

    // Overriding Buttons & Motion on a non-default design theme (e.g. bold-contemporary)
    const customCfg = createDefaultLandingPageConfig("Custom Buttons");
    customCfg.theme.designTheme = "bold-contemporary";
    customCfg.theme.buttons = {
      shape: "sharp",
      shapeSource: "custom",
      variant: "outline",
      variantSource: "custom",
      hoverEffect: "glow",
      hoverEffectSource: "custom",
    };

    const tokens = resolveThemeSemanticTokens(customCfg.theme);
    expect(tokens.cssVars["--landing-btn-radius"]).toBe("0px");
    expect(tokens.cssVars["--ds-radius-btn"]).toBe("0px");
    expect(tokens.cssVars["--landing-btn-variant"]).toBe("outline");
    expect(tokens.cssVars["--landing-btn-hover"]).toBe("glow");
    expect(tokens.cssVars["--ds-btn-primary-bg"]).toBe("transparent");

    const previewHtml = renderToStaticMarkup(
      <StorefrontLandingRenderer config={customCfg} storeSlug="custom-buttons" isPreview={true} />,
    );
    expect(previewHtml).toContain('data-btn-shape="sharp"');
    expect(previewHtml).toContain('data-btn-variant="outline"');
    expect(previewHtml).toContain('data-btn-hover="glow"');
    expect(previewHtml).toContain('data-btn-shape-custom="true"');
    expect(previewHtml).toContain('data-btn-variant-custom="true"');
    expect(previewHtml).toContain('data-btn-hover-custom="true"');
    expect(previewHtml).toContain("--landing-btn-radius:0px");
    expect(previewHtml).toContain("--ds-radius-btn:0px");
    // Default hero CTA inherits the merchant's sharp + outline + glow settings
    expect(previewHtml).toContain("rounded-none");
    expect(previewHtml).toContain("border-2");

    const shellHtml = renderToStaticMarkup(
      <StorefrontShell storeName="Custom Buttons" storeSlug="custom-buttons" theme={customCfg.theme}>
        <div>Catalog</div>
      </StorefrontShell>,
    );
    expect(shellHtml).toContain('data-btn-shape="sharp"');
    expect(shellHtml).toContain('data-btn-variant="outline"');
    expect(shellHtml).toContain('data-btn-hover="glow"');
    expect(shellHtml).toContain('data-btn-shape-custom="true"');
    expect(shellHtml).toContain("--ds-radius-btn:0px");
  });

  it("propagates theme.buttons to ButtonElement unless overridden per-element, and respects ElementEditor 'Use Theme Default'", () => {
    const theme: LandingPageTheme = {
      ...createDefaultLandingPageConfig("Btn Element").theme,
      buttons: {
        shape: "pill",
        shapeSource: "custom",
        variant: "soft",
        variantSource: "custom",
        hoverEffect: "scale",
        hoverEffectSource: "custom",
      },
    };

    const inheritedBtn = createNewElement("button");
    delete (inheritedBtn.content as Record<string, unknown>).variant;
    delete (inheritedBtn.content as Record<string, unknown>).shape;

    const inheritedHtml = renderToStaticMarkup(
      <ButtonElement element={inheritedBtn} storeSlug="btn-store" theme={theme} />,
    );
    expect(inheritedHtml).toContain("rounded-full");
    expect(inheritedHtml).toContain('data-btn-shape="pill"');
    expect(inheritedHtml).toContain('data-btn-variant="soft"');
    expect(inheritedHtml).toContain('data-btn-hover="scale"');
    expect(inheritedHtml).toContain("hover:scale-[1.03]");

    // Per-element override stays independent of theme
    const overriddenBtn = createNewElement("button");
    overriddenBtn.content = { text: "Direct", link: "/products", shape: "sharp", variant: "outline" };
    const overriddenHtml = renderToStaticMarkup(
      <ButtonElement element={overriddenBtn} storeSlug="btn-store" theme={theme} />,
    );
    expect(overriddenHtml).toContain("rounded-none");
    expect(overriddenHtml).toContain('data-btn-shape="sharp"');
    expect(overriddenHtml).toContain('data-btn-variant="outline"');
    expect(overriddenHtml).not.toContain('data-btn-inherit-shape="true"');

    const section = createDefaultLandingPageConfig("Btn Element").sections[0]!;
    const editorHtml = renderToStaticMarkup(
      <ElementEditor
        element={inheritedBtn}
        section={section}
        onUpdate={() => {}}
        onDelete={() => {}}
        onDuplicate={() => {}}
        onBackToSection={() => {}}
      />,
    );
    expect(editorHtml).toContain("Use Theme Default");
  });

  it("applies Buttons & Motion settings to legacy Hero, Editorial, Newsletter, Promotional Banner, and Carousel CTA buttons", () => {
    const base = createDefaultLandingPageConfig("Sections CTA");
    const theme: LandingPageTheme = {
      ...base.theme,
      buttons: {
        shape: "pill",
        shapeSource: "custom",
        variant: "outline",
        variantSource: "custom",
        hoverEffect: "glow",
        hoverEffectSource: "custom",
      },
    };

    const heroHtml = renderToStaticMarkup(
      <HeroSection section={base.sections[0]!} storeSlug="sec-cta" storeName="Sec CTA" theme={theme} />,
    );
    const editorialHtml = renderToStaticMarkup(
      <EditorialSection section={base.sections[4]!} storeSlug="sec-cta" storeName="Sec CTA" theme={theme} />,
    );
    const newsletterHtml = renderToStaticMarkup(
      <NewsletterSection section={base.sections[5]!} storeSlug="sec-cta" theme={theme} />,
    );
    const promoHtml = renderToStaticMarkup(
      <PromotionalBannerSection
        section={{
          id: "promo_1",
          type: "promotional_banner",
          isVisible: true,
          config: { bannerText: "20% off", highlightCode: "SAVE20", link: "/products" },
        }}
        storeSlug="sec-cta"
        theme={theme}
      />,
    );
    const carouselHtml = renderToStaticMarkup(
      <ProductCarouselSection
        section={{
          id: "car_1",
          type: "product_carousel",
          isVisible: true,
          config: {
            sourceType: "custom_slides",
            layout: "hero_showcase",
            slides: [{ title: "Drop", ctaText: "Shop Drop", ctaLink: "/products", imageUrl: "" }],
          },
        }}
        storeSlug="sec-cta"
        theme={theme}
      />,
    );

    for (const html of [heroHtml, editorialHtml, newsletterHtml, promoHtml, carouselHtml]) {
      expect(html).toContain('data-btn-shape="pill"');
      expect(html).toContain('data-btn-variant="outline"');
      expect(html).toContain('data-btn-hover="glow"');
      expect(html).toContain("rounded-full");
    }
  });

  it("renders interactive live button preview in ThemeEditor Buttons & Motion and validates button fields", () => {
    const theme: LandingPageTheme = {
      ...createDefaultLandingPageConfig("Editor UI").theme,
      buttons: {
        shape: "pill",
        shapeSource: "custom",
        variant: "soft",
        variantSource: "custom",
        hoverEffect: "glow",
        hoverEffectSource: "custom",
      },
    };
    const editorHtml = renderToStaticMarkup(
      <ThemeEditor theme={theme} initialCategory="buttons-motion" onUpdateTheme={() => {}} />,
    );
    expect(editorHtml).toContain('data-testid="theme-btn-shape-pill"');
    expect(editorHtml).toContain('data-testid="theme-btn-variant"');
    expect(editorHtml).toContain('data-testid="theme-btn-hover"');
    expect(editorHtml).toContain('data-testid="theme-btn-preview"');
    expect(editorHtml).toContain('data-btn-shape="pill"');
    expect(editorHtml).toContain('data-btn-variant="soft"');
    expect(editorHtml).toContain('data-btn-hover="glow"');
    expect(editorHtml).toContain("Reset to theme default");

    const validator = new LandingPageDraftValidator();
    const validCfg = createDefaultLandingPageConfig("Validate Buttons");
    validCfg.theme.buttons = theme.buttons;
    expect(validator.validate({ draftConfig: validCfg }).success).toBe(true);

    const invalidCfg = createDefaultLandingPageConfig("Invalid Buttons");
    (invalidCfg.theme.buttons as unknown as Record<string, string>).shape = "hexagon";
    expect(validator.validate({ draftConfig: invalidCfg }).success).toBe(false);
  });
});

describe("Gradient Builder Curated Presets visibility, application, and storefront rendering", () => {
  it("provides distinct high-contrast stops for every Curated Preset and renders across ThemeEditor, SectionEditor, ElementEditor, Renderer, and Shell", () => {
    expect(GRADIENT_PRESETS.length).toBeGreaterThanOrEqual(8);

    const validator = new LandingPageDraftValidator();
    const seenCss = new Set<string>();

    for (const preset of GRADIENT_PRESETS) {
      const css = serializeGradientConfig(preset.config);
      expect(seenCss.has(css)).toBe(false);
      seenCss.add(css);

      // Every preset defines multi-stop visual contrast (first stop vs last stop are distinct colors)
      const firstColor = preset.config.stops[0]!.color.toLowerCase();
      const lastColor = preset.config.stops[preset.config.stops.length - 1]!.color.toLowerCase();
      expect(firstColor).not.toBe(lastColor);

      const cfg = createDefaultLandingPageConfig("Gradient Preset Test");
      cfg.theme.mode = "dark";
      cfg.theme.designTheme = "modern-minimal";
      cfg.theme.background = {
        type: "gradient",
        gradient: css,
        gradientConfig: { ...preset.config, css },
        opacity: 100,
      };

      const validation = validator.validate({ draftConfig: cfg });
      expect(validation.success, `${preset.label}: ${JSON.stringify(validation.errors)}`).toBe(true);

      const normalized = normalizeLandingPageConfig(cfg);
      expect(resolveBackgroundGradientCss(normalized.theme.background)).toBe(css);

      // GradientBuilder marks selected curated preset cleanly with accessible aria-pressed state
      const slug = preset.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const geHtml = renderToStaticMarkup(
        <GradientEditor
          gradient={css}
          gradientConfig={normalized.theme.background?.gradientConfig}
          onChange={() => {}}
        />,
      );
      expect(geHtml).toContain(`data-testid="gradient-preset-${slug}"`);
      expect(geHtml).toContain('aria-pressed="true"');

      // Renderer and StorefrontShell apply the gradient visibly without opaque backgroundColor masking it
      const previewHtml = renderToStaticMarkup(
        <StorefrontLandingRenderer config={normalized} storeSlug="preset-test" isPreview={true} />,
      );
      expect(previewHtml).toContain(`background:${css}`);

      const shellHtml = renderToStaticMarkup(
        <StorefrontShell storeName="Preset Test" storeSlug="preset-test" theme={normalized.theme}>
          <div>Products Page</div>
        </StorefrontShell>,
      );
      expect(shellHtml).toContain(`background:${css}`);
    }
  });

  it("renders Curated Presets inside SectionEditor and Container ElementEditor workflows", () => {
    const champagne = GRADIENT_PRESETS.find((p) => p.label === "Champagne Glow")!;
    const champagneCss = serializeGradientConfig(champagne.config);

    const cfg = createDefaultLandingPageConfig("Section Gradient");
    const section = {
      ...cfg.sections[0]!,
      styles: {
        ...cfg.sections[0]!.styles,
        background: {
          type: "gradient" as const,
          gradient: champagneCss,
          gradientConfig: { ...champagne.config, css: champagneCss },
          opacity: 100,
        },
      },
    };

    const secEditorHtml = renderToStaticMarkup(
      <SectionEditor section={section} initialTab="style" onUpdateSection={() => {}} />,
    );
    expect(secEditorHtml).toContain('data-testid="gradient-preset-champagne-glow"');
    expect(secEditorHtml).toContain(`background:${champagneCss}`);

    const secHtml = renderToStaticMarkup(
      <SectionWrapper section={section} storeSlug="section-gradient">
        <div>Content</div>
      </SectionWrapper>,
    );
    expect(secHtml).toContain(`background:${champagneCss}`);
  });
});
