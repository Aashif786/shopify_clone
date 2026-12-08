import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/merchant",
}));

vi.mock("../apps/web/node_modules/next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/merchant",
}));

vi.mock("../../apps/web/node_modules/next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/merchant",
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

vi.mock("@/context/auth-context", () => ({
  useAuth: () => ({
    refreshUser: vi.fn(),
    user: { id: "u-1", name: "Merchant", email: "merchant@example.com" },
    isLoading: false,
    logout: vi.fn(),
  }),
}));

vi.mock("@/context/store-context", () => ({
  useStore: () => ({
    activeStore: { id: "s-1", name: "Atelier", slug: "atelier", role: "owner" },
    stores: [{ id: "s-1", name: "Atelier", slug: "atelier", role: "owner" }],
    isLoading: false,
    hasLoaded: true,
    error: null,
    selectStore: vi.fn(),
    refreshStores: vi.fn(),
  }),
}));

vi.mock("@/components/theme-mode-toggle", () => ({
  ThemeModeToggle: () => React.createElement("button", { type: "button" }, "Theme"),
}));

import { CalCartLogo, CALCART_LOGO_SRC } from "@/components/brand/CalCartLogo";
import { MerchantShell } from "@/components/merchant/MerchantShell";
import {
  MerchantAuthMobileBanner,
  MerchantAuthShowcase,
} from "@/components/merchant/auth/MerchantAuthShowcase";
import MerchantLoginPage from "../../apps/web/app/merchant/login/page";
import MerchantRegisterPage from "../../apps/web/app/merchant/register/page";
import MerchantForgotPasswordPage from "../../apps/web/app/merchant/forgot-password/page";
import MerchantResetPasswordPage from "../../apps/web/app/merchant/reset-password/page";
import AcceptInvitationPage from "../../apps/web/app/merchant/invitations/accept/page";
import MerchantOnboardingPage from "../../apps/web/app/merchant/onboarding/page";
import Loading from "../../apps/web/app/loading";
import GlobalError from "../../apps/web/app/error";
import Navigation from "@/components/landing/Navigation";
import Footer from "@/components/landing/Footer";
import { AdminBrandLogo, ADMIN_BRAND_LOGO_SRC } from "../../apps/platform-admin/src/components/AdminBrandLogo";
import { AdminShell } from "../../apps/platform-admin/src/components/AdminShell";

describe("Merchant Brand Logo Standardization", () => {
  it("renders CalCartLogo cleanly with basePath asset URL and accessible alt handling", () => {
    const withWordmark = renderToStaticMarkup(
      <CalCartLogo size="xs" wordmarkWrapperClassName="mt-rail-text" />,
    );
    expect(withWordmark).toContain(CALCART_LOGO_SRC);
    expect(withWordmark).toContain("mt-rail-text");
    expect(withWordmark).toContain("CALCart");
    expect(withWordmark).toContain('aria-hidden="true"');

    const markOnly = renderToStaticMarkup(<CalCartLogo size="lg" showWordmark={false} />);
    expect(markOnly).toContain(CALCART_LOGO_SRC);
    expect(markOnly).toContain('alt="CALCart"');
  });

  it("renders the uploaded brand logo across MerchantShell sidebar and mobile header without CC initials", () => {
    const html = renderToStaticMarkup(
      <MerchantShell activePath="/merchant">
        <div>Dashboard Content</div>
      </MerchantShell>,
    );

    expect(html).toContain(CALCART_LOGO_SRC);
    expect(html).toContain("mt-rail-mark");
    expect(html).not.toContain(">CC<");
  });

  it("renders the uploaded brand logo across all merchant auth, recovery, invitation, onboarding, loading, and error screens", () => {
    const components: Array<[string, React.ReactElement]> = [
      ["MerchantAuthShowcase(login)", <MerchantAuthShowcase key="1" variant="login" />],
      ["MerchantAuthMobileBanner(register)", <MerchantAuthMobileBanner key="2" variant="register" />],
      ["MerchantLoginPage", <MerchantLoginPage key="3" />],
      ["MerchantRegisterPage", <MerchantRegisterPage key="4" />],
      ["MerchantForgotPasswordPage", <MerchantForgotPasswordPage key="5" />],
      ["MerchantResetPasswordPage", <MerchantResetPasswordPage key="6" />],
      ["AcceptInvitationPage", <AcceptInvitationPage key="7" />],
      ["MerchantOnboardingPage", <MerchantOnboardingPage key="8" />],
      ["Loading", <Loading key="9" />],
      ["GlobalError", <GlobalError key="10" error={new Error("boom")} reset={vi.fn()} />],
    ];

    for (const [label, element] of components) {
      const html = renderToStaticMarkup(element);
      expect(html, `${label} should render uploaded brand logo`).toContain(CALCART_LOGO_SRC);
      expect(html, `${label} should not contain >CC< badge`).not.toContain(">CC<");
      expect(html, `${label} should not contain >C< badge`).not.toContain(">C<");
    }
  });

  it("replaces C initials in landing Navigation and Footer with the uploaded Caldim logo", () => {
    for (const [label, el] of [
      ["Landing Navigation", <Navigation key="nav" />],
      ["Landing Footer", <Footer key="footer" />],
    ] as const) {
      const html = renderToStaticMarkup(el);
      expect(html, `${label} should render uploaded brand logo`).toContain(CALCART_LOGO_SRC);
      expect(html, `${label} should retain CALCart wordmark`).toContain("CALCart");
      expect(html, `${label} should not render >C< initial`).not.toContain(">C<");
      expect(html, `${label} should not render >CC< initial`).not.toContain(">CC<");
    }
  });

  it("replaces CC/Shield placeholders across the platform admin portal with the Caldim logo and assets", () => {
    const logoOnly = renderToStaticMarkup(<AdminBrandLogo size="lg" showWordmark={false} />);
    expect(logoOnly).toContain(ADMIN_BRAND_LOGO_SRC);
    expect(logoOnly).toContain('alt="CALCart"');

    const shellHtml = renderToStaticMarkup(
      <AdminShell>
        <div>Platform Overview</div>
      </AdminShell>,
    );
    expect(shellHtml).toContain(ADMIN_BRAND_LOGO_SRC);
    expect(shellHtml).toContain("Control Center");
    expect(shellHtml).not.toContain(">CC<");
    expect(shellHtml).not.toContain(">C<");

    const loginSrc = fs.readFileSync(
      path.resolve(process.cwd(), "apps/platform-admin/app/login/page.tsx"),
      "utf8",
    );
    expect(loginSrc).toContain("AdminBrandLogo");
    expect(loginSrc).not.toContain(">CC<");
    expect(loginSrc).not.toContain(">C<");

    for (const rel of [
      "apps/web/public/brand/calcart-logo.png",
      "apps/web/public/icon.svg",
      "apps/web/public/apple-icon.png",
      "apps/web/public/icon-light-32x32.png",
      "apps/web/public/icon-dark-32x32.png",
      "apps/platform-admin/public/brand/calcart-logo.png",
      "apps/platform-admin/public/icon.svg",
      "apps/platform-admin/public/apple-icon.png",
      "apps/platform-admin/public/icon-light-32x32.png",
      "apps/platform-admin/public/icon-dark-32x32.png",
    ]) {
      expect(fs.existsSync(path.resolve(process.cwd(), rel)), `${rel} must exist`).toBe(true);
    }
  });
});
