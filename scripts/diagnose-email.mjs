#!/usr/bin/env node
/**
 * =============================================================================
 *  CALCart Email Delivery & Diagnostic CLI
 * =============================================================================
 *  Usage on VPS:
 *    node scripts/diagnose-email.mjs
 *    node scripts/diagnose-email.mjs your-email@example.com
 * =============================================================================
 */

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

console.log("\n=================================================================");
console.log(" 📬 CALCart Email Diagnostic & Connectivity Audit");
console.log("=================================================================\n");

// ── 1. Load Environment Variables ────────────────────────────────────────────
const envFiles = [
  path.join(rootDir, ".env"),
  path.join(rootDir, "apps/web/.env.production"),
  path.join(rootDir, "apps/web/.env.local"),
];

let loadedAnyEnv = false;
for (const envFile of envFiles) {
  if (existsSync(envFile)) {
    try {
      if (typeof process.loadEnvFile === "function") {
        process.loadEnvFile(envFile);
        console.log(`✅ Loaded env file: ${path.relative(rootDir, envFile)}`);
        loadedAnyEnv = true;
      } else {
        // Fallback simple line parser for older Node
        const content = readFileSync(envFile, "utf-8");
        for (const line of content.split("\n")) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith("#")) continue;
          const eqIdx = trimmed.indexOf("=");
          if (eqIdx > 0) {
            const key = trimmed.slice(0, eqIdx).trim();
            const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, "");
            if (!process.env[key]) {
              process.env[key] = val;
            }
          }
        }
        console.log(`✅ Loaded env file (parsed): ${path.relative(rootDir, envFile)}`);
        loadedAnyEnv = true;
      }
    } catch (err) {
      console.warn(`⚠️  Failed to load ${envFile}:`, err.message);
    }
  }
}

if (!loadedAnyEnv) {
  console.log("ℹ️  No local .env files found; checking active process environment variables.");
}

// ── 2. Inspect Email Configuration ───────────────────────────────────────────
console.log("\n── 1. Configuration Check ───────────────────────────────────────");

const apiKey = process.env.RESEND_API_KEY?.trim();
const fromEmail = process.env.RESEND_FROM_EMAIL?.trim() || "Cal Cart <onboarding@resend.dev>";
const appUrl = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
const nodeEnv = process.env.NODE_ENV || "development";

console.log(`• NODE_ENV:          ${nodeEnv}`);
console.log(`• APP_URL:           ${appUrl}`);
console.log(`• RESEND_FROM_EMAIL: ${fromEmail}`);

let configIssues = 0;

if (!apiKey) {
  console.error("❌ RESEND_API_KEY: NOT SET! Live email delivery is disabled.");
  configIssues++;
} else if (!apiKey.startsWith("re_")) {
  console.error(`❌ RESEND_API_KEY: Invalid format (keys must start with 're_'). Value starts with: '${apiKey.slice(0, 5)}...'`);
  configIssues++;
} else if (apiKey.includes("placeholder") || apiKey.includes("<") || apiKey.includes("your_key")) {
  console.error("❌ RESEND_API_KEY: Appears to contain placeholder text.");
  configIssues++;
} else {
  console.log(`✅ RESEND_API_KEY:   Configured (${apiKey.slice(0, 6)}...${apiKey.slice(-4)})`);
}

// Check if fromEmail is using the restricted onboarding sandbox domain
const isSandboxSender = fromEmail.includes("onboarding@resend.dev");
if (isSandboxSender) {
  console.warn("\n⚠️  [SANDBOX WARNING] RESEND_FROM_EMAIL is 'onboarding@resend.dev'");
  console.warn("   Resend's security policy strictly limits 'onboarding@resend.dev' to sending ONLY");
  console.warn("   to the email address registered with your Resend account.");
  console.warn("   Emails sent to any customer, merchant, or external address will be REJECTED (HTTP 403).");
  console.warn("   👉 To send to any recipient, verify your domain at https://resend.com/domains");
  console.warn("      and set RESEND_FROM_EMAIL=\"Cal Cart <notifications@yourdomain.com>\".");
}

// Check APP_URL subpath
if (appUrl.includes("caldimproducts.com") && !appUrl.includes("/calcart")) {
  console.warn("\n⚠️  [SUBPATH WARNING] APP_URL is 'https://caldimproducts.com' without '/calcart'");
  console.warn("   Links generated in password reset, invitations, and order receipts will missing the '/calcart' prefix");
  console.warn("   and will return 404 from Nginx!");
  console.warn("   👉 Recommended: Set APP_URL=https://caldimproducts.com/calcart in .env");
}

