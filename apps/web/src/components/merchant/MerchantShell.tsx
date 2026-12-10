"use client";

import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  Plus,
  Menu,
  Package,
  Search,
  ShoppingBag,
  User,
  X,
  LayoutDashboard,
  Boxes,
  Percent,
  Users,
  Store,
  ShieldCheck,
  Settings,
  BarChart3,
  LogOut,
  Star,
  Undo2,
  ReceiptText,
  Truck,
  Palette,
  Globe,
  Layers,
  Code,
  LayoutTemplate,
  CreditCard,
} from "lucide-react";
import { Badge } from "@calcart/ui";
import { hasRoleAtLeast } from "@calcart/tenant";
import { ThemeModeToggle } from "../theme-mode-toggle";
import { CalCartLogo } from "../brand/CalCartLogo";
import { useStore } from "../../context/store-context";
import { useAuth } from "../../context/auth-context";
import {
  buildStorefrontDisplayPath,
  buildStorefrontPath,
  resolveAppBrowserHref,
} from "../../lib/storefront-urls";
import {
  getMerchantAvatarToneClass,
  getMerchantIdentityTone,
  getMerchantInitials,
} from "../../lib/merchant-profile-helpers";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon?: string;
  badge?: string;
  minRole?: "owner" | "admin" | "staff";
  isPlaceholder?: boolean;
  category?: string;
}

export const MERCHANT_NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    label: "Overview",
    href: "/merchant",
    icon: "dashboard",
    category: "Commerce",
  },
  {
    id: "products",
    label: "Products",
    href: "/merchant/products",
    icon: "products",
    category: "Commerce",
  },
  {
    id: "collections",
    label: "Collections",
    href: "/merchant/collections",
    icon: "collections",
    category: "Commerce",
  },
  {
    id: "inventory",
    label: "Inventory",
    href: "/merchant/inventory",
    icon: "inventory",
    category: "Commerce",
  },
  {
    id: "discounts",
    label: "Discounts",
    href: "/merchant/discounts",
    icon: "discounts",
    category: "Commerce",
  },
  {
    id: "shipping",
    label: "Shipping",
    href: "/merchant/shipping",
    icon: "shipping",
    category: "Commerce",
  },
  {
    id: "tax",
    label: "Tax and GST",
    href: "/merchant/tax",
    icon: "tax",
    category: "Commerce",
  },
  {
    id: "orders",
    label: "Orders",
    href: "/merchant/orders",
    icon: "orders",
    category: "Sales & Customers",
  },
  {
    id: "returns",
    label: "Returns",
    href: "/merchant/returns",
    icon: "returns",
    category: "Sales & Customers",
  },
  {
    id: "customers",
    label: "Customers",
    href: "/merchant/customers",
    icon: "customers",
    category: "Sales & Customers",
  },
  {
    id: "analytics",
    label: "Analytics",
    href: "/merchant/analytics",
    icon: "analytics",
    category: "Sales & Customers",
  },
  {
    id: "reviews",
    label: "Reviews",
    href: "/merchant/reviews",
    icon: "reviews",
    category: "Sales & Customers",
  },
  {
    id: "stores",
    label: "Stores",
    href: "/merchant/stores",
    icon: "stores",
    minRole: "owner",
    category: "Store & Team",
  },
  {
    id: "theme",
    label: "Store Theme",
    href: "/merchant/theme",
    icon: "theme",
    minRole: "admin",
    category: "Store & Team",
  },
  {
    id: "landing-page",
    label: "Landing Page",
    href: "/merchant/landing-page",
    icon: "landing-page",
    minRole: "admin",
    category: "Store & Team",
  },
  {
    id: "domains",
    label: "Domains",
    href: "/merchant/domains",
    icon: "domains",
    minRole: "admin",
    category: "Store & Team",
  },
  {
    id: "team",
    label: "Team and Members",
    href: "/merchant/team",
    icon: "team",
    minRole: "admin",
    category: "Store & Team",
  },
  {
    id: "billing",
    label: "Billing & Plans",
    href: "/merchant/billing",
    icon: "billing",
    minRole: "admin",
    category: "Store & Team",
  },
  {
    id: "settings",
    label: "Settings",
    href: "/merchant/settings",
    icon: "settings",
    minRole: "admin",
    category: "Store & Team",
  },
  {
    id: "developer",
    label: "API & Webhooks",
    href: "/merchant/developer",
    icon: "developer",
    minRole: "admin",
    category: "Store & Team",
  },
  {
    id: "account",
    label: "My Profile",
    href: "/merchant/account",
    icon: "account",
    category: "Store & Team",
  },
];

