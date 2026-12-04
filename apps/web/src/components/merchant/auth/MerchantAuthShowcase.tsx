"use client";

import React, { memo } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  KeyRound,
  Layers,
  Lock,
  Monitor,
  ShieldCheck,
  Smartphone,
  Store,
} from "lucide-react";

export interface MerchantAuthShowcaseProps {
  variant: "login" | "register";
}

const EASE_OUT_QUINT = [0.23, 1, 0.32, 1] as const;

const LOGIN_CAPABILITIES = [
  {
    icon: ShieldCheck,
    title: "Tenant-scoped RBAC",
    detail: "Server-verified organization & store permissions",
  },
  {
    icon: Store,
    title: "Studio & storefront live sync",
    detail: "Responsive mobile and desktop page composition",
  },
  {
    icon: CreditCard,
    title: "Verified payment settlement",
    detail: "HMAC-SHA256 Razorpay signature & webhook pipeline",
  },
] as const;

const REGISTER_CAPABILITIES = [
  {
    icon: Layers,
    title: "Isolated multi-store architecture",
    detail: "Create and administer stores under clean tenant boundaries",
  },
  {
    icon: Monitor,
    title: "Modular Landing Studio",
    detail: "Visual sections, themes, and mobile stacking controls",
  },
  {
    icon: KeyRound,
    title: "Concurrency-safe inventory",
    detail: "Atomic stock allocation and checkout idempotency",
  },
] as const;

const ArchitecturalBackdrop = memo(function ArchitecturalBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Subtle Cobalt + Emerald atmospheric gradients */}
      <div
        className="absolute -top-28 -right-24 h-80 w-80 rounded-full opacity-70 blur-3xl dark:opacity-50"
        style={{
          background:
            "radial-gradient(circle at center, rgba(37, 99, 235, 0.16) 0%, rgba(37, 99, 235, 0) 72%)",
        }}
      />
      <div
        className="absolute -bottom-24 -left-20 h-72 w-72 rounded-full opacity-70 blur-3xl dark:opacity-45"
        style={{
          background:
            "radial-gradient(circle at center, rgba(16, 185, 129, 0.14) 0%, rgba(16, 185, 129, 0) 72%)",
        }}
      />

      {/* Precision coordinate grid */}
      <svg
        className="absolute inset-0 h-full w-full text-border/45 dark:text-border/30"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="merchant-auth-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="currentColor" strokeWidth="0.75" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#merchant-auth-grid)" />
      </svg>

      {/* Top/Bottom vignette blend into surface */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 55% 48%, transparent 32%, var(--color-bg-surface) 92%)",
        }}
      />
    </div>
  );
});

