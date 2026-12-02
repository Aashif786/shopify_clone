# Cal Cart — Comprehensive Project Details & Demo Transcript Reference

> **Purpose:** Deep technical and product reference tailored for **demo video script & transcript generation**.  
> **Scope:** Grounded directly in the active Cal Cart repository (`apps/`, `modules/`, `packages/`, `tests/`, `e2e/`).  
> **Architecture Pattern:** Multi-tenant **Modular Monolith** built with Next.js 15, React 19, TypeScript (strict), Tailwind CSS v4, PostgreSQL 16+, Framer Motion, Razorpay, Resend, and a standalone Node.js background worker.

---

## 1. Executive Pitch & Platform Snapshot (For Video Intro)

**Cal Cart** is an end-to-end, multi-tenant modular commerce operating system that unifies:
1. **A public platform showcase** with scroll-choreographed storytelling and a WebGL/Canvas kinetic particle scene (`NovaCommerceScene`),
2. **A self-service Merchant Admin Console & Visual Landing Page Studio** where merchants design storefronts, manage products/variants/inventory, configure GST taxes & shipping zones, issue gift cards, process returns, and integrate headless APIs/webhooks,
3. **High-conversion multi-tenant Storefronts** routed seamlessly via `/stores/[storeSlug]`, `<slug>.calcart.com` subdomains, or verified custom domains,
4. **A dedicated Platform Super-Admin Control Center** (`apps/platform-admin` on port `3001`) for cross-tenant governance, subscriptions, feature flags, security sessions, and incident monitoring, and
5. **A self-healing Background Worker Daemon** (`apps/worker`) that reconciles orphaned payments, stuck webhooks, expired stock holds, order cancellations, abandoned carts, transactional emails, and outbound webhooks.

### Verified Codebase Footprint

| Dimension | Verified Count / Details |
| :--- | :--- |
| **Deployable Applications (`apps/`)** | **3** (`apps/web`, `apps/platform-admin`, `apps/worker`) |
| **Domain Modules (`modules/`)** | **14** (`stores`, `products`, `inventory`, `customers`, `carts`, `discounts`, `giftcards`, `checkout`, `shipping`, `tax`, `payments`, `orders`, `returns`, `platform-admin`) |
| **Shared Infrastructure Packages (`packages/`)** | **9** (`auth`, `config`, `db`, `email`, `event-bus`, `tenant`, `types`, `ui`, `validation`) |
| **Database Schema (`packages/db/migrations/`)** | **59 SQL migrations** defining **90 PostgreSQL tables** with `UUIDv7` primary keys |
| **Web API v1 Endpoints (`apps/web/app/api/v1/`)** | **199 route handlers** (auth, merchant store APIs, storefront APIs, public API-key APIs, OpenAPI 3.1, Razorpay webhooks) |
| **Platform Admin API Endpoints (`apps/platform-admin/app/api/`)** | **21 route handlers** |
| **UI Pages (`apps/web/app/` + `apps/platform-admin/app/`)** | **55** web pages + **16** platform-admin pages |
| **Automated Test Coverage** | **219** Vitest unit/integration/UI/security test files (`tests/`) + **10** Playwright E2E spec files (`e2e/`) |

---

## 2. System Architecture & Technology Stack

### High-Level Architecture

```text
                       ┌─────────────────────────────────────────────┐
                       │         Next.js Edge Middleware             │
                       │  • Per-request CSP nonce ('strict-dynamic') │
                       │  • Subdomain & Custom Domain LRU Cache      │
                       │  • Cross-tenant boundary enforcement        │
                       └───────────────┬─────────────────────────────┘
                                       │
        ┌──────────────────────────────┼──────────────────────────────┐
        ▼                              ▼                              ▼
┌───────────────────┐        ┌───────────────────┐        ┌───────────────────┐
│   apps/web        │        │ apps/platform-    │        │   apps/worker     │
│  (port 3000/3008) │        │   admin (3001)    │        │   (Node Daemon)   │
│ • Marketing Home  │        │ • 16 Admin Pages  │        │ • 7 Cyclic Jobs   │
│ • Merchant Portal │        │ • 6 RBAC Roles    │        │ • Payment/Webhook │
│ • Landing Studio  │        │ • Global Search   │        │   & Stock Recovery│
│ • Storefronts     │        │ • Feature Flags   │        │ • Email & Outbox  │
│ • 199 API Routes  │        │ • 21 Admin APIs   │        │   Webhooks        │
└─────────┬─────────┘        └─────────┬─────────┘        └─────────┬─────────┘
          └────────────────────────────┼────────────────────────────┘
                                       ▼
          ┌─────────────────────────────────────────────────────────┐
          │            14 Encapsulated Domain Modules               │
          │  stores • products • inventory • customers • carts      │
          │  discounts • giftcards • checkout • shipping • tax      │
          │  payments • orders • returns • platform-admin           │
          └────────────────────────────┬────────────────────────────┘
                                       ▼
          ┌─────────────────────────────────────────────────────────┐
          │             9 Shared Infrastructure Packages            │
          │  auth • config • db • email • event-bus • tenant        │
          │  types • ui • validation                                │
          └────────────────────────────┬────────────────────────────┘
                                       ▼
    ┌─────────────────────────────────────────────────────────────────────┐
    │ PostgreSQL 16+ (90 tables, strict store_id scoping, advisory locks) │
    │ + External: Razorpay SDK • Frankfurter FX API • Resend • DNS Lookup │
    └─────────────────────────────────────────────────────────────────────┘
```

### Architectural Rules Enforced Across the Codebase
- **Modular Monolith Boundaries**: Business rules live strictly inside `modules/*/src/{domain,application,infrastructure}`. Next.js route handlers (`apps/web/app/api/...`) remain thin: parse/validate input, resolve auth & tenant context, delegate to module services, and return standardized `{ success: true, data }` or `{ success: false, error }` envelopes.
- **No Cross-Module Table Coupling**: Modules interact through public service interfaces or domain events on `globalEventBus` (`@calcart/event-bus`), never by bypassing another module's business rules.
- **Strict Multi-Tenant Hierarchy**: `Organizations → Organization Members → Stores → Store Members → Store-Owned Data`. Every domain table scopes data to `store_id`, derived exclusively from authenticated server sessions or verified domain hosts—never trusted blindly from client parameters.
- **Integer Minor-Unit Accounting**: Prices, discounts, tax breakdowns, shipping rates, gift card balances, store credits, and refunds are stored and computed in integer minor units (cents/paise) to prevent floating-point drift.

---

## 3. Hero Feature Spotlights (Highlight Reel for Demo Script)

### Spotlight A: Visual Landing Page Studio & Storefront Design System Themes
**Routes:** `/merchant/landing-page` (Full-Viewport Studio) & `/merchant/theme` (Global Store Theme Studio)

