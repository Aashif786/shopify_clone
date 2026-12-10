"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Button,
  Dialog,
  EmptyState,
  Spinner,
} from "@calcart/ui";
import {
  Building2,
  CreditCard,
  Plus,
  RefreshCw,
} from "lucide-react";
import { ApiClientError, apiClient } from "../../../lib/api-client";
import type {
  StoreManagerResponse,
  StoreManagerStoreItem,
} from "../../../lib/store-manager-helpers";
import { useStore } from "../../../context/store-context";
import {
  StoreManagerDetailWorkbench,
  type WorkbenchTabId,
} from "./store-manager-detail-workbench";
import {
  StoreManagerStoreList,
  type StoreFleetFilter,
} from "./store-manager-store-list";
import { StoreManagerSubscriptionBanner } from "./store-manager-subscription-banner";

interface PendingPublishModalState {
  store: StoreManagerStoreItem;
  action: "PUBLISH" | "REPUBLISH" | "UNPUBLISH";
}

function resolveRequestedTab(rawTab: string | null): WorkbenchTabId {
  switch (rawTab) {
    case "subscription":
    case "profile":
    case "operations":
    case "channels":
      return rawTab;
    case "publish":
    default:
      return "publish";
  }
}

export function StoreManagerWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeStore, selectStore, refreshStores } = useStore();

  const paramStoreId = searchParams.get("storeId");
  const fromBilling = searchParams.get("from") === "billing";
  const fromPlanName = searchParams.get("plan");
  const initialTab = resolveRequestedTab(searchParams.get("tab"));

  const [data, setData] = useState<StoreManagerResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(
    paramStoreId,
  );
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkbenchTabId>(initialTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [fleetFilter, setFleetFilter] = useState<StoreFleetFilter>("ALL");

  const [pendingModal, setPendingModal] =
    useState<PendingPublishModalState | null>(null);
  const [busyActionKey, setBusyActionKey] = useState<string | null>(null);
  const initialParamAppliedRef = useRef(false);

  const loadManagerData = useCallback(async () => {
    setError(null);
    try {
      const result = await apiClient.get<StoreManagerResponse>(
        "/api/v1/stores/manager",
      );
      setData(result);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Failed to load Store Manager data.");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadManagerData();
  }, [loadManagerData]);

  // Synchronize selected store & organization cleanly without overwriting user choices
  useEffect(() => {
    if (!data) return;

    const stores = data.stores;
    if (stores.length === 0) {
      if (!selectedOrgId && data.organizations[0]) {
        setSelectedOrgId(data.organizations[0].organizationId);
      }
      return;
    }

    let nextSelected: StoreManagerStoreItem | undefined;
    if (!initialParamAppliedRef.current && paramStoreId) {
      nextSelected = stores.find((s) => s.id === paramStoreId);
      if (nextSelected) {
        initialParamAppliedRef.current = true;
        selectStore(nextSelected.id);
      }
    }

    if (!nextSelected && selectedStoreId) {
      nextSelected = stores.find((s) => s.id === selectedStoreId);
    }
    if (!nextSelected && activeStore) {
      nextSelected = stores.find((s) => s.id === activeStore.id);
    }
    if (!nextSelected) {
      nextSelected = stores[0];
    }

    if (nextSelected && nextSelected.id !== selectedStoreId) {
      setSelectedStoreId(nextSelected.id);
    }
    if (nextSelected && !selectedOrgId) {
      setSelectedOrgId(nextSelected.organizationId);
    }
  }, [data, paramStoreId, selectedStoreId, selectedOrgId, activeStore, selectStore]);

  const handleSelectStore = useCallback(
    (storeId: string) => {
      setSelectedStoreId(storeId);
      const found = data?.stores.find((s) => s.id === storeId);
      if (found) {
        setSelectedOrgId(found.organizationId);
      }
      selectStore(storeId);
    },
    [data, selectStore],
  );

  const handleSelectOrganization = useCallback(
    (orgId: string) => {
      setSelectedOrgId(orgId);
      const firstStoreInOrg = data?.stores.find(
        (s) => s.organizationId === orgId,
      );
      if (firstStoreInOrg) {
        setSelectedStoreId(firstStoreInOrg.id);
        selectStore(firstStoreInOrg.id);
      }
    },
    [data, selectStore],
  );

  const handleRequestPublishAction = useCallback(
    (
      store: StoreManagerStoreItem,
      forcedAction?: "PUBLISH" | "REPUBLISH" | "UNPUBLISH",
    ) => {
      const action =
        forcedAction ??
        (store.publishState.primaryAction === "UNPUBLISH"
          ? "UNPUBLISH"
          : store.publishState.primaryAction === "REPUBLISH"
            ? "REPUBLISH"
            : store.publishState.primaryAction === "PUBLISH"
              ? "PUBLISH"
              : null);

      if (!action) return;
      setActionError(null);
      setNotice(null);
      setPendingModal({ store, action });
    },
    [],
  );

  const handleConfirmPublishAction = useCallback(async () => {
    if (!pendingModal) return;
    const { store, action } = pendingModal;
    setBusyActionKey(`status:${store.id}`);
    setActionError(null);
    setNotice(null);

    try {
      const endpoint =
        action === "UNPUBLISH"
          ? `/api/v1/stores/${store.id}/suspend`
          : `/api/v1/stores/${store.id}/deploy`;

      await apiClient.post(endpoint, {});

      setNotice(
        action === "UNPUBLISH"
          ? `${store.name} has been unpublished. Public storefront access is paused and any organization slot it held is now free.`
          : `${store.name} is now published live and serving shoppers.`,
      );
      setPendingModal(null);

      await Promise.all([loadManagerData(), refreshStores(store.id)]);
    } catch (err) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to update storefront publication status.",
      );
      setPendingModal(null);
    } finally {
      setBusyActionKey(null);
    }
  }, [pendingModal, loadManagerData, refreshStores]);

  const handlePublishLandingDraft = useCallback(
    async (storeId: string) => {
      setBusyActionKey(`landing:${storeId}`);
      setActionError(null);
      setNotice(null);
      try {
        await apiClient.post(`/api/v1/stores/${storeId}/landing-page/publish`, {});
        setNotice("Landing page draft snapshot published to storefront.");
        await loadManagerData();
      } catch (err) {
        setActionError(
          err instanceof ApiClientError
            ? err.message
            : "Failed to publish landing page draft.",
        );
      } finally {
        setBusyActionKey(null);
      }
    },
    [loadManagerData],
  );

  const handleNavigateStoreRoute = useCallback(
    (storeId: string, href: string) => {
      selectStore(storeId);
      router.push(href);
    },
    [selectStore, router],
  );

  const handleRefreshAll = useCallback(async () => {
    await Promise.all([
      loadManagerData(),
      refreshStores(selectedStoreId ?? undefined),
    ]);
  }, [loadManagerData, refreshStores, selectedStoreId]);

  if (isLoading) {
    return (
      <div className="p-8 sm:p-10 flex flex-col items-center justify-center gap-3 min-h-[360px]">
        <Spinner />
        <p className="text-xs text-muted-foreground m-0">
          Loading subscription entitlements, storefront states, and readiness diagnostics...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 sm:p-8 max-w-4xl space-y-4">
        <Alert variant="danger" title="Unable to load Store Manager">
          <div className="space-y-3">
            <p className="text-xs m-0">{error ?? "Unknown error occurred."}</p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setIsLoading(true);
                void loadManagerData();
              }}
              className="h-8 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  const activeOrganization =
    data.organizations.find((o) => o.organizationId === selectedOrgId) ??
    data.organizations[0] ??
    null;

  const selectedStore =
    data.stores.find((s) => s.id === selectedStoreId) ??
    data.stores[0] ??
    null;

  const buildModalDetails = (modal: PendingPublishModalState) => {
    const { store, action } = modal;
    const storeOrg =
      data.organizations.find(
        (o) => o.organizationId === store.organizationId,
      ) ?? activeOrganization;
    const isDedicatedStorePlan =
      store.entitlement.source === "STORE_SUBSCRIPTION";
    const hasValidOrgSlotQuota = Boolean(
      storeOrg &&
        storeOrg.maxStores > 0 &&
        !isDedicatedStorePlan &&
        (store.entitlement.source === "ORGANIZATION_SUBSCRIPTION" ||
          storeOrg.organizationSubscription),
    );

    if (action === "UNPUBLISH") {
      return {
        title: `Unpublish ${store.name}?`,
        subtitle: "Storefront access will pause immediately without losing any store data.",
        confirmLabel: "Unpublish Storefront",
        isDestructive: true,
        bullets: [
          `Customer storefront at /calcart/stores/${store.slug} returns 404 until republished.`,
          "Merchant admin dashboard, products, orders, and configuration remain fully accessible.",
          `Base currency (${store.currency}) stays permanently locked.`,
          hasValidOrgSlotQuota && storeOrg
            ? `Releases 1 shared Organization Plan slot immediately (${Math.max(0, storeOrg.activeOrgCoveredStores - 1)}/${storeOrg.maxStores} used after unpublish).`
            : isDedicatedStorePlan
              ? "Dedicated store subscription remains assigned to this store."
              : "Pauses the storefront cleanly while awaiting a valid paid subscription.",
        ],
      };
    }

    const bullets = [
      `Customers can browse and order on /calcart/stores/${store.slug} under ${store.entitlement.plan?.name ?? "your active plan"}.`,
      store.status === "DRAFT"
        ? `Transitions from DRAFT to ACTIVE and permanently locks base currency (${store.currency}).`
        : `Restores storefront from SUSPENDED to ACTIVE (base currency remains ${store.currency}).`,
      hasValidOrgSlotQuota && storeOrg
        ? `Occupies 1 shared slot in your Organization subscription (${storeOrg.activeOrgCoveredStores}/${storeOrg.maxStores} currently active).`
        : isDedicatedStorePlan
          ? "Covered by dedicated store entitlement (uses 0 shared org slots)."
          : "Entitlement capacity verified for launch.",
      store.readiness.warningCount > 0
        ? `Reminder: ${store.readiness.warningCount} optional readiness check(s) still show warnings.`
        : "All pre-launch readiness checks are green.",
    ];

    return {
      title:
        action === "REPUBLISH"
          ? `Republish ${store.name} Live?`
          : `Publish ${store.name} Live?`,
      subtitle: "Confirm storefront publication and plan slot allocation.",
      confirmLabel:
        action === "REPUBLISH" ? "Republish Live" : "Publish Store Live",
      isDestructive: false,
      bullets,
    };
  };

  const modalDetails = pendingModal ? buildModalDetails(pendingModal) : null;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6 min-w-0">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Building2 className="h-3.5 w-3.5 text-primary" />
            <span>Subscription Store Control Center</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground m-0">
            Store Manager &amp; Launch Console
          </h1>
          <p className="text-sm text-muted-foreground m-0">
            Publish or unpublish storefronts, track plan slot utilization, verify launch readiness, and configure store operations in one place.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleRefreshAll()}
            disabled={Boolean(busyActionKey)}
            className="h-9 px-3 text-xs font-medium inline-flex items-center gap-1.5 active:scale-[0.98]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh State</span>
          </Button>
          <Link
            href="/merchant/billing"
            className="btn btn-outline btn-sm h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 active:scale-[0.98]"
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>Subscriptions &amp; Billing</span>
          </Link>
          <Link
            href="/merchant/stores/new"
            className="btn btn-primary btn-sm h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Store</span>
          </Link>
        </div>
      </div>

      {/* Notices & Errors */}
      {notice && (
        <Alert variant="success" title="Storefront Updated">
          <span className="text-xs">{notice}</span>
        </Alert>
      )}
      {actionError && (
        <Alert variant="danger" title="Action Failed">
          <div className="flex items-center justify-between gap-3 flex-wrap text-xs">
            <span>{actionError}</span>
            <Link
              href={
                selectedStore
                  ? `/merchant/billing?storeId=${encodeURIComponent(selectedStore.id)}`
                  : "/merchant/billing"
              }
              className="font-semibold underline underline-offset-2 shrink-0"
            >
              Review Plans in Billing &rarr;
            </Link>
          </div>
        </Alert>
      )}

      {/* Top Subscription & Slot Capacity Banner */}
      <StoreManagerSubscriptionBanner
        organization={activeOrganization}
        organizations={data.organizations}
        stores={data.stores}
        capabilities={data.capabilities}
        selectedOrganizationId={selectedOrgId}
        onSelectOrganization={handleSelectOrganization}
        fromBillingPlanName={
          fromBilling ? fromPlanName ?? activeOrganization?.organizationPlan?.name ?? "Your" : null
        }
        activeStoreId={selectedStore?.id ?? null}
      />

      {/* Empty Fleet State vs Master-Detail Command Center */}
      {data.stores.length === 0 ? (
        <EmptyState
          title="No stores created yet"
          description="Create your first draft storefront, pick a currency, and configure products before publishing it live under your subscription."
          action={
            <Link
              href="/merchant/stores/new"
              className="btn btn-primary btn-md inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Store</span>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 xl:col-span-4">
            <StoreManagerStoreList
              stores={data.stores}
              selectedStoreId={selectedStore?.id ?? null}
              searchQuery={searchQuery}
              filter={fleetFilter}
              onSearchChange={setSearchQuery}
              onFilterChange={setFleetFilter}
              onSelectStore={handleSelectStore}
              onRequestPublishToggle={(store) =>
                handleRequestPublishAction(store)
              }
              busyStoreId={
                busyActionKey?.startsWith("status:")
                  ? busyActionKey.replace("status:", "")
                  : null
              }
            />
          </div>

          <div className="lg:col-span-8 xl:col-span-8 min-w-0">
            {selectedStore && (
              <StoreManagerDetailWorkbench
                store={selectedStore}
                organization={
                  data.organizations.find(
                    (o) => o.organizationId === selectedStore.organizationId,
                  ) ?? activeOrganization
                }
                activeTab={activeTab}
                onTabChange={setActiveTab}
                onRequestPublishAction={handleRequestPublishAction}
                onPublishLandingDraft={handlePublishLandingDraft}
                onNavigateStoreRoute={handleNavigateStoreRoute}
                onRefreshRequested={() => void handleRefreshAll()}
                busyActionKey={busyActionKey}
              />
            )}
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Publish / Republish / Unpublish */}
      {pendingModal && modalDetails && (
        <Dialog
          isOpen={Boolean(pendingModal)}
          onClose={() => {
            if (!busyActionKey) {
              setPendingModal(null);
            }
          }}
          title={modalDetails.title}
          description={modalDetails.subtitle}
          size="md"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                variant="outline"
                size="sm"
                disabled={Boolean(busyActionKey)}
                onClick={() => setPendingModal(null)}
              >
                Cancel
              </Button>
              <Button
                variant={modalDetails.isDestructive ? "danger" : "primary"}
                size="sm"
                loading={Boolean(busyActionKey)}
                disabled={Boolean(busyActionKey)}
                onClick={() => void handleConfirmPublishAction()}
              >
                {modalDetails.confirmLabel}
              </Button>
            </div>
          }
        >
          <ul className="space-y-2.5 text-xs text-muted-foreground list-disc pl-5 m-0">
            {modalDetails.bullets.map((line, index) => (
              <li key={index} className="leading-relaxed text-foreground/90">
                {line}
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </div>
  );
}
