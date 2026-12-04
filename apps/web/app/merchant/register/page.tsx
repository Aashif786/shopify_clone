"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Alert,
  Button,
  FormField,
  Input,
} from "@calcart/ui";
import { Check, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useAuth } from "../../../src/context/auth-context";
import { apiClient, ApiClientError } from "../../../src/lib/api-client";
import { ThemeModeToggle } from "../../../src/components/theme-mode-toggle";
import {
  MerchantAuthMobileBanner,
  MerchantAuthShowcase,
} from "../../../src/components/merchant/auth/MerchantAuthShowcase";

export default function MerchantRegisterPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasMinPasswordLength = password.length >= 8;
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password || isSubmitting) return;

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      await apiClient.post("/api/v1/auth/register", {
        name: name.trim(),
        email: email.trim(),
        password,
      });

      await refreshUser();
      router.push("/merchant/onboarding");
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message || "Failed to create account.");
      } else {
        setError(err instanceof Error ? err.message : "Failed to register. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-background">
      <MerchantAuthShowcase variant="register" />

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

        <div className="relative z-10 w-full max-w-[460px]">
          <MerchantAuthMobileBanner variant="register" />

          <div className="rounded-2xl border border-border/80 bg-card/90 p-6 sm:p-8 shadow-lg shadow-slate-900/[0.04] backdrop-blur-sm dark:bg-card/85 dark:shadow-black/25">
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 mb-3">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                <span>Merchant Onboarding</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground mb-1">
                Create your merchant account
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Set up your credentials to configure and manage your store.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {error && (
                <Alert variant="danger" title="Registration Error">
                  {error}
                </Alert>
              )}

              <FormField label="Full Name" htmlFor="merchant-name" required>
                <Input
                  id="merchant-name"
                  type="text"
                  name="name"
                  autoComplete="name"
                  placeholder="Your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={isSubmitting}
                  autoFocus
                  required
                  className="h-10 text-sm"
                />
              </FormField>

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
                  required
                  className="h-10 text-sm"
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="Password"
                  htmlFor="merchant-password"
                  required
                  helperText="At least 8 characters"
                >
                  <div className="relative">
                    <Input
                      id="merchant-password"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      autoComplete="new-password"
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
                </FormField>

                <FormField
                  label="Confirm Password"
                  htmlFor="merchant-confirm-password"
                  required
                >
                  <div className="relative">
                    <Input
                      id="merchant-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      name="confirmPassword"
                      autoComplete="new-password"
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={isSubmitting}
                      required
                      className="h-10 pr-10 text-sm font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </FormField>
              </div>

              {/* Live client-side validation hints */}
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-muted/35 px-3 py-2 text-[11px]">
                <span
                  className={`inline-flex items-center gap-1.5 font-medium transition-colors ${
                    hasMinPasswordLength
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-muted-foreground"
                  }`}
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  8+ characters
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 font-medium transition-colors ${
                    passwordsMatch
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-muted-foreground"
                  }`}
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Passwords match
                </span>
              </div>

              <Button
                type="submit"
                variant="primary"
                loading={isSubmitting}
                disabled={
                  isSubmitting ||
                  !name.trim() ||
                  !email.trim() ||
                  !password ||
                  password !== confirmPassword
                }
                className="w-full h-10 text-xs font-semibold mt-1 active:scale-[0.98] transition-transform"
              >
                Create Account
              </Button>
            </form>

            <p className="text-xs text-muted-foreground text-center mt-6 pt-5 border-t border-border/60">
              Already have an account?{" "}
              <Link
                href="/merchant/login"
                className="text-primary font-semibold hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
