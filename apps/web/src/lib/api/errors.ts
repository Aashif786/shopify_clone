import { NextResponse } from "next/server";
import type { ApiErrorResponse } from "@calcart/types";
import type { ValidationError } from "@calcart/validation";
import {
  AccountDisabledError,
  AuthenticationError,
  InvalidCredentialsError,
  SessionExpiredError,
  SessionRevokedError,
  UserAlreadyExistsError,
} from "@calcart/auth";
import { ForbiddenError } from "@calcart/tenant";
import {
  DuplicateStoreSlugError,
  ImmutableFieldError,
  StoreDomainError,
} from "@calcart/stores";
import { ProductDomainError } from "@calcart/products";
import { InventoryDomainError } from "@calcart/inventory";
import { CustomerDomainError } from "@calcart/customers";
import { CartDomainError } from "@calcart/carts";
import { CheckoutDomainError } from "@calcart/checkout";
import { OrderDomainError } from "@calcart/orders";
import { PaymentDomainError } from "@calcart/payments";
import { ReturnDomainError } from "@calcart/returns";
import { ShippingDomainError } from "@calcart/shipping";
import { TaxDomainError } from "@calcart/tax";
import { GiftCardDomainError } from "@calcart/giftcards";
import { SubscriptionDomainError } from "@calcart/subscriptions";
import { apiError } from "./response";
import { mapRazorpayError } from "./payment-provider-errors";
import type { RequestTiming } from "./context";

export class ApiHttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly fields?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    options?: {
      details?: unknown;
      fields?: Record<string, string>;
    },
  ) {
    super(message);
    this.name = "ApiHttpError";
    this.status = status;
    this.code = code;
    this.details = options?.details;
    this.fields = options?.fields;
  }
}

export function isValidationErrorList(
  value: unknown,
): value is ValidationError[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    typeof value[0] === "object" &&
    value[0] !== null &&
    "field" in value[0] &&
    "message" in value[0]
  );
}

