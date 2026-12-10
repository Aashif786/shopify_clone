import React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Compass,
  Globe,
  Home,
  LayoutDashboard,
  RouteOff,
  Store,
} from "lucide-react";
import { CalCartLogo } from "@/components/brand/CalCartLogo";
import {
  NotFoundBackButton,
  NotFoundPathReadout,
} from "@/components/route-states/not-found-client";

const DIAGNOSTIC_CHECKS = [
  {
    icon: Compass,
    title: "Check the route path",
    detail: "Verify the URL spelling or storefront slug under /stores/<slug>.",
  },
  {
    icon: Store,
    title: "Confirm storefront deployment",
    detail: "Draft, suspended, or unsubscribed storefronts remain private until activated.",
  },
  {
    icon: Globe,
    title: "Verify domain routing",
    detail: "Ensure custom domains and platform subdomains map to an active store.",
  },
] as const;

export default function NotFound() {
  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-x-hidden bg-[#fafafa] text-slate-950 dark:bg-[#090b0e] dark:text-slate-50">
      {/* Subtle architectural grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,rgba(15,23,42,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.04)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_35%,#000_25%,transparent_100%)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)]"
      />

      {/* Top minimal bar */}
      <header className="relative z-10 w-full border-b border-slate-200/70 bg-[#fafafa]/80 backdrop-blur-md dark:border-white/[0.06] dark:bg-[#090b0e]/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="not-found-action inline-flex items-center no-underline hover:no-underline focus-visible:rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#3b82f6]"
          >
            <CalCartLogo
              size="sm"
              wordmark="CALCart"
              wordmarkClassName="font-display text-base font-bold leading-none tracking-[-0.025em] text-slate-950 dark:text-slate-50"
            />
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-[11px] font-medium tracking-[0.14em] text-slate-600 sm:inline-flex dark:border-white/[0.09] dark:bg-[#11141a] dark:text-slate-400">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2563eb] dark:bg-[#3b82f6]" />
              HTTP 404
            </span>
            <Link
              href="/merchant"
              className="not-found-action inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 no-underline hover:border-slate-300 hover:text-slate-950 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-white/20 dark:hover:text-white dark:focus-visible:ring-[#3b82f6]"
            >
              <span>Merchant Console</span>
              <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main asymmetric split content */}
      <main
        role="main"
        className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-10 sm:px-6 sm:py-16 lg:px-8"
      >
        <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Left column: Clear orientation & actions */}
          <section className="lg:col-span-7">
            <div
              style={{ "--nf-i": 0 } as React.CSSProperties}
              className="not-found-rise inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.09] dark:bg-[#11141a] dark:text-slate-300 dark:shadow-none"
            >
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#2563eb] dark:bg-[#3b82f6]"
                aria-hidden="true"
              />
              <span>Page not found</span>
            </div>

            <h1
              style={{ "--nf-i": 1 } as React.CSSProperties}
              className="not-found-rise mt-5 font-display text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-slate-950 sm:text-5xl lg:text-[3.35rem] dark:text-slate-50"
            >
              That destination doesn&apos;t exist.
            </h1>

            <p
              style={{ "--nf-i": 2 } as React.CSSProperties}
              className="not-found-rise mt-4 max-w-[54ch] text-base leading-relaxed text-slate-600 sm:text-[1.0625rem] dark:text-slate-400"
            >
              The page may have moved, the link may no longer be active, or this
              storefront is currently unpublished or unavailable.
            </p>

            {/* Primary & Secondary Actions */}
            <div
              style={{ "--nf-i": 3 } as React.CSSProperties}
              className="not-found-rise mt-8 flex flex-wrap items-center gap-3"
            >
              <Link
                href="/"
                className="not-found-action inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-950 px-5 text-sm font-medium text-white no-underline shadow-[0_2px_8px_rgba(15,23,42,0.16)] hover:bg-slate-800 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fafafa] dark:bg-slate-50 dark:text-slate-950 dark:shadow-none dark:hover:bg-slate-200 dark:focus-visible:ring-[#3b82f6] dark:focus-visible:ring-offset-[#090b0e]"
              >
                <Home size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Return home</span>
              </Link>

              <NotFoundBackButton />

              <Link
                href="/merchant"
                className="not-found-action inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-slate-600 no-underline hover:text-slate-950 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] dark:text-slate-400 dark:hover:text-slate-100 dark:focus-visible:ring-[#3b82f6]"
              >
                <span>Open console</span>
                <ArrowUpRight size={15} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>

            {/* Quick destination links (2-column hairline layout) */}
            <div
              style={{ "--nf-i": 4 } as React.CSSProperties}
              className="not-found-rise mt-10 grid grid-cols-1 gap-4 border-t border-slate-200/80 pt-7 sm:grid-cols-2 dark:border-white/[0.08]"
            >
              <Link
                href="/"
                className="not-found-action not-found-card-link group flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-white/80 p-4 no-underline hover:border-slate-300 hover:bg-white hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] dark:border-white/[0.08] dark:bg-[#11141a]/80 dark:hover:border-white/15 dark:hover:bg-[#161a22] dark:focus-visible:ring-[#3b82f6]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <Home size={14} strokeWidth={1.75} className="text-[#2563eb] dark:text-[#3b82f6]" aria-hidden="true" />
                    <span>Platform Home</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Explore the CALCart commerce platform and showcase.
                  </p>
                </div>
                <ArrowUpRight
                  size={15}
                  strokeWidth={1.75}
                  className="not-found-arrow mt-0.5 shrink-0 text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-200"
                  aria-hidden="true"
                />
              </Link>

              <Link
                href="/merchant"
                className="not-found-action not-found-card-link group flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-white/80 p-4 no-underline hover:border-slate-300 hover:bg-white hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] dark:border-white/[0.08] dark:bg-[#11141a]/80 dark:hover:border-white/15 dark:hover:bg-[#161a22] dark:focus-visible:ring-[#3b82f6]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <LayoutDashboard size={14} strokeWidth={1.75} className="text-[#2563eb] dark:text-[#3b82f6]" aria-hidden="true" />
                    <span>Merchant Portal</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Manage active stores, domains, billing plans &amp; catalog.
                  </p>
                </div>
                <ArrowUpRight
                  size={15}
                  strokeWidth={1.75}
                  className="not-found-arrow mt-0.5 shrink-0 text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-200"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </section>

          {/* Right column: Architectural Route Diagnostic Panel */}
          <aside
            aria-label="Route diagnostics"
            className="not-found-panel-enter lg:col-span-5"
          >
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_20px_50px_-20px_rgba(15,23,42,0.08)] dark:border-white/[0.09] dark:bg-[#11141a] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_24px_60px_-20px_rgba(0,0,0,0.55)]">
              {/* Top Diagnostic Header */}
              <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-5 dark:border-white/[0.07]">
                <div>
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                    Status Code
                  </span>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="font-mono text-4xl font-semibold tabular-nums tracking-[-0.04em] text-slate-950 sm:text-5xl dark:text-slate-50">
                      404
                    </span>
                    <span className="rounded-md border border-slate-200 bg-slate-100/80 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-slate-700 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300">
                      NOT_FOUND
                    </span>
                  </div>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
                  <RouteOff size={20} strokeWidth={1.6} aria-hidden="true" />
                </div>
              </div>

              {/* Requested Path Readout + Checklist */}
              <div className="space-y-5 p-6">
                <NotFoundPathReadout />

                <div className="divide-y divide-slate-200/80 border-t border-slate-200/80 dark:divide-white/[0.07] dark:border-white/[0.07]">
                  {DIAGNOSTIC_CHECKS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.title} className="flex items-start gap-3 py-3.5 first:pt-4 last:pb-0">
                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200/80 bg-slate-50 text-slate-700 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-300">
                          <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Diagnostic Footer */}
              <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50/70 px-6 py-3 font-mono text-[11px] text-slate-500 dark:border-white/[0.07] dark:bg-white/[0.02] dark:text-slate-400">
                <span>CALCart Routing Layer</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  <span>System Online</span>
                </span>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
