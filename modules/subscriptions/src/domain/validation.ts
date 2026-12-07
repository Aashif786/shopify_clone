import type {
  CreateBillingCheckoutInput,
  CreatePlanInput,
  UpdatePlanInput,
  VerifyBillingCheckoutInput,
} from "./types.js";
import { BillingValidationError } from "./errors.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLAN_CODE_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CURRENCY_REGEX = /^[A-Z]{3}$/;

export function assertUuid(value: unknown, field: string): string {
  if (typeof value !== "string" || !UUID_REGEX.test(value.trim())) {
    throw new BillingValidationError(`${field} must be a valid UUID`, { field });
  }
  return value.trim();
}

export function validateCreatePlanInput(raw: unknown): CreatePlanInput {
  if (!raw || typeof raw !== "object") {
    throw new BillingValidationError("Plan payload must be an object");
  }
  const input = raw as Record<string, unknown>;

  const code = typeof input.code === "string" ? input.code.trim().toLowerCase() : "";
  if (!code || !PLAN_CODE_REGEX.test(code) || code.length > 50) {
    throw new BillingValidationError(
      "Plan code must be lowercase alphanumeric with hyphens (max 50 chars)",
      { field: "code" },
    );
  }

  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name || name.length > 100) {
    throw new BillingValidationError("Plan name is required (max 100 chars)", {
      field: "name",
    });
  }

  const billingScope = input.billingScope;
  if (billingScope !== "STORE" && billingScope !== "ORGANIZATION") {
    throw new BillingValidationError("billingScope must be STORE or ORGANIZATION", {
      field: "billingScope",
    });
  }

  const monthlyPriceCents = Number(input.monthlyPriceCents);
  if (!Number.isInteger(monthlyPriceCents) || monthlyPriceCents < 0) {
    throw new BillingValidationError("monthlyPriceCents must be a non-negative integer", {
      field: "monthlyPriceCents",
    });
  }

  let annualPriceCents: number | null = null;
  if (input.annualPriceCents !== undefined && input.annualPriceCents !== null) {
    annualPriceCents = Number(input.annualPriceCents);
    if (!Number.isInteger(annualPriceCents) || annualPriceCents < 0) {
      throw new BillingValidationError("annualPriceCents must be a non-negative integer", {
        field: "annualPriceCents",
      });
    }
  }

  const currency =
    typeof input.currency === "string" && input.currency.trim()
      ? input.currency.trim().toUpperCase()
      : "INR";
  if (!CURRENCY_REGEX.test(currency)) {
    throw new BillingValidationError("currency must be a 3-letter ISO currency code", {
      field: "currency",
    });
  }

  const maxStores = Number(input.maxStores);
  if (!Number.isInteger(maxStores) || maxStores < 1) {
    throw new BillingValidationError("maxStores must be an integer >= 1", {
      field: "maxStores",
    });
  }
  if (billingScope === "STORE" && maxStores !== 1) {
    throw new BillingValidationError("STORE-scoped plans must have maxStores = 1", {
      field: "maxStores",
    });
  }

  const maxProductsPerStore = Number(input.maxProductsPerStore);
  if (!Number.isInteger(maxProductsPerStore) || maxProductsPerStore < 1) {
    throw new BillingValidationError("maxProductsPerStore must be an integer >= 1", {
      field: "maxProductsPerStore",
    });
  }

  const transactionFeeBasisPoints =
    input.transactionFeeBasisPoints !== undefined
      ? Number(input.transactionFeeBasisPoints)
      : 0;
  if (
    !Number.isInteger(transactionFeeBasisPoints) ||
    transactionFeeBasisPoints < 0 ||
    transactionFeeBasisPoints > 10000
  ) {
    throw new BillingValidationError(
      "transactionFeeBasisPoints must be an integer between 0 and 10000",
      { field: "transactionFeeBasisPoints" },
    );
  }

  const trialDays = input.trialDays !== undefined ? Number(input.trialDays) : 0;
  if (!Number.isInteger(trialDays) || trialDays < 0 || trialDays > 365) {
    throw new BillingValidationError("trialDays must be an integer between 0 and 365", {
      field: "trialDays",
    });
  }

  const gracePeriodDays =
    input.gracePeriodDays !== undefined ? Number(input.gracePeriodDays) : 3;
  if (!Number.isInteger(gracePeriodDays) || gracePeriodDays < 0 || gracePeriodDays > 90) {
    throw new BillingValidationError("gracePeriodDays must be an integer between 0 and 90", {
      field: "gracePeriodDays",
    });
  }

  const features = Array.isArray(input.features)
    ? input.features
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .map((item) => item.trim())
    : [];

  return {
    code,
    name,
    description: typeof input.description === "string" ? input.description.trim() : "",
    billingScope,
    monthlyPriceCents,
    annualPriceCents,
    currency,
    maxStores,
    maxProductsPerStore,
    transactionFeeBasisPoints,
    trialDays,
    gracePeriodDays,
    isPublic: input.isPublic !== undefined ? Boolean(input.isPublic) : true,
    sortOrder:
      input.sortOrder !== undefined && Number.isInteger(Number(input.sortOrder))
        ? Number(input.sortOrder)
        : 0,
    features,
  };
}