export function handleApiError(
  error: unknown,
  requestId?: string,
  timing?: RequestTiming,
): NextResponse<ApiErrorResponse> {
  const opts = { requestId, timing };

  // 1. Explicit ApiHttpError
  if (error instanceof ApiHttpError) {
    return apiError(error.code, error.message, error.status, {
      ...opts,
      details: error.details,
      fields: error.fields,
    });
  }

  // 2. Auth Foundation Errors
  if (error instanceof InvalidCredentialsError) {
    return apiError("INVALID_CREDENTIALS", "Invalid email or password", 401, {
      requestId,
    });
  }

  if (error instanceof AccountDisabledError) {
    return apiError(
      "ACCOUNT_DISABLED",
      "Account is inactive or disabled",
      403,
      { requestId },
    );
  }

  if (error instanceof SessionExpiredError) {
    return apiError(
      "AUTHENTICATION_REQUIRED",
      "Session has expired. Please log in again.",
      401,
      { requestId },
    );
  }

  if (error instanceof SessionRevokedError) {
    return apiError(
      "AUTHENTICATION_REQUIRED",
      "Session has been revoked. Please log in again.",
      401,
      { requestId },
    );
  }

  if (error instanceof UserAlreadyExistsError) {
    return apiError(
      "USER_ALREADY_EXISTS",
      "An account with this email already exists",
      409,
      { requestId },
    );
  }

  if (error instanceof AuthenticationError) {
    const isValidationType =
      error.code === "WEAK_PASSWORD" ||
      error.code === "INVALID_EMAIL" ||
      error.code === "INVALID_NAME";

    if (isValidationType) {
      return apiError("VALIDATION_ERROR", error.message, 400, {
        requestId,
        fields: {
          ...(error.code === "WEAK_PASSWORD"
            ? { password: error.message }
            : {}),
          ...(error.code === "INVALID_EMAIL" ? { email: error.message } : {}),
          ...(error.code === "INVALID_NAME" ? { name: error.message } : {}),
        },
      });
    }

    return apiError(
      error.code || "AUTHENTICATION_REQUIRED",
      error.message,
      401,
      { requestId },
    );
  }

  // 3. Tenant Foundation Errors
  if (error instanceof ForbiddenError) {
    return apiError(error.code || "FORBIDDEN", error.message, 403, {
      requestId,
    });
  }

  // 4. Store Domain Errors
  if (error instanceof StoreDomainError) {
    let fields: Record<string, string> | undefined;
    if (error instanceof DuplicateStoreSlugError) {
      fields = { slug: error.message };
    } else if (
      error instanceof ImmutableFieldError &&
      error.details &&
      typeof error.details === "object" &&
      "field" in error.details &&
      typeof (error.details as { field?: unknown }).field === "string"
    ) {
      const details = error.details as { field: string; reason?: string };
      fields = { [details.field]: details.reason || error.message };
    }

    return apiError(error.code, error.message, error.status, {
      requestId,
      details: error.details,
      ...(fields ? { fields } : {}),
    });
  }

  // 5. Product Domain Errors
  if (error instanceof ProductDomainError) {
    return apiError(error.code, error.message, error.status, {
      requestId,
      details: error.details,
    });
  }

  // 6. Inventory Domain Errors
  if (error instanceof InventoryDomainError) {
    return apiError(error.code, error.message, error.status, {
      requestId,
      details: error.details,
    });
  }

  // 7. Customer Domain Errors
  if (error instanceof CustomerDomainError) {
    return apiError(error.code, error.message, error.status, {
      requestId,
      details: error.details,
    });
  }

  // 8. Cart Domain Errors
  if (error instanceof CartDomainError) {
    return apiError(error.code, error.message, error.status, {
      requestId,
      details: error.details,
    });
  }

  // 9. Checkout Domain Errors
  if (error instanceof CheckoutDomainError) {
    return apiError(error.code, error.message, error.status, {
      requestId,
      details: error.details,
    });
  }

  // 10. Order Domain Errors
  if (error instanceof OrderDomainError) {
    return apiError(error.code, error.message, error.status, {
      requestId,
      details: error.details,
    });
  }

  // 10b. Return / RMA Domain Errors
  //
  // CrossStoreReturnAccessError is reported as 404 rather than 403 so a caller
  // cannot distinguish "exists in another store" from "does not exist",
  // matching the enumeration-safe handling of order and checkout ownership.
  if (error instanceof ReturnDomainError) {
    if (error.code === "RETURN_ACCESS_DENIED") {
      return apiError(
        "RETURN_REQUEST_NOT_FOUND",
        "Return request not found",
        404,
        { requestId },
      );
    }
    return apiError(error.code, error.message, error.status, {
      requestId,
      details: error.details,
    });
  }

  // 10d. Shipping Domain Errors
  if (error instanceof ShippingDomainError) {
    return apiError(error.code, error.message, error.status, {
      requestId,
      details: error.details,
    });
  }

  // 10e. Gift Card / Store Credit Domain Errors
  if (error instanceof GiftCardDomainError) {
    return apiError(error.code, error.message, error.statusCode, {
      requestId,
    });
  }

  // 10f. Subscription & Entitlement Domain Errors
  if (error instanceof SubscriptionDomainError) {
    return apiError(error.code, error.message, error.statusCode, {
      requestId,
      details: error.details,
    });
  }

  // 10c. Tax / GST Domain Errors
  if (error instanceof TaxDomainError) {
    return apiError(error.code, error.message, error.status, {
      requestId,
      details: error.details,
    });
  }

  // 11. Payment Domain Errors
  if (error instanceof PaymentDomainError) {
    return apiError(
      error.code === "PAYMENT_VALIDATION_ERROR" ? "VALIDATION_ERROR" : error.code,
      error.message,
      error.status,
      {
        requestId,
        details: error.details,
      },
    );
  }

  // 11b. Payment gateway (Razorpay) failures: report the real, safe reason instead of a generic 500
  const providerError = mapRazorpayError(error);
  if (providerError) {
    console.error(
      `[PAYMENT_PROVIDER_ERROR] requestId=${requestId ?? "none"} code=${providerError.code} cause=${error instanceof Error ? error.name : "unknown"}`,
    );
    return apiError(providerError.code, providerError.message, providerError.status, { requestId });
  }

  // 4. Validation errors list
  if (isValidationErrorList(error)) {
    const fields: Record<string, string> = {};
    for (const err of error) {
      fields[err.field] = err.message;
    }
    return apiError("VALIDATION_ERROR", "Validation failed", 400, {
      requestId,
      fields,
      details: { errors: error },
    });
  }

  // 5. Malformed JSON Body
  if (error instanceof SyntaxError && "message" in error) {
    return apiError("VALIDATION_ERROR", "Malformed JSON request body", 400, {
      requestId,
    });
  }

  // 6. Unexpected internal errors - do not leak stack traces or internal details
  console.error(
    `[API_INTERNAL_ERROR] requestId=${requestId ?? "none"}:`,
    error instanceof Error ? (error.stack ?? error.message) : error,
  );

  return apiError("INTERNAL_ERROR", "An unexpected error occurred.", 500, {
    requestId,
    timing,
  });
}