This is one of Cal Cart's flagship differentiators: a true visual storefront builder paired with a token-driven Design System engine where **preview and live storefront share the exact same renderer** (`StorefrontLandingRenderer` + `StorefrontShell`).

#### 1. Three-Panel Full-Viewport Studio (`/merchant/landing-page`)
- **Top Control Bar**:
  - Live sync status pill (`Unsaved changes`, `Saved · not live`, `Draft · not published`, or `Live · v<N>`) using key-sorted `stableStringify` comparison against PostgreSQL JSONB `published_config`.
  - **Responsive Device Switcher**: Instant preview in **Desktop** (with `100%`, `90%`, `80%`, `75%` canvas zoom), **Tablet** (`768px` frame), and **Mobile** (`390px` phone frame with Dynamic Island chrome).
  - **50-Step Undo / Redo History (`useEditorHistory`)**: Debounces rapid typing or slider drags (`700ms` window) into single clean history entries, supports `Ctrl/Cmd + Z` and `Ctrl/Cmd + Shift + Z` / `Ctrl + Y`, and abandons redo branches cleanly on new edits.
  - **Fullscreen Focus Mode**, collapsible Left/Right panels, direct **Storefront Live Link**, **Save Draft**, **Publish**, and **Safe Reset to Default** (lets merchants reset draft or both draft & live appearance while guaranteeing **zero data loss** to products, orders, inventory, customers, or domains).
- **Left Panel — Hierarchical Page Tree (`StructurePanel`)**:
  - Accordion section list with drag/move up-down, visibility eye toggle, duplicate, delete, and `+ Section` modal.
  - **Nested Element Tree (`MAX_CONTAINER_DEPTH = 6`)**: Supports dragging elements *before*, *after*, or *inside* layout containers (`container`, `row`, `column`, `columns`, `grid`, `stack`), circular-nesting prevention, duplicate, delete, and **Unwrap Container** (`FolderMinus` action—deletes a wrapper while keeping its children).
- **Center Panel — Interactive WYSIWYG Canvas (`ElementRenderer` + `SectionWrapper`)**:
  - Click any section or element directly on the live storefront canvas to highlight and inspect it.
  - **5-Zone Canvas Drag-and-Drop**: Dragging an element onto another reveals live glow drop indicators for `before` (Insert Above), `after` (Insert Below), `inside` (Drop Inside Container), and **`beside-left` / `beside-right` (Place Beside)**—which automatically wraps side-by-side dropped elements inside a responsive `row` container (or compact `Button Group` if both are buttons!).
- **Right Panel — Contextual Inspector**:
  - **Element Editor (`ElementEditor`)**: Content settings, typography/sizing/spacing styles, responsive device visibility (`hideOnMobile`, `hideOnTablet`, `hideOnDesktop`), and per-element entrance animations.
  - **Section Editor (`SectionEditor`)**: Section-specific configuration (carousels, product grids, editorial split, promo banners, testimonials, newsletter), layout mode (`auto`, `stack`, `row`, `columns-2`, `columns-3`, `grid`), column ratios (`50_50`, `60_40`, `40_60`, `70_30`, `30_70`, `33_33_33`), section background (color, gradient, or uploaded image with blur & color overlay), and **One-Click Convert to Elements** (`convertSectionToElements`) to break a preset section into editable blocks.

#### 2. Studio Building Blocks
- **12 Section Types (`SECTION_REGISTRY`)**: `custom_container`, `hero`, `featured_products`, `product_carousel`, `collection_showcase`, `promotional_banner`, `editorial`, `asymmetric_showcase`, `brand_story`, `testimonials`, `newsletter`, `spacer_divider`.
- **22 Modular Element Types (`ELEMENT_REGISTRY`)** across 4 categories:
  - *Content (7)*: `heading`, `paragraph`, `button`, `badge`, `divider`, `spacer`, `icon`
  - *Media (2)*: `image`, `video`
  - *Commerce (7)*: `product_card`, `product_grid`, `product_collection`, `product_carousel`, `featured_product`, `collection_banner`, `category_links` (powered by `ProductPicker` searching merchant catalog including standalone variants)
  - *Layout Containers (6)*: `container`, `row`, `column`, `columns`, `grid`, `stack`
- **35 Motion & Entrance Presets (`ENTRANCE_PRESET_GROUPS`)**: `none`, `stagger` (cascading children), plus 33 searchable entrance animations across 7 categories (*Fade & Dissolve*, *Directional Slide*, *Zoom & Pop*, *Flip & Rotate*, *Bounce & Dynamic*, *Focus & Blur*, *Curtain & Reveal* including `typewriter` and clip-path wipes)—rendered via Framer Motion with a live hover/replay preview stage, duration/delay/intensity controls, and `useReducedMotion` accessibility compliance.
- **16 Curated Google Fonts (`FONT_LIBRARY`)**: Live specimen typing in `FontPickerModal` across Sans-Serif, Serif, Display, and Monospace (e.g., *Inter*, *Playfair Display*, *Fraunces*, *Cormorant Garamond*, *Bricolage Grotesque*, *Space Grotesk*, *Cinzel*, *Syne*, *JetBrains Mono*).

#### 3. Design System Themes & Independent Appearance (`/merchant/theme`)
- **6 Complete Design System Themes (`DESIGN_THEMES`)**: Switching themes transforms typography, corner radii, borders, shadows, button mechanics, header layout (`centered` vs `inline`), image aspect ratios, grid rhythm, and collection layout (`index`/`cards`/`tiles`) **without touching any sections, products, or copy**:
  1. **`rustic-heritage`** (Default): Fraunces serif + Inter, square corners, 1px hairline rules, framed `4:5` images, centered wordmark.
  2. **`modern-minimal`**: Inter sans, `20px` soft tinted tiles, zero borders, `1:1` square media, inline header.
  3. **`luxury-editorial`**: Cormorant Garamond italic + Jost caps, hairline frames, `3:4` portrait media, outlined buttons, `420ms` slow motion.
  4. **`bold-contemporary`**: Bricolage Grotesque 800, `2px` outlines with `5px` offset shadows, chunky pills, **asymmetric grid** (every 5th tile double-wide), `150ms` snappy motion.
  5. **`funky-pop`**: Fredoka rounded display, lopsided blob corners (`1.75rem 0.5rem`), `3px` grape outlines with color-offset shadows, sticker badges, staggered/tilted grid.
  6. **`neo-modern`**: Space Grotesk, frosted glass cards with colored glow, indigo-to-teal gradient pills, `5:4` wide media, blurred sticky header.
