export class SubscriptionDomainError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    code: string,
    statusCode: number,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export class SubscriptionRequiredError extends SubscriptionDomainError {
  constructor(
    message = "An active store or organization subscription is required to deploy this store.",
    details?: Record<string, unknown>,
  ) {
    super(message, "SUBSCRIPTION_REQUIRED", 402, details);
  }
}

export class StoreLimitReachedError extends SubscriptionDomainError {
  constructor(maxStores: number, activeStores: number, storeId?: string) {
    super(
      `Your organization plan allows up to ${maxStores} active store${maxStores === 1 ? "" : "s"} (${activeStores} currently active). Upgrade your organization plan or purchase a store-level plan to deploy another store.`,
      "STORE_LIMIT_REACHED",
      402,
      { maxStores, activeStores, ...(storeId ? { storeId } : {}) },
    );
  }
}

export class ProductLimitReachedError extends SubscriptionDomainError {
  constructor(maxProductsPerStore: number, currentCount: number, storeId?: string) {
    super(
      `Your current plan allows up to ${maxProductsPerStore} products per store (${currentCount} currently created). Upgrade your plan to add more products.`,
      "PRODUCT_LIMIT_REACHED",
      402,
      { maxProductsPerStore, currentCount, ...(storeId ? { storeId } : {}) },
    );
  }
}

export class SubscriptionExpiredError extends SubscriptionDomainError {
  constructor(
    message = "Your subscription has expired past its grace period. Renew or upgrade your plan to restore live storefront access.",
    details?: Record<string, unknown>,
  ) {
    super(message, "SUBSCRIPTION_EXPIRED", 402, details);
  }
}

export class OrganizationInactiveError extends SubscriptionDomainError {
  constructor(organizationId: string) {
    super(
      "This organization account is currently suspended or inactive.",
      "ORGANIZATION_INACTIVE",
      403,
      { organizationId },
    );
  }
}

export class FeatureNotIncludedError extends SubscriptionDomainError {
  constructor(feature: string, message?: string) {
    super(
      message ??
        `The "${feature}" capability is not included in your current plan. Upgrade to a higher plan to unlock it.`,
      "FEATURE_NOT_INCLUDED",
      403,
      { feature },
    );
  }
}

export class DemoPaymentNotAllowedError extends SubscriptionDomainError {
  constructor(
    message = "Demo subscription payments and demo entitlements are disabled in this environment.",
    details?: Record<string, unknown>,
  ) {
    super(message, "DEMO_PAYMENT_NOT_ALLOWED", 403, details);
  }
}

export class PlanNotFoundError extends SubscriptionDomainError {
  constructor(identifier: string) {
    super(`Subscription plan "${identifier}" was not found.`, "PLAN_NOT_FOUND", 404, {
      identifier,
    });
  }
}

export class SubscriptionNotFoundError extends SubscriptionDomainError {
  constructor(identifier: string) {
    super(`Subscription "${identifier}" was not found.`, "SUBSCRIPTION_NOT_FOUND", 404, {
      identifier,
    });
  }
}

export class PlatformInvoiceNotFoundError extends SubscriptionDomainError {
  constructor(identifier: string) {
    super(`Platform invoice "${identifier}" was not found.`, "PLATFORM_INVOICE_NOT_FOUND", 404, {
      identifier,
    });
  }
}

export class BillingValidationError extends SubscriptionDomainError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, "VALIDATION_ERROR", 400, details);
  }
}

export class BillingPaymentError extends SubscriptionDomainError {
  constructor(message: string, statusCode = 400, details?: Record<string, unknown>) {
    super(message, "BILLING_PAYMENT_FAILED", statusCode, details);
  }
}

export class SubscriptionConflictError extends SubscriptionDomainError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, "SUBSCRIPTION_CONFLICT", 409, details);
  }
}

export function isSubscriptionDomainError(error: unknown): error is SubscriptionDomainError {
  return error instanceof SubscriptionDomainError;
}
