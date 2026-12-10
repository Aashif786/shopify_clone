export interface MerchantProfileOrganization {
  id: string;
  name: string;
  status: string;
  role: string;
}

export interface MerchantProfileStoreAccess {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  slug: string;
  status: "DRAFT" | "ACTIVE" | "SUSPENDED" | "ARCHIVED";
  currency: string;
  role: "owner" | "admin" | "staff";
}

export interface MerchantProfileOverviewResponse {
  user: {
    id: string;
    email: string;
    name: string;
    status: string;
    isPlatformAdmin: boolean;
    createdAt: string;
    updatedAt: string;
  };
  session: {
    expiresAt: string;
    createdAt: string;
  };
  organizations: MerchantProfileOrganization[];
  stores: MerchantProfileStoreAccess[];
}

export function getMerchantInitials(
  name?: string | null,
  email?: string | null,
): string {
  const trimmedName = name?.trim() ?? "";
  if (trimmedName.length > 0) {
    const parts = trimmedName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2 && parts[0] && parts[parts.length - 1]) {
      return `${parts[0].charAt(0)}${parts[parts.length - 1]!.charAt(0)}`.toUpperCase();
    }
    if (parts[0]) {
      return parts[0].slice(0, 2).toUpperCase();
    }
  }

  const trimmedEmail = email?.trim() ?? "";
  if (trimmedEmail.length > 0) {
    return trimmedEmail.slice(0, 2).toUpperCase();
  }

  return "MC";
}

export type MerchantIdentityTone = "teal" | "blue" | "amber" | "slate";

export function getMerchantIdentityTone(
  identifier?: string | null,
): MerchantIdentityTone {
  const input = (identifier ?? "").trim().toLowerCase();
  if (!input) return "teal";
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  const tones: MerchantIdentityTone[] = ["teal", "blue", "amber", "slate"];
  return tones[hash % tones.length] ?? "teal";
}

export function getMerchantAvatarToneClass(tone: MerchantIdentityTone): string {
  switch (tone) {
    case "blue":
      return "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30";
    case "amber":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
    case "slate":
      return "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/30";
    case "teal":
    default:
      return "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30";
  }
}

export function formatAccountTimestamp(isoDate?: string | null): string {
  if (!isoDate) return "—";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

export function formatSessionRemaining(expiresAtIso?: string | null): string {
  if (!expiresAtIso) return "Active session";
  const parsed = new Date(expiresAtIso);
  if (Number.isNaN(parsed.getTime())) return "Active session";
  const diffMs = parsed.getTime() - Date.now();
  if (diffMs <= 0) return "Expired";
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days >= 1) return `Expires in ${days}d`;
  const hours = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
  return `Expires in ${hours}h`;
}

export function formatShortUserId(id?: string | null): string {
  if (!id) return "—";
  if (id.length <= 12) return id;
  return `${id.slice(0, 8)}…${id.slice(-4)}`;
}