- **7 Curated Color Palettes (`COLOR_PRESETS`)**: `modern-minimalist`, `bold-vibrant`, `editorial-luxury`, `high-tech`, `monochromatic`, `funky-pop`, `neo-modern` (each with light & dark token sets + custom hex overrides).
- **Independent Appearance & Visitor Toggle**: Merchants choose a default `light` or `dark` mode and can optionally enable `appearanceToggle` so storefront visitors get an accessible light/dark switch persisted in `localStorage` (`cc_<storeSlug>_appearance`).
- **Global Viewport Layout Controls**: `Standard` (`1536px`), `Wide` (`1800px`), `Full Width` (`100%`), `Narrow` (`1024px`), or `Custom` CSS width (`1440px`, `92vw`), plus gutters, section rhythm, and surface border-radius.

---

### Spotlight B: Option-Level Standalone Publishing & Variant Matrix
- Merchants define up to **3 product options** (e.g., *Color*, *Size*, *Material*) and auto-generate Cartesian SKU matrices (`generateVariantCombinations`).
- **Standout Capability — Option-Level Standalone Publishing (`isPublishable`)**:
  - A merchant can toggle a specific option (such as *Color*) as publishable and publish individual option values (`product_option_values.is_published`) with custom `displayTitle`s and option-value media (`product_option_value_media`).
  - **Storefront Effect:** A single product with 4 colors appears on the storefront catalog grid as 4 distinct, clickable product cards (each showing its own photo, title, and direct link context), while all listings stay bound to the same centralized inventory pool and exact variant resolution (`resolveExactVariant`).

---

### Spotlight C: Concurrency-Safe Inventory, Checkout, Razorpay, COD & Stored Value
- **Anti-Oversell Stock Locking**: During checkout creation, `InventoryService` locks variant rows with PostgreSQL `SELECT ... FOR UPDATE`, decrements `available_quantity`, increments `reserved_quantity`, and creates time-bound reservations (`inventory_reservations` with configurable TTL).
- **Dual-Channel Payment Verification + Self-Healing Race Resolution**:
  - Supports **per-store Razorpay credentials** (`store_payment_gateways`, with masked secrets and `TEST_MODE` vs `ACTIVE` badges) as well as platform env fallback.
  - Verifies both browser callbacks and incoming Razorpay webhooks (`X-Razorpay-Signature`) using **HMAC-SHA256** (`fail-closed`: invalid signatures return HTTP 400 and never mutate state).
  - Concurrent callback + webhook arrivals are serialized cleanly via `payment_webhook_events` 60-second leases and unique constraint retries on `(store_id, checkout_id)`, guaranteeing **exactly one order** is ever created.
- **Cash on Delivery (COD) with Product-Level Control**:
  - Individual products carry a `cod_enabled` flag; checkout automatically evaluates `isCodAvailable` across basket items. COD orders initialize `CONFIRMED` with `paymentStatus = PENDING` and transition to `PAID` when the merchant clicks **Mark Paid** upon cash collection (which also unlocks tax invoice generation).
- **Stackable Gift Cards, Store Credit & Zero-Payment Orders**:
  - Shoppers can stack **multiple gift cards** plus **customer store credit** on a single checkout, backed by immutable ledger tables (`gift_card_transactions`, `store_credit_transactions`).
  - If stored value covers 100% of the total, `PaymentOrderIntegration` executes the **zero-payment path**, bypassing Razorpay and finalizing the order immediately.
  - Purchasing a Digital Gift Card automatically mints unique gift card codes and delivers branded HTML emails to recipients (`gift_card_recipients`).

---

### Spotlight D: Indian Statutory GST Compliance & Automated Legal Invoicing
- Validates **15-character GSTIN** numbers (format + checksum) and derives merchant origin state code.
- Supports **Tax-Inclusive (MRP back-calculation)** and **Tax-Exclusive** store pricing using exact basis-point integer arithmetic (`roundedDivide`).
- Resolves **4/6/8-digit HSN codes** via reusable **GST Profiles** (`gst_profiles`) and treats shipping as a composite taxable supply (**SAC `9968`**) taxed at the highest goods rate in the cart.
- Automatically classifies every checkout as **Intra-State** (`CGST` + `SGST` split equally down to minor units), **Inter-State** (`IGST`), or **Export** (zero-rated), freezes an immutable `checkout_tax_snapshots` record, and issues **financial-year sequenced invoices** (`INV-YYYY-XXXX`) rendered in HTML/JSON and downloadable **A4 PDF receipts** (`pdf-lib`).

---

### Spotlight E: Multi-Currency Live FX (Frankfurter) & Priority Zone Shipping
- **Multi-Currency Storefront Switcher**: Integrates with **Frankfurter API** (`api.frankfurter.dev/v2/rates` with `/v1/latest` fallback and 15-minute cache) so merchants can sync live exchange rates in one click (`/api/v1/stores/[storeId]/currencies/sync-live`) and configure currency rounding rules (`NONE`, `NINETY_NINE`, `INTEGER`).
- **Priority-Ordered Shipping Zones & Carrier Presets**: Matches destinations by normalized country, Indian GST state code, and PIN/postal prefixes, evaluates active flat/weight-banded/subtotal-banded rates with `freeOverSubtotal` thresholds, and dispatches shipments via `CompositeCarrierProvider` (`Delhivery`, `Blue Dart`, `Shiprocket`, or `Manual`) using real merchant-entered AWBs (never fabricated).

---

### Spotlight F: Bulk Catalog CSV Import/Export, Secure ZIP Uploads & Multi-Tenant Custom Domains
- **Idempotent CSV Import/Export**: Supports template download, column auto-mapping + manual mapping preview, strategies (`create`, `update`, `upsert`), transactional execution guarded by `idempotency_records`, and BOM-safe CSV export.
- **Hardened Media & ZIP Upload Pipeline**: Accepts images (`jpg`, `jpeg`, `png`, `webp`, `gif`, `avif`) or `.zip` archives with strict zip-bomb limits (`50 MB` compressed, `100` entries, `100 MB` uncompressed, `100:1` compression ratio cap), magic-byte validation, and active SVG/HTML/JS XSS quarantine.
- **Custom Domains & Edge Routing**: `middleware.ts` routes `<slug>.calcart.com` and verified custom domains (using a 1,000-entry LRU cache + CNAME/TXT DNS verification) directly to `/stores/[storeSlug]` while blocking cross-tenant path hopping and injecting per-request **CSP nonces (`'strict-dynamic'`)**.

---

