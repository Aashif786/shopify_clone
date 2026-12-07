import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { getServerConfig } from "@calcart/config";

// Auto-load .env files in standalone worker execution if DATABASE_URL is not set
if (!process.env.DATABASE_URL && typeof process.loadEnvFile === "function") {
  const envCandidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "../../.env"),
    path.resolve(process.cwd(), "../web/.env.production"),
    path.resolve(process.cwd(), "../web/.env.local"),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../.env"),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../apps/web/.env.production"),
  ];
  for (const candidate of envCandidates) {
    if (existsSync(candidate)) {
      try {
        process.loadEnvFile(candidate);
        if (process.env.DATABASE_URL) {
          break;
        }
      } catch {
        // Ignore read errors
      }
    }
  }
}

import { createDatabase, initializeOutboundWebhookListener, type Database } from "@calcart/db";
import {
  RazorpayClient,
  RazorpayPaymentProvider,
} from "@calcart/payments";
import { PaymentRecoveryJob } from "./jobs/payments/payment-recovery-job.js";
import { WebhookRecoveryJob } from "./jobs/payments/webhook-recovery-job.js";
import { OrderCancellationRecoveryJob } from "./jobs/orders/order-cancellation-recovery-job.js";
import { InventoryExpirationRecoveryJob } from "./jobs/inventory/inventory-expiration-recovery-job.js";
import { NotificationDispatchJob } from "./jobs/notifications/notification-dispatch-job.js";
export type {
  CartCleanupJobOptions,
  CartCleanupJobResult,
} from "./jobs/carts/cart-cleanup-job.js";
import { CartCleanupJob } from "./jobs/carts/cart-cleanup-job.js";
import { WebhookDispatchJob } from "./jobs/webhooks/webhook-dispatch-job.js";
import { SubscriptionLifecycleJob } from "./jobs/subscriptions/subscription-lifecycle-job.js";
export type {
  WebhookDispatchJobOptions,
  WebhookDispatchJobResult,
} from "./jobs/webhooks/webhook-dispatch-job.js";
export type { SubscriptionLifecycleJobResult } from "./jobs/subscriptions/subscription-lifecycle-job.js";
import { PaymentRecoveryScheduler } from "./schedulers/payment-recovery-scheduler.js";

export {
  PaymentRecoveryJob,
  WebhookRecoveryJob,
  OrderCancellationRecoveryJob,
  InventoryExpirationRecoveryJob,
  NotificationDispatchJob,
  CartCleanupJob,
  WebhookDispatchJob,
  SubscriptionLifecycleJob,
  PaymentRecoveryScheduler,
};
export type {
  InventoryExpirationRecoveryJobOptions,
  InventoryExpirationRecoveryJobResult,
} from "./jobs/inventory/inventory-expiration-recovery-job.js";
export type {
  NotificationDispatchJobOptions,
  NotificationDispatchJobResult,
} from "./jobs/notifications/notification-dispatch-job.js";
export type { SchedulerRunResult } from "./schedulers/payment-recovery-scheduler.js";

export interface WorkerInstance {
  database: Database;
  scheduler: PaymentRecoveryScheduler;
  stop: () => Promise<void>;
}

let activeWorkerInstance: WorkerInstance | null = null;

export async function startWorker(options?: {
  database?: Database;
}): Promise<WorkerInstance> {
  const config = getServerConfig();
  const database = options?.database ?? createDatabase(config.database);

  const health = await database.healthCheck();
  if (!health.ok) {
    if (!options?.database) {
      await database.close();
    }
    throw new Error("Database is unavailable");
  }

  // Ensure outbound webhook bridge is listening to domain events
  initializeOutboundWebhookListener(database);

  // Optional Razorpay provider initialization if credentials exist
  let provider: RazorpayPaymentProvider | undefined;
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (keyId && keySecret) {
    const client = new RazorpayClient({ keyId, keySecret });
    provider = new RazorpayPaymentProvider({ keyId, keySecret, client });
  }

  const recoveryConfig = config.worker?.paymentRecovery ?? {
    enabled: true,
    pollIntervalMs: 10_000,
    batchSize: 50,
    leaseTimeoutMs: 60_000,
  };

  const paymentJob = new PaymentRecoveryJob(undefined, provider);
  const webhookJob = new WebhookRecoveryJob();
  const orderCancellationJob = new OrderCancellationRecoveryJob(undefined, provider);
  const inventoryJob = new InventoryExpirationRecoveryJob();
  const notificationJob = new NotificationDispatchJob();
  const cartCleanupJob = new CartCleanupJob();
  const webhookDispatchJob = new WebhookDispatchJob();
  const subscriptionLifecycleJob = new SubscriptionLifecycleJob();

  const scheduler = new PaymentRecoveryScheduler(
    database,
    recoveryConfig,
    paymentJob,
    webhookJob,
    orderCancellationJob,
    inventoryJob,
    notificationJob,
    cartCleanupJob,
    webhookDispatchJob,
    subscriptionLifecycleJob,
  );

  scheduler.start();

  const stop = async (): Promise<void> => {
    await scheduler.stop();
    if (!options?.database) {
      await database.close();
    }
    activeWorkerInstance = null;
  };

  const instance: WorkerInstance = {
    database,
    scheduler,
    stop,
  };

  activeWorkerInstance = instance;
  console.log(`Worker initialized in ${config.app.env} environment`);
  return instance;
}

export async function stopWorker(): Promise<void> {
  if (activeWorkerInstance) {
    await activeWorkerInstance.stop();
    activeWorkerInstance = null;
  }
}

// Process signal registration for standalone execution
const isMainModule = Boolean(
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href,
);

if (isMainModule && process.env.NODE_ENV !== "test") {
  const handleShutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down worker gracefully...`);
    try {
      await stopWorker();
      process.exit(0);
    } catch (err) {
      console.error("Error during worker shutdown:", err);
      process.exit(1);
    }
  };

  process.once("SIGINT", () => void handleShutdown("SIGINT"));
  process.once("SIGTERM", () => void handleShutdown("SIGTERM"));

  void startWorker().catch((err) => {
    process.stderr.write(`Worker failed to start: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
}
