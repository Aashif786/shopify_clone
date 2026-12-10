import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  convertLandingConfigToElements,
  convertSectionToElements,
  createNewElement,
  extractLandingAnnouncementText,
  type PageElement,
  type StorefrontLandingPageConfig,
} from "@calcart/stores/landing-page";
import { landingPageDraftValidator } from "@/lib/api/landing-page-validator";
import { ELEMENT_REGISTRY } from "@/components/storefront/landing-page/elements/element-registry";
import { StorefrontLandingRenderer } from "@/components/storefront/landing-page/storefront-landing-renderer";
import { TestimonialElement } from "@/components/storefront/landing-page/elements/testimonial-element";
import { PromoCodeElement } from "@/components/storefront/landing-page/elements/promo-code-element";
import { CollectionGridElement } from "@/components/storefront/landing-page/elements/collection-grid-element";
import { NewsletterFormElement } from "@/components/storefront/landing-page/elements/newsletter-form-element";

const mockVoltCraftConfig: StorefrontLandingPageConfig = {
  version: 2,
  theme: {
    designTheme: "neo-modern",
    appearanceToggle: true,
    presetId: "high-tech",
    mode: "dark",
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
    typography: {
      headingFont: "space-grotesk",
      bodyFont: "inter",
      scale: "md",
      headingWeight: "bold",
      bodyWeight: "normal",
    },
    animations: {
      enabled: true,
      intensity: "medium",
    },
    buttons: {
      shape: "pill",
      variant: "solid",
      hoverEffect: "glow",
    },
  },
  sections: [
    {
      id: "hero_electronics",
      type: "hero",
      title: "Hero Banner",
      isVisible: true,
      layout: { mode: "auto", containerWidth: "standard", gap: "md" },
      config: {
        badge: "2-YR WARRANTY",
        eyebrow: "SERIES 01 HARDWARE",
        headline: "Hardware engineered for clarity and speed.",
        subheading: "ANC studio audio, color-calibrated 4K monitors, and NVMe storage.",
        ctaText: "Explore catalog",
        ctaLink: "/products",
        cta2Text: "Browse collections",
        cta2Link: "/collections",
        layout: "split",
      },
      elements: [],
    },
    {
      id: "trust_electronics",
      type: "testimonials",
      title: "Engineering Guarantees",
      isVisible: true,
      layout: { mode: "stack", containerWidth: "standard", gap: "lg" },
      config: {
        heading: "Built for everyday creators and engineers",
        subtitle: "Every VoltCraft device is serial-verified before dispatch.",
        badges: [
          {
            icon: "shield",
            title: "2-Year Hardware Warranty",
            description: "Express advance replacement across peripherals.",
          },
          {
            icon: "truck",
            title: "Free Shipping Over ₹2,999",
            description: "Shockproof tracked delivery.",
          },
        ],
        items: [
          {
            author: "Rohan Nair",
            role: "Post-Production Lead, Verified Buyer",
            quote: "Rock-solid speeds and clean single-cable desk setups.",
            rating: 5,
          },
        ],
      },
      elements: [],
    },
    {
      id: "collections_electronics",
      type: "collection_showcase",
      title: "Shop by Department",
      isVisible: true,
      layout: { mode: "stack", containerWidth: "standard", gap: "md" },
      config: {
        columns: 3,
        heading: "Shop by Department",
        subtitle: "Headphones, speakers, monitors, and keyboards",
        viewAllLink: "/collections",
      },
      elements: [],
    },
    {
      id: "featured_electronics",
      type: "featured_products",
      title: "Featured Hardware Grid",
      isVisible: true,
      layout: { mode: "stack", containerWidth: "standard", gap: "md" },
      config: {
        columns: 4,
        limit: 8,
        heading: "Flagship Releases",
        subtitle: "Select capacities or switch profiles directly.",
        showBadge: true,
        showPrice: true,
        viewAllLink: "/products",
      },
      elements: [],
    },
    {
      id: "promo_electronics",
      type: "promotional_banner",
      title: "Launch Offer Banner",
      isVisible: true,
      layout: { mode: "row", containerWidth: "standard", gap: "md" },
      config: {
        badgeText: "LAUNCH DROP",
        bannerText: "15% Off orders above ₹1,999",
        highlightCode: "TECH15",
        link: "/products",
      },
      elements: [],
    },
    {
      id: "carousel_electronics",
      type: "product_carousel",
      title: "Essential Gear Carousel",
      isVisible: true,
      layout: { mode: "stack", containerWidth: "standard", gap: "md" },
      config: {
        limit: 8,
        heading: "Storage, Audio & Desk Highlights",
        subtitle: "Swipe through high-speed USB-C storage and audio",
        viewAllLink: "/products",
      },
      elements: [],
    },
    {
      id: "editorial_electronics",
      type: "editorial",
      title: "Workspace Engineering",
      isVisible: true,
      layout: { mode: "columns-2", columnsRatio: "50_50", containerWidth: "standard", gap: "xl" },
      config: {
        eyebrow: "Design Philosophy",
        heading: "Machined Aluminum Meets Reference Acoustics",
        description: "Replaceable components and GaN thermal efficiency.",
        secondaryText: "Choose capacity or switches inside the product page.",
        imageUrl: "https://images.pexels.com/photos/7858742/pexels-photo-7858742.jpeg",
        imagePosition: "right",
        ctaText: "Explore all products",
        ctaLink: "/products",
      },
      elements: [],
    },
    {
      id: "newsletter_electronics",
      type: "newsletter",
      title: "Firmware & Drop Alerts",
      isVisible: true,
      layout: { mode: "stack", containerWidth: "narrow", gap: "md" },
      config: {
        heading: "Early access to hardware drops",
        description: "Batch restock alerts and firmware releases.",
        placeholder: "Enter your email...",
        buttonText: "Join list",
        disclaimer: "Zero spam. Unsubscribe anytime.",
      },
      elements: [],
    },
  ],
};