### Spotlight G: Headless Public API, Developer Webhooks & Platform Super-Admin Center
- **Developer Portal (`/merchant/developer`)**:
  - Issue scoped API keys (`cc_live_<32hex>` / `cc_test_<32hex>`, stored as SHA-256 hashes) with granular scopes (`read:products`, `write:products`, `read:orders`, `write:orders`, `read:inventory`, `write:inventory`, `read:webhooks`, `write:webhooks`) powering `/api/v1/public/*` and documented via `/api/v1/openapi` (OpenAPI 3.1).
  - Register outbound webhooks (`order.created`, `order.paid`, `order.fulfilled`, `shipment.delivered`, `return.received`) protected against **SSRF** (blocking private/loopback/link-local/metadata IPv4 & IPv6 CIDRs + `localhost`/`.internal` hosts).
- **Platform Admin Control Center (`apps/platform-admin`, Port 3001)**:
  - Standalone Next.js app with **16 pages**, **21 APIs**, **6 RBAC roles** (`super_admin`, `platform_admin`, `finance_admin`, `support_admin`, `security_admin`, `analyst`), `Cmd+K` global cross-tenant search, tenant/store suspension & reactivation, subscription plans, feature flags & system settings, cross-tenant financial reconciliation, security event audit, and active session revocation.

---

## 4. Detailed Module-by-Module Breakdown (`modules/*`)

Cal Cart encapsulates all domain business logic across **14 modules** in `modules/`.

### 1. `modules/stores` — Store Lifecycle, Multi-Tenancy, Custom Domains & Landing Studio Domain
- **Core Services & Infrastructure:** `StoreService`, `StoreRepository`, `DomainProvider`
- **Key Domain Logic:**
  - **Store State Machine:** `DRAFT → ACTIVE | ARCHIVED`, `ACTIVE → SUSPENDED | ARCHIVED`, `SUSPENDED → ACTIVE | ARCHIVED` (`ARCHIVED` is terminal).
  - **Membership State Machine:** `INVITED → ACTIVE | REMOVED`, `ACTIVE → SUSPENDED | REMOVED`, `SUSPENDED → ACTIVE | REMOVED`. Guards against removing the last store `owner`.
  - **Staff Invitations:** Token-hashed invitations with expiration, acceptance, and revocation workflows plus email notifications.
  - **Custom Domain Verification:** Generates DNS CNAME/TXT challenges, verifies DNS ownership via `DomainProvider`, and switches primary domains.
  - **Landing Page & Theme Domain Engine (`landing-page.ts`, `design-themes.ts`):** Houses the 6 `DESIGN_THEMES`, 7 `COLOR_PRESETS`, `resolveThemeSemanticTokens`, `resolveDesignThemeTokens`, immutable tree helpers (`findElementInTree`, `insertElementIntoTree`, `moveElementInTree`, `deleteElementFromTree`, `duplicateElementInTree`), `convertSectionToElements`, and `createDefaultLandingPageConfig`.
- **Key Endpoints:** `/api/v1/stores`, `/api/v1/stores/[storeId]/{activate,suspend,reactivate,archive}`, `/api/v1/stores/[storeId]/domains/*`, `/api/v1/stores/[storeId]/members/*`, `/api/v1/stores/[storeId]/invitations/*`, `/api/v1/stores/[storeId]/landing-page/{,publish,reset}`, `/api/v1/stores/[storeId]/currencies/*`, `/api/v1/domains/resolve`

---

### 2. `modules/products` — Catalog, Variants, Option Publishing, CSV Bulk Ops & Reviews
- **Core Services & Repositories:** `ProductService`, `CollectionService`, `ProductCsvService`, `ReviewService`, `ProductRepository`, `CollectionRepository`, `ReviewRepository`
- **Key Domain Logic:**
  - **Product & Variant Lifecycles:** Product `DRAFT ↔ ACTIVE ↔ ARCHIVED`; Variant `ACTIVE ↔ INACTIVE ↔ ARCHIVED` (blocks deleting the last variant).
  - **Classification:** Manages `product_types`, hierarchical `categories`, `product_tags`, and manual `collections` (with `collection_products` drag/position ordering and collection images).
  - **Cartesian Variants & Option Publishing:** `generateVariantCombinations` creates up to 3-option SKU matrices. Supports `product_options.isPublishable` and `product_option_values.{isPublished, displayTitle, mediaIds}` for standalone variant storefront listings.
  - **Catalog Discovery & Search:** Full-text filtering, price/collection/option/stock facets (`/products/filters`), and instant search suggestions (`/products/search-suggestions`).
  - **Bulk CSV (`ProductCsvService`):** Preview + idempotent `create`/`update`/`upsert` import and BOM-safe CSV export.
  - **Verified Buyer Reviews (`ReviewService`):** Checks order completion eligibility (`checkEligibility`) before marking `isVerifiedPurchase`, prevents duplicate reviews per `(customer, product, order)`, supports merchant replies (`merchantReply`, `merchantReplyAuthorName`) and moderation (`PENDING`/`APPROVED`/`REJECTED`), and allows abuse reporting (`product_review_reports`).
- **Key Endpoints:** `/api/v1/stores/[storeId]/products/*`, `/api/v1/stores/[storeId]/collections/*`, `/api/v1/stores/[storeId]/reviews/*`, `/api/v1/storefront/[storeSlug]/products/*`, `/api/v1/public/products/*`

---

### 3. `modules/inventory` — Concurrency-Safe Stock & Reservation Engine
- **Core Services & Repositories:** `InventoryService`, `ReservationReleaseService`, `InventoryRepository`
- **Key Domain Logic:**
  - **Stock Accounting:** Tracks `available_quantity` and `reserved_quantity` per `inventory_item` (linked 1:1 to `product_variants`).
  - **Pessimistic Concurrency Locking:** Uses `SELECT ... FOR UPDATE` transactions during `reserveMany` so concurrent viral checkouts can never oversell.
  - **Reservation FSM:** `ACTIVE → COMMITTED` (when order finalizes) or `ACTIVE → RELEASED` (on expiration, cancellation, or checkout abandonment). Both `COMMITTED` and `RELEASED` are terminal.
  - **Audit Ledger & Thresholds:** Every manual or automated stock change logs an immutable `inventory_adjustments` record (with idempotent `reference_id` uniqueness). Enforces per-product/variant `lowStockThreshold` (triggering merchant low-stock alerts) and `maxOrderQuantity` purchase caps.
- **Key Endpoints:** `/api/v1/stores/[storeId]/inventory/*`, `/api/v1/stores/[storeId]/inventory/reservations/*`, `/api/v1/public/inventory/*`

---

