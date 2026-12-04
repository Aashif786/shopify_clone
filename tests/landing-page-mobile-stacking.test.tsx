import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { LandingPageSection, PageElement } from "@calcart/stores/landing-page";
import type { ProductSummaryDTO } from "@calcart/products";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));

vi.mock("../apps/web/node_modules/next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children?: React.ReactNode;
    [key: string]: unknown;
  }) =>
    React.createElement(
      "a",
      { href: typeof href === "string" ? href : String(href ?? "#"), ...props },
      children,
    ),
}));

vi.mock("next/image", () => ({
  default: ({ src, alt, ...props }: { src: string; alt?: string; [key: string]: unknown }) =>
    React.createElement("img", { src, alt: alt ?? "", ...props }),
}));

vi.mock("@/context/auth-context", () => ({
  useAuth: () => ({ refreshUser: vi.fn(), user: null, isLoading: false }),
}));

vi.mock("@/components/theme-mode-toggle", () => ({
  ThemeModeToggle: () => React.createElement("button", { type: "button" }, "Theme"),
}));

vi.mock("@/components/storefront/StorefrontShell", () => ({
  StorefrontShell: ({ children }: { children?: React.ReactNode }) =>
    React.createElement("div", { "data-testid": "storefront-shell" }, children),
}));

vi.mock("@/components/storefront/use-storefront-identity", () => ({
  useStorefrontIdentity: () => ({ storeName: "Atelier Goods", theme: {} }),
}));

import { PreviewViewportContext } from "@/components/storefront/landing-page/responsive";
import { SectionElementsLayout } from "@/components/storefront/landing-page/elements/section-elements-layout";
import { ContainerElement } from "@/components/storefront/landing-page/elements/container-element";
import { ProductGridElement } from "@/components/storefront/landing-page/elements/product-grid-element";
import { HeadingElement } from "@/components/storefront/landing-page/elements/heading-element";
import { FeaturedProductsSection } from "@/components/storefront/landing-page/sections/featured-products-section";
import { ProductCard } from "@/components/storefront/products/product-card";
import { SectionEditor } from "@/components/merchant/landing-page/section-editor";
import { ElementEditor } from "@/components/merchant/landing-page/element-editor";
import {
  MerchantAuthMobileBanner,
  MerchantAuthShowcase,
} from "@/components/merchant/auth/MerchantAuthShowcase";
import { AuthShell } from "@/components/storefront/auth/auth-shell";
import MerchantLoginPage from "../apps/web/app/merchant/login/page";
import MerchantRegisterPage from "../apps/web/app/merchant/register/page";

const SAMPLE_PRODUCTS: ProductSummaryDTO[] = [
  {
    id: "prod-1",
    storeId: "store-1",
    title: "Tshirt - green",
    slug: "tshirt-green",
    status: "ACTIVE",
    publishedAt: "2026-01-01T00:00:00.000Z",
    variantsCount: 1,
    mediaCount: 0,
    price: 99900,
    compareAtPrice: 199900,
    currency: "INR",
    lowStockThreshold: 5,
    maxOrderQuantity: 10,
    codEnabled: true,
    totalAvailableQuantity: 12,
  },
  {
    id: "prod-2",
    storeId: "store-1",
    title: "Tshirt - blue",
    slug: "tshirt-blue",
    status: "ACTIVE",
    publishedAt: "2026-01-01T00:00:00.000Z",
    variantsCount: 1,
    mediaCount: 0,
    price: 99900,
    compareAtPrice: 199900,
    currency: "INR",
    lowStockThreshold: 5,
    maxOrderQuantity: 10,
    codEnabled: true,
    totalAvailableQuantity: 8,
  },
];

function makeHeadingElement(id: string, text = "Why Choose Us"): PageElement {
  return {
    id,
    type: "heading",
    isVisible: true,
    content: { text, level: "h2" },
    style: { fontSize: "3xl", textAlign: "center", maxWidth: "360px" },
  };
}

function makeParagraphElement(id: string): PageElement {
  return {
    id,
    type: "paragraph",
    isVisible: true,
    content: { text: "Uncompromising standards from studio to doorstep" },
    style: { textAlign: "center", maxWidth: "420px" },
  };
}

