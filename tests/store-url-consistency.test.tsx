import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Database, DatabaseClient, SqlQueryResult } from "@calcart/db";
import type { QueryResultRow } from "pg";
import {
  DuplicateStoreSlugError,
  ImmutableFieldError,
  StoreRepository,
  StoreService,
} from "@calcart/stores";
import { createDefaultLandingPageConfig, createNewElement } from "@calcart/stores/landing-page";
import { handleApiError, updateStoreValidator } from "@/lib/api";
import {
  APP_BASE_PATH,
  buildStorefrontAuthUrl,
  buildStorefrontDisplayPath,
  buildStorefrontPath,
  normalizeStorefrontCmsLinkForStorage,
  resolveAppBrowserHref,
  resolveSafeStorefrontRedirect,
  resolveStorefrontCmsLink,
} from "@/lib/storefront-urls";
import { StorefrontLandingRenderer } from "@/components/storefront/landing-page/storefront-landing-renderer";
import { MerchantOverviewDashboard } from "@/components/merchant/overview/merchant-overview-dashboard";
import Navigation from "@/components/landing/Navigation";
import { DEMO_STORE_PATH } from "@/lib/demo-stores";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/merchant",
}));

interface RecordedQuery {
  text: string;
  values?: unknown[];
}

function createMockStoreDatabase(initial: {
  storeId: string;
  organizationId: string;
  userId: string;
  slug: string;
  conflictSlug?: string;
}): { db: Database; queries: RecordedQuery[]; state: { slug: string; subdomain: string; domain: string } } {
  const queries: RecordedQuery[] = [];
  const state = {
    slug: initial.slug,
    subdomain: initial.slug,
    domain: `${initial.slug}.calcart.com`,
  };
  const now = new Date("2026-06-01T00:00:00.000Z");

  const runQuery = async <T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<SqlQueryResult<T>> => {
    queries.push({ text, values });
    const normalized = text.replace(/\s+/g, " ").trim();

    if (normalized.includes("FROM store_memberships")) {
      return {
        rows: [
          {
            id: "mem_1",
            store_id: initial.storeId,
            user_id: initial.userId,
            role: "owner",
            status: "ACTIVE",
          } as unknown as T,
        ],
        rowCount: 1,
      };
    }

    if (normalized.includes("is_platform_admin FROM users")) {
      return { rows: [{ is_platform_admin: false } as unknown as T], rowCount: 1 };
    }

    if (normalized.includes("FROM stores WHERE id = $1")) {
      return {
        rows: [
          {
            id: initial.storeId,
            organization_id: initial.organizationId,
            name: "Apex Outfitters",
            slug: state.slug,
            status: "ACTIVE",
            currency: "USD",
            locale: "en-US",
            timezone: "UTC",
            created_at: now,
            updated_at: now,
          } as unknown as T,
        ],
        rowCount: 1,
      };
    }

    if (normalized.includes("FROM stores WHERE slug = $1")) {
      const requestedSlug = String(values?.[0] ?? "");
      if (initial.conflictSlug && requestedSlug === initial.conflictSlug) {
        return {
          rows: [
            {
              id: "other_store_id",
              organization_id: "other_org_id",
              name: "Other Store",
              slug: initial.conflictSlug,
              status: "ACTIVE",
              currency: "USD",
              locale: "en-US",
              timezone: "UTC",
              created_at: now,
              updated_at: now,
            } as unknown as T,
          ],
          rowCount: 1,
        };
      }
      if (requestedSlug === state.slug) {
        return {
          rows: [
            {
              id: initial.storeId,
              organization_id: initial.organizationId,
              name: "Apex Outfitters",
              slug: state.slug,
              status: "ACTIVE",
              currency: "USD",
              locale: "en-US",
              timezone: "UTC",
              created_at: now,
              updated_at: now,
            } as unknown as T,
          ],
          rowCount: 1,
        };
      }
      return { rows: [], rowCount: 0 };
    }

    if (normalized.startsWith("UPDATE stores SET")) {
      const slugMatch = normalized.match(/slug\s*=\s*\$(\d+)/);
      if (slugMatch) {
        const paramIndex = Number(slugMatch[1]) - 1;
        state.slug = String(values?.[paramIndex] ?? state.slug);
      }
      return {
        rows: [
          {
            id: initial.storeId,
            organization_id: initial.organizationId,
            name: "Apex Outfitters",
            slug: state.slug,
            status: "ACTIVE",
            currency: "USD",
            locale: "en-US",
            timezone: "UTC",
            created_at: now,
            updated_at: new Date("2026-06-02T00:00:00.000Z"),
          } as unknown as T,
        ],
        rowCount: 1,
      };
    }

    if (normalized.startsWith("UPDATE store_domains SET domain = $2, subdomain = $3")) {
      state.domain = String(values?.[1] ?? state.domain);
      state.subdomain = String(values?.[2] ?? state.subdomain);
      return {
        rows: [
          {
            id: "dom_1",
            store_id: initial.storeId,
            domain: state.domain,
            subdomain: state.subdomain,
            type: "SUBDOMAIN",
            status: "ACTIVE",
            is_primary: true,
            created_at: now,
            updated_at: now,
            verified_at: now,
            verification_challenge: null,
            dns_instructions: null,
            error_reason: null,
            ssl_status: "ACTIVE",
          } as unknown as T,
        ],
        rowCount: 1,
      };
    }

    if (normalized.includes("FROM store_domains WHERE store_id = $1 AND (type = 'SUBDOMAIN'")) {
      return {
        rows: [
          {
            id: "dom_1",
            store_id: initial.storeId,
            domain: state.domain,
            subdomain: state.subdomain,
            type: "SUBDOMAIN",
            status: "ACTIVE",
            is_primary: true,
            created_at: now,
            updated_at: now,
            verified_at: now,
            verification_challenge: null,
            dns_instructions: null,
            error_reason: null,
            ssl_status: "ACTIVE",
          } as unknown as T,
        ],
        rowCount: 1,
      };
    }

    if (normalized.includes("FROM store_settings")) {
      return {
        rows: [
          {
            store_id: initial.storeId,
            contact_email: "support@apex.com",
            support_email: "support@apex.com",
            contact_phone: null,
            description: null,
            updated_at: now,
          } as unknown as T,
        ],
        rowCount: 1,
      };
    }

    return { rows: [], rowCount: 0 };
  };

  const client: DatabaseClient = { query: runQuery };
  const db: Database = {
    query: runQuery,
    withTransaction: async (cb) => cb(client),
    withExclusiveConnection: async (cb) => cb(client),
    healthCheck: async () => ({ ok: true }),
    getPoolStats: () => ({ totalCount: 1, idleCount: 1, waitingCount: 0 }),
    close: async () => undefined,
  };

  return { db, queries, state };
}