function NavIcon({ name }: { name?: string }) {
  const iconProps = { size: 16, className: "shrink-0", "aria-hidden": true };
  switch (name) {
    case "dashboard":
      return <LayoutDashboard {...iconProps} />;
    case "products":
      return <Package {...iconProps} />;
    case "collections":
      return <Layers {...iconProps} />;
    case "inventory":
      return <Boxes {...iconProps} />;
    case "discounts":
      return <Percent {...iconProps} />;
    case "orders":
      return <ShoppingBag {...iconProps} />;
    case "customers":
      return <Users {...iconProps} />;
    case "stores":
      return <Store {...iconProps} />;
    case "theme":
      return <Palette {...iconProps} />;
    case "landing-page":
      return <LayoutTemplate {...iconProps} />;
    case "domains":
      return <Globe {...iconProps} />;
    case "team":
      return <ShieldCheck {...iconProps} />;
    case "settings":
      return <Settings {...iconProps} />;
    case "analytics":
      return <BarChart3 {...iconProps} />;
    case "reviews":
      return <Star {...iconProps} />;
    case "returns":
      return <Undo2 {...iconProps} />;
    case "tax":
      return <ReceiptText {...iconProps} />;
    case "shipping":
      return <Truck {...iconProps} />;
    case "developer":
      return <Code {...iconProps} />;
    case "billing":
      return <CreditCard {...iconProps} />;
    case "account":
      return <User {...iconProps} />;
    default:
      return <span className="text-xs" aria-hidden="true">•</span>;
  }
}

export interface StoreOption {
  id: string;
  name: string;
  slug: string;
  role?: "owner" | "admin" | "staff";
  status?: string;
}

export interface MerchantShellProps {
  children: ReactNode;
  activePath?: string;
  currentStore?: StoreOption | null;
  stores?: StoreOption[];
  onSelectStore?: (storeId: string) => void;
  userName?: string;
  userEmail?: string;
  userRole?: "owner" | "admin" | "staff";
  onLogout?: () => void;
  title?: string;
  subtitle?: string;
  headerActions?: ReactNode;
  fullBleed?: boolean;
  hideHeader?: boolean;
  hideSidebar?: boolean;
}