describe("Landing page mobile preview & row-to-column stacking", () => {
  it("stacks section row elements into a single column on mobile by default, and keeps row when stackOnMobile is false", () => {
    const rowSectionDefault: LandingPageSection = {
      id: "sec-row-default",
      type: "custom",
      title: "Row Section",
      isVisible: true,
      layout: { mode: "row", containerWidth: "standard", gap: "md" },
      elements: [makeHeadingElement("el-h1"), makeParagraphElement("el-p1")],
      config: {},
    };

    const mobileDefaultHtml = renderToStaticMarkup(
      <PreviewViewportContext.Provider value="mobile">
        <SectionElementsLayout section={rowSectionDefault} storeSlug="atelier" />
      </PreviewViewportContext.Provider>,
    );
    expect(mobileDefaultHtml).toContain("flex-col");
    expect(mobileDefaultHtml).not.toContain("md:flex-row");

    const rowSectionKeepRow: LandingPageSection = {
      ...rowSectionDefault,
      id: "sec-row-keep",
      layout: { mode: "row", containerWidth: "standard", gap: "md", stackOnMobile: false },
    };

    const mobileKeepRowHtml = renderToStaticMarkup(
      <PreviewViewportContext.Provider value="mobile">
        <SectionElementsLayout section={rowSectionKeepRow} storeSlug="atelier" />
      </PreviewViewportContext.Provider>,
    );
    expect(mobileKeepRowHtml).toContain("flex-row");
  });

  it("keeps storefront SSR responsive classes when PreviewViewportContext is null", () => {
    const rowSection: LandingPageSection = {
      id: "sec-ssr",
      type: "custom",
      title: "Row Section",
      isVisible: true,
      layout: { mode: "row", containerWidth: "standard", gap: "md" },
      elements: [makeHeadingElement("el-h1")],
      config: {},
    };

    const ssrHtml = renderToStaticMarkup(
      <SectionElementsLayout section={rowSection} storeSlug="atelier" />,
    );
    expect(ssrHtml).toContain("md:flex-row");
  });

  it("stacks multi-column section layouts into 1 column on mobile unless stackOnMobile is false", () => {
    const colsSection: LandingPageSection = {
      id: "sec-cols",
      type: "custom",
      title: "Two Columns",
      isVisible: true,
      layout: { mode: "columns-2", stackOnMobile: true },
      elements: [makeHeadingElement("el-c1"), makeParagraphElement("el-c2")],
      config: {},
    };

    const stackedHtml = renderToStaticMarkup(
      <PreviewViewportContext.Provider value="mobile">
        <SectionElementsLayout section={colsSection} storeSlug="atelier" />
      </PreviewViewportContext.Provider>,
    );
    expect(stackedHtml).toContain("grid-cols-1");
    expect(stackedHtml).not.toContain("grid-cols-2");

    const unstackedHtml = renderToStaticMarkup(
      <PreviewViewportContext.Provider value="mobile">
        <SectionElementsLayout
          section={{ ...colsSection, layout: { mode: "columns-2", stackOnMobile: false } }}
          storeSlug="atelier"
        />
      </PreviewViewportContext.Provider>,
    );
    expect(unstackedHtml).toContain("grid-cols-2");
  });

  it("stacks ContainerElement row children into a column by default on mobile and honors stackOnMobile: false", () => {
    const rowContainer: PageElement = {
      id: "cont-1",
      type: "row",
      isVisible: true,
      content: { layoutMode: "row", gap: "md" },
    };

    const stackedHtml = renderToStaticMarkup(
      <PreviewViewportContext.Provider value="mobile">
        <ContainerElement element={rowContainer}>
          <span>Child A</span>
          <span>Child B</span>
        </ContainerElement>
      </PreviewViewportContext.Provider>,
    );
    expect(stackedHtml).toContain("flex-col");

    const keptRowHtml = renderToStaticMarkup(
      <PreviewViewportContext.Provider value="mobile">
        <ContainerElement
          element={{
            ...rowContainer,
            content: { layoutMode: "row", gap: "md", stackOnMobile: false },
          }}
        >
          <span>Child A</span>
        </ContainerElement>
      </PreviewViewportContext.Provider>,
    );
    expect(keptRowHtml).toContain("flex-row");
  });

  it("renders ProductGridElement and FeaturedProductsSection in a single column on mobile preview", () => {
    const gridElement: PageElement = {
      id: "el-grid",
      type: "product_grid",
      isVisible: true,
      content: { columns: 4, limit: 8 },
    };

    const gridHtml = renderToStaticMarkup(
      <PreviewViewportContext.Provider value="mobile">
        <ProductGridElement
          element={gridElement}
          storeSlug="atelier"
          storeCurrency="INR"
          products={SAMPLE_PRODUCTS}
        />
      </PreviewViewportContext.Provider>,
    );
    expect(gridHtml).toContain("grid-cols-1");
    expect(gridHtml).not.toContain("lg:grid-cols-4");

    const section: LandingPageSection = {
      id: "sec-featured",
      type: "featured_products",
      title: "Featured Products",
      isVisible: true,
      config: { columns: 4, limit: 8 },
    };

    const featuredHtml = renderToStaticMarkup(
      <PreviewViewportContext.Provider value="mobile">
        <FeaturedProductsSection
          section={section}
          storeSlug="atelier"
          storeCurrency="INR"
          products={SAMPLE_PRODUCTS}
        />
      </PreviewViewportContext.Provider>,
    );
    expect(featuredHtml).toContain("grid-cols-1");
    expect(featuredHtml).not.toContain("lg:grid-cols-4");
  });

  it("clamps heading widths and prevents discount pill overlap with wishlist heart in ProductCard", () => {
    const headingHtml = renderToStaticMarkup(
      <PreviewViewportContext.Provider value="mobile">
        <HeadingElement element={makeHeadingElement("el-h-clamp", "Crafted for Everyday Comfort")} />
      </PreviewViewportContext.Provider>,
    );
    expect(headingHtml).toContain("min(100%, 360px)");
    expect(headingHtml).toContain("break-words");

    const cardHtml = renderToStaticMarkup(
      <ProductCard product={SAMPLE_PRODUCTS[0]} storeSlug="atelier" storeCurrency="INR" />,
    );
    expect(cardHtml).toContain("max-w-[calc(100%-3rem)] truncate");
  });

  it("exposes 'Arrange ... into column in mobile view' toggles in SectionEditor and ElementEditor", () => {
    const featuredSection: LandingPageSection = {
      id: "sec-fp",
      type: "featured_products",
      title: "Featured Products",
      isVisible: true,
      layout: { mode: "stack", stackOnMobile: true },
      config: { columns: 4, limit: 8 },
    };

    const sectionEditorHtml = renderToStaticMarkup(
      <SectionEditor section={featuredSection} onUpdateSection={vi.fn()} />,
    );
    expect(sectionEditorHtml).toContain(
      "Arrange row-aligned cards into column in mobile view",
    );

    const gridElement: PageElement = {
      id: "el-pg",
      type: "product_grid",
      isVisible: true,
      content: { columns: 3, limit: 6 },
    };

    const elementEditorHtml = renderToStaticMarkup(
      <ElementEditor
        element={gridElement}
        section={featuredSection}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
        onBackToSection={vi.fn()}
      />,
    );
    expect(elementEditorHtml).toContain(
      "Arrange product cards into column in mobile view",
    );

    const rowElement: PageElement = {
      id: "el-row",
      type: "row",
      isVisible: true,
      content: { layoutMode: "row", gap: "md" },
    };
    const rowEditorHtml = renderToStaticMarkup(
      <ElementEditor
        element={rowElement}
        section={featuredSection}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
        onBackToSection={vi.fn()}
      />,
    );
    expect(rowEditorHtml).toContain(
      "Arrange row elements into column in mobile view",
    );
  });
});

