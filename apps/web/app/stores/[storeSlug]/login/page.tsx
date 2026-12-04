"use client";

import Link from "next/link";
import React, { Suspense, use, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  FormField,
  Input,
  Spinner,
} from "@calcart/ui";
import { AuthShell } from "../../../../src/components/storefront/auth/auth-shell";
import { apiClient, ApiClientError } from "../../../../src/lib/api-client";

interface PageProps {
  params: Promise<{ storeSlug: string }>;
}

function getSafeRedirectUrl(url: string | null | undefined, fallback: string): string {
  if (!url) return fallback;
  if (url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/\\")) {
    return url;
  }
  return fallback;
}

function CustomerLoginForm({ storeSlug }: { storeSlug: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const defaultAccountUrl = `/stores/${storeSlug}/account`;
  const redirectUrl = getSafeRedirectUrl(searchParams?.get("redirect"), defaultAccountUrl);
  const isCheckoutRedirect = redirectUrl.includes("/checkout");
  const registerHref = isCheckoutRedirect
    ? `/stores/${encodeURIComponent(storeSlug)}/register?redirect=${encodeURIComponent(redirectUrl)}`
    : `/stores/${encodeURIComponent(storeSlug)}/register`;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password || isSubmitting) return;

    setError(null);
    setIsSubmitting(true);

    try {
      await apiClient.post(`/api/v1/storefront/${encodeURIComponent(storeSlug)}/auth/login`, {
        email: email.trim(),
        password,
      });

      if (typeof window !== "undefined") {
        window.location.href = redirectUrl;
      } else {
        router.push(redirectUrl);
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message || "Invalid email or password.");
      } else {
        setError("Failed to sign in. Please verify your credentials.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell storeSlug={storeSlug}>
          <Card>
            <CardHeader>
              <CardTitle>
                {isCheckoutRedirect ? "Sign in to complete checkout" : "Sign in to your customer account"}
              </CardTitle>
              <CardDescription>
                {isCheckoutRedirect
                  ? "Sign in with your account to proceed to delivery and payment. Your cart is preserved."
                  : "Track your orders, view receipts, and manage saved delivery addresses."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} noValidate>
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
                  {isCheckoutRedirect && (
                    <Alert variant="info" title="Checkout requires an account">
                      Please sign in or create an account to place your order. All items in your cart are saved.
                    </Alert>
                  )}
                  {error && (
                    <Alert variant="danger" title="Sign In Error">
                      {error}
                    </Alert>
                  )}

                  <FormField label="Email Address" htmlFor="customer-email" required>
                    <Input
                      id="customer-email"
                      type="email"
                      name="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isSubmitting}
                      autoFocus
                      required
                    />
                  </FormField>

                  <FormField
                    label="Password"
                    htmlFor="customer-password"
                    required
                  >
                    <div className="relative">
                      <Input
                        id="customer-password"
                        type={showPassword ? "text" : "password"}
                        name="password"
                        autoComplete="current-password"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={isSubmitting}
                        required
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "var(--space-1)" }}>
                      <Link
                        href={`/stores/${storeSlug}/forgot-password`}
                        style={{
                          fontSize: "var(--font-size-xs)",
                          color: "var(--color-primary)",
                          textDecoration: "none",
                        }}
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
                    style={{ width: "100%", marginTop: "var(--space-2)" }}
                  >
                    Sign In
                  </Button>
                </div>
              </form>
            </CardContent>
            <CardFooter
              style={{
                borderTop: "1px solid var(--color-border)",
                justifyContent: "center",
                padding: "var(--space-4)",
              }}
            >
              <span style={{ fontSize: "var(--font-size-sm)", color: "var(--color-text-secondary)" }}>
                Don&apos;t have an account?{" "}
                <Link
                  href={registerHref}
                  style={{
                    color: "var(--color-primary)",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  Create one
                </Link>
              </span>
            </CardFooter>
          </Card>
        </AuthShell>
  );
}

export default function CustomerLoginPage({ params }: PageProps) {
  const { storeSlug } = use(params);

  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", justifyContent: "center", padding: "var(--space-16) 0" }}>
          <Spinner size="lg" label="Loading..." />
        </div>
      }
    >
      <CustomerLoginForm storeSlug={storeSlug} />
    </Suspense>
  );
}