### 4. `modules/customers` — Store-Isolated Identity, Saved Addresses, Wishlists & Newsletter
- **Core Services & Repositories:** `CustomerService`, `WishlistService`, `NewsletterService`, `CustomerRepository`, `WishlistRepository`, `NewsletterRepository`
- **Key Domain Logic:**
  - **Tenant-Isolated Customers:** Customer accounts (`customers`) are strictly scoped per `store_id`. Customers can be enabled/disabled (`ACTIVE` / `DISABLED`) by merchants.
  - **Address Book:** `customer_addresses` manages shipping/billing addresses with default-address toggles (`rememberAddress` automatically remembers checkout addresses for signed-in shoppers).
  - **Guest-to-Customer Merge:** Supports guest wishlists (`wishlist/merge`, `wishlist/batch`), guest email verification (`verify-email`) linking past guest orders placed under the same verified email, and profile session management.
  - **Newsletter Subscribers:** Store-scoped `newsletter_subscribers` capture subscriptions from Landing Page Studio newsletter blocks and provide a merchant subscriber directory.
- **Key Endpoints:** `/api/v1/stores/[storeId]/customers/*`, `/api/v1/stores/[storeId]/newsletter/subscribers`, `/api/v1/storefront/[storeSlug]/{auth,account,wishlist,newsletter}/*`

---

### 5. `modules/carts` — Persistent Shopping Carts & Guest-to-Account Cart Merging
- **Core Services & Repositories:** `CartService`, `CartRepository`
- **Key Domain Logic:**
  - **Cart State Machine:** `ACTIVE → CONVERTED | ABANDONED | EXPIRED` (`CONVERTED`, `ABANDONED`, `EXPIRED` are terminal).
  - **Cart Operations:** Server-verified item pricing, quantity clamping against live stock & `maxOrderQuantity`, discount code attachment, and active-cart resolution per customer or guest token.
  - **Guest Cart Merging & Abandonment:** Merges anonymous guest carts into authenticated customer carts upon login without losing items; supports `CartCleanupJob` abandonment detection and recovery outreach.
- **Key Endpoints:** `/api/v1/stores/[storeId]/carts/*`, `/api/v1/storefront/[storeSlug]/cart/*`

---

### 6. `modules/discounts` — Rule-Based Promotion Engine & Redemption Tracking
- **Core Services & Repositories:** `DiscountService`, `DiscountRedemptionService`, `DiscountRepository`
- **Key Domain Logic:**
  - **Discount Types & Policy Engine (`evaluateDiscountPolicy`):** Supports `PERCENTAGE`, `FIXED_AMOUNT` (enforcing store currency match), and `FREE_SHIPPING` (`DiscountType`).
  - **Granular Qualification Rules:** Validates status (`ACTIVE` / `INACTIVE` / `EXPIRED`), `startsAt` / `endsAt` date windows, global `usageLimit`, `minimumSubtotal`, `maxDiscountAmount` cap, `appliesToFirstTimeCustomer`, and granular eligibility filters (`eligibleProductIds`, `eligibleCollectionIds`, `eligibleCategoryIds`, `eligibleProductTypeIds`, `eligibleTagIds`).
  - **Pro-Rata Allocation & Idempotent Redemption:** Prevents exceeding subtotal and records redemptions in `discount_redemptions` atomically when an order is created.
- **Key Endpoints:** `/api/v1/stores/[storeId]/discounts/*`, `/api/v1/storefront/[storeSlug]/cart/discount`, `/api/v1/storefront/[storeSlug]/checkout/[checkoutId]/discount`

---

### 7. `modules/giftcards` — Double-Entry Gift Cards & Customer Store Credit Ledgers
- **Core Services & Repositories:** `GiftCardService`, `GiftCardRepository`
- **Key Domain Logic:**
  - **Cryptographic Gift Card Codes:** Generates high-entropy codes (`gift-card-code.ts`), stores SHA-256 `code_hash` for lookup, and displays masked codes (`•••• •••• •••• 1234`).
  - **Append-Only Ledgers:** Every issuance, checkout redemption, and refund credit writes an entry with `balance_before`, `balance_after`, and `idempotency_key` into `gift_card_transactions` and `store_credit_transactions`.
  - **Multi-Instrument Stacking & Digital Fulfillment:** Allows applying multiple gift cards + store credit simultaneously during checkout (`checkout_gift_cards`, `checkout_store_credits`) and auto-mints + delivers digital gift card emails to `gift_card_recipients` when a gift-card order is paid.
- **Key Endpoints:** `/api/v1/storefront/[storeSlug]/gift-cards/{,balance,redeem}`, `/api/v1/storefront/[storeSlug]/checkout/[checkoutId]/{giftcard,store-credit}`

---

### 8. `modules/checkout` — Transactional Multi-Step Checkout Orchestrator
- **Core Services & Repositories:** `CheckoutService`, `CheckoutRepository`
- **Key Domain Logic:**
  - **Checkout State Machine:** `OPEN → PAYMENT_PENDING | CANCELLED | EXPIRED | FAILED`; `PAYMENT_PENDING → COMPLETED | OPEN` (retry on failure) `| CANCELLED | EXPIRED | FAILED`.
  - **Immutable Snapshot Creation:** Snapshots cart lines into `checkout_items`, locks stock reservations, collects guest/customer identity and shipping/billing addresses, quotes shipping (`checkout_shipping_quotes`), freezes GST snapshot (`checkout_tax_snapshots`), applies discounts/gift cards/store credit, evaluates COD eligibility (`isCodAvailable`), and calculates net gateway payable total.
- **Key Endpoints:** `/api/v1/stores/[storeId]/checkouts/*`, `/api/v1/storefront/[storeSlug]/checkout/*`

---

### 9. `modules/shipping` — Priority Geographic Zones, Rate Evaluation & Carrier Providers
- **Core Services & Repositories:** `ShippingService`, `ShippingLabelService`, `ShippingRepository`, `CompositeCarrierProvider` (`ManualCarrierProvider`, `DelhiveryCarrierProvider`, `BlueDartCarrierProvider`, `ShiprocketCarrierProvider`)
- **Key Domain Logic:**
  - **Zone Matching (`zoneMatches`):** Deterministic priority-sorted matching using normalized country (`normalizeCountry`), Indian GST state codes (`resolveGstStateCode`), and space/hyphen-stripped postal/PIN prefixes (`normalizePostalCode`).
  - **Rate Evaluation (`computeShippingQuote`):** Filters active rates by `minWeightGrams`/`maxWeightGrams` and post-discount `minSubtotal`/`maxSubtotal`, applies `freeOverSubtotal` thresholds, sorts cheapest-first, and falls back to broader zones if a narrow zone lacks matching rate bands.
  - **Honest Carrier Dispatch:** Presets generate real courier tracking URLs (`delhivery.com`, `bluedart.com`, `shiprocket.co`) strictly from merchant-entered AWB numbers (no fabricated tracking IDs) plus printable shipping/return labels (`ShippingLabelService`).
- **Key Endpoints:** `/api/v1/stores/[storeId]/shipping/{settings,profiles,zones,rates}/*`, `/api/v1/stores/[storeId]/orders/[orderId]/shipments/{,label,status}`

