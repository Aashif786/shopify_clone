"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Button,
  FormField,
  Input,
  Spinner,
} from "@calcart/ui";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useAuth } from "../../../src/context/auth-context";
import { apiClient, ApiClientError } from "../../../src/lib/api-client";
import { ThemeModeToggle } from "../../../src/components/theme-mode-toggle";
import {
  MerchantAuthMobileBanner,
  MerchantAuthShowcase,
} from "../../../src/components/merchant/auth/MerchantAuthShowcase";

function getSafeRedirectUrl(url: string | null | undefined, fallback = "/merchant"): string {
  if (!url) return fallback;
  if (url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/\\")) {
    return url;
  }
  return fallback;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = getSafeRedirectUrl(searchParams?.get("redirect"), "/merchant");

  const { refreshUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || isSubmitting) return;

    setError(null);
    setIsSubmitting(true);

    try {
      await apiClient.post("/api/v1/auth/login", {
        email: email.trim(),
        password,
      });

      await refreshUser();

      // Check if user has stores or needs onboarding
      let storesRes: { items?: Array<{ id: string }> } = { items: [{ id: "fallback" }] };
      try {
        storesRes = await apiClient.get<{ items: Array<{ id: string }> }>("/api/v1/stores");
      } catch {
        // Fallback to allowing navigation to destination
      }
      if (!storesRes.items || storesRes.items.length === 0) {
        router.push("/merchant/onboarding");
      } else {
        router.push(redirectUrl);
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message || "Invalid email or password.");
      } else {
        setError(err instanceof Error ? err.message : "Failed to sign in. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-background">
      <MerchantAuthShowcase variant="login" />

      {/* Right form panel */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-8 py-10 relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-40"
          style={{
            background:
              "radial-gradient(circle at 80% 18%, rgba(37, 99, 235, 0.08) 0%, transparent 45%), radial-gradient(circle at 20% 85%, rgba(16, 185, 129, 0.06) 0%, transparent 45%)",
          }}
          aria-hidden="true"
        />

        <div className="absolute top-4 right-4 z-20">
          <ThemeModeToggle />
        </div>

        <div className="relative z-10 w-full max-w-[440px]">
          <MerchantAuthMobileBanner variant="login" />

          <div className="rounded-2xl border border-border/80 bg-card/90 p-6 sm:p-8 shadow-lg shadow-slate-900/[0.04] backdrop-blur-sm dark:bg-card/85 dark:shadow-black/25">
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300 mb-3">
                <LockKeyhole className="h-3 w-3" aria-hidden="true" />
                <span>Merchant Console</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground mb-1">
                Sign in to your account
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Enter your credentials to access your stores, orders, and landing studio.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {error && (
                <Alert variant="danger" title="Authentication Error">
                  {error}
                </Alert>
              )}

              <FormField label="Email Address" htmlFor="merchant-email" required>
                <Input
                  id="merchant-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="name@business.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isSubmitting}
                  autoFocus
                  required
                  className="h-10 text-sm"
                />
              </FormField>

              <FormField label="Password" htmlFor="merchant-password" required>
                <div className="relative">
                  <Input
                    id="merchant-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isSubmitting}
                    required
                    className="h-10 pr-10 text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <div className="flex justify-end mt-1.5">
                  <Link
                    href="/merchant/forgot-password"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
              </FormField>

              <Button
                type="submit"
                variant="primary"
                loading={isSubmitting}
                disabled={isSubmitting || !email.trim() || !password}
                className="w-full h-10 text-xs font-semibold active:scale-[0.98] transition-transform"
              >
                Sign In
              </Button>
            </form>

            <p className="text-xs text-muted-foreground text-center mt-6 pt-5 border-t border-border/60">
              Don&apos;t have a merchant account?{" "}
              <Link href="/merchant/register" className="text-primary font-semibold hover:underline">
                Sign up
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MerchantLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-[100dvh]">
          <Spinner size="lg" label="Loading..." />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
