import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/merchant/theme",
}));

vi.mock("../../apps/web/node_modules/next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/merchant/theme",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children?: React.ReactNode; [k: string]: unknown }) =>
    React.createElement("a", { href: typeof href === "string" ? href : String(href ?? "#"), ...props }, children),
}));

vi.mock("@/context/auth-context", () => ({
  useAuth: () => ({
    user: { id: "u-1", name: "Merchant", email: "merchant@example.com" },
    isLoading: false,
    logout: vi.fn(),
  }),
}));

vi.mock("@/context/store-context", () => ({
  useStore: () => ({
    activeStore: { id: "s-1", name: "Atelier", slug: "atelier", role: "owner", status: "ACTIVE", currency: "USD" },
    stores: [{ id: "s-1", name: "Atelier", slug: "atelier", role: "owner", status: "ACTIVE", currency: "USD" }],
    selectStore: vi.fn(),
    isLoading: false,
  }),
}));

vi.mock("@/components/theme-mode-toggle", () => ({
  ThemeModeToggle: () => React.createElement("button", { type: "button" }, "Theme"),
}));

import MerchantStoreThemePage from "../../apps/web/app/merchant/theme/page";

describe("/merchant/theme sticky preview layout", () => {
  it("renders MerchantStoreThemePage without throwing in SSR", () => {
    const html = renderToStaticMarkup(<MerchantStoreThemePage />);
    expect(html).toContain("Store Theme");
    expect(html).toContain("/merchant/landing-page");
  });

  it("keeps Live Storefront Preview sticky and non-scrollable while left theme sections flow/scroll cleanly", () => {
    const source = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/app/merchant/theme/page.tsx"),
      "utf8",
    );

    // Left controls column should not wrap ThemeEditor in an inner clipped overflow-y-auto trap
    expect(source).toContain('data-theme-controls-sections=""');
    expect(source).not.toContain('max-h-[calc(100vh-280px)] overflow-y-auto');

    // Right preview panel must be viewport-sticky and non-scrollable
    const stickyIdx = source.indexOf('data-theme-preview-sticky=""');
    expect(stickyIdx).toBeGreaterThan(-1);
    const previewBlock = source.slice(stickyIdx, stickyIdx + 1200);
    expect(previewBlock).toContain("lg:sticky");
    expect(previewBlock).toContain("lg:top-[calc(var(--mt-header-h,48px)+1rem)]");
    expect(previewBlock).toContain("lg:h-[calc(100dvh-var(--mt-header-h,48px)-2rem)]");
    expect(previewBlock).toContain("overflow-hidden");
    expect(previewBlock).not.toContain("overflow-y-auto");

    // Sticky left controls header keeps Save / Publish reachable while scrolling sections
    expect(source).toContain('aria-label="Quick save draft"');
    expect(source).toContain('aria-label="Quick publish theme"');
  });
});
