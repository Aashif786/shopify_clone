export interface AppConfig {
  env: string;
  port: number;
  appUrl: string;
  platformDomain: string;
}

export interface DatabaseConfig {
  url: string;
}

export interface AuthConfig {
  secret: string;
}

export interface PaymentRecoveryConfig {
  enabled: boolean;
  pollIntervalMs: number;
  batchSize: number;
  leaseTimeoutMs: number;
}

export interface WorkerConfig {
  jobPollInterval: number;
  jobConcurrency: number;
  paymentRecovery: PaymentRecoveryConfig;
}

export interface EmailConfig {
  apiKey?: string;
  fromEmail: string;
  replyToEmail?: string;
  appUrl: string;
}

export interface PlatformBillingConfig {
  demoPaymentEnabled: boolean;
  razorpayKeyId?: string;
  razorpayKeySecret?: string;
  razorpayWebhookSecret?: string;
}

export function getPlatformBillingConfig(
  env: NodeJS.ProcessEnv = process.env
): PlatformBillingConfig {
  const isProtected =
    env.NODE_ENV === "production" ||
    env.APP_ENV === "production" ||
    env.APP_ENV === "staging";
  return {
    demoPaymentEnabled: !isProtected && env.DEMO_PAYMENT_ENABLED === "true",
    razorpayKeyId:
      env.PLATFORM_RAZORPAY_KEY_ID?.trim() ||
      env.RAZORPAY_KEY_ID?.trim() ||
      undefined,
    razorpayKeySecret:
      env.PLATFORM_RAZORPAY_KEY_SECRET?.trim() ||
      env.RAZORPAY_KEY_SECRET?.trim() ||
      undefined,
    razorpayWebhookSecret:
      env.PLATFORM_RAZORPAY_WEBHOOK_SECRET?.trim() ||
      env.RAZORPAY_WEBHOOK_SECRET?.trim() ||
      undefined,
  };
}

export interface ServerConfig {
  app: AppConfig;
  database: DatabaseConfig;
  auth: AuthConfig;
  email: EmailConfig;
  worker?: WorkerConfig;
}

export interface PublicConfig {
  appUrl: string;
  platformDomain: string;
}

export function parsePositiveInt(value: string | undefined | null, fallback: number): number {
  if (!value || typeof value !== "string" || value.trim() === "") {
    return fallback;
  }
  const parsed = parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

export function getDatabaseConfig(
  env: NodeJS.ProcessEnv = process.env
): DatabaseConfig {
  const url = env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("Missing required server configuration: DATABASE_URL");
  }

  return { url };
}

export function getServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const missing: string[] = [];

  const databaseUrl = env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    missing.push("DATABASE_URL");
  }

  const authSecret = env.AUTH_SECRET?.trim();
  if (!authSecret) {
    missing.push("AUTH_SECRET");
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required server configuration: ${missing.join(", ")}`
    );
  }

  const isStaging = env.APP_ENV === "staging";
  const isProduction =
    env.APP_ENV === "production" ||
    (env.NODE_ENV === "production" && !isStaging && env.APP_ENV !== "demo");

  if (isProduction || isStaging) {
    if (databaseUrl!.includes("placeholder") || databaseUrl!.includes("<")) {
      throw new Error(`Cannot use placeholder DATABASE_URL in ${isProduction ? "production" : "staging"}.`);
    }
    if (authSecret!.length < 32) {
      throw new Error(`AUTH_SECRET must be at least 32 characters in ${isProduction ? "production" : "staging"}.`);
    }
    if (
      authSecret === "development_auth_secret_must_be_at_least_32_characters_long" ||
      authSecret!.toLowerCase().includes("placeholder")
    ) {
      throw new Error(`Cannot use placeholder AUTH_SECRET in ${isProduction ? "production" : "staging"}.`);
    }
  }

  if (isProduction) {
    const appUrl = env.APP_URL?.trim();
    if (!appUrl || !appUrl.startsWith("https://")) {
      throw new Error("Missing or invalid production APP_URL. Production APP_URL must be an HTTPS URL.");
    }
  } else if (isStaging) {
    const appUrl = env.APP_URL?.trim();
    if (!appUrl) {
      throw new Error("Missing required staging APP_URL.");
    }
    if (!appUrl.startsWith("https://") && !appUrl.startsWith("http://")) {
      throw new Error("Staging APP_URL must be a valid HTTP or HTTPS URL.");
    }
  }

  const platformDomain =
    env.PLATFORM_DOMAIN?.trim() ||
    env.NEXT_PUBLIC_PLATFORM_DOMAIN?.trim() ||
    "calcart.com";

  return {
    app: {
      env: env.APP_ENV ?? env.NODE_ENV ?? "development",
      port: parsePositiveInt(env.PORT, 3000),
      appUrl: env.APP_URL ?? "http://localhost:3000",
      platformDomain,
    },
    database: {
      url: databaseUrl!,
    },
    auth: {
      secret: authSecret!,
    },
    email: {
      apiKey: env.RESEND_API_KEY?.trim() || undefined,
      fromEmail: env.RESEND_FROM_EMAIL?.trim() || "CALCart <onboarding@resend.dev>",
      replyToEmail: env.RESEND_REPLY_TO_EMAIL?.trim() || undefined,
      appUrl: env.APP_URL?.trim() || "http://localhost:3000",
    },
    worker: {
      jobPollInterval: parsePositiveInt(env.JOB_POLL_INTERVAL, 5000),
      jobConcurrency: parsePositiveInt(env.JOB_CONCURRENCY, 4),
      paymentRecovery: {
        enabled: env.PAYMENT_RECOVERY_ENABLED !== "false",
        pollIntervalMs: parsePositiveInt(env.PAYMENT_RECOVERY_POLL_INTERVAL ?? env.JOB_POLL_INTERVAL, 10000),
        batchSize: Math.max(1, Math.min(parsePositiveInt(env.PAYMENT_RECOVERY_BATCH_SIZE, 50), 500)),
        leaseTimeoutMs: Math.max(5000, parsePositiveInt(env.PAYMENT_WEBHOOK_LEASE_TIMEOUT, 60000)),
      },
    },
  };
}

export function getPublicConfig(): PublicConfig {
  return {
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    platformDomain:
      process.env.NEXT_PUBLIC_PLATFORM_DOMAIN ??
      process.env.PLATFORM_DOMAIN ??
      "calcart.com",
  };
}
