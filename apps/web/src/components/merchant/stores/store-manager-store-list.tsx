"use client";

import React from "react";
import Link from "next/link";
import { Badge, Button, Input } from "@calcart/ui";
import {
  CheckCircle2,
  Globe,
  Layers,
  Lock,
  PauseCircle,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import type { StoreManagerStoreItem } from "../../../lib/store-manager-helpers";
import { buildStorefrontDisplayPath } from "../../../lib/storefront-urls";

export type StoreFleetFilter =
  | "ALL"
  | "LIVE"
  | "UNPUBLISHED"
  | "DRAFT"
  | "NEEDS_PLAN";

export interface StoreManagerStoreListProps {
  stores: StoreManagerStoreItem[];
  selectedStoreId: string | null;
  searchQuery: string;
  filter: StoreFleetFilter;
  onSearchChange: (q: string) => void;
  onFilterChange: (f: StoreFleetFilter) => void;
  onSelectStore: (storeId: string) => void;
  onRequestPublishToggle: (store: StoreManagerStoreItem) => void;
  busyStoreId?: string | null;
}

function getStatusBadgeVariant(
  tone: StoreManagerStoreItem["publishState"]["tone"],
): "success" | "warning" | "neutral" | "danger" {
  switch (tone) {
    case "emerald":
      return "success";
    case "amber":
      return "warning";
    case "rose":
      return "danger";
    case "slate":
    default:
      return "neutral";
  }
}

export function StoreManagerStoreList({
  stores,
  selectedStoreId,
  searchQuery,
  filter,
  onSearchChange,
  onFilterChange,
  onSelectStore,
  onRequestPublishToggle,
  busyStoreId,
}: StoreManagerStoreListProps) {
  const counts = {
    ALL: stores.length,
    LIVE: stores.filter((s) => s.publishState.state === "LIVE").length,
    UNPUBLISHED: stores.filter((s) => s.publishState.state === "UNPUBLISHED")
      .length,
    DRAFT: stores.filter((s) => s.publishState.state === "DRAFT").length,
    NEEDS_PLAN: stores.filter(
      (s) =>
        s.publishState.primaryAction === "UPGRADE_PLAN" ||
        s.publishState.state === "LIVE_BLOCKED_BY_ENTITLEMENT",
    ).length,
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredStores = stores.filter((store) => {
    if (filter === "LIVE" && store.publishState.state !== "LIVE") return false;
    if (filter === "UNPUBLISHED" && store.publishState.state !== "UNPUBLISHED")
      return false;
    if (filter === "DRAFT" && store.publishState.state !== "DRAFT")
      return false;
    if (
      filter === "NEEDS_PLAN" &&
      store.publishState.primaryAction !== "UPGRADE_PLAN" &&
      store.publishState.state !== "LIVE_BLOCKED_BY_ENTITLEMENT"
    ) {
      return false;
    }

    if (!normalizedQuery) return true;
    return (
      store.name.toLowerCase().includes(normalizedQuery) ||
      store.slug.toLowerCase().includes(normalizedQuery) ||
      store.domains.primaryDomain.toLowerCase().includes(normalizedQuery)
    );
  });

  const filterOptions: Array<{ key: StoreFleetFilter; label: string; count: number }> = [
    { key: "ALL", label: "All", count: counts.ALL },
    { key: "LIVE", label: "Live", count: counts.LIVE },
    { key: "UNPUBLISHED", label: "Unpublished", count: counts.UNPUBLISHED },
    { key: "DRAFT", label: "Drafts", count: counts.DRAFT },
    { key: "NEEDS_PLAN", label: "Needs Plan", count: counts.NEEDS_PLAN },
  ];

  return (
    <aside
      aria-label="Store Fleet Directory"
      className="rounded-xl border border-border/80 bg-card shadow-xs flex flex-col overflow-hidden"
    >
      <div className="p-4 border-b border-border/60 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground tracking-tight m-0">
              Your Stores Fleet
            </h2>
            <p className="text-[11px] text-muted-foreground m-0 mt-0.5">
              Select a store to publish, unpublish, or configure
            </p>
          </div>
          <Link
            href="/merchant/stores/new"
            className="btn btn-primary btn-sm h-8 px-2.5 text-xs font-semibold inline-flex items-center gap-1 shrink-0 active:scale-[0.98] transition-[transform,background-color] duration-200"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New</span>
          </Link>
        </div>

        <div className="relative">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by store name, slug, or domain..."
            className="h-8 pl-8 text-xs"
            aria-label="Search stores"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {filterOptions.map((opt) => {
            const active = filter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onFilterChange(opt.key)}
                className={`h-7 px-2.5 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-[background-color,color,border-color] duration-150 ${
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`font-mono text-[10px] ${
                    active ? "opacity-90" : "opacity-70"
                  }`}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="divide-y divide-border/50 max-h-[680px] overflow-y-auto">
        {filteredStores.length === 0 ? (
          <div className="p-6 text-center space-y-2">
            <p className="text-xs font-medium text-foreground m-0">
              No matching stores
            </p>
            <p className="text-[11px] text-muted-foreground m-0">
              Adjust your search filter or create a new store to get started.
            </p>
          </div>
        ) : (
          filteredStores.map((store) => {
            const isSelected = store.id === selectedStoreId;
            const isBusy = busyStoreId === store.id;
            const planLabel =
              store.entitlement.source === "STORE_SUBSCRIPTION"
                ? `Store Plan · ${store.entitlement.plan?.name ?? "Dedicated"}`
                : store.entitlement.source === "ORGANIZATION_SUBSCRIPTION"
                  ? `Org Slot · ${store.entitlement.plan?.name ?? "Org"}`
                  : store.entitlement.source === "DEMO"
                    ? "Demo Entitlement"
                    : store.entitlement.source === "LEGACY_MIGRATION"
                      ? "Grace Window"
                      : "No Plan";

            return (
              <div
                key={store.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectStore(store.id)}
                onKeyDown={(e) => {
                  if (
                    e.target === e.currentTarget &&
                    (e.key === "Enter" || e.key === " ")
                  ) {
                    e.preventDefault();
                    onSelectStore(store.id);
                  }
                }}
                aria-current={isSelected ? "true" : undefined}
                className={`p-4 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary/50 transition-[background-color,border-color] duration-150 ${
                  isSelected
                    ? "bg-primary/[0.06] border-l-2 border-l-primary"
                    : "hover:bg-muted/40 border-l-2 border-l-transparent"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          store.publishState.isPubliclyLive
                            ? "bg-emerald-500"
                            : store.publishState.state ===
                                "LIVE_BLOCKED_BY_ENTITLEMENT"
                              ? "bg-amber-500"
                              : "bg-muted-foreground/45"
                        }`}
                      />
                      <span className="text-sm font-semibold text-foreground break-words">
                        {store.name}
                      </span>
                    </div>

                    <Badge
                      variant={getStatusBadgeVariant(store.publishState.tone)}
                      className="text-[10px] font-semibold shrink-0"
                    >
                      {store.publishState.label}
                    </Badge>
                  </div>
                  <div className="text-[11px] font-mono text-muted-foreground truncate pl-4">
                    {buildStorefrontDisplayPath(store.slug)}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1 truncate">
                    {store.entitlement.isEntitled || store.entitlement.canDeploy ? (
                      <Layers className="h-3 w-3 text-primary shrink-0" />
                    ) : (
                      <Lock className="h-3 w-3 text-amber-500 shrink-0" />
                    )}
                    <span className="truncate">{planLabel}</span>
                  </span>
                  <span className="font-mono font-semibold text-foreground shrink-0 tabular-nums">
                    {store.readiness.score}% ready
                  </span>
                </div>

                {/* Readiness & SKU mini bar */}
                <div className="mt-2 grid grid-cols-2 gap-2 items-center">
                  <div className="space-y-1">
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-[width] duration-300 ${
                          store.readiness.blockingCount > 0
                            ? "bg-amber-500"
                            : store.readiness.score >= 85
                              ? "bg-emerald-500"
                              : "bg-primary"
                        }`}
                        style={{ width: `${store.readiness.score}%` }}
                      />
                    </div>
                  </div>
                  <div className="text-right text-[10px] font-mono text-muted-foreground tabular-nums truncate">
                    {store.catalog.maxProductsPerStore > 0
                      ? `${store.catalog.totalProducts}/${store.catalog.maxProductsPerStore} SKUs`
                      : `${store.catalog.totalProducts} SKUs · Plan req.`}
                  </div>
                </div>

                {/* Quick Row Actions */}
                <div
                  className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-border/40"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    Role: {store.role} · {store.currency}
                  </span>

                  {store.publishState.canTogglePublish &&
                    (store.publishState.primaryAction === "PUBLISH" ||
                      store.publishState.primaryAction === "REPUBLISH" ||
                      store.publishState.primaryAction === "UNPUBLISH") && (
                      <Button
                        size="sm"
                        variant={
                          store.publishState.primaryAction === "UNPUBLISH"
                            ? "outline"
                            : "primary"
                        }
                        loading={isBusy}
                        disabled={Boolean(busyStoreId)}
                        onClick={() => onRequestPublishToggle(store)}
                        className="h-6 px-2.5 text-[11px] font-semibold inline-flex items-center gap-1 active:scale-[0.98]"
                      >
                        {store.publishState.primaryAction === "UNPUBLISH" ? (
                          <>
                            <PauseCircle className="h-3 w-3" />
                            <span>Unpublish</span>
                          </>
                        ) : (
                          <>
                            <Globe className="h-3 w-3" />
                            <span>
                              {store.publishState.primaryAction === "REPUBLISH"
                                ? "Republish"
                                : "Publish"}
                            </span>
                          </>
                        )}
                      </Button>
                    )}

                  {store.publishState.primaryAction === "UPGRADE_PLAN" && (
                    <Link
                      href={`/merchant/billing?storeId=${encodeURIComponent(store.id)}&organizationId=${encodeURIComponent(store.organizationId)}`}
                      className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Activate Plan</span>
                    </Link>
                  )}

                  {!store.publishState.canTogglePublish &&
                    store.publishState.primaryAction === "UNPUBLISH" && (
                      <span className="text-[10px] text-muted-foreground inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                        Live
                      </span>
                    )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