describe("Merchant and Storefront Auth Visual Upgrades", () => {
  it("renders MerchantAuthShowcase and mobile banner with architectural diagrams and zero placeholder claims", () => {
    const loginShowcase = renderToStaticMarkup(<MerchantAuthShowcase variant="login" />);
    expect(loginShowcase).toContain("Storefront Studio Workspace");
    expect(loginShowcase).toContain("Strict Isolation");
    expect(loginShowcase).toContain("Atomic Orders");

    const registerShowcase = renderToStaticMarkup(<MerchantAuthShowcase variant="register" />);
    expect(registerShowcase).toContain("Store Provisioning Blueprint");
    expect(registerShowcase).toContain("Razorpay");

    const mobileBanner = renderToStaticMarkup(<MerchantAuthMobileBanner variant="login" />);
    expect(mobileBanner).toContain("Cal Cart Console");
  });

  it("renders MerchantLoginPage and MerchantRegisterPage with visual showcase and password visibility toggles", () => {
    const registerHtml = renderToStaticMarkup(<MerchantRegisterPage />);
    expect(registerHtml).toContain("Merchant Onboarding");
    expect(registerHtml).toContain('aria-label="Show password"');
    expect(registerHtml).toContain('aria-label="Show confirm password"');
    expect(registerHtml).toContain("8+ characters");
    expect(registerHtml).toContain("Passwords match");

    const loginHtml = renderToStaticMarkup(<MerchantLoginPage />);
    expect(loginHtml).toContain("Merchant Console");
    expect(loginHtml).toContain('aria-label="Show password"');
    expect(loginHtml).toContain('id="merchant-email"');
    expect(loginHtml).toContain('id="merchant-password"');
  });

  it("renders storefront AuthShell with visual artwork and strictly honest account capabilities", () => {
    const html = renderToStaticMarkup(
      <AuthShell storeSlug="atelier-goods">
        <div>Form Slot</div>
      </AuthShell>,
    );

    expect(html).toContain("Storefront Portal");
    expect(html).toContain("Order history &amp; tracking");
    expect(html).toContain("Saved delivery addresses");
    expect(html).toContain("Wishlist across devices");
    expect(html).toContain("Form Slot");

    // Verify no fabricated storefront claims per storefront-honest-content policy
    expect(html).not.toContain("Verified Merchant");
    expect(html).not.toContain("Fast Dispatch");
    expect(html).not.toContain("WELCOME20");
    expect(html).not.toContain("256-bit");
  });
});
