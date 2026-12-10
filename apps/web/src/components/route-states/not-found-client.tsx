"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Check, Copy } from "lucide-react";

/**
 * Tactile back navigation button with safe fallback to platform root.
 */
export function NotFoundBackButton() {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      className="not-found-action inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fafafa] dark:border-white/12 dark:bg-white/[0.04] dark:text-slate-100 dark:shadow-none dark:hover:border-white/20 dark:hover:bg-white/[0.08] dark:focus-visible:ring-[#3b82f6] dark:focus-visible:ring-offset-[#090b0e]"
    >
      <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
      <span>Go back</span>
    </button>
  );
}

/**
 * Displays the current unresolved route path with one-click copy support.
 */
export function NotFoundPathReadout() {
  const pathname = usePathname();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const displayPath = pathname || "/";

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(displayPath);
      setCopied(true);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/90 bg-slate-50/90 px-3.5 py-2.5 dark:border-white/[0.08] dark:bg-[#090b0e]/80">
      <div className="min-w-0 flex-1">
        <span className="block font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
          Requested Path
        </span>
        <code
          className="mt-0.5 block truncate font-mono text-xs font-medium text-slate-900 dark:text-slate-100"
          title={displayPath}
        >
          {displayPath}
        </code>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Path copied" : "Copy requested path"}
        className="not-found-action inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 font-mono text-[11px] font-medium text-slate-700 hover:border-slate-300 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300 dark:hover:border-white/20 dark:hover:text-white dark:focus-visible:ring-[#3b82f6]"
      >
        {copied ? (
          <>
            <Check size={12} strokeWidth={2} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy size={12} strokeWidth={1.75} aria-hidden="true" />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  );
}