export function MerchantShell({
  children,
  activePath = "/merchant",
  currentStore,
  stores,
  onSelectStore,
  userName,
  userEmail,
  userRole,
  onLogout,
  title,
  subtitle,
  headerActions,
  fullBleed = false,
  hideHeader = false,
  hideSidebar = false,
}: MerchantShellProps) {
  let router: ReturnType<typeof useRouter> | null = null;
  try {
    router = useRouter();
  } catch {
    // Fallback when outside App Router
  }

  let pathname: string | null = null;
  try {
    pathname = usePathname();
  } catch {
    // Fallback when outside App Router
  }
  const resolvedPath = pathname || activePath;
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const profileContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem("calcart-merchant-rail") === "collapsed");
    } catch {
      // storage unavailable
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("calcart-merchant-rail", next ? "collapsed" : "expanded");
      } catch {
        // storage unavailable
      }
      return next;
    });
  };

  let storeContext: ReturnType<typeof useStore> | null = null;
  try {
    storeContext = useStore();
  } catch {
    // Fallback when outside StoreProvider
  }

  let authContext: ReturnType<typeof useAuth> | null = null;
  try {
    authContext = useAuth();
  } catch {
    // Fallback when outside AuthProvider
  }

  const effectiveCurrentStore = currentStore !== undefined ? currentStore : (storeContext?.activeStore ?? null);
  const effectiveStores = stores !== undefined ? stores : (storeContext?.stores ?? []);
  const effectiveOnSelectStore = onSelectStore ?? storeContext?.selectStore;
  const effectiveUserName = userName ?? authContext?.user?.name;
  const effectiveUserEmail = userEmail ?? authContext?.user?.email;
  const effectiveUserStatus = authContext?.user?.status ?? "ACTIVE";
  const effectiveUserInitials = getMerchantInitials(
    effectiveUserName,
    effectiveUserEmail,
  );
  const identityToneClass = getMerchantAvatarToneClass(
    getMerchantIdentityTone(effectiveUserEmail ?? effectiveUserName),
  );
  const matchedStoreRole = effectiveCurrentStore?.id
    ? effectiveStores.find((s) => s.id === effectiveCurrentStore.id)?.role
    : undefined;
  const effectiveCurrentStoreRole = effectiveCurrentStore?.role ?? matchedStoreRole;
  const resolvedUserRole =
    userRole ??
    effectiveCurrentStoreRole ??
    storeContext?.activeStore?.role;
  const isRolePending = Boolean(storeContext?.isLoading && !resolvedUserRole);
  const effectiveUserRole = resolvedUserRole ?? "staff";
  const effectiveOnLogout = onLogout ?? authContext?.logout;

  const visibleItems = useMemo(
    () =>
      isRolePending
        ? MERCHANT_NAV_ITEMS
        : MERCHANT_NAV_ITEMS.filter((item) => !item.minRole || hasRoleAtLeast(effectiveUserRole, item.minRole)),
    [effectiveUserRole, isRolePending]
  );

  const handleStoreSwitch = (newStoreId: string) => {
    if (!newStoreId || newStoreId === effectiveCurrentStore?.id) return;

    const targetStore = effectiveStores.find((s) => s.id === newStoreId);
    const targetRole = targetStore?.role || "staff";

    effectiveOnSelectStore?.(newStoreId);

    // If on a store-specific resource detail route, redirect to list
    const pathSegments = resolvedPath.split("/").filter(Boolean);
    if (pathSegments.length >= 3 && pathSegments[0] === "merchant") {
      const section = pathSegments[1];
      if (section && ["products", "orders", "discounts", "customers", "inventory"].includes(section)) {
        if (router) {
          router.push(`/merchant/${section}`);
        } else if (typeof window !== "undefined") {
          window.location.href = resolveAppBrowserHref(`/merchant/${section}`);
        }
        return;
      }
    }

    // If current route requires a role the new store lacks, redirect safely
    const currentNavItem = MERCHANT_NAV_ITEMS.find(
      (item) => resolvedPath === item.href || (item.href !== "/merchant" && resolvedPath.startsWith(`${item.href}/`))
    );
    if (currentNavItem?.minRole && !hasRoleAtLeast(targetRole, currentNavItem.minRole)) {
      if (router) {
        router.push("/merchant");
      } else if (typeof window !== "undefined") {
        window.location.href = resolveAppBrowserHref("/merchant");
      }
    }
  };

  const activeItem =
    visibleItems.find(
      (item) => resolvedPath === item.href || (item.href !== "/merchant" && resolvedPath.startsWith(`${item.href}/`))
    ) || visibleItems[0];

  const filteredItems = visibleItems.filter((item) =>
    item.label.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
      }
      if (event.key === "Escape") {
        setCommandOpen(false);
        setMobileOpen(false);
        setProfileOpen(false);
        setQuickOpen(false);
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      if (
        profileContainerRef.current &&
        !profileContainerRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, []);

  const handleCopyEmail = async () => {
    if (!effectiveUserEmail) return;
    try {
      await navigator.clipboard.writeText(effectiveUserEmail);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const handleSwitchAccount = async () => {
    setProfileOpen(false);
    setMobileOpen(false);
    if (effectiveOnLogout) {
      await effectiveOnLogout();
    }
    if (router) {
      router.push("/merchant/login");
    } else if (typeof window !== "undefined") {
      window.location.href = resolveAppBrowserHref("/merchant/login");
    }
  };

  const go = (href: string) => {
    if (router) {
      router.push(href);
    } else if (typeof window !== "undefined") {
      window.location.href = resolveAppBrowserHref(href);
    }
    setCommandOpen(false);
    setMobileOpen(false);
  };

  // Group items by category
  const categories = useMemo(() => {
    const map = new Map<string, NavItem[]>();
    for (const item of visibleItems) {
      const cat = item.category || "General";
      if (!map.has(cat)) {
        map.set(cat, []);
      }
      map.get(cat)!.push(item);
    }
    return Array.from(map.entries());
  }, [visibleItems]);

  return (
    <div className="merchant-layout orbit-shell">
      {/* Primary Sidebar */}
      {!hideSidebar && (
        <aside
        className={`merchant-sidebar ${mobileOpen ? "is-mobile-open" : ""}${collapsed ? " is-collapsed" : ""}`}
        aria-label="Merchant Navigation"
      >
        {/* Brand / Console Header */}
        <div className="mt-rail-head">
          <Link
            href="/merchant"
            className="mt-rail-brand"
          >
            <CalCartLogo
              size="xs"
              badgeClassName="mt-rail-mark"
              wordmarkWrapperClassName="mt-rail-text"
              wordmarkClassName="text-sm font-bold leading-tight text-foreground"
            />
          </Link>
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="hidden md:inline-flex p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              onClick={toggleCollapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-pressed={collapsed}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <ChevronsRight size={15} aria-hidden="true" /> : <ChevronsLeft size={15} aria-hidden="true" />}
            </button>
            <ThemeModeToggle />
            <button
              type="button"
              className="md:hidden p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Store Selector Strip in Sidebar */}
        <div className="mt-rail-store">
          {effectiveStores && effectiveStores.length > 1 ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                <span className="uppercase tracking-wider text-[10px] font-bold">Active Store</span>
                {effectiveCurrentStoreRole && (
                  <Badge
                    variant={effectiveCurrentStoreRole === "staff" ? "neutral" : "info"}
                    size="sm"
                  >
                    {effectiveCurrentStoreRole.toUpperCase()}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <select
                  id="merchant-store-select"
                  data-testid="merchant-store-select"
                  aria-label="Select store"
                  className="merchant-store-select w-full py-1.5 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer truncate"
                  value={effectiveCurrentStore?.id || ""}
                  onChange={(e) => handleStoreSwitch(e.target.value)}
                >
                  {effectiveStores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.role ? s.role.toUpperCase() : "STAFF"}){s.status === "DRAFT" ? " [Draft]" : ""}
                    </option>
                  ))}
                </select>
                {effectiveCurrentStore?.status === "DRAFT" && (
                  <Badge variant="warning" size="sm">Draft</Badge>
                )}
              </div>
              {effectiveCurrentStore && (
                <div className="text-[10px] font-mono text-muted-foreground truncate mt-1">
                  {buildStorefrontDisplayPath(effectiveCurrentStore.slug)}
                </div>
              )}
            </div>
          ) : effectiveCurrentStore ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-foreground truncate">{effectiveCurrentStore.name}</span>
                <span className="text-[10px] font-mono text-muted-foreground truncate">
                  {buildStorefrontDisplayPath(effectiveCurrentStore.slug)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {effectiveCurrentStoreRole && (
                  <Badge
                    variant={effectiveCurrentStoreRole === "staff" ? "neutral" : "info"}
                    size="sm"
                  >
                    {effectiveCurrentStoreRole.toUpperCase()}
                  </Badge>
                )}
                {effectiveCurrentStore.status === "DRAFT" && (
                  <Badge variant="warning" size="sm">Draft</Badge>
                )}
                {hasRoleAtLeast(effectiveUserRole, "owner") && (
                  <Link
                    href="/merchant/stores/new"
                    className="btn btn-ghost btn-xs text-[11px] px-1.5 py-0.5"
                    title="Create another store"
                  >
                    + New Store
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <Badge variant="neutral" size="sm">No Store Selected</Badge>
              <Link href="/merchant/stores/new" className="btn btn-primary btn-xs text-[11px] px-2 py-0.5">
                + Create Store
              </Link>
            </div>
          )}
        </div>

        {/* Grouped Navigation Links */}
        <nav className="mt-rail-nav" aria-label="Primary merchant destinations">
          {categories.map(([category, items]) => (
            <div key={category} className="space-y-1">
              <div className="mt-rail-group-label">
                {category}
              </div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const isActive = activeItem?.id === item.id;
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className={`orbit-rail-item group flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        isActive
                          ? "is-active bg-primary/10 text-primary font-semibold"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                      }`}
                      aria-current={isActive ? "page" : undefined}
                      aria-label={item.label}
                      title={item.label}
                      onClick={() => setMobileOpen(false)}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className={`orbit-rail-icon shrink-0 ${isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"}`}>
                          <NavIcon name={item.icon} />
                        </span>
                        <span className="orbit-rail-label truncate">{item.label}</span>
                      </span>
                      {item.badge && (
                        <span className="orbit-rail-badge px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-primary/15 text-primary">
                          {item.badge}
                        </span>
                      )}
                      {isActive && <span className="orbit-active-indicator sr-only" />}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar Footer: User Profile & Logout */}
        <div className="mt-rail-foot">
          {(effectiveUserName || effectiveUserEmail) && (
            <Link
              href="/merchant/account"
              className="orbit-user-pill group flex items-center gap-2 min-w-0 flex-1 rounded-md p-1 -m-1 hover:bg-muted/60 transition-colors"
              title={
                effectiveUserEmail
                  ? `Signed in as ${effectiveUserName || "Merchant"} (${effectiveUserEmail}) — Open My Profile`
                  : "Open My Profile"
              }
              onClick={() => setMobileOpen(false)}
            >
              <span
                className={`w-7 h-7 rounded-full border font-semibold text-[11px] flex items-center justify-center shrink-0 ${identityToneClass}`}
              >
                {effectiveUserInitials}
              </span>
              <div className="flex flex-col min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="orbit-user-name text-xs font-semibold text-foreground truncate">
                    {effectiveUserName || effectiveUserEmail}
                  </span>
                </div>
                {effectiveUserEmail ? (
                  <span
                    className="text-[10px] font-mono text-muted-foreground truncate"
                    data-testid="sidebar-user-email"
                  >
                    {effectiveUserEmail}
                  </span>
                ) : (
                  !isRolePending &&
                  effectiveUserRole && (
                    <span className="text-[10px] font-mono uppercase text-muted-foreground">
                      {effectiveUserRole.toUpperCase()}
                    </span>
                  )
                )}
              </div>
            </Link>
          )}
          {effectiveOnLogout && (
            <button
              type="button"
              onClick={effectiveOnLogout}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </aside>
      )}

      {/* Mobile Backdrop */}
      {!hideSidebar && (
        <AnimatePresence>
          {mobileOpen && (
            <motion.button
              className="orbit-mobile-backdrop"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
          )}
        </AnimatePresence>
      )}

      {/* Main Workspace Area */}
      <div className={`merchant-main-wrapper orbit-workspace ${fullBleed ? "!min-h-0 !h-screen !overflow-hidden flex flex-col" : ""}`}>
        {/* Top Header */}
        {!hideHeader && (
        <header className="merchant-header" role="banner">
          <div className="orbit-header-left flex items-center gap-3">
            <button
              type="button"
              className="orbit-menu-trigger p-1.5 rounded-lg border border-border text-foreground md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open merchant navigation"
            >
              <Menu size={18} aria-hidden="true" />
            </button>

            <Link
              href="/merchant"
              className="inline-flex items-center md:hidden shrink-0"
              aria-label="CALCart Merchant Console"
            >
              <CalCartLogo size="xs" showWordmark={false} />
            </Link>

            {/* Breadcrumb Navigation */}
            <div className="orbit-breadcrumb flex items-center gap-2 text-xs text-muted-foreground min-w-0">
              <span className="text-[12px] text-muted-foreground truncate">{effectiveCurrentStore?.name || "Console"}</span>
              <ChevronRight size={14} className="text-border shrink-0" aria-hidden="true" />
              <strong className="text-foreground font-bold shrink-0">{title || activeItem?.label || "Overview"}</strong>
              {subtitle && <small className="text-muted-foreground hidden xl:inline truncate max-w-[220px]">• {subtitle}</small>}
            </div>
          </div>

          {/* Right Header Actions */}
          <div className="orbit-header-actions flex items-center gap-2.5">
            {/* Quick Search Palette Trigger */}
            <button
              type="button"
              className="orbit-search-trigger"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command palette"
            >
              <Search size={14} aria-hidden="true" />
              <span>Search anything</span>
              <kbd>⌘K</kbd>
            </button>

            {/* Quick create */}
            <div className="mt-quick">
              <button
                type="button"
                className="btn btn--primary btn--sm"
                aria-haspopup="menu"
                aria-expanded={quickOpen}
                onClick={() => setQuickOpen((open) => !open)}
                onBlur={(event) => {
                  if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) {
                    setQuickOpen(false);
                  }
                }}
              >
                <Plus size={13} aria-hidden="true" />
                <span>Create</span>
              </button>
              {quickOpen && (
                <div className="mt-quick-menu" role="menu">
                  {[
                    { href: "/merchant/products/new", label: "Product", Icon: Package },
                    { href: "/merchant/collections/new", label: "Collection", Icon: Layers },
                    { href: "/merchant/discounts/new", label: "Discount", Icon: Percent },
                  ].map(({ href, label, Icon }) => (
                    <Link
                      key={href}
                      href={href}
                      role="menuitem"
                      className="mt-quick-item"
                      onClick={() => setQuickOpen(false)}
                    >
                      <Icon size={14} aria-hidden="true" />
                      {label}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Direct Storefront / Deploy Status Link */}
            {effectiveCurrentStore &&
              (effectiveCurrentStore.status === "ACTIVE" ? (
                <Link
                  className="orbit-storefront-link"
                  href={buildStorefrontPath(effectiveCurrentStore.slug)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>View store</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              ) : (
                <Link
                  className="orbit-storefront-link"
                  href={`/merchant/billing?storeId=${encodeURIComponent(effectiveCurrentStore.id)}`}
                >
                  <span>
                    {effectiveCurrentStore.status === "SUSPENDED"
                      ? "Suspended — Billing"
                      : "Draft — Deploy"}
                  </span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              ))}

            {/* Contextual actions injected by specific pages */}
            {headerActions}

            {/* Signed-in Merchant Profile Switcher / Menu */}
            {(effectiveUserName || effectiveUserEmail) && (
              <div className="mt-profile" ref={profileContainerRef}>
                <button
                  type="button"
                  data-testid="merchant-profile-trigger"
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  aria-label={
                    effectiveUserEmail
                      ? `Signed in as ${effectiveUserName || "Merchant"} (${effectiveUserEmail})`
                      : `Signed in as ${effectiveUserName}`
                  }
                  title={
                    effectiveUserEmail
                      ? `Signed in as ${effectiveUserName || "Merchant"} (${effectiveUserEmail})`
                      : effectiveUserName
                  }
                  onClick={() => setProfileOpen((open) => !open)}
                  className="mt-profile-trigger"
                >
                  <span
                    className={`w-6 h-6 rounded-full border font-semibold text-[10px] flex items-center justify-center shrink-0 ${identityToneClass}`}
                  >
                    {effectiveUserInitials}
                  </span>
                  <span className="hidden lg:flex flex-col items-start min-w-0 leading-tight">
                    <span className="text-[11.5px] font-semibold text-foreground truncate max-w-[130px]">
                      {effectiveUserName || effectiveUserEmail}
                    </span>
                    {effectiveUserEmail ? (
                      <span className="text-[10px] font-mono text-muted-foreground truncate max-w-[145px]">
                        {effectiveUserEmail}
                      </span>
                    ) : (
                      !isRolePending &&
                      effectiveUserRole && (
                        <span className="text-[10px] font-mono uppercase text-muted-foreground">
                          {effectiveUserRole.toUpperCase()}
                        </span>
                      )
                    )}
                  </span>
                  <ChevronDown
                    size={13}
                    className={`text-muted-foreground shrink-0 transition-transform duration-150 ${
                      profileOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {profileOpen && (
                  <div
                    className="mt-profile-menu"
                    role="menu"
                    data-testid="merchant-profile-menu"
                  >
                    <div className="p-3 border-b border-border/70 bg-muted/25 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-full border font-semibold text-xs flex items-center justify-center shrink-0 ${identityToneClass}`}
                          >
                            {effectiveUserInitials}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-foreground truncate">
                              {effectiveUserName || "Merchant User"}
                            </div>
                            <div className="text-[10px] font-mono text-muted-foreground truncate">
                              Signed in merchant
                            </div>
                          </div>
                        </div>
                        <Badge variant="success" size="sm" className="text-[10px] shrink-0">
                          {effectiveUserStatus}
                        </Badge>
                      </div>

                      {effectiveUserEmail && (
                        <div className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-background px-2.5 py-1.5">
                          <span className="text-[11px] font-mono text-foreground truncate">
                            {effectiveUserEmail}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyEmail()}
                            className="text-[10px] font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1 shrink-0 cursor-pointer"
                            aria-label="Copy signed-in email"
                          >
                            {copiedEmail ? (
                              <>
                                <Check size={12} className="text-emerald-500" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy size={12} />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {effectiveCurrentStore && (
                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground pt-0.5">
                          <span className="truncate">
                            Store:{" "}
                            <strong className="font-medium text-foreground">
                              {effectiveCurrentStore.name}
                            </strong>
                          </span>
                          {!isRolePending && effectiveUserRole && (
                            <span className="font-mono text-[10px] uppercase text-primary font-semibold shrink-0">
                              {effectiveUserRole}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="p-1.5 space-y-0.5">
                      <Link
                        href="/merchant/account"
                        role="menuitem"
                        className="mt-quick-item"
                        onClick={() => setProfileOpen(false)}
                      >
                        <User size={14} aria-hidden="true" />
                        <span>My Profile &amp; Security</span>
                      </Link>
                      {hasRoleAtLeast(effectiveUserRole, "owner") && (
                        <Link
                          href="/merchant/stores"
                          role="menuitem"
                          className="mt-quick-item"
                          onClick={() => setProfileOpen(false)}
                        >
                          <Store size={14} aria-hidden="true" />
                          <span>Store Manager ({effectiveStores.length})</span>
                        </Link>
                      )}
                    </div>

                    {effectiveOnLogout && (
                      <div className="p-1.5 border-t border-border/70 space-y-0.5">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => void handleSwitchAccount()}
                          className="mt-quick-item"
                        >
                          <ArrowLeftRight size={14} aria-hidden="true" />
                          <span>Switch Merchant Account</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProfileOpen(false);
                            effectiveOnLogout();
                          }}
                          className="mt-quick-item text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                        >
                          <LogOut size={14} aria-hidden="true" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>
        )}

        {/* Content Area */}
        <motion.main
          className={`merchant-content ${fullBleed ? "!p-0 !m-0 !max-w-none !min-h-0 flex-1 flex flex-col overflow-hidden h-full w-full" : ""}`}
          role="main"
          initial={fullBleed ? false : { opacity: 0, y: 6 }}
          animate={fullBleed ? false : { opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {children}
        </motion.main>
      </div>

      {/* Global Command Palette (⌘K) */}
      <AnimatePresence>
        {commandOpen && (
          <motion.div
            className="orbit-command-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event: React.MouseEvent<HTMLDivElement>) => {
              if (event.currentTarget === event.target) setCommandOpen(false);
            }}
          >
            <motion.div
              className="orbit-command"
              initial={{ y: -16, scale: 0.98 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: -16, scale: 0.98 }}
            >
              <div className="orbit-command-input">
                <Search size={18} aria-hidden="true" />
                <input
                  autoFocus
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Jump to a destination or action..."
                  aria-label="Search commands"
                />
              </div>
              <div className="orbit-command-group">
                <span className="orbit-kicker text-[10px] font-bold uppercase tracking-wider text-primary px-2 py-1">
                  DESTINATIONS
                </span>
                {filteredItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="orbit-command-item"
                    onClick={() => go(item.href)}
                  >
                    <NavIcon name={item.icon} />
                    <span>{item.label}</span>
                    <kbd>{item.href}</kbd>
                  </button>
                ))}
              </div>
              <div className="orbit-command-group border-t border-border/50 pt-2">
                <span className="orbit-kicker text-[10px] font-bold uppercase tracking-wider text-primary px-2 py-1">
                  ACTIONS
                </span>
                <button
                  type="button"
                  className="orbit-command-item"
                  onClick={() => go("/merchant/products/new")}
                >
                  <Package size={16} aria-hidden="true" />
                  <span>Create product</span>
                  <kbd>↵</kbd>
                </button>
                <button
                  type="button"
                  className="orbit-command-item"
                  onClick={() => go("/merchant/orders")}
                >
                  <ShoppingBag size={16} aria-hidden="true" />
                  <span>Open orders</span>
                  <kbd>↵</kbd>
                </button>
              </div>
              <p className="orbit-command-hint text-xs text-muted-foreground p-3 border-t border-border/50">
                Press <kbd className="font-mono">ESC</kbd> to close
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