describe("Store URL Mutation, BasePath Navigation & Landing Link Consistency", () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      // @ts-expect-error restore missing window
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  describe("API Request Validation & Error Field Mapping", () => {
    it("preserves slug in updateStoreValidator instead of dropping it on PATCH", () => {
      const result = updateStoreValidator.validate({ slug: "  apex-v2  " });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.slug).toBe("apex-v2");
      }

      const emptySlugResult = updateStoreValidator.validate({ slug: "   " });
      expect(emptySlugResult.success).toBe(false);
      if (!emptySlugResult.success) {
        expect(emptySlugResult.errors).toEqual(
          expect.arrayContaining([expect.objectContaining({ field: "slug" })]),
        );
      }
    });

    it("maps DuplicateStoreSlugError and ImmutableFieldError to structured HTTP error fields", async () => {
      const dupRes = handleApiError(new DuplicateStoreSlugError("taken-shop"), "req_dup");
      expect(dupRes.status).toBe(409);
      const dupBody = await dupRes.json();
      expect(dupBody.error.code).toBe("STORE_SLUG_ALREADY_EXISTS");
      expect(dupBody.error.fields).toEqual({
        slug: "Store slug 'taken-shop' is already in use",
      });

      const immRes = handleApiError(
        new ImmutableFieldError("currency", "Cannot change after activation"),
        "req_imm",
      );
      expect(immRes.status).toBe(400);
      const immBody = await immRes.json();
      expect(immBody.error.fields).toEqual({
        currency: "Cannot change after activation",
      });
    });

    it("persists updated slug to stores and re-points default subdomain atomically", async () => {
      const storeService = new StoreService();
      const { db, queries, state } = createMockStoreDatabase({
        storeId: "01960000-0000-7000-8000-000000000001",
        organizationId: "01960000-0000-7000-8000-000000000010",
        userId: "01960000-0000-7000-8000-000000000020",
        slug: "old-apex",
        conflictSlug: "taken-shop",
      });

      const validation = updateStoreValidator.validate({ slug: "new-apex-shop" });
      expect(validation.success).toBe(true);
      if (!validation.success) return;

      const updated = await storeService.updateStore(
        db,
        "01960000-0000-7000-8000-000000000001",
        "01960000-0000-7000-8000-000000000020",
        validation.data,
      );

      expect(updated.slug).toBe("new-apex-shop");
      expect(state.slug).toBe("new-apex-shop");
      expect(state.subdomain).toBe("new-apex-shop");
      expect(state.domain).toBe("new-apex-shop.calcart.com");
      expect(queries.some((q) => q.text.includes("UPDATE store_domains"))).toBe(true);

      await expect(
        storeService.updateStore(
          db,
          "01960000-0000-7000-8000-000000000001",
          "01960000-0000-7000-8000-000000000020",
          { slug: "taken-shop" },
        ),
      ).rejects.toThrow(DuplicateStoreSlugError);
    });

    it("reconciles stale SUBDOMAIN rows in StoreRepository.ensureDefaultSubdomain", async () => {
      const repo = new StoreRepository();
      const { db, queries, state } = createMockStoreDatabase({
        storeId: "store_1",
        organizationId: "org_1",
        userId: "user_1",
        slug: "stale-slug",
      });

      const reconciled = await repo.ensureDefaultSubdomain(
        db,
        "store_1",
        "fresh-slug",
        "calcart.com",
      );

      expect(reconciled.subdomain).toBe("fresh-slug");
      expect(reconciled.domain).toBe("fresh-slug.calcart.com");
      expect(state.subdomain).toBe("fresh-slug");
      expect(queries.some((q) => q.text.includes("UPDATE store_domains"))).toBe(true);
    });

    it("rejects reserved platform slugs in checkSlugAvailability", async () => {
      const storeService = new StoreService();
      const { db } = createMockStoreDatabase({
        storeId: "store_1",
        organizationId: "org_1",
        userId: "user_1",
        slug: "my-shop",
      });

      const availability = await storeService.checkSlugAvailability(
        db,
        "store_1",
        "user_1",
        "admin",
      );
      expect(availability.available).toBe(false);
      expect(availability.reason).toContain("reserved");
    });
  });

  describe("Storefront URL Helpers & BasePath Resolution", () => {
    it("builds consistent encoded storefront paths, display routes, and auth redirects", () => {
      expect(buildStorefrontPath("apex-gear")).toBe("/stores/apex-gear");
      expect(buildStorefrontPath("apex-gear", "/products")).toBe("/stores/apex-gear/products");
      expect(buildStorefrontPath("apex-gear", "gift-cards?tab=redeem")).toBe(
        "/stores/apex-gear/gift-cards?tab=redeem",
      );
      expect(buildStorefrontDisplayPath("apex-gear")).toBe("/stores/apex-gear");
      expect(buildStorefrontAuthUrl("apex-gear", "login", "/stores/apex-gear/checkout")).toBe(
        "/stores/apex-gear/login?redirect=%2Fstores%2Fapex-gear%2Fcheckout",
      );
    });

    it("prefixes basePath /calcart for raw browser redirects under /calcart without double-prefixing", () => {
      globalThis.window = {
        location: { pathname: `${APP_BASE_PATH}/stores/apex-gear/login` },
      } as unknown as Window & typeof globalThis;

      expect(resolveAppBrowserHref("/stores/apex-gear/checkout")).toBe(
        "/calcart/stores/apex-gear/checkout",
      );
      expect(resolveAppBrowserHref("/calcart/stores/apex-gear/checkout")).toBe(
        "/calcart/stores/apex-gear/checkout",
      );
      expect(resolveAppBrowserHref("/calcart/calcart/stores/apex-gear/checkout")).toBe(
        "/calcart/stores/apex-gear/checkout",
      );
      expect(resolveAppBrowserHref("https://example.com/pay")).toBe("https://example.com/pay");

      globalThis.window = {
        location: { pathname: "/login" },
      } as unknown as Window & typeof globalThis;
      expect(resolveAppBrowserHref("/stores/apex-gear/checkout")).toBe(
        "/stores/apex-gear/checkout",
      );
    });

    it("sanitizes customer auth redirect URLs and strips duplicate /calcart prefix", () => {
      expect(resolveSafeStorefrontRedirect(null, "apex-gear")).toBe("/stores/apex-gear/account");
      expect(resolveSafeStorefrontRedirect("/calcart/stores/apex-gear/checkout", "apex-gear")).toBe(
        "/stores/apex-gear/checkout",
      );
      expect(resolveSafeStorefrontRedirect("//evil.com/phish", "apex-gear")).toBe(
        "/stores/apex-gear/account",
      );
      expect(resolveSafeStorefrontRedirect("https://evil.com", "apex-gear")).toBe(
        "/stores/apex-gear/account",
      );
      expect(resolveSafeStorefrontRedirect("/\\evil.com", "apex-gear")).toBe(
        "/stores/apex-gear/account",
      );
    });

    it("resolves relative, legacy-slug, and renamed store landing page links accurately", () => {
      expect(resolveStorefrontCmsLink("/products", "new-brand")).toBe("/stores/new-brand/products");
      expect(resolveStorefrontCmsLink("about", "new-brand")).toBe("/stores/new-brand/about");
      expect(resolveStorefrontCmsLink("/", "new-brand")).toBe("/stores/new-brand");
      expect(resolveStorefrontCmsLink("/stores/old-brand/collections/summer", "new-brand")).toBe(
        "/stores/new-brand/collections/summer",
      );
      expect(resolveStorefrontCmsLink("/calcart/stores/old-brand/products", "new-brand")).toBe(
        "/stores/new-brand/products",
      );
      expect(resolveStorefrontCmsLink("/old-brand/products/mug", "new-brand")).toBe(
        "/stores/new-brand/products/mug",
      );
      expect(resolveStorefrontCmsLink("/new-brand/new-brand/products", "new-brand")).toBe(
        "/stores/new-brand/products",
      );
      expect(resolveStorefrontCmsLink("https://instagram.com/brand", "new-brand")).toBe(
        "https://instagram.com/brand",
      );

      // Portable storage avoids baking current slug into landing-page JSON
      expect(normalizeStorefrontCmsLinkForStorage("/calcart/stores/apex/products", "apex")).toBe(
        "/products",
      );
      expect(normalizeStorefrontCmsLinkForStorage("/apex/collections/sale", "apex")).toBe(
        "/collections/sale",
      );
      expect(normalizeStorefrontCmsLinkForStorage("/products", "apex")).toBe("/products");
    });
  });

  describe("Rendered UI Consistency", () => {
    it("renders default and renamed landing page links scoped to the active storeSlug (never bare /products)", () => {
      const config = createDefaultLandingPageConfig("New Brand Studio");
      const hero = config.sections.find((s) => s.type === "hero")!;
      const btn = createNewElement("button");
      btn.id = "el_renamed_btn";
      btn.content = { text: "Legacy Link", link: "/stores/old-brand-studio/products" };
      hero.elements = [btn];

      const editorial = config.sections.find((s) => s.type === "editorial")!;
      editorial.elements = [];
      editorial.config = {
        ...(editorial.config || {}),
        heading: "Studio Craft",
        ctaText: "Our Story",
        ctaLink: "/about",
      };

      const html = renderToStaticMarkup(
        <StorefrontLandingRenderer
          config={config}
          storeSlug="new-brand-studio"
          storeName="New Brand Studio"
          products={[]}
          isPreview={false}
        />,
      );

      expect(html).toContain('href="/stores/new-brand-studio/products"');
      expect(html).toContain('href="/stores/new-brand-studio/about"');
      expect(html).not.toContain('href="/products"');
      expect(html).not.toContain('href="/about"');
      expect(html).not.toContain("/stores/old-brand-studio/");
    });

    it("renders consistent /stores/<slug> display and preview links on MerchantOverviewDashboard", () => {
      const html = renderToStaticMarkup(
        <MerchantOverviewDashboard
          store={{
            id: "store_1",
            name: "Apex Renamed",
            slug: "apex-renamed",
            currency: "USD",
            status: "ACTIVE",
            role: "owner",
          }}
          query={{ preset: "30d" }}
          onRangeChange={() => undefined}
          onRefresh={() => undefined}
          salesOverview={null}
          orderAnalytics={null}
          productAnalytics={null}
          customerAnalytics={null}
          operationalCounts={{
            productCount: 0,
            discountCount: 0,
            pendingReturnsCount: 0,
            pendingReviewsCount: 0,
            publishedReviewsCount: 0,
            recentOrders: [],
            gatewayConfig: null,
          }}
          isAnalyticsLoading={false}
          isOpsLoading={false}
          analyticsError={null}
        />,
      );

      expect(html).toContain("/stores/apex-renamed");
      expect(html).toContain('href="/stores/apex-renamed"');
    });

    it("renders platform landing Storefront link as a Next Link path cleanly", () => {
      const html = renderToStaticMarkup(<Navigation />);
      expect(html).toContain(`href="${DEMO_STORE_PATH}"`);
      expect(html).toContain("Storefront");
    });
  });
});
