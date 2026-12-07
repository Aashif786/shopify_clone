import type { DatabaseClient } from "@calcart/db";

export type SubscriptionScope = "STORE" | "ORGANIZATION";
export type PlanBillingScope = "STORE" | "ORGANIZATION";
export type BillingInterval = "MONTHLY" | "YEARLY" | "CUSTOM";
export type SubscriptionStatus = "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELLED" | "EXPIRED";
export type SubscriptionSource = "BILLING" | "ADMIN_GRANT" | "LEGACY_MIGRATION" | "DEMO" | "SEED";

export type EntitlementSource =
  | "STORE_SUBSCRIPTION"
  | "ORGANIZATION_SUBSCRIPTION"
  | "LEGACY_MIGRATION"
  | "DEMO"
  | "NONE";

export type EntitlementRejectionReason =
  | "SUBSCRIPTION_REQUIRED"
  | "STORE_LIMIT_REACHED"
  | "SUBSCRIPTION_EXPIRED"
  | "ORGANIZATION_INACTIVE"
  | "DEMO_ENTITLEMENT_NOT_ALLOWED_IN_PROTECTED_ENV"
  | "FEATURE_NOT_INCLUDED";

export type PlatformPaymentProviderType = "RAZORPAY" | "DEMO";
export type PlatformPaymentStatus =
  | "CREATED"
  | "PENDING"
  | "CAPTURED"
  | "FAILED"
  | "CANCELLED"
  | "REQUIRES_RECONCILIATION"
  | "REFUNDED";

export type PlatformInvoiceStatus = "ISSUED" | "VOID";

export interface PlatformPlanDTO {
  id: string;
  code: string;
  name: string;
  description: string;
  billingScope: PlanBillingScope;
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
  status: "ACTIVE" | "ARCHIVED";
  createdAt: Date;
  updatedAt: Date;
}

export interface PlatformSubscriptionDTO {
  id: string;
  organizationId: string;
  storeId: string | null;
  planId: string;
  planCode: string;
  planName: string;
  scope: SubscriptionScope;
  status: SubscriptionStatus;
  billingInterval: BillingInterval;
  source: SubscriptionSource;
  isDemo: boolean;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  gracePeriodEndsAt: Date | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: Date | null;
  lastPaymentTransactionId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PlatformPaymentTransactionDTO {
  id: string;
  organizationId: string;
  storeId: string | null;
  subscriptionId: string | null;
  planId: string;
  scope: SubscriptionScope;
  billingInterval: BillingInterval;
  amountCents: number;
  currency: string;
  status: PlatformPaymentStatus;
  provider: PlatformPaymentProviderType;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  providerSignature: string | null;
  idempotencyKey: string;
  isDemo: boolean;
  failureReason: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface PlatformInvoiceParty {
  name: string;
  email?: string | null;
  gstin?: string | null;
  address?: string | null;
}

export interface PlatformInvoiceDTO {
  id: string;
  organizationId: string;
  storeId: string | null;
  subscriptionId: string | null;
  paymentTransactionId: string | null;
  invoiceNumber: string;
  financialYear: string;
  sequenceNumber: number;
  issuedAt: Date;
  currency: string;
  sacCode: string;
  seller: PlatformInvoiceParty;
  buyer: PlatformInvoiceParty;
  description: string;
  subtotal: number;
  taxTotal: number;
  grandTotal: number;
  status: PlatformInvoiceStatus;
  isDemo: boolean;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export interface CreatePlanInput {
  code: string;
  name: string;
  description?: string;
  billingScope: PlanBillingScope;
  monthlyPriceCents: number;
  annualPriceCents?: number | null;
  currency?: string;
  maxStores: number;
  maxProductsPerStore: number;
  transactionFeeBasisPoints?: number;
  trialDays?: number;
  gracePeriodDays?: number;
  isPublic?: boolean;
  sortOrder?: number;
  features?: string[];
}

export interface UpdatePlanInput {
  name?: string;
  description?: string;
  monthlyPriceCents?: number;
  annualPriceCents?: number | null;
  maxStores?: number;
  maxProductsPerStore?: number;
  transactionFeeBasisPoints?: number;
  trialDays?: number;
  gracePeriodDays?: number;
  isPublic?: boolean;
  sortOrder?: number;
  features?: string[];
  status?: "ACTIVE" | "ARCHIVED";
}

export type DemoBillingScenario = "SUCCESS" | "FAIL" | "CANCEL";

export interface CreateBillingCheckoutInput {
  organizationId: string;
  planId: string;
  billingInterval: "MONTHLY" | "YEARLY";
  storeId?: string | null;
  provider: PlatformPaymentProviderType;
  demoScenario?: DemoBillingScenario;
  idempotencyKey: string;
  buyerEmail?: string | null;
  buyerName?: string | null;
}

export interface CreateBillingCheckoutResult {
  transaction: PlatformPaymentTransactionDTO;
  subscription: PlatformSubscriptionDTO | null;
  invoice: PlatformInvoiceDTO | null;
  requiresClientCheckout: boolean;
  razorpay?: {
    keyId: string;
    orderId: string;
    amountCents: number;
    currency: string;
    name: string;
    description: string;
    prefillEmail?: string | null;
  };
}

export interface VerifyBillingCheckoutInput {
  organizationId: string;
  transactionId: string;
  providerOrderId?: string;
  providerPaymentId?: string;
  providerSignature?: string;
}

export interface VerifyBillingCheckoutResult {
  transaction: PlatformPaymentTransactionDTO;
  subscription: PlatformSubscriptionDTO;
  invoice: PlatformInvoiceDTO | null;
}

export interface ChangeSubscriptionPlanInput {
  organizationId: string;
  subscriptionId: string;
  targetPlanId: string;
  billingInterval?: "MONTHLY" | "YEARLY";
  provider?: PlatformPaymentProviderType;
  idempotencyKey?: string;
  buyerEmail?: string | null;
}

export interface BillingWebhookResult {
  handled: boolean;
  eventType: string;
  transactionId?: string;
  subscriptionId?: string;
  invoiceId?: string;
  reason?: string;
}

export interface SubscriptionRecoverySummary {
  expiringNotifiedCount: number;
  transitionedToPastDueCount: number;
  expiredSubscriptionsCount: number;
  suspendedStoresCount: number;
}

export interface StoreEntitlementResult {
  storeId: string;
  organizationId: string;
  isEntitled: boolean;
  canDeploy: boolean;
  source: EntitlementSource;
  plan: PlatformPlanDTO | null;
  subscription: PlatformSubscriptionDTO | null;
  maxProductsPerStore: number;
  maxStoresAllowed: number;
  activeOrganizationStoresCount: number;
  features: string[];
  isDemo: boolean;
  expiresAt: Date | null;
  gracePeriodEndsAt: Date | null;
  reasonCode: EntitlementRejectionReason | null;
}

export interface StoreEntitlementGate {
  resolveStoreEntitlement(
    client: DatabaseClient,
    storeId: string,
  ): Promise<StoreEntitlementResult>;
  assertCanDeployStore(
    client: DatabaseClient,
    storeId: string,
    options?: { targetStatus?: "ACTIVE" | "DRAFT" },
  ): Promise<StoreEntitlementResult>;
  assertOrganizationCanActivateStore(
    client: DatabaseClient,
    organizationId: string,
    storeId?: string,
  ): Promise<StoreEntitlementResult>;
  isStorePubliclyEntitled(
    client: DatabaseClient,
    storeId: string,
  ): Promise<boolean>;
}