---

### 10. `modules/tax` — Indian Statutory GST Engine & Legal Invoice Generation
- **Core Services & Repositories:** `TaxService`, `TaxRepository`, `invoice-html.ts`
- **Key Domain Logic:**
  - **GSTIN & Place-of-Supply (`determineSupply`):** Validates 15-char GSTINs (`gstin.ts`), maps Indian states/UT codes (`gst-states.ts`), and classifies supply as `INTRA_STATE` (seller state == buyer state → equal `CGST` + `SGST`), `INTER_STATE` (`IGST`), or `EXPORT` (outside India → zero-rated).
  - **Tax-Inclusive & Tax-Exclusive Math:** Computes exact integer basis-point GST across custom `gst_profiles` (0%, 3%, 5%, 12%, 18%, 28%, etc.) and 4/6/8-digit HSN codes, allocates basket discounts proportionally by line weight (`allocateByWeight`), and taxes shipping as composite supply (`SAC 9968`) at the highest line GST rate.
  - **Sequential FY Invoices:** Locks sequence per financial year (`tax_invoice_sequences`) to issue `INV-YYYY-XXXX` invoices with amount-in-words (`amount-in-words.ts`) and HTML/JSON/PDF output.
- **Key Endpoints:** `/api/v1/stores/[storeId]/tax/{settings,profiles,gst-profiles}/*`, `/api/v1/stores/[storeId]/orders/[orderId]/invoice`, `/api/v1/storefront/[storeSlug]/orders/[orderId]/invoice`

---

### 11. `modules/payments` — Razorpay Integration, HMAC Security, Refunds & Self-Healing Reconciliation
- **Core Services & Providers:** `PaymentService`, `PaymentAttemptService`, `ProviderPaymentService`, `PaymentCheckoutCoordinator`, `PaymentOrderIntegration`, `PaymentWebhookService`, `PaymentRecoveryService`, `RefundService`, `OrderCancellationRefundService`, `StorePaymentGatewayService`, `RazorpayPaymentProvider`, `RazorpayClient`
- **Key Domain Logic:**
  - **Payment FSM (`payments.status`):** `CREATED → PENDING | CANCELLED | FAILED`; `PENDING/PROCESSING → AUTHORIZED | CAPTURED | FAILED | CANCELLED | REQUIRES_RECONCILIATION`; `AUTHORIZED → CAPTURED | ...`; `CAPTURED → PARTIALLY_REFUNDED | REFUNDED`.
  - **Refund FSM:** `PENDING → PROCESSING → SUCCEEDED | FAILED | REQUIRES_RECONCILIATION`.
  - **Per-Store Gateway Credentials:** Stores can configure their own Razorpay `key_id`, `key_secret`, and `webhook_secret` via `StorePaymentGatewayService`, with automatic status reporting (`ACTIVE`, `TEST_MODE`, `INACTIVE`, `NOT_CONFIGURED`).
  - **Cryptographic Verification & Race Recovery:** Verifies checkout signatures (`razorpay-signature.ts`) and webhook HMAC-SHA256 signatures (`razorpay-webhook-signature.ts`), acquires 60-second processing leases in `payment_webhook_events`, orchestrates `completePurchaseWorkflow` (order + stock commit + invoice + gift card minting + events), and resolves duplicate-race or network-drop edge cases via `PaymentRecoveryService`.
- **Key Endpoints:** `/api/v1/stores/[storeId]/payments/*`, `/api/v1/storefront/[storeSlug]/checkout/[checkoutId]/payment/{,verify}`, `/api/v1/webhooks/payments/razorpay/{,[storeId]}`

---

### 12. `modules/orders` — Order Lifecycle, Fulfillment, Analytics & Notification Outbox
- **Core Services:** `OrderService`, `OrderStatusService`, `OrderLifecycleCoordinator`, `OrderCancellationCoordinator`, `OrderCancellationRecoveryService`, `ShipmentService`, `AnalyticsService`, `NotificationOutboxService`
- **Key Domain Logic:**
  - **Order State Machine (`orders.status`):** `PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED → COMPLETED`, with cancellation allowed only from `PENDING`, `CONFIRMED`, or `PROCESSING` (`CANCELLED` and `COMPLETED` are terminal).
  - **Separate Payment & Fulfillment Axes:** Tracks `paymentStatus` (`PENDING`, `AUTHORIZED`, `PAID`, `PARTIALLY_REFUNDED`, `REFUNDED`, `FAILED`) and `fulfillmentStatus` (`UNFULFILLED`, `PARTIALLY_FULFILLED`, `FULFILLED`, `CANCELLED`), plus an append-only `order_status_history` audit trail recording `CUSTOMER`, `MERCHANT`, or `SYSTEM` actors.
  - **Cancellation Orchestration:** Cancelling an order atomically releases inventory reservations and triggers gateway/stored-value refunds (`OrderCancellationCoordinator`).
  - **Merchant Analytics (`AnalyticsService`):** Powers `/merchant/analytics` and `/merchant` KPIs across preset/custom date ranges (`7d`, `30d`, `90d`, `current_month`, `previous_month`, `custom`) with prior-period comparison deltas, daily sales trends, order status/payment breakdowns, top products, customer lifetime value, and low-stock alerts.
- **Key Endpoints:** `/api/v1/stores/[storeId]/orders/*`, `/api/v1/stores/[storeId]/analytics/{overview,orders,products,customers}`, `/api/v1/stores/[storeId]/notifications/*`, `/api/v1/public/orders/*`

---

### 13. `modules/returns` — Reverse Logistics, Return Policy & Refund Routing
- **Core Services & Repositories:** `ReturnService`, `ReturnRepository`
- **Key Domain Logic:**
  - **Return Request FSM (`return_requests.status`):** `REQUESTED → APPROVED | REJECTED | CANCELLED`; `APPROVED → RECEIVED | REJECTED`; `RECEIVED → REFUNDED`. (`REJECTED`, `REFUNDED`, `CANCELLED` are terminal; only one open return per order at a time).
  - **Policy Enforcement (`return_policies`):** Validates return eligibility window (days since delivery), prevents over-returning quantities beyond purchased units, generates CSPRNG return numbers, and logs immutable `return_request_events`.
  - **Merchant Inspection & Refund Routing:** Merchants approve, mark parcel received (with restocking option), and issue refunds routed either back to **original payment gateway** or as **instant customer store credit** (plus customer return shipping label generation).
- **Key Endpoints:** `/api/v1/stores/[storeId]/returns/{,policy}`, `/api/v1/stores/[storeId]/returns/[returnId]/{approve,receive,refund,reject}`, `/api/v1/storefront/[storeSlug]/orders/[orderId]/returns/*`, `/api/v1/storefront/[storeSlug]/returns/[returnId]/label`

