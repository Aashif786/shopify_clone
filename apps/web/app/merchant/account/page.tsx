"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FormField,
  Input,
  Spinner,
} from "@calcart/ui";
import {
  ArrowLeftRight,
  ArrowRight,
  Building2,
  Check,
  Clock,
  Copy,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Save,
  ShieldCheck,
  Store,
  User,
} from "lucide-react";
import { MerchantShell } from "../../../src/components/merchant/MerchantShell";
import { useAuth } from "../../../src/context/auth-context";
import { useStore } from "../../../src/context/store-context";
import { apiClient, ApiClientError } from "../../../src/lib/api-client";
import {
  formatAccountTimestamp,
  formatSessionRemaining,
  formatShortUserId,
  getMerchantAvatarToneClass,
  getMerchantIdentityTone,
  getMerchantInitials,
  type MerchantProfileOverviewResponse,
} from "../../../src/lib/merchant-profile-helpers";
import { buildStorefrontDisplayPath } from "../../../src/lib/storefront-urls";

export default function MerchantAccountPage() {
  const router = useRouter();
  const { user, refreshUser, logout } = useAuth();
  const { activeStore, stores, selectStore } = useStore();

  const [overview, setOverview] =
    useState<MerchantProfileOverviewResponse | null>(null);
  const [isOverviewLoading, setIsOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<"email" | "id" | null>(null);

  // Profile Form state
  const [name, setName] = useState(user?.name || "");
  const lastUserIdRef = React.useRef<string | undefined>(user?.id);
  const isTouchedRef = React.useRef(false);

  React.useEffect(() => {
    if (user?.name) {
      if (!isTouchedRef.current || lastUserIdRef.current !== user.id) {
        setName(user.name);
        lastUserIdRef.current = user.id;
        isTouchedRef.current = false;
      }
    }
  }, [user?.id, user?.name]);

  const loadOverview = useCallback(async () => {
    setOverviewError(null);
    try {
      const result = await apiClient.get<MerchantProfileOverviewResponse>(
        "/api/v1/merchant/profile",
      );
      setOverview(result);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setOverviewError(err.message);
      } else {
        setOverviewError("Failed to load merchant profile memberships.");
      }
    } finally {
      setIsOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Password Form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const handleCopy = async (field: "email" | "id", value?: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const handleSwitchAccount = async () => {
    await logout();
    router.push("/merchant/login");
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isUpdatingProfile) return;

    setProfileError(null);
    setProfileSuccess(false);
    setIsUpdatingProfile(true);

    try {
      await apiClient.patch("/api/v1/auth/me", { name: name.trim() });
      await Promise.all([refreshUser(), loadOverview()]);
      setProfileSuccess(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setProfileError(err.message || "Failed to update profile name.");
      } else {
        setProfileError("An unexpected error occurred.");
      }
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || isChangingPassword) return;

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setPasswordError(null);
    setPasswordSuccess(false);
    setIsChangingPassword(true);

    try {
      await apiClient.post("/api/v1/auth/change-password", {
        currentPassword,
        newPassword,
      });

      setPasswordSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setPasswordError(
          err.message ||
            "Failed to change password. Please verify current password.",
        );
      } else {
        setPasswordError(
          "An unexpected error occurred while updating password.",
        );
      }
    } finally {
      setIsChangingPassword(false);
    }
  };

  const effectiveUser = overview?.user ?? user;
  const initials = getMerchantInitials(effectiveUser?.name, effectiveUser?.email);
  const avatarToneClass = getMerchantAvatarToneClass(
    getMerchantIdentityTone(effectiveUser?.email ?? effectiveUser?.name),
  );
  const storeRows = overview?.stores ?? [];
  const orgRows = overview?.organizations ?? [];

  return (
    <MerchantShell
      activePath="/merchant/account"
      currentStore={activeStore}
      stores={stores}
      onSelectStore={selectStore}
      userName={effectiveUser?.name || "Merchant"}
      userEmail={effectiveUser?.email}
      userRole={activeStore?.role}
      onLogout={logout}
      title="My Profile"
    >
      <div className="space-y-6 w-full max-w-[1280px]">
        {/* Logged-in Merchant Identity Banner */}
        <Card className="border-border/80 bg-card shadow-xs">
          <CardHeader className="border-b border-border/60 pb-5">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`h-12 w-12 rounded-full border text-base font-bold flex items-center justify-center shrink-0 ${avatarToneClass}`}
                >
                  {initials}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CardTitle className="text-lg font-semibold tracking-tight text-foreground truncate">
                      {effectiveUser?.name || "Merchant Account"}
                    </CardTitle>
                    <Badge
                      variant="success"
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {effectiveUser?.status || "ACTIVE"}
                    </Badge>
                    {overview?.user.isPlatformAdmin && (
                      <Badge variant="info" className="text-[11px] font-mono">
                        Platform Admin
                      </Badge>
                    )}
                  </div>
                  <CardDescription className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-foreground/90">
                      {effectiveUser?.email || "—"}
                    </span>
                    {effectiveUser?.email && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy("email", effectiveUser.email)
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline cursor-pointer"
                      >
                        {copiedField === "email" ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy Email</span>
                          </>
                        )}
                      </button>
                    )}
                  </CardDescription>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleSwitchAccount()}
                  className="h-8 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>Switch Merchant Account</span>
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => void logout()}
                  className="h-8 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="rounded-lg border border-border/70 bg-muted/25 p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Mail className="h-3.5 w-3.5" />
                  Signed-In Email
                </div>
                <div className="text-xs font-mono font-semibold text-foreground truncate">
                  {effectiveUser?.email || "—"}
                </div>
              </div>

              <div className="rounded-lg border border-border/70 bg-muted/25 p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Account ID &amp; Joined
                </div>
                <div className="text-xs font-mono font-semibold text-foreground truncate">
                  {formatShortUserId(effectiveUser?.id)}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {overview
                    ? `Joined ${formatAccountTimestamp(overview.user.createdAt)}`
                    : "Active account"}
                </div>
              </div>

              <div className="rounded-lg border border-border/70 bg-muted/25 p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Store className="h-3.5 w-3.5" />
                  Active Workspace
                </div>
                <div className="text-xs font-semibold text-foreground truncate">
                  {activeStore
                    ? activeStore.name
                    : `${stores.length} authorized store(s)`}
                </div>
                {activeStore && (
                  <div className="text-[11px] font-mono text-primary uppercase">
                    {activeStore.role ?? "staff"} access
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-border/70 bg-muted/25 p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  Current Session
                </div>
                <div className="text-xs font-mono font-semibold text-foreground">
                  {overview
                    ? formatSessionRemaining(overview.session.expiresAt)
                    : "Verified Session"}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Organization & Authorized Stores Access Matrix */}
        <Card className="border-border/80 bg-card shadow-xs">
          <CardHeader className="border-b border-border/60 pb-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold text-foreground">
                    Organizations &amp; Authorized Stores
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground mt-0.5">
                    Every organization and storefront linked to{" "}
                    <span className="font-mono">
                      {effectiveUser?.email || "this account"}
                    </span>
                  </CardDescription>
                </div>
              </div>
              <Badge variant="neutral" className="font-mono text-[11px]">
                {orgRows.length} orgs ·{" "}
                {overview ? storeRows.length : stores.length} stores
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="pt-5 space-y-4">
            {overviewError && (
              <Alert variant="warning" title="Membership Details Unavailable">
                {overviewError}
              </Alert>
            )}

            {isOverviewLoading ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Spinner size="sm" />
                <span>Loading organization and store memberships...</span>
              </div>
            ) : (
              <>
                {orgRows.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground m-0">
                      Organization Memberships
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {orgRows.map((org) => (
                        <div
                          key={org.id}
                          className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2 flex items-center gap-2.5 text-xs"
                        >
                          <Building2 className="h-3.5 w-3.5 text-primary shrink-0" />
                          <span className="font-semibold text-foreground">
                            {org.name}
                          </span>
                          <Badge variant="info" size="sm" className="font-mono">
                            {org.role.toUpperCase()}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground m-0">
                    Store Roles &amp; Workspace Switcher
                  </h3>
                  {storeRows.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border/70 p-5 text-center space-y-2">
                      <p className="text-xs text-muted-foreground m-0">
                        This merchant account does not belong to any stores yet.
                      </p>
                      <Link
                        href="/merchant/stores/new"
                        className="btn btn-primary btn-sm h-8 text-xs inline-flex items-center gap-1.5"
                      >
                        Create First Store
                      </Link>
                    </div>
                  ) : (
                    <div className="divide-y divide-border/50 rounded-lg border border-border/70">
                      {storeRows.map((s) => {
                        const isSelected = activeStore?.id === s.id;
                        return (
                          <div
                            key={s.id}
                            className={`p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                              isSelected ? "bg-primary/[0.04]" : ""
                            }`}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-semibold text-foreground">
                                  {s.name}
                                </span>
                                <Badge
                                  variant={
                                    s.role === "owner"
                                      ? "success"
                                      : s.role === "admin"
                                        ? "info"
                                        : "neutral"
                                  }
                                  size="sm"
                                  className="font-mono"
                                >
                                  {s.role.toUpperCase()}
                                </Badge>
                                <Badge
                                  variant={
                                    s.status === "ACTIVE"
                                      ? "success"
                                      : s.status === "DRAFT"
                                        ? "neutral"
                                        : "warning"
                                  }
                                  size="sm"
                                >
                                  {s.status}
                                </Badge>
                                {isSelected && (
                                  <Badge variant="info" size="sm">
                                    Active Workspace
                                  </Badge>
                                )}
                              </div>
                              <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                                <span className="font-mono">
                                  {buildStorefrontDisplayPath(s.slug)}
                                </span>
                                <span>·</span>
                                <span>{s.organizationName}</span>
                                <span>·</span>
                                <span className="font-mono">{s.currency}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <Button
                                size="sm"
                                variant={isSelected ? "primary" : "outline"}
                                onClick={() => {
                                  selectStore(s.id);
                                  router.push("/merchant");
                                }}
                                className="h-8 text-xs font-medium inline-flex items-center gap-1"
                              >
                                <span>
                                  {isSelected
                                    ? "Open Dashboard"
                                    : "Switch & Open"}
                                </span>
                                <ArrowRight className="h-3 w-3" />
                              </Button>
                              {s.role === "owner" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    selectStore(s.id);
                                    router.push(
                                      `/merchant/stores?storeId=${encodeURIComponent(s.id)}`,
                                    );
                                  }}
                                  className="h-8 text-xs font-medium"
                                >
                                  Store Manager
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Two-column Profile & Password Edit Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Profile Details Form */}
          <Card className="border-border/80 bg-card shadow-xs">
            <CardHeader className="border-b border-border/60 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                  <User className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold text-foreground">
                    Profile Details
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground mt-0.5">
                    Update your primary display name shown in the sidebar and header
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-5">
              <form
                onSubmit={handleUpdateProfile}
                noValidate
                className="space-y-4"
              >
                {profileSuccess && (
                  <Alert variant="success" title="Profile Saved">
                    Your display name has been updated across your console.
                  </Alert>
                )}
                {profileError && (
                  <Alert variant="danger" title="Error">
                    {profileError}
                  </Alert>
                )}

                <FormField label="Full Name" htmlFor="profile-name" required>
                  <Input
                    id="profile-name"
                    value={name}
                    onChange={(e) => {
                      isTouchedRef.current = true;
                      setName(e.target.value);
                    }}
                    disabled={isUpdatingProfile}
                    required
                    placeholder="Your full name"
                    className="h-9 text-sm"
                  />
                </FormField>

                <FormField
                  label="Login Email"
                  htmlFor="profile-email-readonly"
                  helperText="Email uniquely identifies your merchant login session."
                >
                  <Input
                    id="profile-email-readonly"
                    value={effectiveUser?.email || ""}
                    readOnly
                    disabled
                    className="h-9 text-sm font-mono opacity-80"
                  />
                </FormField>

                <div className="flex justify-end pt-1">
                  <Button
                    type="submit"
                    variant="primary"
                    loading={isUpdatingProfile}
                    disabled={isUpdatingProfile || !name.trim()}
                    className="h-8 text-xs font-medium"
                  >
                    <Save className="h-3.5 w-3.5 mr-1.5" />
                    Save Changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Change Password Form */}
          <Card className="border-border/80 bg-card shadow-xs">
            <CardHeader className="border-b border-border/60 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                  <KeyRound className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold text-foreground">
                    Security &amp; Password
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground mt-0.5">
                    Updating your password automatically revokes other active sessions
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-5">
              <form
                onSubmit={handleChangePassword}
                noValidate
                className="space-y-4"
              >
                {passwordSuccess && (
                  <Alert variant="success" title="Password Updated">
                    Your password has been changed and other device sessions were terminated.
                  </Alert>
                )}
                {passwordError && (
                  <Alert variant="danger" title="Security Error">
                    {passwordError}
                  </Alert>
                )}

                <FormField
                  label="Current Password"
                  htmlFor="current-password"
                  required
                >
                  <Input
                    id="current-password"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    disabled={isChangingPassword}
                    required
                    placeholder="••••••••"
                    className="h-9 text-sm font-mono"
                  />
                </FormField>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    label="New Password"
                    htmlFor="new-password"
                    required
                    helperText="Minimum 8 characters."
                  >
                    <Input
                      id="new-password"
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      disabled={isChangingPassword}
                      required
                      placeholder="••••••••"
                      className="h-9 text-sm font-mono"
                    />
                  </FormField>

                  <FormField
                    label="Confirm New Password"
                    htmlFor="confirm-new-password"
                    required
                  >
                    <Input
                      id="confirm-new-password"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={isChangingPassword}
                      required
                      placeholder="••••••••"
                      className="h-9 text-sm font-mono"
                    />
                  </FormField>
                </div>

                <div className="flex justify-end pt-1">
                  <Button
                    type="submit"
                    variant="primary"
                    loading={isChangingPassword}
                    disabled={
                      isChangingPassword ||
                      !currentPassword ||
                      !newPassword ||
                      newPassword !== confirmPassword
                    }
                    className="h-8 text-xs font-medium"
                  >
                    <Lock className="h-3.5 w-3.5 mr-1.5" />
                    Update Password
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </MerchantShell>
  );
}
