"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  Gift,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Wallet,
  ArrowRight,
  LogIn,
  ShoppingBag,
  Clock,
} from "lucide-react";
import { Button, Input, Card, Badge, Spinner } from "@calcart/ui";
import { apiClient, ApiClientError } from "../../../lib/api-client";
import { formatStorePrice } from "../products/product-card";

export interface GiftCardRedeemViewProps {
  storeSlug: string;
  storeName: string;
  currency: string;
  onSwitchToBuy?: () => void;
}

interface GiftCardDetails {
  id: string;
  maskedCode: string;
  currentBalance: number;
  currency: string;
  status: "ACTIVE" | "DEPLETED" | "EXPIRED" | "DISABLED" | string;
  isUsable: boolean;
  expiresAt: string | null;
}

interface CustomerProfile {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
}

interface AccountGiftCard {
  id: string;
  maskedCode: string;
  initialBalance: number;
  currentBalance: number;
  currency: string;
  status: "ACTIVE" | "DEPLETED" | "EXPIRED" | "DISABLED" | string;
  isUsable: boolean;
  expiresAt: string | null;
  recipientName?: string | null;
  createdAt: string;
}

function getStatusBadgeMeta(status: string): {
  variant: "success" | "neutral" | "danger";
  label: string;
} {
  switch (status) {
    case "ACTIVE":
      return { variant: "success", label: "Active" };
    case "DEPLETED":
      return { variant: "neutral", label: "Used Up" };
    case "EXPIRED":
      return { variant: "danger", label: "Expired" };
    case "DISABLED":
      return { variant: "danger", label: "Disabled" };
    default:
      return { variant: "neutral", label: status };
  }
}