export function validateUpdatePlanInput(raw: unknown): UpdatePlanInput {
  if (!raw || typeof raw !== "object") {
    throw new BillingValidationError("Plan update payload must be an object");
  }
  const input = raw as Record<string, unknown>;
  const update: UpdatePlanInput = {};

  if (input.name !== undefined) {
    if (typeof input.name !== "string" || !input.name.trim() || input.name.trim().length > 100) {
      throw new BillingValidationError("name must be a non-empty string (max 100 chars)", {
        field: "name",
      });
    }
    update.name = input.name.trim();
  }

  if (input.description !== undefined) {
    if (typeof input.description !== "string") {
      throw new BillingValidationError("description must be a string", { field: "description" });
    }
    update.description = input.description.trim();
  }

  if (input.monthlyPriceCents !== undefined) {
    const val = Number(input.monthlyPriceCents);
    if (!Number.isInteger(val) || val < 0) {
      throw new BillingValidationError("monthlyPriceCents must be a non-negative integer", {
        field: "monthlyPriceCents",
      });
    }
    update.monthlyPriceCents = val;
  }

  if (input.annualPriceCents !== undefined) {
    if (input.annualPriceCents === null) {
      update.annualPriceCents = null;
    } else {
      const val = Number(input.annualPriceCents);
      if (!Number.isInteger(val) || val < 0) {
        throw new BillingValidationError("annualPriceCents must be a non-negative integer", {
          field: "annualPriceCents",
        });
      }
      update.annualPriceCents = val;
    }
  }

  if (input.maxStores !== undefined) {
    const val = Number(input.maxStores);
    if (!Number.isInteger(val) || val < 1) {
      throw new BillingValidationError("maxStores must be an integer >= 1", {
        field: "maxStores",
      });
    }
    update.maxStores = val;
  }

  if (input.maxProductsPerStore !== undefined) {
    const val = Number(input.maxProductsPerStore);
    if (!Number.isInteger(val) || val < 1) {
      throw new BillingValidationError("maxProductsPerStore must be an integer >= 1", {
        field: "maxProductsPerStore",
      });
    }
    update.maxProductsPerStore = val;
  }

  if (input.transactionFeeBasisPoints !== undefined) {
    const val = Number(input.transactionFeeBasisPoints);
    if (!Number.isInteger(val) || val < 0 || val > 10000) {
      throw new BillingValidationError("transactionFeeBasisPoints must be 0..10000", {
        field: "transactionFeeBasisPoints",
      });
    }
    update.transactionFeeBasisPoints = val;
  }

  if (input.trialDays !== undefined) {
    const val = Number(input.trialDays);
    if (!Number.isInteger(val) || val < 0 || val > 365) {
      throw new BillingValidationError("trialDays must be 0..365", { field: "trialDays" });
    }
    update.trialDays = val;
  }

  if (input.gracePeriodDays !== undefined) {
    const val = Number(input.gracePeriodDays);
    if (!Number.isInteger(val) || val < 0 || val > 90) {
      throw new BillingValidationError("gracePeriodDays must be 0..90", {
        field: "gracePeriodDays",
      });
    }
    update.gracePeriodDays = val;
  }

  if (input.isPublic !== undefined) {
    update.isPublic = Boolean(input.isPublic);
  }

  if (input.sortOrder !== undefined) {
    const val = Number(input.sortOrder);
    if (!Number.isInteger(val)) {
      throw new BillingValidationError("sortOrder must be an integer", { field: "sortOrder" });
    }
    update.sortOrder = val;
  }

  if (input.features !== undefined) {
    if (!Array.isArray(input.features)) {
      throw new BillingValidationError("features must be an array of strings", {
        field: "features",
      });
    }
    update.features = input.features
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .map((item) => item.trim());
  }

  if (input.status !== undefined) {
    if (input.status !== "ACTIVE" && input.status !== "ARCHIVED") {
      throw new BillingValidationError("status must be ACTIVE or ARCHIVED", { field: "status" });
    }
    update.status = input.status;
  }

  return update;
}