---

### 14. `modules/platform-admin` — Cross-Tenant Governance, RBAC, Financials & Operations
- **Core Services:** `PlatformAuthService`, `TenantManagementService`, `StoreMerchantService`, `PaymentsFinancialService`, `DashboardMetricsService`, `GlobalSearchService`, `GovernanceFlagsService`, `SecurityService`, `SystemHealthIncidentService`, `AuditService`
- **Key Domain Logic:**
  - **6 Granular Roles (`roles.ts`):** `super_admin`, `platform_admin`, `finance_admin`, `support_admin`, `security_admin`, `analyst`, enforcing 24 scoped `PlatformPermission` capabilities (`tenants:write`, `payments:reconcile`, `flags:write`, `security:write`, etc.).
  - **Platform Governance:** Controls `platform_plans`, `platform_subscriptions`, `platform_feature_flags`, `platform_system_settings`, `platform_audit_logs`, `platform_security_events`, and `platform_admin_sessions`.
- **Key Endpoints (served via `apps/platform-admin/app/api/platform/*`):** `/api/platform/{auth,dashboard,tenants,stores,merchants,subscriptions,payments,operations,security,audit-logs,governance,search,currencies}/*`

---

## 5. Shared Packages Breakdown (`packages/*`)

| Package | Role & Key Capabilities |
| :--- | :--- |
| **`@calcart/auth`** | Scrypt password hashing + timing-safe verification, password policy validation, SHA-256 hashed session tokens (`sessions.token_hash`), HttpOnly cookie serialization (`calcart_session`, `sc_<slug>_session`), password reset & email verification tokens, and `ApiKeyService` (`cc_live_` / `cc_test_` keys). |
| **`@calcart/config`** | Fail-fast environment validation (`DATABASE_URL`, `AUTH_SECRET` >= 32 chars in staging/prod, HTTPS `APP_URL` in prod), Resend email config, and worker scheduler parameters. |
| **`@calcart/db`** | PostgreSQL `pg` connection pool with `withTransaction`, health checks, `generateUuidV7()`, advisory-locked SQL migration runner (59 migrations / 90 tables), `seedDemo` (`artisan-store` with products, discounts, currencies, domain, subscription), domain schemas/repositories, and `initializeOutboundWebhookListener`. |
| **`@calcart/email`** | Resend email client + 10+ responsive HTML/text templates (Order Confirmation + **A4 PDF receipt attachment via `pdf-lib`**, Fulfillment, Cancellation, Refund, Return Lifecycle, Abandoned Cart Recovery, Gift Card Delivery, Merchant New Order, Low Stock, Welcome, Staff Invitations, Customer Verification, Password Resets). |
| **`@calcart/event-bus`** | Typed in-process `InMemoryEventBus` (`globalEventBus`) publishing `order.created`, `order.paid`, `order.fulfilled`, `shipment.delivered`, `return.received` to subscribers including the webhook outbox. |
| **`@calcart/tenant`** | `StoreRole` hierarchy (`owner > admin > staff`), `requireStoreAccess`, `isPlatformAdmin`, `parseHostname` (platform apex, reserved subdomains `www`/`app`/`admin`/`api`, store subdomains, custom domains), and `resolveStoreFromHostname`. |
| **`@calcart/types`** | Standardized `ApiResponse<T>` envelopes, cursor pagination DTOs, currency metadata (`KNOWN_CURRENCIES`: INR, USD, EUR, GBP, AED, CAD, AUD, SGD, JPY, CHF, SAR, QAR, NZD, HKD), and live **Frankfurter FX API client** (`fetchFrankfurterRates` with v2/v1 fallback & 15-min cache). |
| **`@calcart/ui`** | Shared React UI design primitives (`Button`, `Input`, `FormField`, `Card`, `Badge`, `Dialog`, `Table`, `Alert`, `LoadingIndicator`, `EmptyState`, `Pagination`) + CSS design tokens. |
| **`@calcart/validation`** | Validation contracts (`Validator<T>`) and `webhook-url-validator.ts` with full **SSRF protection** (syntax checks + DNS resolution rejecting loopback, private RFC1918, carrier-grade NAT, link-local/cloud metadata, IPv4-mapped IPv6, and multicast ranges). |

---

## 6. The 3 Deployable Applications (`apps/*`)

### 1. `apps/web` — Platform Landing, Merchant Console & Multi-Tenant Storefronts
- **Base Path & Hosting:** Configured with `basePath: "/calcart"` (`next.config.ts`) and managed via PM2 (`ecosystem.config.cjs`, `calcart-web` on port `3008` in production / `3000` in dev) with GitHub Actions CI (`ci.yml`) and VPS deployment (`deploy.yml`).
- **3 Distinct User Experiences:**
  1. **Platform Marketing Experience (`/`):** 8 animated sections (`HeroOpening`, `BrandPhilosophy`, `StorefrontShowcase`, `HorizontalStory`, `CommerceOperations`, `VisualProof`, `GrowthStory`, `FinalCTA`) with `NovaCommerceScene` kinetic particle canvas.
  2. **Merchant Portal (`/merchant/*` — 25+ pages):** `MerchantShell` sidebar spanning Overview, Products (with CSV import/export & option publishing), Collections, Inventory, Discounts, Shipping, Tax & GST, Orders, Returns, Customers & Newsletter, Analytics, Reviews, Stores, **Store Theme**, **Landing Page Studio**, Custom Domains, Team & Members, Settings (including multi-currency, Razorpay gateway, support email, lifecycle), Developer API & Webhooks, Onboarding, and Account/Auth.
  3. **Multi-Tenant Storefronts (`/stores/[storeSlug]/*` or `<custom-domain>/*`):** `StorefrontShell` (Atelier + 6 Design System Themes), Dynamic Landing Page, Catalog with faceted sidebar/chips/quick-view modal/recently viewed shelf, Product Detail with exact variant matching & verified reviews, Slide-out Cart Drawer (zero layout-shift updates), Multi-Step Checkout (addresses, shipping quotes, GST breakdown, discounts, gift cards, store credit, Razorpay/COD), Gift Cards Hub, Wishlist, Customer Account/Orders/Returns, and Email Verification.

### 2. `apps/platform-admin` — Super-Admin Operations & Governance Console (Port `3001`)
- Dedicated Next.js application (`16` pages, `21` API routes) with `AdminShell`, `Cmd+K` Global Search, currency selector, and dark operations UI:
  - Command Center (`/dashboard`), Commerce Analytics (`/analytics`), Tenants (`/tenants`), Stores Directory (`/stores`), Merchants & Users (`/merchants`), Subscriptions & Billing (`/subscriptions`), Payment Operations & Reconciliation (`/payments`), Operations & Incidents (`/operations`), Security & Active Sessions (`/security`), Audit Trail (`/audit-logs`), and Feature Flags & System Settings (`/governance`).

