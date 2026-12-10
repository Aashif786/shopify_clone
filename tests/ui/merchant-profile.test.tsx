import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  formatAccountTimestamp,
  formatSessionRemaining,
  formatShortUserId,
  getMerchantAvatarToneClass,
  getMerchantIdentityTone,
  getMerchantInitials,
} from "@/lib/merchant-profile-helpers";
import { MerchantShell, type StoreOption } from "@/components/merchant/MerchantShell";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/merchant",
}));

describe("Merchant Profile Helpers", () => {
  it("extracts initials from full name or falls back cleanly to email", () => {
    expect(getMerchantInitials("Demo Merchant", "merchant@example.com")).toBe(
      "DM",
    );
    expect(getMerchantInitials("Aashif", "aashif@voltcraft.in")).toBe("AA");
    expect(getMerchantInitials(null, "owner@calcart.app")).toBe("OW");
    expect(getMerchantInitials("", "")).toBe("MC");
  });

  it("derives deterministic avatar tones and formats account metadata", () => {
    const toneA = getMerchantIdentityTone("merchant@example.com");
    const toneB = getMerchantIdentityTone("merchant@example.com");
    expect(toneA).toBe(toneB);
    expect(getMerchantAvatarToneClass(toneA)).toContain("border-");

    expect(formatShortUserId("01a25432-6dfa-7000-bfa1-c5a8311edc0f")).toBe(
      "01a25432…dc0f",
    );
    expect(formatShortUserId("short-id")).toBe("short-id");
    expect(formatAccountTimestamp("2026-12-01T10:00:00.000Z")).toContain("2026");

    const futureIso = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    expect(formatSessionRemaining(futureIso)).toMatch(/^Expires in \d+d$/);
  });
});

describe("MerchantShell Identity Visibility", () => {
  const sampleStore: StoreOption = {
    id: "store_1",
    name: "VoltCraft Electronics",
    slug: "voltcraft",
    role: "owner",
    status: "ACTIVE",
  };

  it("shows signed-in merchant name and email in both sidebar footer and top header trigger", () => {
    const html = renderToStaticMarkup(
      <MerchantShell
        currentStore={sampleStore}
        stores={[sampleStore]}
        userRole="owner"
        userName="Demo Merchant"
        userEmail="merchant@example.com"
        onLogout={vi.fn()}
      >
        <div>Body Content</div>
      </MerchantShell>,
    );

    expect(html).toContain('data-testid="merchant-profile-trigger"');
    expect(html).toContain('data-testid="sidebar-user-email"');
    expect(html).toContain("Demo Merchant");
    expect(html).toContain("merchant@example.com");
    expect(html).toContain("DM");
    expect(html).toContain('href="/merchant/account"');
    expect(html).toContain("My Profile");
  });

  it("exposes My Profile navigation link even for staff role while preserving admin/owner restrictions", () => {
    const staffHtml = renderToStaticMarkup(
      <MerchantShell
        currentStore={{ ...sampleStore, role: "staff" }}
        stores={[{ ...sampleStore, role: "staff" }]}
        userRole="staff"
        userName="Store Operator"
        userEmail="staff@voltcraft.in"
      >
        <div>Staff Content</div>
      </MerchantShell>,
    );

    expect(staffHtml).toContain('href="/merchant/account"');
    expect(staffHtml).toContain("staff@voltcraft.in");
    expect(staffHtml).not.toContain('href="/merchant/stores"');
    expect(staffHtml).not.toContain('href="/merchant/settings"');
  });
});