export function validateCreateBillingCheckoutInput(
  raw: unknown,
  organizationId: string,
): CreateBillingCheckoutInput {
  if (!raw || typeof raw !== "object") {
    throw new BillingValidationError("Checkout payload must be an object");
  }
  const input = raw as Record<string, unknown>;
  const planId = assertUuid(input.planId, "planId");

  const billingInterval =
    input.billingInterval === "YEARLY" ? "YEARLY" : input.billingInterval === "MONTHLY" ? "MONTHLY" : null;
  if (!billingInterval) {
    throw new BillingValidationError("billingInterval must be MONTHLY or YEARLY", {
      field: "billingInterval",
    });
  }

  const provider =
    input.provider === "DEMO" ? "DEMO" : input.provider === "RAZORPAY" ? "RAZORPAY" : null;
  if (!provider) {
    throw new BillingValidationError("provider must be RAZORPAY or DEMO", {
      field: "provider",
    });
  }

  let demoScenario: "SUCCESS" | "FAIL" | "CANCEL" | undefined;
  if (input.demoScenario !== undefined && input.demoScenario !== null) {
    if (
      input.demoScenario !== "SUCCESS" &&
      input.demoScenario !== "FAIL" &&
      input.demoScenario !== "CANCEL"
    ) {
      throw new BillingValidationError(
        "demoScenario must be SUCCESS, FAIL, or CANCEL",
        { field: "demoScenario" },
      );
    }
    if (provider !== "DEMO") {
      throw new BillingValidationError(
        "demoScenario is only supported when provider is DEMO",
        { field: "demoScenario" },
      );
    }
    demoScenario = input.demoScenario;
  }

  const storeId =
    input.storeId !== undefined && input.storeId !== null && input.storeId !== ""
      ? assertUuid(input.storeId, "storeId")
      : null;

  const idempotencyKey =
    typeof input.idempotencyKey === "string" && input.idempotencyKey.trim().length >= 6
      ? input.idempotencyKey.trim()
      : "";
  if (!idempotencyKey) {
    throw new BillingValidationError("idempotencyKey is required (min 6 characters)", {
      field: "idempotencyKey",
    });
  }

  return {
    organizationId: assertUuid(organizationId, "organizationId"),
    planId,
    billingInterval,
    storeId,
    provider,
    demoScenario,
    idempotencyKey,
    buyerEmail: typeof input.buyerEmail === "string" ? input.buyerEmail.trim() : null,
    buyerName: typeof input.buyerName === "string" ? input.buyerName.trim() : null,
  };
}

export function validateVerifyBillingCheckoutInput(
  raw: unknown,
  organizationId: string,
): VerifyBillingCheckoutInput {
  if (!raw || typeof raw !== "object") {
    throw new BillingValidationError("Verification payload must be an object");
  }
  const input = raw as Record<string, unknown>;
  return {
    organizationId: assertUuid(organizationId, "organizationId"),
    transactionId: assertUuid(input.transactionId, "transactionId"),
    providerOrderId:
      typeof input.providerOrderId === "string" ? input.providerOrderId.trim() : undefined,
    providerPaymentId:
      typeof input.providerPaymentId === "string" ? input.providerPaymentId.trim() : undefined,
    providerSignature:
      typeof input.providerSignature === "string" ? input.providerSignature.trim() : undefined,
  };
}