const CommerceArchitectureDiagram = memo(function CommerceArchitectureDiagram({
  variant,
  reducedMotion,
}: {
  variant: "login" | "register";
  reducedMotion: boolean;
}) {
  const transition = (delay: number) =>
    reducedMotion
      ? { duration: 0 }
      : { duration: 0.28, delay, ease: EASE_OUT_QUINT };

  return (
    <div className="relative my-8 select-none" aria-hidden="true">
      {/* Primary Storefront Studio Wireframe Card */}
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transition(0.05)}
        className="relative rounded-2xl border border-border/80 bg-card/85 p-4 shadow-lg shadow-slate-900/[0.04] backdrop-blur-md dark:bg-card/75 dark:shadow-black/25"
      >
        <div className="flex items-center justify-between border-b border-border/60 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-600/12 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400">
              {variant === "login" ? (
                <Monitor className="h-3.5 w-3.5" />
              ) : (
                <Layers className="h-3.5 w-3.5" />
              )}
            </span>
            <span className="text-xs font-semibold tracking-tight text-foreground">
              {variant === "login" ? "Storefront Studio Workspace" : "Store Provisioning Blueprint"}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>{variant === "login" ? "Modular Monolith" : "Ready to Launch"}</span>
          </div>
        </div>

        {/* Visual UI Schematic */}
        {variant === "login" ? (
          <div className="mt-3.5 grid grid-cols-12 gap-3">
            {/* Desktop Studio Canvas Preview */}
            <div className="col-span-8 rounded-xl border border-border/70 bg-background/80 p-3">
              <div className="flex items-center justify-between">
                <div className="h-2 w-16 rounded-full bg-foreground/20" />
                <div className="flex gap-1">
                  <span className="h-1.5 w-4 rounded-full bg-blue-500/50" />
                  <span className="h-1.5 w-4 rounded-full bg-border" />
                </div>
              </div>
              <div className="mt-3 space-y-1.5">
                <div className="h-3 w-3/4 rounded bg-foreground/15" />
                <div className="h-2 w-1/2 rounded bg-muted-foreground/20" />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {[0, 1, 2].map((slot) => (
                  <div
                    key={slot}
                    className="rounded-lg border border-border/60 bg-muted/35 p-1.5"
                  >
                    <div className="aspect-[4/3] rounded bg-gradient-to-br from-blue-500/12 to-slate-500/10" />
                    <div className="mt-1.5 h-1.5 w-4/5 rounded bg-foreground/15" />
                    <div className="mt-1 h-1.5 w-1/2 rounded bg-blue-600/30 dark:bg-blue-400/35" />
                  </div>
                ))}
              </div>
            </div>

            {/* Responsive Mobile Column Preview */}
            <div className="col-span-4 rounded-xl border border-blue-500/30 bg-background/90 p-2.5 shadow-sm">
              <div className="flex items-center justify-between text-[10px] font-medium text-blue-600 dark:text-blue-400">
                <Smartphone className="h-3 w-3" />
                <span>Mobile Stack</span>
              </div>
              <div className="mt-2 space-y-1.5">
                {[0, 1].map((row) => (
                  <div
                    key={row}
                    className="flex items-center gap-1.5 rounded-md border border-border/60 bg-muted/35 p-1"
                  >
                    <div className="h-5 w-5 shrink-0 rounded bg-blue-500/15" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="h-1.5 w-full rounded bg-foreground/20" />
                      <div className="h-1 w-2/3 rounded bg-emerald-500/40" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-3.5 grid grid-cols-3 gap-2.5">
            {[
              { step: "01", title: "Organization", sub: "Tenant Boundary", accent: "bg-blue-500/15 text-blue-600 dark:text-blue-400" },
              { step: "02", title: "Catalog", sub: "Variants & Stock", accent: "bg-slate-500/15 text-foreground" },
              { step: "03", title: "Razorpay", sub: "HMAC Verified", accent: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-border/70 bg-background/85 p-2.5"
              >
                <span className={`inline-flex rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${item.accent}`}>
                  {item.step}
                </span>
                <p className="mt-2 text-xs font-semibold text-foreground">{item.title}</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">{item.sub}</p>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      {/* Connector Conduit SVG */}
      <div className="flex justify-center py-1">
        <svg width="180" height="24" viewBox="0 0 180 24" fill="none" className="text-border">
          <path
            d="M90 0 V10 M90 10 H36 V24 M90 10 H144 V24"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeDasharray="3 3"
          />
          <circle cx="90" cy="10" r="2.5" className="fill-blue-600 dark:fill-blue-400" />
        </svg>
      </div>

      {/* Bottom Connected Security & Operations Modules */}
      <div className="grid grid-cols-2 gap-3">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={transition(0.12)}
          className="rounded-xl border border-border/80 bg-card/85 p-3 shadow-sm backdrop-blur-sm dark:bg-card/75"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-600/12 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400">
              <Lock className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold text-foreground leading-tight">
                Strict Isolation
              </p>
              <p className="text-[10px] text-muted-foreground">Store-scoped context</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={transition(0.18)}
          className="rounded-xl border border-border/80 bg-card/85 p-3 shadow-sm backdrop-blur-sm dark:bg-card/75"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold text-foreground leading-tight">
                Atomic Orders
              </p>
              <p className="text-[10px] text-muted-foreground">Idempotent checkout</p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
});

export function MerchantAuthShowcase({ variant }: MerchantAuthShowcaseProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const capabilities = variant === "login" ? LOGIN_CAPABILITIES : REGISTER_CAPABILITIES;

  return (
    <aside className="hidden md:flex md:w-[48%] lg:w-[46%] flex-col justify-between bg-[var(--color-bg-surface)] border-r border-border/70 p-8 lg:p-11 relative overflow-hidden">
      <ArchitecturalBackdrop />

      {/* Top Brand Header */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <Link href="/" className="inline-flex items-center gap-2.5 group focus-visible:outline-none">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-600/25 bg-blue-600/10 text-blue-600 shadow-xs transition-transform duration-200 group-hover:scale-[1.03] dark:border-blue-400/30 dark:bg-blue-500/15 dark:text-blue-400">
            <Store className="h-4.5 w-4.5" />
          </span>
          <div>
            <span className="text-lg font-semibold tracking-tight text-foreground block leading-none">
              Cal Cart
            </span>
            <span className="text-[11px] font-medium text-muted-foreground mt-1 block">
              Merchant Platform
            </span>
          </div>
        </Link>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/80 px-3 py-1 text-[11px] font-medium text-muted-foreground backdrop-blur-xs">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400" />
          {variant === "login" ? "Console Access" : "Workspace Setup"}
        </span>
      </div>

      {/* Main Headline + Visual Schematic */}
      <div className="relative z-10 my-auto py-6 max-w-lg">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.24, ease: EASE_OUT_QUINT }
          }
        >
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600 dark:text-blue-400">
            {variant === "login" ? "Modular Commerce Engine" : "Start Your Storefront"}
          </p>
          <h2 className="mt-2.5 text-2xl lg:text-3xl font-bold tracking-tight text-foreground leading-[1.18]">
            {variant === "login"
              ? "Operate every storefront from one verifiable workspace."
              : "Launch a multi-tenant storefront with real payment guarantees."}
          </h2>
          <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed">
            {variant === "login"
              ? "Manage catalogs, inventory locks, responsive landing sections, and settled orders in one tenant-isolated console."
              : "Configure your catalog, design responsive storefronts in the visual studio, and verify every checkout transaction server-side."}
          </p>
        </motion.div>

        <CommerceArchitectureDiagram variant={variant} reducedMotion={prefersReducedMotion} />

        {/* Verified Capability List */}
        <ul className="space-y-2.5">
          {capabilities.map((cap) => {
            const Icon = cap.icon;
            return (
              <li
                key={cap.title}
                className="flex items-start gap-3 rounded-xl border border-border/60 bg-card/65 px-3.5 py-2.5 backdrop-blur-xs"
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">{cap.title}</p>
                  <p className="text-[11px] text-muted-foreground">{cap.detail}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Footer Note */}
      <div className="relative z-10 flex items-center justify-between border-t border-border/60 pt-4 text-xs text-muted-foreground">
        <span>Protected by server-side tenant isolation</span>
        <Link
          href="/"
          className="inline-flex items-center gap-1 font-medium text-foreground hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          Explore platform
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </aside>
  );
}

export function MerchantAuthMobileBanner({ variant }: MerchantAuthShowcaseProps) {
  return (
    <div className="md:hidden relative overflow-hidden rounded-2xl border border-border/80 bg-[var(--color-bg-surface)] p-4 mb-5">
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl"
        style={{
          background:
            "radial-gradient(circle at center, rgba(37, 99, 235, 0.2) 0%, rgba(37, 99, 235, 0) 75%)",
        }}
        aria-hidden="true"
      />
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-600/25 bg-blue-600/10 text-blue-600 dark:text-blue-400">
            <Store className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground leading-tight">
              {variant === "login" ? "Cal Cart Console" : "Create Merchant Account"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {variant === "login"
                ? "Tenant-isolated store & payment workspace"
                : "Storefront studio, catalog & Razorpay"}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
          {variant === "login" ? "Console" : "Setup"}
        </span>
      </div>

      {/* Compact Flow Strip */}
      <div className="relative z-10 mt-3 grid grid-cols-3 gap-1.5 text-center">
        {[
          { icon: Store, label: "Storefront" },
          { icon: Layers, label: "Inventory" },
          { icon: CreditCard, label: "Payments" },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-border/60 bg-background/80 px-2 py-1.5 text-[11px] font-medium text-foreground"
            >
              <Icon className="h-3 w-3 text-blue-600 dark:text-blue-400" />
              <span>{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