export function GiftCardRedeemView({
  storeSlug,
  storeName,
  currency,
  onSwitchToBuy,
}: GiftCardRedeemViewProps) {
  const router = useRouter();

  const [code, setCode] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cardDetails, setCardDetails] = useState<GiftCardDetails | null>(null);
  const [searchedCode, setSearchedCode] = useState<string>("");

  // Customer session info
  const [isCheckingAccount, setIsCheckingAccount] = useState(true);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [storeCreditBalance, setStoreCreditBalance] = useState<number | null>(null);
  const [accountGiftCards, setAccountGiftCards] = useState<AccountGiftCard[]>([]);
  const [copied, setCopied] = useState(false);

  // Redemption result
  const [redeemSuccess, setRedeemSuccess] = useState<{
    redeemedAmount: number;
    newBalance: number;
  } | null>(null);

  // Check customer session on mount
  useEffect(() => {
    let isMounted = true;
    setIsCheckingAccount(true);
    apiClient
      .get<{
        customer: CustomerProfile;
        storeCredit?: { balance: number; currency: string } | null;
        giftCards?: AccountGiftCard[];
      }>(`/api/v1/storefront/${encodeURIComponent(storeSlug)}/account/profile`)
      .then((res) => {
        if (!isMounted) return;
        setCustomer(res.customer);
        if (res.storeCredit) {
          setStoreCreditBalance(res.storeCredit.balance);
        }
        setAccountGiftCards(Array.isArray(res.giftCards) ? res.giftCards : []);
      })
      .catch(() => {
        // Guest user, not authenticated
      })
      .finally(() => {
        if (isMounted) {
          setIsCheckingAccount(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, [storeSlug]);

  const handleCheckBalance = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      setError("Please enter a gift card code.");
      return;
    }

    setIsChecking(true);
    setError(null);
    setRedeemSuccess(null);

    try {
      const res = await apiClient.post<{ giftCard: GiftCardDetails }>(
        `/api/v1/storefront/${encodeURIComponent(storeSlug)}/gift-cards/balance`,
        { code: trimmed },
      );
      setCardDetails(res.giftCard);
      setSearchedCode(trimmed);
    } catch (err: unknown) {
      setCardDetails(null);
      if (err instanceof ApiClientError) {
        if (err.status === 404 || err.code === "GIFT_CARD_NOT_FOUND") {
          setError("Gift card not found. Please verify the code and try again.");
        } else {
          setError(err.message || "Failed to look up gift card.");
        }
      } else {
        setError("An unexpected error occurred. Please try again.");
      }
    } finally {
      setIsChecking(false);
    }
  };

  const handleRedeemToStoreCredit = async () => {
    if (!searchedCode || isRedeeming) return;

    setIsRedeeming(true);
    setError(null);

    try {
      const res = await apiClient.post<{
        success: boolean;
        redeemedAmount: number;
        currency: string;
        maskedCode: string;
        newStoreCreditBalance: number;
        giftCard: GiftCardDetails;
      }>(`/api/v1/storefront/${encodeURIComponent(storeSlug)}/gift-cards/redeem`, {
        code: searchedCode,
      });

      setRedeemSuccess({
        redeemedAmount: res.redeemedAmount,
        newBalance: res.newStoreCreditBalance,
      });
      setStoreCreditBalance(res.newStoreCreditBalance);
      // Update card details & account gift cards list to reflect depleted state
      setCardDetails((prev) =>
        prev
          ? {
              ...prev,
              currentBalance: 0,
              status: "DEPLETED",
              isUsable: false,
            }
          : null,
      );
      setAccountGiftCards((prev) =>
        prev.map((gc) =>
          gc.id === res.giftCard.id
            ? { ...gc, currentBalance: 0, status: "DEPLETED", isUsable: false }
            : gc,
        ),
      );
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 401 || err.code === "AUTHENTICATION_REQUIRED") {
          router.push(
            `/stores/${encodeURIComponent(storeSlug)}/login?redirect=${encodeURIComponent(
              `/stores/${storeSlug}/gift-cards?tab=redeem`,
            )}`,
          );
          return;
        }
        setError(err.message || "Failed to redeem gift card.");
      } else {
        setError("An unexpected error occurred while redeeming. Please try again.");
      }
    } finally {
      setIsRedeeming(false);
    }
  };

  const handleCopyCode = async () => {
    if (!searchedCode) return;
    try {
      await navigator.clipboard.writeText(searchedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start" data-testid="gift-card-redeem-section">
      {/* Left 5 Cols: Visual Voucher or Instructions */}
      <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
        {cardDetails ? (
          <div
            className="relative overflow-hidden rounded-[var(--ds-radius-card,0)] p-8 sm:p-10 bg-gradient-to-br from-zinc-900 via-neutral-900 to-black text-white border border-white/10 aspect-[1.586/1] flex flex-col justify-between group shadow-xl"
            data-testid="gift-card-balance-card"
          >
            {/* Ambient Sheen */}
            <div
              className={`absolute -right-20 -top-20 w-64 h-64 rounded-full blur-3xl pointer-events-none transition-all duration-700 ${
                cardDetails.isUsable
                  ? "bg-tone-success/20 group-hover:bg-tone-success/30"
                  : "bg-zinc-600/20"
              }`}
            />
            <div className="absolute -left-20 -bottom-20 w-64 h-64 bg-tone-warning/10 rounded-full blur-3xl pointer-events-none" />

            {/* Header */}
            <div className="relative z-10 flex items-start justify-between">
              <div>
                <span className="text-[11px] tracking-widest uppercase text-white/60 font-semibold">
                  E-GIFT VOUCHER
                </span>
                <h3 className="at-title text-xl font-bold tracking-tight text-white mt-0.5">
                  {storeName}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {(() => {
                  const badgeMeta = getStatusBadgeMeta(cardDetails.status);
                  return (
                    <Badge
                      variant={badgeMeta.variant}
                      size="sm"
                      data-testid="gift-card-status-badge"
                    >
                      {badgeMeta.label}
                    </Badge>
                  );
                })()}
              </div>
            </div>

            {/* Balance Ticker */}
            <div className="relative z-10 my-auto py-3">
              <span className="text-xs uppercase tracking-wider text-white/50 block">
                CURRENT BALANCE
              </span>
              <div
                className="at-num text-4xl sm:text-5xl font-black tracking-tight text-white flex items-baseline gap-1 mt-1"
                data-testid="gift-card-balance-amount"
              >
                <span>{formatStorePrice(cardDetails.currentBalance, cardDetails.currency)}</span>
              </div>
              <p className="text-xs text-white/70 font-mono tracking-widest mt-2" data-testid="gift-card-masked-code">
                {cardDetails.maskedCode}
              </p>
            </div>

            {/* Footer */}
            <div className="relative z-10 pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-white/60">
              <span>
                {cardDetails.expiresAt
                  ? `Expires: ${new Date(cardDetails.expiresAt).toLocaleDateString()}`
                  : "NO EXPIRY • STACKABLE"}
              </span>
              <span>CAL CART SECURE</span>
            </div>
          </div>
        ) : customer && storeCreditBalance !== null ? (
          /* Logged-in customer: show live store credit balance on the card */
          <div className="relative overflow-hidden rounded-[var(--ds-radius-card,0)] p-8 sm:p-10 bg-gradient-to-br from-zinc-900 via-neutral-900 to-black text-white border border-white/10 aspect-[1.586/1] flex flex-col justify-between shadow-xl">
            {/* Ambient sheen */}
            <div className="absolute -right-20 -top-20 w-64 h-64 rounded-full blur-3xl pointer-events-none bg-primary/20" />
            <div className="absolute -left-20 -bottom-20 w-64 h-64 bg-tone-warning/10 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 flex items-start justify-between">
              <div>
                <span className="text-[11px] tracking-widest uppercase text-white/60 font-semibold">
                  STORE ACCOUNT
                </span>
                <h3 className="at-title text-xl font-bold tracking-tight text-white mt-0.5">
                  {storeName}
                </h3>
              </div>
              <div className="w-10 h-10 rounded-[var(--ds-radius-btn,0)] bg-white/10 border border-white/20 flex items-center justify-center text-amber-300">
                <Wallet className="w-5 h-5" />
              </div>
            </div>

            <div className="relative z-10 my-auto py-3">
              <span className="text-xs uppercase tracking-wider text-white/50 block">
                YOUR STORE CREDIT
              </span>
              <div className="at-num text-4xl sm:text-5xl font-black tracking-tight text-white flex items-baseline gap-1 mt-1" data-testid="account-credit-balance-display">
                <span>{formatStorePrice(storeCreditBalance, currency)}</span>
              </div>
              <p className="text-xs text-white/70 mt-2 leading-relaxed">
                Available to spend automatically at checkout
              </p>
            </div>

            <div className="relative z-10 pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-white/60">
              <span>{customer.email}</span>
              <span>CAL CART SECURE</span>
            </div>
          </div>
        ) : (
          /* Guest or checking account: Gift Voucher Portal card */
          <div className="relative overflow-hidden rounded-[var(--ds-radius-card,0)] p-8 sm:p-10 bg-gradient-to-br from-zinc-900 via-neutral-900 to-black text-white border border-white/10 aspect-[1.586/1] flex flex-col justify-between shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] tracking-widest uppercase text-white/60 font-semibold">
                  GIFT VOUCHER PORTAL
                </span>
                <h3 className="at-title text-xl font-bold tracking-tight text-white mt-0.5">
                  {storeName}
                </h3>
              </div>
              <div className="w-10 h-10 rounded-[var(--ds-radius-btn,0)] bg-white/10 border border-white/20 flex items-center justify-center text-amber-300">
                <CreditCard className="w-5 h-5" />
              </div>
            </div>

            <div className="my-auto py-3 space-y-3">
              <p className="text-sm text-white/75 leading-relaxed">
                Have a new physical or digital gift card voucher? Enter its code on the right to check its balance or claim it.
              </p>
              {isCheckingAccount ? (
                <div
                  className="h-8 w-44 rounded-[var(--ds-radius-btn,0)] bg-white/10 animate-pulse"
                  data-testid="portal-account-skeleton"
                  aria-hidden="true"
                />
              ) : (
                <Link
                  href={`/stores/${encodeURIComponent(storeSlug)}/login?redirect=${encodeURIComponent(
                    `/stores/${storeSlug}/gift-cards?tab=redeem`,
                  )}`}
                  className="at-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--ds-radius-btn,0)] bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-semibold text-white transition-colors"
                  data-testid="portal-sign-in-button"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In to View Your Balance</span>
                </Link>
              )}
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-white/60">
              <span>INSTANT LOOKUP</span>
              <span>VERIFIED BALANCE</span>
            </div>
          </div>
        )}

        {/* How to use info */}
        <div className="space-y-3 text-xs">
          <div className="p-4 rounded-[var(--ds-radius-card,0)] border border-[color:var(--at-hairline)] bg-muted/20 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <Wallet className="w-4 h-4 text-primary" />
              <span>Two Ways to Redeem</span>
            </div>
            <ul className="space-y-1.5 text-muted-foreground list-disc list-inside">
              <li>
                <strong className="text-foreground">Deposit to Store Credit:</strong> Save it into your customer account to spend across orders automatically.
              </li>
              <li>
                <strong className="text-foreground">Apply at Checkout:</strong> Enter your code under Order Summary when checking out.
              </li>
            </ul>
          </div>

          {onSwitchToBuy && (
            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={onSwitchToBuy}
                className="text-xs text-primary font-medium hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Need to buy a gift card instead?</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right 7 Cols: Check & Redeem Forms */}
      <div className="lg:col-span-7">
        <Card className="rounded-[var(--ds-radius-card,0)] border border-[color:var(--at-hairline)] bg-transparent p-6 sm:p-8 space-y-6">
          {/* Card Title & Description */}
          <div className="space-y-1 border-b border-[color:var(--at-hairline)] pb-4">
            <h2 className="at-title text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <Gift className="w-5 h-5 text-primary" />
              <span>Redeem &amp; Check Balance</span>
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Have a new physical or digital gift card voucher? Enter its code below to check the balance or claim it into your store credit.
            </p>
          </div>

          {/* Account balance status (loading skeleton, signed-in credit + cards, or guest sign-in prompt) */}
          {isCheckingAccount ? (
            <div
              className="p-4 rounded-[var(--ds-radius-card,0)] border border-[color:var(--at-hairline)] bg-muted/20 flex items-center gap-3 animate-pulse"
              data-testid="account-credit-skeleton"
              aria-hidden="true"
            >
              <div className="w-9 h-9 rounded-full bg-muted shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-48 rounded bg-muted" />
                <div className="h-3 w-64 rounded bg-muted" />
              </div>
            </div>
          ) : customer ? (
            <div className="space-y-4">
              {storeCreditBalance !== null && (
                <div
                  className="p-4 rounded-[var(--ds-radius-card,0)] bg-primary/8 border border-primary/20 flex items-center justify-between gap-3 flex-wrap"
                  data-testid="account-credit-banner"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                      <Wallet className="w-4 h-4 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground">
                        Your store credit balance:{" "}
                        <span className="at-num text-primary">
                          {formatStorePrice(storeCreditBalance, currency)}
                        </span>
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                        Signed in as {customer.email} · Applied automatically at checkout
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/stores/${encodeURIComponent(storeSlug)}/products`}
                    className="at-press inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline shrink-0"
                  >
                    <span>Shop Now</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              {accountGiftCards.length > 0 && (
                <div className="space-y-2.5" data-testid="account-gift-cards-list">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Your Account Gift Cards
                    </h3>
                    <span className="at-num text-[11px] text-muted-foreground">
                      {accountGiftCards.length}{" "}
                      {accountGiftCards.length === 1 ? "card" : "cards"}
                    </span>
                  </div>
                  <div className="divide-y divide-[color:var(--at-hairline)] border border-[color:var(--at-hairline)] rounded-[var(--ds-radius-card,0)] bg-muted/10">
                    {accountGiftCards.map((gc) => {
                      const badgeMeta = getStatusBadgeMeta(gc.status);
                      return (
                        <div
                          key={gc.id}
                          className="p-3.5 flex items-center justify-between gap-3 flex-wrap"
                          data-testid={`account-gift-card-item-${gc.id}`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-semibold text-foreground tracking-wider">
                                {gc.maskedCode}
                              </span>
                              <Badge variant={badgeMeta.variant} size="sm">
                                {badgeMeta.label}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              {gc.expiresAt
                                ? gc.status === "EXPIRED"
                                  ? `Expired on ${new Date(gc.expiresAt).toLocaleDateString()}`
                                  : `Expires ${new Date(gc.expiresAt).toLocaleDateString()}`
                                : "No expiry"}
                              {gc.recipientName ? ` · For ${gc.recipientName}` : ""}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="at-num text-sm font-bold text-foreground block">
                              {formatStorePrice(gc.currentBalance, gc.currency)}
                            </span>
                            {gc.initialBalance > 0 && gc.currentBalance !== gc.initialBalance && (
                              <span className="at-num text-[11px] text-muted-foreground block">
                                of {formatStorePrice(gc.initialBalance, gc.currency)}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div
              className="p-4 rounded-[var(--ds-radius-card,0)] border border-[color:var(--at-hairline)] bg-muted/20 flex items-center justify-between gap-3 flex-wrap"
              data-testid="guest-account-balance-prompt"
            >
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-semibold text-foreground">
                  Already have store credit or saved gift cards?
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Sign in to check your live account balance and card statuses without typing a code.
                </p>
              </div>
              <Link
                href={`/stores/${encodeURIComponent(storeSlug)}/login?redirect=${encodeURIComponent(
                  `/stores/${storeSlug}/gift-cards?tab=redeem`,
                )}`}
                className="at-press btn btn-outline text-xs font-bold gap-1.5 inline-flex items-center py-2 px-3.5 rounded-[var(--ds-radius-btn,0)] shrink-0"
                data-testid="guest-sign-in-balance-button"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In to View Your Balance</span>
              </Link>
            </div>
          )}

          {/* Search/Lookup Form */}
          <form onSubmit={handleCheckBalance} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="gift-card-code-input" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
                Gift Card Code
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="gift-card-code-input"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    placeholder="e.g. GC-A7K2-9MNP-4R8X"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value);
                      setError(null);
                    }}
                    disabled={isChecking || isRedeeming}
                    className="font-mono uppercase text-sm tracking-wider"
                    data-testid="redeem-code-input"
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isChecking || isRedeeming || !code.trim()}
                  className="at-press rounded-[var(--ds-radius-btn,0)] px-5 text-xs font-bold gap-2 shrink-0 cursor-pointer"
                  data-testid="check-balance-button"
                >
                  {isChecking ? (
                    <>
                      <Spinner size="sm" aria-label="Checking" />
                      <span>Checking...</span>
                    </>
                  ) : (
                    <span>Check Balance</span>
                  )}
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Enter the code from a physical or digital gift card voucher to check its balance or claim it into store credit. Hyphens and spaces are optional.
              </p>
            </div>
          </form>

          {/* Error Banner */}
          {error && (
            <div
              className="p-3.5 rounded-[var(--ds-radius-card,0)] bg-destructive/10 border border-destructive/20 text-xs text-destructive font-medium flex items-start gap-2 animate-in fade-in"
              role="alert"
              data-testid="redeem-error-message"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1">{error}</div>
            </div>
          )}

          {/* Success Banner */}
          {redeemSuccess && (
            <div
              className="p-5 rounded-[var(--ds-radius-card,0)] bg-tone-success/10 border border-tone-success/30 text-tone-success space-y-3 animate-in fade-in"
              data-testid="redeem-success-panel"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-foreground">
                    Gift Card Successfully Redeemed!
                  </h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    <strong className="at-num text-foreground">
                      {formatStorePrice(redeemSuccess.redeemedAmount, cardDetails?.currency || currency)}
                    </strong>{" "}
                    has been credited to your customer account store credit. Your new balance is{" "}
                    <strong className="at-num text-foreground">
                      {formatStorePrice(redeemSuccess.newBalance, cardDetails?.currency || currency)}
                    </strong>
                    .
                  </p>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-2.5">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => router.push(`/stores/${encodeURIComponent(storeSlug)}/account`)}
                  className="at-press gap-1.5 text-xs font-semibold"
                  data-testid="view-account-credit-button"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>View Account Balance</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/stores/${encodeURIComponent(storeSlug)}/products`)}
                  className="at-press gap-1.5 text-xs font-semibold"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Start Shopping</span>
                </Button>
              </div>
            </div>
          )}

          {/* Card Result & Redemption Actions */}
          {cardDetails && !redeemSuccess && (
            <div className="space-y-6 pt-2 animate-in fade-in slide-in-from-top-2" data-testid="gift-card-actions-section">
              {cardDetails.isUsable ? (
                <div className="space-y-4">
                  {/* Action 1: Deposit to Store Credit */}
                  <div className="p-4 sm:p-5 rounded-[var(--ds-radius-card,0)] border border-[color:var(--at-hairline)] bg-muted/20 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                          <Wallet className="w-4 h-4 text-primary" />
                          <span>Redeem to Store Credit</span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          Deposit the full {formatStorePrice(cardDetails.currentBalance, cardDetails.currency)} directly into your account wallet. It will be available automatically on your next checkout.
                        </p>
                      </div>
                    </div>

                    {customer ? (
                      <div className="pt-1 space-y-2">
                        <div className="text-[11px] text-muted-foreground">
                          Signed in as: <strong className="text-foreground">{customer.email}</strong>
                          {storeCreditBalance !== null && (
                            <span>
                              {" "}
                              &bull; Current Store Credit:{" "}
                              <span className="at-num">{formatStorePrice(storeCreditBalance, currency)}</span>
                            </span>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="primary"
                          disabled={isRedeeming}
                          onClick={handleRedeemToStoreCredit}
                          className="at-press w-full sm:w-auto text-xs font-bold rounded-[var(--ds-radius-btn,0)] gap-2 cursor-pointer"
                          data-testid="redeem-to-account-button"
                        >
                          {isRedeeming ? (
                            <>
                              <Spinner size="sm" aria-label="Redeeming" />
                              <span>Depositing to Account...</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-4 h-4" />
                              <span className="at-num">
                                Redeem {formatStorePrice(cardDetails.currentBalance, cardDetails.currency)} to Account
                              </span>
                            </>
                          )}
                        </Button>
                      </div>
                    ) : (
                      <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                        <Link
                          href={`/stores/${encodeURIComponent(storeSlug)}/login?redirect=${encodeURIComponent(
                            `/stores/${storeSlug}/gift-cards?tab=redeem`,
                          )}`}
                          className="at-press btn btn-outline text-xs font-bold gap-2 inline-flex items-center py-2 px-4 rounded-[var(--ds-radius-btn,0)]"
                          data-testid="sign-in-to-redeem-button"
                        >
                          <LogIn className="w-4 h-4" />
                          <span>Sign In to Redeem to Account</span>
                        </Link>
                        <span className="text-[11px] text-muted-foreground">
                          Don&apos;t have an account? Create one in seconds.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Action 2: Use Directly at Checkout */}
                  <div className="p-4 sm:p-5 rounded-[var(--ds-radius-card,0)] border border-[color:var(--at-hairline)] bg-muted/10 space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                        <ShoppingBag className="w-4 h-4 text-primary" />
                        <span>Use at Checkout</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Prefer to keep the code? You can paste it directly under the Order Summary at checkout.
                      </p>
                    </div>

                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleCopyCode}
                        className="at-press gap-1.5 text-xs font-semibold cursor-pointer"
                        data-testid="copy-code-button"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-tone-success" />
                            <span>Copied to Clipboard!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Code ({searchedCode})</span>
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => router.push(`/stores/${encodeURIComponent(storeSlug)}/checkout`)}
                        className="at-press gap-1.5 text-xs font-semibold cursor-pointer"
                        data-testid="go-to-checkout-button"
                      >
                        <span>Go to Checkout</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {cardDetails.status === "EXPIRED" ? (
                    /* Friendly expired panel with expiry date */
                    <div
                      className="p-5 rounded-[var(--ds-radius-card,0)] bg-tone-warning/8 border border-tone-warning/25 space-y-3"
                      data-testid="gift-card-expired-panel"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-full bg-tone-warning/15 flex items-center justify-center shrink-0 mt-0.5">
                          <Clock className="w-4 h-4 text-tone-warning" />
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm font-bold text-foreground">This Gift Card Has Expired</h4>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-tone-warning/15 text-tone-warning border border-tone-warning/20">
                              EXPIRED
                            </span>
                          </div>
                          {cardDetails.expiresAt ? (
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              This voucher expired on{" "}
                              <strong className="text-foreground">
                                {new Date(cardDetails.expiresAt).toLocaleDateString(undefined, {
                                  year: "numeric",
                                  month: "long",
                                  day: "numeric",
                                })}
                              </strong>{" "}
                              and can no longer be redeemed or used at checkout.
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              This voucher has expired and can no longer be redeemed or used at checkout.
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            If you believe this is an error, please contact {storeName} support with your card code.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : cardDetails.status === "DEPLETED" ? (
                    <div className="p-4 rounded-[var(--ds-radius-card,0)] bg-muted/30 border border-[color:var(--at-hairline)] space-y-2">
                      <h4 className="text-sm font-semibold text-foreground">
                        Gift Card Fully Redeemed
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        This gift card has already been fully redeemed and has a zero balance remaining.
                      </p>
                    </div>
                  ) : (
                    <div className="p-4 rounded-[var(--ds-radius-card,0)] bg-muted/30 border border-[color:var(--at-hairline)] space-y-2">
                      <h4 className="text-sm font-semibold text-foreground">
                        This gift card cannot be redeemed
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        This gift card is currently inactive or disabled. Please contact store support for assistance.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
