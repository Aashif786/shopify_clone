"use client";

import React, { useState } from "react";
import type { LandingPageTheme, PageElement } from "@calcart/stores/landing-page";
import { resolveAppBrowserHref } from "@/lib/storefront-urls";
import { resolveLandingButtonPresentation } from "../button-styles";
import { pickResponsive, usePreviewDevice } from "../responsive";
import { AlertCircle, CheckCircle2, Loader2, Mail, Send } from "lucide-react";

interface NewsletterFormElementProps {
  element: PageElement;
  storeSlug: string;
  isPreview?: boolean;
  theme?: LandingPageTheme;
}

export function NewsletterFormElement({
  element,
  storeSlug,
  isPreview = false,
  theme,
}: NewsletterFormElementProps) {
  const previewDevice = usePreviewDevice();
  const btnPresentation = resolveLandingButtonPresentation({ theme });
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const content = (element.content || {}) as {
    heading?: string;
    description?: string;
    placeholder?: string;
    buttonText?: string;
    disclaimer?: string;
    showHeader?: boolean;
    align?: "left" | "center";
  };

  const showHeader = content.showHeader === true;
  const alignCenter = (content.align ?? "center") === "center";
  const heading = content.heading || "Early access & restock alerts";
  const description =
    content.description ||
    "Receive batch restock notifications and member-only bundle offers.";
  const placeholder = content.placeholder || "Enter your email address...";
  const buttonText = content.buttonText || "Subscribe";
  const disclaimer = content.disclaimer || "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    if (isPreview) {
      setSuccessMessage(
        "Newsletter preview: live submissions are saved on the published storefront.",
      );
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch(
        resolveAppBrowserHref(
          `/api/v1/storefront/${encodeURIComponent(storeSlug)}/newsletter`,
        ),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: cleanEmail,
            source: "STOREFRONT_LANDING",
          }),
        },
      );

      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message || "Failed to subscribe. Please try again.",
        );
      }

      setSuccessMessage(
        json?.data?.message || "Thank you for subscribing to our updates!",
      );
      setEmail("");
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Subscription failed. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const formDirection = pickResponsive(
    previewDevice,
    "flex-col",
    "flex-row",
    "flex-col sm:flex-row",
  );
  const buttonWidth = pickResponsive(
    previewDevice,
    "w-full",
    "w-auto",
    "w-full sm:w-auto",
  );

  return (
    <div
      className={`w-full space-y-4 ${
        alignCenter ? "max-w-lg mx-auto text-center" : "max-w-lg text-left"
      }`}
    >
      {showHeader && (
        <div className="space-y-2">
          <div
            className={`inline-flex p-2.5 bg-[var(--landing-primary)]/10 text-[var(--landing-primary)] ${
              alignCenter ? "mx-auto" : ""
            }`}
          >
            <Mail className="w-5 h-5" />
          </div>
          <h3
            data-heading="true"
            className="text-xl sm:text-2xl font-bold text-[var(--landing-text)] m-0"
          >
            {heading}
          </h3>
          {description && (
            <p className="text-xs sm:text-sm text-[var(--landing-muted)] m-0">
              {description}
            </p>
          )}
        </div>
      )}

      {successMessage ? (
        <div className="p-4 border border-emerald-500/30 bg-emerald-500/10 text-emerald-500 flex items-center justify-center gap-2.5 text-xs sm:text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className={`flex ${formDirection} items-center gap-2.5 w-full`}
          noValidate
        >
          <input
            type="email"
            required
            disabled={isSubmitting}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder={placeholder}
            aria-label="Email address"
            className="w-full flex-1 px-4 py-2.5 border border-[var(--landing-border,rgba(148,163,184,0.3))] bg-[var(--landing-background)] text-sm text-[var(--landing-text)] placeholder:text-[var(--landing-muted)] focus:outline-hidden focus:ring-2 focus:ring-[var(--landing-primary)] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            {...btnPresentation.dataAttributes}
            className={`${buttonWidth} px-5 py-2.5 font-semibold text-sm shrink-0 disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer ${btnPresentation.className}`}
          >
            <span>{buttonText}</span>
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </form>
      )}

      {errorMessage && (
        <div
          className={`flex items-center gap-1.5 text-xs text-rose-500 ${
            alignCenter ? "justify-center" : "justify-start"
          }`}
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {disclaimer && (
        <p className="text-[11px] text-[var(--landing-muted)] m-0">
          {disclaimer}
        </p>
      )}
    </div>
  );
}