### 3. `apps/worker` — Self-Healing Background Daemon
- Runs `PaymentRecoveryScheduler` executing **7 cyclic jobs** (`startWorker`, `JOB_CONCURRENCY`, `PAYMENT_RECOVERY_POLL_INTERVAL`) and listening to `globalEventBus` for outbound webhooks:
  1. **`WebhookRecoveryJob`**: Reclaims Razorpay webhook events stuck in `PROCESSING` past the 60s lease timeout.
  2. **`PaymentRecoveryJob`**: Finalizes orphaned `CAPTURED` payments missing orders and reconciles `REQUIRES_RECONCILIATION` states with Razorpay.
  3. **`OrderCancellationRecoveryJob`**: Recovers incomplete stock releases or refunds from interrupted order cancellations.
  4. **`InventoryExpirationRecoveryJob`**: Releases expired `ACTIVE` checkout stock reservations back to available inventory.
  5. **`NotificationDispatchJob`**: Processes `notification_outbox` retries and sends queued transactional emails via Resend.
  6. **`CartCleanupJob`**: Marks stale carts `ABANDONED`, triggers recovery emails, and cleans expired carts.
  7. **`WebhookDispatchJob`**: Signs and delivers store outbound webhook events with retry backoff.

---

## 7. Security & Hardening Highlights (Great Credibility Points for Demo)

- **Per-Request CSP Nonces (`middleware.ts`, `security-headers.ts`)**: Cryptographically random base64 nonce per HTML response with `'strict-dynamic'`, strict `frame-src`/`img-src`/`connect-src` allowlists (`STOREFRONT_IMAGE_ORIGINS` + Razorpay + YouTube/Vimeo), HSTS, `nosniff`, and `SAMEORIGIN`.
- **Session & Auth Hardening**: Sessions store only `token_hash` (legacy unhashed sessions revoked in migration `0059`), timing-safe `scrypt` password hashes, isolated storefront customer sessions per store (`sc_<slug>_session`), and dual-factor sliding-window rate limiting (`AUTH_RATE_LIMIT`, `PAYMENT_VERIFY_RATE_LIMIT`, `CODE_ATTEMPT_RATE_LIMIT`, `REVIEW_REPORT_RATE_LIMIT`) with trusted proxy IP resolution (`TRUSTED_PROXY`).
- **Upload & Webhook Safety**: Zip-bomb defenses + magic-byte checks + XSS payload quarantine (`uploadResponseHeaders` serves active HTML/SVG as sandboxed `application/octet-stream` attachments), plus DNS-validated SSRF blocking on webhook URLs.

---

## 8. Suggested Demo Video Storyboard (Scene-by-Scene Structure for Transcript Generator)

Use this 5-act flow to structure a 3–5 minute product demo or technical walkthrough video:

| Act | Scene & Route | What to Show on Screen | Key Narrative Points |
| :--- | :--- | :--- | :--- |
| **Act 1: The Vision & Platform Entry** | `/` | Scroll through `HeroOpening`, `StorefrontShowcase`, `HorizontalStory`, and `CommerceOperations` constellation graph. | Introduce **Cal Cart**: not a toy clone, but a multi-tenant modular commerce OS with 14 domain modules, strict tenant isolation, and production-grade payments, GST tax, and background recovery. |
| **Act 2: Landing Page Studio & Design Themes** *(Star Highlight)* | `/merchant/landing-page` & `/merchant/theme` | 1. Switch across Desktop / Tablet (`768px`) / Mobile (`390px`) frames.<br>2. Open **Page Tree**, drag an element *beside* another on the canvas to auto-create a side-by-side Row.<br>3. Nest inside a Container, open **AnimationPicker** (preview e.g. *Blur Slide Up* / *Spring Pop*) & **FontPickerModal**.<br>4. Switch Design Theme from *Rustic Heritage* → *Bold Contemporary* or *Funky Pop* / *Neo Modern* in `/merchant/theme`, toggle Light/Dark, hit **Undo (`Ctrl+Z`)**, then click **Publish** (`vN`). | Show how merchants craft bespoke storefronts visually with 12 sections, 22 elements, 35 animation presets, 16 fonts, and 6 distinct Design System Themes—with live WYSIWYG parity, 50-step undo/redo, and zero-risk draft/publish versioning. |
| **Act 3: Merchandising & Storefront Experience** | `/merchant/products` → `/stores/[storeSlug]` | 1. Show a multi-option product with **Option-Level Standalone Publishing** (`Color` variants published as separate grid cards) + **CSV Import/Export**.<br>2. On the live storefront, switch **Currency** (synced live via Frankfurter API), toggle **Appearance** (if enabled), filter the catalog, use **Quick View**, add to **Wishlist** & **Cart Drawer** (zero layout shift). | Highlight real catalog engineering: option-level standalone storefront listings sharing real-time inventory, multi-currency conversion, and smooth Atelier UX. |
| **Act 4: Concurrency-Safe Checkout, GST, Stored Value & Post-Purchase** | `/stores/[storeSlug]/checkout` → `/merchant/orders/[orderId]` | 1. Enter Indian shipping address → show live **Zone Shipping Quote** + automatic **CGST/SGST vs IGST** calculation.<br>2. Apply a promo code + stack a **Gift Card** / **Store Credit**.<br>3. Complete via **Razorpay** (or **COD**), view **Order Confirmation**, download **GST Invoice (`INV-YYYY-XXXX`) / PDF Receipt**.<br>4. In Merchant Console: dispatch via **Delhivery/Blue Dart/Shiprocket** preset, verify **Verified Buyer Review**, and process a **Return → Store Credit Refund**. | Emphasize end-to-end financial correctness: `SELECT FOR UPDATE` stock reservations, HMAC-SHA256 payment/webhook verification, statutory Indian GST snapshots, and full reverse logistics. |
| **Act 5: Developer Platform, Worker Resilience & Super-Admin Center** | `/merchant/developer` & `localhost:3001` (`apps/platform-admin`) | 1. Generate a scoped `cc_live_` API key and register a webhook (`order.created`, `order.paid`) in Developer Settings.<br>2. Briefly spotlight `apps/worker` (7 self-healing recovery/dispatch jobs).<br>3. Switch to **Platform Admin Control Center** (port 3001): press `Cmd+K` Global Search, inspect Tenants/Stores, Payment Reconciliation, Feature Flags, Security Sessions, and Operations Health. | Close on enterprise readiness: headless OpenAPI + SSRF-safe webhooks, automated background recovery for payments/stock/carts, and complete cross-tenant super-admin governance. |
