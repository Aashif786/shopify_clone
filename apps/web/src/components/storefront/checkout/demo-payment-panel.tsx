"use client";

import React from "react";
import { FlaskConical, CheckCircle2, XCircle, Ban, ShieldAlert } from "lucide-react";
import { Spinner } from "@calcart/ui";
import { formatStorePrice } from "../products/product-card";

export type DemoPaymentScenario = "SUCCESS" | "FAIL" | "CANCEL";

export interface DemoPaymentSessionDTO {
  provider: "DEMO";
  isDemo: true;
  providerOrderId: string;
  amount: number;
  currency: string;
  paymentId: string;
  attemptId: string;
  sessionToken: string;
  expiresAt: string;
  scenarios: readonly DemoPaymentScenario[];
}

export interface DemoPaymentPanelProps {
  session: DemoPaymentSessionDTO;
  isSubmitting: boolean;
  activeScenario: DemoPaymentScenario | null;
  onSimulateOutcome: (scenario: DemoPaymentScenario) => void;
  onDismiss?: () => void;
}

export function DemoPaymentPanel({
  session,
  isSubmitting,
  activeScenario,
  onSimulateOutcome,
  onDismiss,
}: DemoPaymentPanelProps) {
  const formattedAmount = formatStorePrice(session.amount, session.currency);

  return (
    <section
      aria-label="Demo Payment Simulator"
      data-testid="demo-payment-panel"
      className="rounded-[var(--ds-radius-card,0)] border border-amber-500/40 bg-amber-500/5 p-5 sm:p-6 space-y-5 transition-all"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-amber-500/20 pb-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400">
            <FlaskConical size={18} aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold tracking-tight text-foreground">
                Demo Payment Gateway (Test Mode)
              </h3>
              <span className="inline-flex items-center gap-1 rounded-[var(--ds-radius-badge,9999px)] border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                <ShieldAlert size={11} aria-hidden="true" />
                Non-Production
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Choose an outcome below to exercise real server verification, inventory settlement,
              and isolated demo document generation (<span className="font-mono">DINV / DREC</span>).
              No live charge is made.
            </p>
          </div>
        </div>

        <div className="shrink-0 text-left sm:text-right">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Simulated Amount
          </span>
          <span
            className="text-lg font-extrabold tracking-tight text-foreground tabular-nums"
            data-testid="demo-payment-amount"
          >
            {formattedAmount}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-muted-foreground bg-background/60 border border-[color:var(--at-hairline)] px-3.5 py-2.5">
        <div className="truncate">
          <span className="font-semibold text-foreground">Session Ref:</span>{" "}
          <span className="font-mono">{session.providerOrderId}</span>
        </div>
        <div className="truncate sm:text-right">
          <span className="font-semibold text-foreground">Payment ID:</span>{" "}
          <span className="font-mono">{session.paymentId.slice(0, 12)}...</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onSimulateOutcome("SUCCESS")}
          disabled={isSubmitting}
          data-testid="demo-simulate-success"
          className="inline-flex items-center justify-center gap-2 rounded-[var(--ds-radius-btn,0)] border border-emerald-600 bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-[transform,background-color,opacity] duration-150 hover:bg-emerald-700 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && activeScenario === "SUCCESS" ? (
            <>
              <Spinner size="sm" />
              <span>Completing...</span>
            </>
          ) : (
            <>
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>Simulate Success</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSimulateOutcome("FAIL")}
          disabled={isSubmitting}
          data-testid="demo-simulate-fail"
          className="inline-flex items-center justify-center gap-2 rounded-[var(--ds-radius-btn,0)] border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300 transition-[transform,background-color,opacity] duration-150 hover:bg-rose-500/20 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && activeScenario === "FAIL" ? (
            <>
              <Spinner size="sm" />
              <span>Failing...</span>
            </>
          ) : (
            <>
              <XCircle size={15} aria-hidden="true" />
              <span>Simulate Failure</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSimulateOutcome("CANCEL")}
          disabled={isSubmitting}
          data-testid="demo-simulate-cancel"
          className="inline-flex items-center justify-center gap-2 rounded-[var(--ds-radius-btn,0)] border border-[color:var(--at-hairline)] bg-background px-4 py-2.5 text-xs font-semibold text-foreground transition-[transform,background-color,opacity] duration-150 hover:bg-muted/50 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && activeScenario === "CANCEL" ? (
            <>
              <Spinner size="sm" />
              <span>Cancelling...</span>
            </>
          ) : (
            <>
              <Ban size={15} aria-hidden="true" />
              <span>Simulate Cancel</span>
            </>
          )}
        </button>
      </div>

      {onDismiss && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onDismiss}
            disabled={isSubmitting}
            className="text-[11px] font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground disabled:opacity-50"
          >
            Choose another payment method
          </button>
        </div>
      )}
    </section>
  );
}