function flattenElements(elements: PageElement[] = []): PageElement[] {
  const out: PageElement[] = [];
  for (const el of elements) {
    out.push(el);
    if (Array.isArray(el.children)) {
      out.push(...flattenElements(el.children));
    }
  }
  return out;
}

describe("Landing Page Modular Elements Conversion & Rendering", () => {
  it("registers all VoltCraft domain elements in ELEMENT_REGISTRY and createNewElement", () => {
    for (const type of [
      "testimonial",
      "promo_code",
      "collection_grid",
      "newsletter_form",
    ] as const) {
      expect(ELEMENT_REGISTRY[type]).toBeDefined();
      const created = createNewElement(type);
      expect(created.type).toBe(type);
      expect(created.id).toBeTruthy();
      expect(created.isVisible).toBe(true);
    }
  });

  it("converts every VoltCraft section into unique, valid modular elements preserving all content", () => {
    const converted = convertLandingConfigToElements(
      mockVoltCraftConfig,
      "VoltCraft Electronics",
    );

    const validation = landingPageDraftValidator.validate({
      draftConfig: converted,
    });
    expect(validation.success).toBe(true);

    const allIds: string[] = [];
    for (const sec of converted.sections) {
      expect(sec.elements && sec.elements.length > 0).toBe(true);
      expect(sec.layout?.mode).toBe("stack");
      for (const el of flattenElements(sec.elements)) {
        allIds.push(el.id);
      }
    }

    // Ensure zero ID collisions across the entire converted landing tree
    expect(new Set(allIds).size).toBe(allIds.length);

    const serialized = JSON.stringify(converted);
    expect(serialized).toContain("SERIES 01 HARDWARE");
    expect(serialized).toContain("Hardware engineered for clarity and speed.");
    expect(serialized).toContain("2-YR WARRANTY");
    expect(serialized).toContain("Browse collections");
    expect(serialized).toContain("2-Year Hardware Warranty");
    expect(serialized).toContain("Rohan Nair");
    expect(serialized).toContain("Shop by Department");
    expect(serialized).toContain("collection_grid");
    expect(serialized).toContain("Flagship Releases");
    expect(serialized).toContain("TECH15");
    expect(serialized).toContain("promo_code");
    expect(serialized).toContain("Machined Aluminum Meets Reference Acoustics");
    expect(serialized).toContain("Early access to hardware drops");
    expect(serialized).toContain("newsletter_form");
  });

  it("reads top announcement text from converted promotional_banner elements as well as config", () => {
    const converted = convertLandingConfigToElements(
      mockVoltCraftConfig,
      "VoltCraft Electronics",
    );
    expect(extractLandingAnnouncementText(converted)).toBe(
      "15% Off orders above ₹1,999 • Code: TECH15",
    );

    // Simulate editing the paragraph and promo_code elements directly
    const promoSec = converted.sections.find((s) => s.type === "promotional_banner")!;
    const allPromoEls = flattenElements(promoSec.elements);
    const para = allPromoEls.find((e) => e.type === "paragraph")!;
    const code = allPromoEls.find((e) => e.type === "promo_code")!;
    (para.content as Record<string, unknown>).text = "20% Off Studio Audio";
    (code.content as Record<string, unknown>).code = "AUDIO20";

    expect(extractLandingAnnouncementText(converted)).toBe(
      "20% Off Studio Audio • Code: AUDIO20",
    );
  });

  it("converts spacer_divider sections cleanly without placeholder copy", () => {
    const els = convertSectionToElements({
      id: "spacer_1",
      type: "spacer_divider",
      title: "Divider",
      isVisible: true,
      config: { style: "dashed", height: "lg" },
    });
    expect(els.map((e) => e.type)).toEqual(["divider", "spacer"]);
  });

  it("renders Testimonial, PromoCode, CollectionGrid, NewsletterForm, and converted StorefrontLandingRenderer via SSR", () => {
    const testimonialHtml = renderToStaticMarkup(
      <TestimonialElement
        element={{
          id: "t1",
          type: "testimonial",
          isVisible: true,
          content: {
            quote: "Single-cable setup transformed our edit bay.",
            author: "Rohan Nair",
            role: "Verified Buyer",
            rating: 5,
          },
        }}
      />,
    );
    expect(testimonialHtml).toContain("Rohan Nair");
    expect(testimonialHtml).toContain("Single-cable setup transformed our edit bay.");

    const promoHtml = renderToStaticMarkup(
      <PromoCodeElement
        element={{
          id: "p1",
          type: "promo_code",
          isVisible: true,
          content: { code: "TECH15", label: "Copy code" },
        }}
      />,
    );
    expect(promoHtml).toContain("TECH15");
    expect(promoHtml).toContain("Copy code");

    const collectionsHtml = renderToStaticMarkup(
      <CollectionGridElement
        element={{
          id: "c1",
          type: "collection_grid",
          isVisible: true,
          content: { columns: 3, showCount: true },
        }}
        storeSlug="voltcraft"
        collections={[
          { id: "col_1", name: "Audio & ANC", slug: "audio", productCount: 5 },
          { id: "col_2", name: "4K Displays", slug: "displays", productCount: 3 },
        ]}
      />,
    );
    expect(collectionsHtml).toContain("Audio &amp; ANC");
    expect(collectionsHtml).toContain("5 products");
    expect(collectionsHtml).toContain("/stores/voltcraft/collections/displays");

    const newsletterHtml = renderToStaticMarkup(
      <NewsletterFormElement
        element={{
          id: "n1",
          type: "newsletter_form",
          isVisible: true,
          content: {
            heading: "Early access",
            buttonText: "Join list",
            placeholder: "Email...",
            showHeader: true,
          },
        }}
        storeSlug="voltcraft"
      />,
    );
    expect(newsletterHtml).toContain("Early access");
    expect(newsletterHtml).toContain("Join list");

    const converted = convertLandingConfigToElements(
      mockVoltCraftConfig,
      "VoltCraft Electronics",
    );
    const fullPageHtml = renderToStaticMarkup(
      <StorefrontLandingRenderer
        config={converted}
        storeSlug="voltcraft"
        storeName="VoltCraft Electronics"
        storeCurrency="INR"
        products={[]}
        collections={[
          { id: "col_1", name: "Audio & ANC", slug: "audio", productCount: 5 },
        ]}
      />,
    );

    expect(fullPageHtml).toContain("Hardware engineered for clarity and speed.");
    expect(fullPageHtml).toContain("2-Year Hardware Warranty");
    expect(fullPageHtml).toContain("Rohan Nair");
    expect(fullPageHtml).toContain("TECH15");
    expect(fullPageHtml).toContain("Machined Aluminum Meets Reference Acoustics");
    expect(fullPageHtml).toContain("Early access to hardware drops");
    expect(fullPageHtml).toContain("Audio &amp; ANC");
  });
});