// ── 3. Live Resend API Verification ──────────────────────────────────────────
console.log("\n── 2. Resend API Connectivity ───────────────────────────────────");

if (apiKey && apiKey.startsWith("re_")) {
  try {
    const domainsRes = await fetch("https://api.resend.com/domains", {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "User-Agent": "CalCart-Diagnostics/1.0",
      },
    });

    if (domainsRes.status === 401) {
      console.error("❌ Resend API authentication failed: 401 Unauthorized (invalid API key).");
    } else if (!domainsRes.ok) {
      const errText = await domainsRes.text();
      console.error(`❌ Resend API request failed (${domainsRes.status}): ${errText}`);
    } else {
      const domainsData = await domainsRes.json();
      const domainList = domainsData.data || [];
      console.log(`✅ Resend API connected successfully! Found ${domainList.length} domain(s) in account:`);

      let senderDomainMatches = false;
      const match = fromEmail.match(/@([a-zA-Z0-9.-]+)>?$/);
      const senderDomain = match ? match[1].toLowerCase() : "";

      for (const d of domainList) {
        const statusIcon = d.status === "verified" ? "✅" : "⚠️ ";
        console.log(`   ${statusIcon} Domain: ${d.name} | Status: ${d.status} | Region: ${d.region || "default"}`);
        if (senderDomain && (d.name.toLowerCase() === senderDomain || senderDomain.endsWith(`.${d.name.toLowerCase()}`))) {
          if (d.status === "verified") {
            senderDomainMatches = true;
          }
        }
      }

      if (senderDomain && !isSandboxSender) {
        if (senderDomainMatches) {
          console.log(`✅ Sender domain '${senderDomain}' matches a VERIFIED domain in Resend.`);
        } else {
          console.error(`❌ Sender domain '${senderDomain}' is NOT verified in this Resend account!`);
          console.error("   Resend will reject outgoing emails until DNS records (DKIM/SPF) are verified.");
        }
      }
    }
  } catch (netErr) {
    console.error("❌ Failed to reach Resend API (network/firewall issue?):", netErr.message);
  }
} else {
  console.log("⏭️  Skipping live API check (no valid RESEND_API_KEY).");
}

// ── 4. PM2 Process & Background Worker Status ────────────────────────────────
console.log("\n── 3. PM2 Process & Worker Check ────────────────────────────────");

try {
  const pm2ListRaw = execSync("pm2 jlist 2>/dev/null || echo '[]'").toString().trim();
  const pm2List = JSON.parse(pm2ListRaw || "[]");

  const webApp = pm2List.find((p) => p.name === "calcart-web");
  const workerApp = pm2List.find((p) => p.name === "calcart-worker");

  if (webApp) {
    console.log(`✅ PM2 [calcart-web]:    Status = ${webApp.pm2_env?.status} (uptime: ${Math.round((Date.now() - webApp.pm2_env?.pm_uptime) / 60000)} min, restarts: ${webApp.pm2_env?.restart_time})`);
  } else {
    console.warn("⚠️  PM2 [calcart-web]:    Not running under PM2!");
  }

  if (workerApp) {
    const isOnline = workerApp.pm2_env?.status === "online";
    const icon = isOnline ? "✅" : "❌";
    console.log(`${icon} PM2 [calcart-worker]: Status = ${workerApp.pm2_env?.status} (uptime: ${Math.round((Date.now() - workerApp.pm2_env?.pm_uptime) / 60000)} min, restarts: ${workerApp.pm2_env?.restart_time})`);
  } else {
    console.error("❌ PM2 [calcart-worker]: NOT RUNNING!");
    console.error("   🚨 CRITICAL: Background commerce emails (Order Confirmation, Fulfillment, Refunds, Low Stock)");
    console.error("   are dispatched by 'calcart-worker'. Without this process running, all commerce emails");
    console.error("   remain trapped in PostgreSQL table 'notification_outbox' forever!");
    console.error("   👉 Start the worker with: pm2 start ecosystem.config.cjs --only calcart-worker");
  }
} catch {
  console.log("ℹ️  PM2 CLI not available or check skipped.");
}

// ── 5. Database Notification Outbox Backlog Check ────────────────────────────
console.log("\n── 4. Database Notification Outbox ──────────────────────────────");

