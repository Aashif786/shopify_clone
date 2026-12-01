import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GiftCardService } from "@calcart/giftcards";
import { GiftCardPurchaseView } from "@/components/storefront/gift-cards/gift-card-purchase-view";
import { GiftCardRedeemView } from "@/components/storefront/gift-cards/gift-card-redeem-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/stores/test-store/gift-cards",
}));

vi.mock("../../apps/web/node_modules/next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/stores/test-store/gift-cards",
}));

vi.mock("@/context/cart-context", () => ({
  useCart: () => ({
    cart: null,
    refreshCart: vi.fn(),
  }),
}));

describe("Storefront Gift Cards Hub & Redemption UI", () => {
  const denominations = [
    { variantId: "v-500", title: "INR 500", amount: 50000, sku: "GC-50000" },
    { variantId: "v-1000", title: "INR 1,000", amount: 100000, sku: "GC-100000" },
  ];

  it("1. Renders Buy tab by default with denomination buttons and switch to redeem link", () => {
    const html = renderToStaticMarkup(
      <GiftCardPurchaseView
        storeSlug="test-store"
        storeName="Artisan Coffee"
        currency="INR"
        denominations={denominations}
      />,
    );

    expect(html).toContain("Buy Gift Card");
    expect(html).toContain("Redeem &amp; Check Balance");
    expect(html).toContain("1. Select Value");
    expect(html).toContain("Already received a gift card?");
    expect(html).toContain("Check balance or redeem here");
    expect(html).toContain("data-testid=\"buy-gift-card-button\"");
  });

  it("2. Renders Redeem tab when initialTab is set to redeem", () => {
    const html = renderToStaticMarkup(
      <GiftCardPurchaseView
        storeSlug="test-store"
        storeName="Artisan Coffee"
        currency="INR"
        denominations={denominations}
        initialTab="redeem"
      />,
    );

    expect(html).toContain("Redeem &amp; Check Balance");
    expect(html).toContain("Gift Card Code");
    expect(html).toContain("data-testid=\"redeem-code-input\"");
    expect(html).toContain("data-testid=\"check-balance-button\"");
    expect(html).toContain("Two Ways to Redeem");
    expect(html).toContain("Deposit to Store Credit");
    expect(html).toContain("Apply at Checkout");
  });

  it("3. GiftCardRedeemView renders check balance form and guidelines", () => {
    const html = renderToStaticMarkup(
      <GiftCardRedeemView
        storeSlug="test-store"
        storeName="Artisan Coffee"
        currency="INR"
      />,
    );

    expect(html).toContain("Redeem &amp; Check Balance");
    expect(html).toContain("e.g. GC-A7K2-9MNP-4R8X");
    expect(html).toContain("Check Balance");
    expect(html).toContain("GIFT VOUCHER PORTAL");
    expect(html).toContain("Two Ways to Redeem");
  });

  it("4. Renders loading skeletons during initial account check without flashing guest prompt and keeps Gift Card Code label", () => {
    const html = renderToStaticMarkup(
      <GiftCardRedeemView
        storeSlug="test-store"
        storeName="Artisan Coffee"
        currency="INR"
      />,
    );

    expect(html).toContain('for="gift-card-code-input"');
    expect(html).toContain("Gift Card Code");
    expect(html).toContain('data-testid="account-credit-skeleton"');
    expect(html).toContain('data-testid="portal-account-skeleton"');
    expect(html).not.toContain('data-testid="guest-account-balance-prompt"');
  });

  it("5. GiftCardService.listCustomerGiftCards scopes by customer_id, omits plaintext code, and computes EXPIRED", async () => {
    const queryCalls: Array<{ sql: string; params: unknown[] }> = [];
    const mockDb = {
      query: vi.fn(async (sql: string, params: unknown[] = []) => {
        queryCalls.push({ sql, params });
        return {
          rows: [
            {
              id: "gc-active",
              store_id: "store-1",
              code: "GC-1111-2222-3333",
              code_hash: "hash-1",
              initial_balance: "100000",
              current_balance: "75000",
              currency: "INR",
              status: "ACTIVE",
              customer_id: "cust-1",
              recipient_email: "alice@example.com",
              recipient_name: "Alice",
              message: null,
              expires_at: new Date(Date.now() + 86_400_000),
              disabled_at: null,
              created_at: new Date("2026-01-01T00:00:00Z"),
              updated_at: new Date("2026-01-01T00:00:00Z"),
            },
            {
              id: "gc-expired",
              store_id: "store-1",
              code: "GC-9999-8888-7777",
              code_hash: "hash-2",
              initial_balance: "50000",
              current_balance: "50000",
              currency: "INR",
              status: "ACTIVE",
              customer_id: "cust-1",
              recipient_email: "alice@example.com",
              recipient_name: null,
              message: null,
              expires_at: new Date(Date.now() - 86_400_000),
              disabled_at: null,
              created_at: new Date("2025-01-01T00:00:00Z"),
              updated_at: new Date("2025-01-01T00:00:00Z"),
            },
          ],
        };
      }),
    } as unknown as Parameters<GiftCardService["listCustomerGiftCards"]>[0];

    const service = new GiftCardService();
    const cards = await service.listCustomerGiftCards(mockDb, "store-1", "cust-1");

    expect(queryCalls).toHaveLength(1);
    expect(queryCalls[0]!.sql).toContain("store_id = $1 AND customer_id = $2");
    expect(queryCalls[0]!.sql).not.toContain("recipient_email");
    expect(queryCalls[0]!.params).toEqual(["store-1", "cust-1"]);

    expect(cards).toHaveLength(2);
    expect("code" in cards[0]!).toBe(false);
    expect("code" in cards[1]!).toBe(false);
    expect(cards[0]!.maskedCode).toContain("3333");
    expect(cards[0]!.status).toBe("ACTIVE");
    expect(cards[0]!.isUsable).toBe(true);
    expect(cards[1]!.status).toBe("EXPIRED");
    expect(cards[1]!.isUsable).toBe(false);
  });
});
