"use client";

import React, { type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Heart, MapPin, PackageCheck, ShoppingBag } from "lucide-react";
import { StorefrontShell } from "../StorefrontShell";
import { useStorefrontIdentity } from "../use-storefront-identity";

interface AuthShellProps {
  storeSlug: string;
  children: ReactNode;
  /** Form column width on wide screens. Register needs a little more room. */
  maxWidth?: "sm" | "md";
}

const CUSTOMER_ACCOUNT_BENEFITS = [
  {
    icon: PackageCheck,
    title: "Order history & tracking",
    description: "Follow active orders and inspect past purchases in one place.",
  },
  {
    icon: MapPin,
    title: "Saved delivery addresses",
    description: "Select saved shipping addresses during checkout without retyping.",
  },
  {
    icon: Heart,
    title: "Wishlist across devices",
    description: "Keep saved items synchronized whenever you sign back in.",
  },
] as const;

const EASE_OUT_QUINT = [0.23, 1, 0.32, 1] as const;

/**
 * Shared frame for customer auth pages (sign in, register, password
 * recovery, email verification). Uses theme-adaptive hairline geometry and
 * truthful account capabilities alongside the active storefront styling.
 */
export function AuthShell({ storeSlug, children, maxWidth = "sm" }: AuthShellProps) {
  const { storeName, theme } = useStorefrontIdentity(storeSlug);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const storeMonogram = (storeName || storeSlug || "CC").trim().slice(0, 2).toUpperCase();

  return (
    <StorefrontShell storeName={storeName} storeSlug={storeSlug} theme={theme} fullBleed>
      <div className="grid min-h-[calc(100dvh-var(--at-header-h)-6rem)] grid-cols-1 lg:grid-cols-2">
        <aside
          aria-label={`${storeName} customer account highlights`}
          className="relative hidden flex-col justify-between overflow-hidden border-r border-[color:var(--at-hairline)] bg-muted/35 p-[var(--at-gutter)] lg:flex"
        >
          {/* Decorative architectural hairline artwork */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div
              className="absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-20 blur-3xl"
              style={{ background: "radial-gradient(circle, var(--primary) 0%, transparent 70%)" }}
            />
            <div
              className="absolute -bottom-28 -left-20 h-72 w-72 rounded-full opacity-15 blur-3xl"
              style={{ background: "radial-gradient(circle, currentColor 0%, transparent 72%)" }}
            />
            <svg
              className="absolute inset-0 h-full w-full text-foreground/[0.06]"
              viewBox="0 0 600 760"
              fill="none"
              preserveAspectRatio="xMidYMid slice"
            >
              <circle cx="460" cy="170" r="190" stroke="currentColor" strokeWidth="1" />
              <circle cx="460" cy="170" r="130" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
              <path d="M80 0 V760 M520 0 V760 M0 280 H600 M0 540 H600" stroke="currentColor" strokeWidth="0.75" />
            </svg>
          </div>

          {/* Top storefront identity badge */}
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[color:var(--at-hairline)] bg-background/85 text-xs font-semibold tracking-wider text-foreground shadow-xs">
                {storeMonogram}
              </span>
              <div>
                <p className="at-eyebrow text-muted-foreground">Storefront Portal</p>
                <p className="text-sm font-semibold text-foreground">{storeName}</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--at-hairline)] bg-background/80 px-3 py-1 text-[11px] font-medium text-muted-foreground">
              <ShoppingBag className="h-3 w-3 text-foreground" aria-hidden="true" />
              Customer Account
            </span>
          </div>

          {/* Middle editorial mosaic + headline */}
          <div className="relative z-10 my-auto max-w-md py-8">
            <p className="at-eyebrow text-muted-foreground">Member Access</p>
            <p className="at-display-xl mt-3 text-foreground">{storeName}</p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Sign in to manage orders, keep delivery details ready, and revisit items saved across your shopping sessions.
            </p>

            {/* Abstract Editorial Storefront Card Visual */}
            <div
              className="mt-7 grid grid-cols-2 gap-3 rounded-2xl border border-[color:var(--at-hairline)] bg-background/75 p-3 backdrop-blur-xs"
              aria-hidden="true"
            >
              <div className="rounded-xl border border-[color:var(--at-hairline)] bg-muted/40 p-3">
                <div className="aspect-[4/3] rounded-lg bg-gradient-to-br from-foreground/[0.06] to-foreground/[0.02] flex items-center justify-center">
                  <ShoppingBag className="h-5 w-5 text-foreground/45" />
                </div>
                <div className="mt-2.5 h-2 w-3/4 rounded-full bg-foreground/15" />
                <div className="mt-1.5 h-1.5 w-1/2 rounded-full bg-foreground/10" />
              </div>
              <div className="flex flex-col justify-between rounded-xl border border-[color:var(--at-hairline)] bg-muted/40 p-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="h-2 w-12 rounded-full bg-foreground/20" />
                    <span className="h-2 w-2 rounded-full bg-primary/60" />
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-foreground/10" />
                  <div className="h-1.5 w-4/5 rounded-full bg-foreground/10" />
                </div>
                <div className="mt-4 flex items-center gap-2 rounded-lg border border-[color:var(--at-hairline)] bg-background/85 px-2.5 py-2">
                  <PackageCheck className="h-3.5 w-3.5 text-primary" />
                  <span className="h-1.5 w-16 rounded-full bg-foreground/15" />
                </div>
              </div>
            </div>
          </div>

          {/* Truthful account features */}
          <ul className="relative z-10 space-y-2.5 border-t border-[color:var(--at-hairline)] pt-5">
            {CUSTOMER_ACCOUNT_BENEFITS.map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[color:var(--at-hairline)] bg-background/85 text-foreground">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">{title}</p>
                  <p className="text-[11px] text-muted-foreground">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </aside>

        <div className="flex items-start justify-center px-[var(--at-gutter)] py-10 sm:py-16 lg:items-center">
          <motion.div
            className={`at-auth w-full ${maxWidth === "md" ? "max-w-lg" : "max-w-md"}`}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.24, ease: EASE_OUT_QUINT }
            }
          >
            {/* Mobile compact store banner */}
            <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-[color:var(--at-hairline)] bg-muted/40 px-4 py-3 lg:hidden">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[color:var(--at-hairline)] bg-background text-xs font-semibold text-foreground">
                  {storeMonogram}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{storeName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Orders, addresses &amp; saved wishlist
                  </p>
                </div>
              </div>
              <ShoppingBag className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </div>

            {children}
          </motion.div>
        </div>
      </div>
    </StorefrontShell>
  );
}