const dbUrl = process.env.DATABASE_URL?.trim();
if (dbUrl) {
  try {
    const { createDatabase } = await import(path.join(rootDir, "packages/db/dist/index.js"));
    const db = createDatabase({ url: dbUrl });

    const statsRes = await db.query(`
      SELECT
        COUNT(*) FILTER (WHERE status = 'PENDING') AS pending_count,
        COUNT(*) FILTER (WHERE status = 'PROCESSING') AS processing_count,
        COUNT(*) FILTER (WHERE status = 'SENT') AS sent_count,
        COUNT(*) FILTER (WHERE status = 'FAILED') AS failed_count
      FROM notification_outbox;
    `);

    const stats = statsRes.rows[0];
    const pending = parseInt(stats?.pending_count || "0", 10);
    const processing = parseInt(stats?.processing_count || "0", 10);
    const sent = parseInt(stats?.sent_count || "0", 10);
    const failed = parseInt(stats?.failed_count || "0", 10);

    console.log(`• Total Sent:       ${sent}`);
    console.log(`• Pending Backlog:  ${pending} ${pending > 0 ? "⚠️  (Worker may not be running)" : "✅"}`);
    console.log(`• Processing:       ${processing}`);
    console.log(`• Failed:           ${failed} ${failed > 0 ? "❌ (Check errors below)" : "✅"}`);

    if (failed > 0) {
      const failedRows = await db.query(`
        SELECT id, notification_type, recipient_email, last_error, error_category, retry_count, updated_at
        FROM notification_outbox
        WHERE status = 'FAILED'
        ORDER BY updated_at DESC
        LIMIT 5;
      `);
      console.log("\n   Last Failed Notifications:");
      for (const row of failedRows.rows) {
        console.log(`   - [${row.notification_type}] To: ${row.recipient_email}`);
        console.log(`     Error: ${row.last_error} (Category: ${row.error_category}, Retries: ${row.retry_count})`);
      }
    }

    await db.close();
  } catch (dbErr) {
    console.warn("⚠️  Could not query PostgreSQL notification_outbox:", dbErr.message);
  }
} else {
  console.log("ℹ️  DATABASE_URL not configured; skipping outbox inspection.");
}

// ── 6. Live Test Email Dispatch (Optional) ───────────────────────────────────
const testRecipient = process.argv[2]?.trim();

if (testRecipient && testRecipient.includes("@")) {
  console.log("\n── 5. Live Test Email Dispatch ──────────────────────────────────");
  console.log(`📨 Attempting live test email to: ${testRecipient}...`);

  try {
    const { EmailService } = await import(path.join(rootDir, "packages/email/dist/index.js"));
    const emailService = new EmailService();

    const result = await emailService.sendEmail({
      to: testRecipient,
      subject: "CALCart VPS Email Delivery Test",
      html: `
        <div style="font-family: sans-serif; padding: 24px; max-width: 600px; margin: 0 auto; border: 1px solid #e4e4e7; border-radius: 8px;">
          <h2 style="color: #18181b; margin-top: 0;">🎉 CALCart Email Test</h2>
          <p style="color: #3f3f46; font-size: 15px; line-height: 1.5;">
            This is a test notification confirming that transactional email delivery is functioning correctly on your CALCart VPS instance.
          </p>
          <hr style="border: none; border-top: 1px solid #e4e4e7; margin: 20px 0;" />
          <p style="font-size: 12px; color: #71717a;">
            Timestamp: ${new Date().toISOString()} | Sender: ${fromEmail}
          </p>
        </div>
      `,
      text: `CALCart Email Test\nThis confirms that email delivery is working on your VPS.\nTimestamp: ${new Date().toISOString()}`,
      templateName: "diagnostic_test",
    });

    if (result.success) {
      console.log(`✅ TEST EMAIL SENT SUCCESSFULLY! Message ID: ${result.messageId}`);
    } else {
      console.error(`❌ TEST EMAIL FAILED: ${result.error}`);
      console.error(`   Error Category: ${result.errorCategory || "UNKNOWN"}`);
      console.error(`   Is Transient:   ${result.isTransient}`);
    }
  } catch (sendErr) {
    console.error("❌ Exception during test email dispatch:", sendErr.message);
  }
} else {
  console.log("\n💡 Tip: To send a real test email through your provider, run:");
  console.log("   node scripts/diagnose-email.mjs your-email@example.com");
}

console.log("\n=================================================================\n");
