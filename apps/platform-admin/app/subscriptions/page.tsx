"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Receipt,
  Layers,
  TrendingUp,
  Check,
  AlertCircle,
  Building2,
  Plus,
  Edit3,
  FileText,
} from "lucide-react";
import { MetricCard } from "@/components/MetricCard";
import { StatusBadge } from "@/components/StatusBadge";
import { useAdminCurrency } from "@/context/admin-currency-context";

interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  billingScope: "STORE" | "ORGANIZATION";
  monthlyPriceCents: number;
  annualPriceCents: number | null;
  currency: string;
  maxStores: number;
  maxProductsPerStore: number;
  transactionFeeBasisPoints: number;
  trialDays: number;
  gracePeriodDays: number;
  isPublic: boolean;
  sortOrder: number;
  features: string[];
  status: string;
}

interface RecentInvoice {
  id: string;
  organizationId: string;
  invoiceNumber: string;
  currency: string;
  grandTotal: number;
  status: string;
  isDemo: boolean;
  issuedAt: string;
  description: string;
}

export default function SubscriptionsPage() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [mrrCents, setMrrCents] = useState(0);
  const [activeSubs, setActiveSubs] = useState(0);
  const [demoSubs, setDemoSubs] = useState(0);
  const [legacySubs, setLegacySubs] = useState(0);
  const [subscribersByPlan, setSubscribersByPlan] = useState<Record<string, number>>({});
  const [recentInvoices, setRecentInvoices] = useState<RecentInvoice[]>([]);
  const [includeDemo, setIncludeDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [formState, setFormState] = useState({
    code: "",
    name: "",
    description: "",
    billingScope: "ORGANIZATION" as "ORGANIZATION" | "STORE",
    monthlyPriceCents: 99900,
    annualPriceCents: 999000,
    maxStores: 1,
    maxProductsPerStore: 250,
    transactionFeeBasisPoints: 150,
    featuresText: "storefront, razorpay_checkout, basic_analytics",
    reason: "",
  });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(() => {
    setLoading(true);
    setErrorMsg(null);
    fetch(`/api/platform/subscriptions${includeDemo ? "?includeDemo=true" : ""}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load subscription data");
        return res.json();
      })
      .then((json) => {
        if (json?.data) {
          setPlans(json.data.plans || []);
          setMrrCents(json.data.mrrCents || 0);
          setActiveSubs(json.data.activeSubscriptions || 0);
          setDemoSubs(json.data.demoSubscriptions || 0);
          setLegacySubs(json.data.legacySubscriptions || 0);
          setSubscribersByPlan(json.data.subscribersByPlan || {});
          setRecentInvoices(json.data.recentInvoices || []);
        }
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : "Failed to load subscriptions");
      })
      .finally(() => setLoading(false));
  }, [includeDemo]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const { formatCurrency } = useAdminCurrency();

  const openEditModal = (plan: SubscriptionPlan) => {
    setEditingPlan(plan);
    setShowCreateForm(false);
    setFormState({
      code: plan.code,
      name: plan.name,
      description: plan.description,
      billingScope: plan.billingScope,
      monthlyPriceCents: plan.monthlyPriceCents,
      annualPriceCents: plan.annualPriceCents ?? plan.monthlyPriceCents * 10,
      maxStores: plan.maxStores,
      maxProductsPerStore: plan.maxProductsPerStore,
      transactionFeeBasisPoints: plan.transactionFeeBasisPoints,
      featuresText: plan.features.join(", "),
      reason: "",
    });
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const features = formState.featuresText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      if (editingPlan) {
        const res = await fetch(`/api/platform/subscriptions/plans/${editingPlan.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formState.name,
            description: formState.description,
            monthlyPriceCents: Number(formState.monthlyPriceCents),
            annualPriceCents: Number(formState.annualPriceCents),
            maxStores: editingPlan.billingScope === "STORE" ? 1 : Number(formState.maxStores),
            maxProductsPerStore: Number(formState.maxProductsPerStore),
            transactionFeeBasisPoints: Number(formState.transactionFeeBasisPoints),
            features,
            reason: formState.reason || "Updated plan pricing and quotas",
          }),
        });
        if (!res.ok) {
          const j = await res.json();
          throw new Error(j?.error?.message || "Failed to update plan");
        }
        setEditingPlan(null);
      } else {
        const res = await fetch("/api/platform/subscriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: formState.code,
            name: formState.name,
            description: formState.description,
            billingScope: formState.billingScope,
            monthlyPriceCents: Number(formState.monthlyPriceCents),
            annualPriceCents: Number(formState.annualPriceCents),
            maxStores: formState.billingScope === "STORE" ? 1 : Number(formState.maxStores),
            maxProductsPerStore: Number(formState.maxProductsPerStore),
            transactionFeeBasisPoints: Number(formState.transactionFeeBasisPoints),
            features,
            reason: formState.reason || "Created new subscription plan",
          }),
        });
        if (!res.ok) {
          const j = await res.json();
          throw new Error(j?.error?.message || "Failed to create plan");
        }
        setShowCreateForm(false);
      }
      loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save plan");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-slate-500 font-mono text-xs">
        Loading SaaS Subscription Architecture...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Receipt className="w-6 h-6 text-purple-400" />
            Subscriptions & Platform Billing
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Store-level and organization-level plans, live recurring revenue, and platform billing invoices
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeDemo}
              onChange={(e) => setIncludeDemo(e.target.checked)}
              className="rounded border-white/20 bg-[#06090e]"
            />
            <span>Include Demo Billing</span>
          </label>
          <button
            type="button"
            onClick={() => {
              setEditingPlan(null);
              setShowCreateForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Plan</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      <div className="p-4 rounded-xl border border-blue-500/20 bg-blue-950/20 text-xs text-blue-300 flex items-start gap-3">
        <AlertCircle className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-white">Live Revenue Boundary:</span> Paid MRR excludes demo subscriptions, seeded demo accounts, and unbilled legacy migration grace windows unless Demo Billing is explicitly toggled on.
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title={includeDemo ? "MRR (Incl. Demo)" : "Live Paid MRR"}
          value={formatCurrency(mrrCents)}
          subtitle={`ARR run rate: ${formatCurrency(mrrCents * 12)}`}
          icon={<TrendingUp className="w-4 h-4 text-emerald-400" />}
        />
        <MetricCard
          title="Active Subscriptions"
          value={activeSubs}
          subtitle={`${legacySubs} legacy migration`}
          icon={<Layers className="w-4 h-4 text-purple-400" />}
        />
        <MetricCard
          title="Isolated Demo Subs"
          value={demoSubs}
          subtitle="Excluded from live MRR"
          icon={<Receipt className="w-4 h-4 text-amber-400" />}
        />
        <MetricCard
          title="Configured Plans"
          value={plans.length}
          subtitle="Org & Store tiers"
          icon={<Building2 className="w-4 h-4 text-slate-400" />}
        />
      </div>

      {(showCreateForm || editingPlan) && (
        <form
          onSubmit={handleSavePlan}
          className="p-5 rounded-2xl border border-blue-500/30 bg-[#0c111c] space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              {editingPlan ? `Edit Plan: ${editingPlan.name}` : "Create Subscription Plan"}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowCreateForm(false);
                setEditingPlan(null);
              }}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {!editingPlan && (
              <>
                <div>
                  <label className="block text-slate-400 mb-1">Code</label>
                  <input
                    required
                    value={formState.code}
                    onChange={(e) => setFormState({ ...formState, code: e.target.value })}
                    placeholder="store-scale"
                    className="w-full rounded-lg border border-white/10 bg-[#06090e] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Scope</label>
                  <select
                    value={formState.billingScope}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        billingScope: e.target.value as "ORGANIZATION" | "STORE",
                      })
                    }
                    className="w-full rounded-lg border border-white/10 bg-[#06090e] px-3 py-2 text-white"
                  >
                    <option value="ORGANIZATION">ORGANIZATION</option>
                    <option value="STORE">STORE</option>
                  </select>
                </div>
              </>
            )}
            <div>
              <label className="block text-slate-400 mb-1">Display Name</label>
              <input
                required
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#06090e] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Monthly Price (cents)</label>
              <input
                type="number"
                required
                value={formState.monthlyPriceCents}
                onChange={(e) =>
                  setFormState({ ...formState, monthlyPriceCents: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-white/10 bg-[#06090e] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Annual Price (cents)</label>
              <input
                type="number"
                value={formState.annualPriceCents}
                onChange={(e) =>
                  setFormState({ ...formState, annualPriceCents: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-white/10 bg-[#06090e] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Max Stores</label>
              <input
                type="number"
                disabled={(editingPlan?.billingScope || formState.billingScope) === "STORE"}
                value={(editingPlan?.billingScope || formState.billingScope) === "STORE" ? 1 : formState.maxStores}
                onChange={(e) =>
                  setFormState({ ...formState, maxStores: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-white/10 bg-[#06090e] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Max Products / Store</label>
              <input
                type="number"
                required
                value={formState.maxProductsPerStore}
                onChange={(e) =>
                  setFormState({ ...formState, maxProductsPerStore: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-white/10 bg-[#06090e] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Features (comma-separated)</label>
              <input
                value={formState.featuresText}
                onChange={(e) => setFormState({ ...formState, featuresText: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#06090e] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Audit Reason</label>
              <input
                required
                value={formState.reason}
                onChange={(e) => setFormState({ ...formState, reason: e.target.value })}
                placeholder="Pricing & quota update"
                className="w-full rounded-lg border border-white/10 bg-[#06090e] px-3 py-2 text-white"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
            >
              {saving ? "Saving..." : editingPlan ? "Save Changes" : "Create Plan"}
            </button>
          </div>
        </form>
      )}

      <div>
        <h2 className="text-sm font-mono uppercase tracking-wider text-slate-400 mb-3">
          Subscription Tiers (Organization &amp; Store)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="p-5 rounded-2xl border border-white/10 bg-[#0c111c] hover:border-white/20 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white">{plan.name}</h3>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-slate-300">
                      {plan.billingScope}
                    </span>
                  </div>
                  <StatusBadge status={plan.status} />
                </div>
                <div className="text-[11px] font-mono text-purple-400 mb-2">
                  {subscribersByPlan[plan.code] || 0} active subscriber{subscribersByPlan[plan.code] === 1 ? "" : "s"}
                </div>
                <p className="text-xs text-slate-400 mb-4">{plan.description}</p>
                <div className="flex items-baseline gap-1 text-2xl font-bold font-mono text-white mb-4">
                  {formatCurrency(plan.monthlyPriceCents, plan.currency)}
                  <span className="text-xs text-slate-400 font-sans font-normal">/ month</span>
                </div>

                <div className="space-y-1.5 mb-5 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>
                      {plan.billingScope === "STORE"
                        ? "1 Dedicated Storefront"
                        : `Max ${plan.maxStores} Active Storefront(s)`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Up to {plan.maxProductsPerStore.toLocaleString()} Products/store</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{(plan.transactionFeeBasisPoints / 100).toFixed(2)}% Transaction fee</span>
                  </div>
                  {plan.features.map((feat) => (
                    <div key={feat} className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-white/5 flex items-center gap-2">
                <Link
                  href={`/tenants?plan=${plan.code}`}
                  className="flex-1 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-center text-xs font-medium text-slate-300 transition-colors"
                >
                  View Tenants
                </Link>
                <button
                  type="button"
                  onClick={() => openEditModal(plan)}
                  className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Platform Billing Invoices */}
      <div className="rounded-xl border border-white/10 bg-[#0c111c] overflow-hidden">
        <div className="p-4 border-b border-white/10 flex items-center gap-2">
          <FileText className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-white">Recent Platform Subscription Invoices</h2>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 bg-white/5 text-slate-400 font-mono uppercase">
            <tr>
              <th className="py-3 px-4 font-medium">Invoice #</th>
              <th className="py-3 px-4 font-medium">Description</th>
              <th className="py-3 px-4 font-medium">Amount</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium">Issued</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {recentInvoices.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">
                  No subscription invoices issued yet.
                </td>
              </tr>
            ) : (
              recentInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-white/5">
                  <td className="py-3 px-4 font-mono text-white">
                    {inv.invoiceNumber}{" "}
                    {inv.isDemo && (
                      <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px]">
                        DEMO
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-300">{inv.description}</td>
                  <td className="py-3 px-4 font-mono text-emerald-400">
                    {formatCurrency(inv.grandTotal, inv.currency)}
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                    {new Date(inv.issuedAt).toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
