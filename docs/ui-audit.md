# Med Bazar — Phase 1 UI/UX & Architecture Audit

> **Status:** Phase 1 Complete (no application code modified).  
> **Reference mockups:** Extracted from uploaded archive to `docs/design/`:
> - `docs/design/MedBazar-1-pharmacy-dashboard.jpg`
> - `docs/design/MedBazar-2-admin-dashboard.jpg`
> - `docs/design/MedBazar-3-customer-marketplace.jpg`

---

## 1. Project Snapshot

| Area | Details |
| --- | --- |
| Stack | React 18.3, TypeScript 5.5, Vite 5.4, Tailwind CSS 3.4, React Router 6.26, `lucide-react` 0.446, `clsx` + `tailwind-merge`, `i18next` + `react-i18next` (`en`, `hi`, `mr`) |
| Backend | Node.js / Express 5 / TypeScript / Prisma 5 / PostgreSQL (`backend/src/routes/index.ts` mounts 19+ module routers) |
| Chart Library | **None installed.** Existing charts in `PharmacyDashboardPage.tsx`, `PharmacyReportsPage.tsx`, and `PharmacyInventoryAiPage.tsx` are hand-coded inline `<svg>` elements. |
| Theme / Dark Mode | No `darkMode` class toggle configured in `tailwind.config.js` (only one stray `dark:` class in `MockModeToggle.tsx`). Topbar theme toggle requested in Phase 2 will require `darkMode: 'class'` + CSS variables. |
| Design Tokens | `tailwind.config.js` defines `brand` (teal `#14b8a6`/`#0d9488`), `pharmacy` (green), `sand` (`#FAF8F5`–`#C8BEA7`), and `pine` (`#F1F8F4`–`#0E241B`). No CSS custom properties in `src/index.css`. |
| State & Contexts | `AuthContext`, `AuthModalContext`, `CartContext`, `PharmacyScopeContext` (inside `PharmacyDashboardLayout.tsx`), `ToastProvider`. |
| Data Mode Switch | Controlled by `isMockMode()` / `setMockMode()` in `src/services/api/client.ts` (key: `medbazar_mock_mode`, env: `VITE_USE_MOCK`, `VITE_API_URL`) with a custom window event `medbazar:mock-mode-changed` and UI widget `MockModeToggle.tsx`. |
| Working Tree Risk | `git status` shows **~55 pre-existing modified files** across `backend/`, `prisma/seed.ts`, `progress.md`, and `src/`. Cleanly separating or committing/stashing that baseline should be confirmed before Phase 2 commits. |

---

## 2. Folder Structure (Frontend `src/`)

```text
src/
├── App.tsx                       # BrowserRouter, all portal routes, global AuthModal & MedBazarChatbot
├── i18n.ts                       # i18next config (en, hi, mr) + backend language sync
├── index.css                     # Tailwind directives, base body styles, focus-visible, scrollbars, reduced-motion
├── main.tsx                      # Entry point
├── components/
│   ├── auth/AuthModal.tsx        # 34 KB modal (login/signup/Google OAuth)
│   ├── chat/MedBazarChatbot.tsx  # 24 KB floating multilingual AI assistant
│   ├── search/SmartSearchBar.tsx # 17 KB autocomplete search with typo suggestions & recent searches
│   └── ui/                       # 19 shared primitives (Badge, Breadcrumbs, Button, Card, ConfirmationDialog, EmptyState, ErrorState, Input, LanguageSelector, LoadingState, MockModeToggle, Modal, Pagination, PasswordInput, SearchInput, Select, Table, Tabs, Toast)
├── context/                      # AuthContext, AuthModalContext, CartContext
├── hooks/useApi.ts               # Generic useApiQuery / useApiMutation hooks (currently unused by pages!)
├── layouts/                      # AdminLayout, CustomerLayout, PharmacyDashboardLayout
├── locales/{en,hi,mr}/           # 7 JSON namespaces each (common, landing, auth, customer, pharmacy, admin, chatbot)
├── pages/
│   ├── PortalLauncherPage.tsx    # "/" root launcher
│   ├── auth/                     # 4 pages (Login, Register, ForgotPassword, ResetPassword)
│   ├── admin/                    # 10 pages
│   ├── customer/                 # 11 pages
│   └── pharmacy/                 # 13 pages
├── services/api/                 # 29 files (client.ts, mockData.ts, *Api.ts, legacy *Service.ts re-export shims, adminService.ts)
└── types/index.ts                # Shared domain types
```

---

## 3. Routes & Current Layouts by Portal

### A. Entry & Authentication Routes (no portal shell)

| Route | Component | Lines | API / Contexts | i18n | Current Layout |
| --- | --- | ---: | --- | :---: | --- |
| `/` | `PortalLauncherPage` | 191 | `useAuth`, `useAuthModal` | Yes | Dark slate (`bg-slate-900`) sticky header + centered 3-portal card grid + `MockModeToggle`. |
| `/login` | `LoginPage` | 340 | `useAuth` | Yes | Centered card on `bg-sand-50`, teal `brand-600` accents. |
| `/register` | `RegisterPage` | 482 | `useAuth` | Yes | Centered card on `bg-sand-50`, teal `brand-600` accents. |
| `/register-pharmacy` | `PharmacyOnboardingPage` (`standalone`) | 882 | `verificationApi`, `useAuth` | No | Multi-step KYC/license onboarding flow. |
| `/forgot-password` | `ForgotPasswordPage` | 246 | `authApi` | Yes | Centered single-column form card on `bg-sand-50`. |
| `/reset-password` | `ResetPasswordPage` | 278 | `authApi` | Yes | Centered single-column form card on `bg-sand-50`. |

### B. Customer Portal (`CustomerLayout.tsx` — Top utility bar + sticky 2-tier header + mobile bottom nav + dark slate footer)

| Route | Component | Lines | API / Contexts | i18n | Current Layout & Notes |
| --- | --- | ---: | --- | :---: | --- |
| `/customer` | `CustomerDashboardPage` | 429 | `medicineService`, `inventoryApi`, `pharmacyApi`, `useCart` | Yes | Light `sand-100` hero with embedded `SmartSearchBar` + branch dropdown, 6-category grid, 6 featured medicines, 3 pharmacies. **Gap vs mockup:** mockup uses dark `#0B3B36` hero banner, single-row topnav (`Search`, `Upload prescription`, `Cart (n)`), horizontal category chips, 4-col product grid with sage image boxes & lime `Add` button. |
| `/customer/medicines` | `MedicineCatalogPage` | 788 | `searchApi`, `useCart` | Yes | Header + `SmartSearchBar` + typo banner + category pills + secondary filters (Rx, in-stock, brand, dosage form, sort) + product grid. Uses a custom raw modal (`fixed inset-0`) instead of shared `Modal`. |
| `/customer/medicines/:id` | `MedicineDetailPage` | 379 | `inventoryApi`, `medicineService`, `useCart` | Yes | Breadcrumbs + product image/details + branch availability + add to cart. |
| `/customer/pharmacies` | `PharmacyListPage` | 300 | `pharmacyApi`, `useCart` | Yes | Breadcrumbs + branch/pharmacy directory (includes raw `<table>`). |
| `/customer/cart` | `CartPage` | 313 | `useCart` | Yes | Breadcrumbs + cart items list + summary panel. |
| `/customer/checkout` | `CheckoutPage` | 775 | `loyaltyApi`, `orderApi`, `prescriptionApi`, `useCart`, `useAuth` | Yes | Multi-section checkout (address, Rx upload/link, loyalty points, payment, summary). |
| `/customer/prescriptions` | `PrescriptionsPage` | 280 | `prescriptionApi`, `useCart` | Yes | Breadcrumbs + Rx upload form + prescriptions table (raw `<table>`). |
| `/customer/orders` | `OrderListPage` | 279 | `orderApi` | Yes | Breadcrumbs + order history table (raw `<table>`). |
| `/customer/orders/:id` | `OrderDetailPage` | 379 | `orderApi`, `useCart` | Yes | Breadcrumbs + order timeline/status + items table (raw `<table>`). |
| `/customer/wallet` | `CustomerWalletPage` | 371 | `loyaltyApi` | No | Loyalty points balance, redemption info, transaction ledger (raw `<table>`). **Not translated (`i18n: false`).** |
| `/customer/profile` | `ProfilePage` | 812 | `authApi`, `notificationApi`, `orderApi`, `prescriptionApi`, `useAuth` | Yes | Tabbed profile, addresses, notification preferences, orders/Rx summary. |

### C. Pharmacy Portal (`PharmacyDashboardLayout.tsx` — Fixed `bg-slate-950` sidebar + white topbar with Pharmacy/Branch selectors)

| Route | Component | Lines | API / Contexts | i18n | Current Layout & Notes |
| --- | --- | ---: | --- | :---: | --- |
| `/pharmacy` | `PharmacyDashboardPage` | 464 | `reportApi`, `orderApi`, `prescriptionApi`, `inventoryApi`, `usePharmacyScope` | Yes | 7 KPI cards (Sales, Online, Offline, Orders, Pending Rx, Low Stock, Expiring), inline SVG sales line chart (**hard-coded `salesData`!**), recent orders & low stock tables (raw `<table>`). **Gap vs mockup:** mockup has `#0B3B36` sidebar with grouped collapsible nav (`Inventory` -> `Medicines`, `Categories`, `Brands`, `Batches`, `Stock Levels`, `Expiry Management`), 6-tile Quick Actions card, 8 KPI cards (4x2), Sales vs Purchase chart (`Daily/Weekly/Monthly/Yearly`), Inventory-by-category donut chart, Expiring-soon table. |
| `/pharmacy/orders` | `PharmacyOrdersPage` | 392 | `orderApi`, `usePharmacyScope` | Yes | Filter toolbar (search, status, branch, date) + compact raw `<table>` + detail modal. |
| `/pharmacy/pos` | `PharmacyPosPage` | 906 | `inventoryApi`, `medicineApi`, `posApi`, `userApi`, `usePharmacyScope` | Yes | Active POS vs Sales History tabs; 3-col layout (search left, cart/totals right) with barcode search and payment controls. Needs visual & ergonomics polish toward fast grid-left / cart-right / large lime `Complete sale` button. |
| `/pharmacy/inventory` | `PharmacyInventoryPage` | 749 | `inventoryApi`, `medicineApi`, `pharmacyApi`, `usePharmacyScope` | Yes | Single table combining stock levels, expiry filter, category filter, plus modals for Add Stock, Stock Adjustment, and Inter-branch Transfer. |
| `/pharmacy/ai-inventory` | `PharmacyInventoryAiPage` | 1740 | `inventoryAiApi`, `pharmacyApi`, `usePharmacyScope`, `useAuth` | Yes | Large tabbed AI forecasting workspace with inline SVG forecast chart (uses hard-coded `#1B4332`, `#0d9488`, `#14b8a6`, `#94A3B8`, `#DDD5C2`). |
| `/pharmacy/prescriptions` | `PharmacyPrescriptionsPage` | 421 | `prescriptionApi`, `usePharmacyScope`, `useAuth` | Yes | Pharmacist Rx verification queue (raw `<table>`) + review modal. |
| `/pharmacy/customers` | `PharmacyCustomersPage` | 171 | `orderApi`, `userApi`, `usePharmacyScope` | Yes | Customer directory table (raw `<table>`). |
| `/pharmacy/purchases` | `PharmacyPurchasesPage` | 393 | `medicineApi`, `purchaseApi`, `supplierApi`, `usePharmacyScope` | Yes | Purchase Orders & supplier creation (raw `<table>` + modals). |
| `/pharmacy/deliveries` | `PharmacyDeliveriesPage` | 1234 | `deliveryApi` | Yes | Delivery queue, rider assignment, status tracking, proof of delivery (raw `<table>` + modals). Note: does not consume `usePharmacyScope`. |
| `/pharmacy/reports` | `PharmacyReportsPage` | 729 | `pharmacyApi`, `reportApi`, `usePharmacyScope`, `useAuth` | Yes | Branch/period selectors, KPI cards, inline SVG revenue chart (hard-coded `#1B4332`, `#DDD5C2`), online/offline split, inventory valuation. |
| `/pharmacy/staff` | `PharmacyStaffPage` | 401 | `userApi`, `usePharmacyScope` | Yes | Staff table (raw `<table>`) + add/edit modals. |
| `/pharmacy/onboarding` | `PharmacyOnboardingPage` | 882 | `verificationApi`, `useAuth` | No | In-portal KYC/document submission & status tracker. **Not translated (`i18n: false`).** |
| `/pharmacy/settings` | `PharmacySettingsPage` | 474 | `notificationApi`, `pharmacyApi`, `usePharmacyScope` | Yes | Store settings & notification preferences (does not reuse `Card`, `Input`, `Button`). |

> **Sub-views requested in Phase 3 that are NOT yet dedicated routes:**  
> `categories`, `brands`, `units`, `batches`, `stock levels/adjustments/transfers`, `expiry management`, `barcode`, `finance`.  
> Currently, batches/adjustments/transfers/expiry live partly inside `PharmacyInventoryPage.tsx` modals/filters, and `finance` overlaps with `PharmacyReportsPage.tsx`. In Phase 2/3, we should check with the user whether to expose these as dedicated `/pharmacy/inventory/*` tabs/routes reusing existing APIs (`inventoryApi`, `medicineApi`, `reportApi`) with clear empty states where backend endpoints don't exist yet (no separate `brands`/`units`/`audit-log` routers in `backend/src/routes/index.ts`).

### D. Admin Portal (`AdminLayout.tsx` — Fixed `bg-slate-950` sidebar + white topbar)

| Route | Component | Lines | API / Contexts | i18n | Current Layout & Notes |
| --- | --- | ---: | --- | :---: | --- |
| `/admin` | `AdminOverviewPage` | 410 | `adminService` | Yes | 6 KPI cards (`xl:grid-cols-6`), Registered Pharmacy Network `Table`, recent activity feed. **Gap vs mockup:** mockup has `#0B3B36` sidebar (`PLATFORM`: Overview, Pharmacies, Users, Approvals; `INSIGHTS`: Analytics, Audit log), topbar search, `Export` + lime `Add pharmacy` buttons, 4 KPI cards with soft lime icons, `Pharmacies` table (`Active`/`In review`/`Suspended` pills) + `Pending approvals` card with `Review` buttons. |
| `/admin/pharmacies` | `AdminPharmaciesPage` | 652 | `adminService` | Yes | Search/filter/paginate table + onboarding & edit modals. |
| `/admin/verifications` | `AdminVerificationPage` | 649 | `verificationApi` | No | License/KYC approval queue with review modal. **Not translated.** |
| `/admin/pharmacies/:id` | `PharmacyDetailsPage` | 615 | `adminService` | Yes | Tabbed pharmacy detail (info, branches, staff, activity, status actions). |
| `/admin/branches` | `AdminBranchesPage` | 441 | `adminService` | Yes | Branch network table + CRUD modals. |
| `/admin/users` | `AdminUsersPage` | 557 | `adminService` | Yes | Users table + role/status management modals. |
| `/admin/medicines` | `AdminMedicinesPage` | 542 | `adminService`, `medicineApi` | Yes | Global medicine catalogue CRUD table + modals. |
| `/admin/reports` | `AdminReportsPage` | 449 | `adminService`, `reportApi` | Yes | Platform analytics KPIs & tables. |
| `/admin/loyalty` | `AdminLoyaltyPage` | 612 | `loyaltyApi` | No | Loyalty rules, campaigns, redemptions. **Not translated.** |
| `/admin/settings` | `AdminSettingsPage` | 830 | `adminService`, `aiApi`, `notificationApi` | Yes | Tabbed platform, AI, and notification settings. |

> **Admin route note:** No dedicated `/admin/audit-log` route exists yet (currently activities are shown on `AdminOverviewPage` and `PharmacyDetailsPage`). Backend `routes/index.ts` has no standalone `/audit-log` router.

---

## 4. Shared Components Audit

### Existing Reusable Components (`src/components/ui/`)
1. `Badge.tsx` — pill badges (`success`, `warning`, `danger`, `info`, `neutral`, `brand`; optional dot). Will map directly to `StatusPill`.
2. `Breadcrumbs.tsx` — trail with Home icon.
3. `Button.tsx` — `primary`, `secondary`, `outline`, `danger`, `ghost`, `success` + `sm`/`md`/`lg` + `isLoading`.
4. `Card.tsx` — `Card`, `CardHeader`, `CardBody`, `CardFooter` (currently `rounded-lg border-sand-300 shadow-sm`).
5. `ConfirmationDialog.tsx` — wraps `Modal`.
6. `EmptyState.tsx`, `ErrorState.tsx`, `LoadingState.tsx`.
7. `Input.tsx`, `PasswordInput.tsx`, `SearchInput.tsx`, `Select.tsx`.
8. `LanguageSelector.tsx`, `MockModeToggle.tsx`.
9. `Modal.tsx` — Escape key, body scroll lock, sizes `sm`–`full`.
10. `Pagination.tsx`.
11. `Table.tsx` — composable `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell` (not sortable, no sticky header, no built-in loading/empty state).
12. `Tabs.tsx` — `line` and `pills` variants.
13. `Toast.tsx` — context-based toast stack.

### Missing Shared Components (needed for Phase 2)
- `AppShell` (unified sidebar + topbar shell shared by Pharmacy and Admin)
- `Sidebar` (collapsible groups, 3px lime active bar, tablet icon-rail collapse, mobile drawer)
- `Topbar` (breadcrumb/search, notifications popover, theme toggle, language selector, MockModeToggle, user menu)
- `PageHeader` (22px/600 title, muted subtitle, right actions)
- `KpiCard` (label, value, delta trend, soft-tinted icon square in 6 tints: lime/green/blue/orange/red/grey)
- `QuickAction` (soft-tinted square icon tile + label)
- `Textarea` (matching `Input` & `Select`)
- `DataTable` (wrapping `Table` with sticky header, sortable columns, empty/loading/error states, pagination slot)
- `StatusPill` (refactor/extend `Badge` for target mockup status pills: Active/In review/Suspended/Critical/Soon/Monitor)
- `SegmentedControl` (for `Daily / Weekly / Monthly / Yearly` chart toggle)
- `Drawer` (companion to `Modal` for mobile/detail panels)
- `ProductCard` (marketplace card matching `MedBazar-3`: sage image box, title, pack subtitle, price, lime `Add` button)
- `Skeleton` loaders (card, KPI, table row, product card)
- `ChartCard` (header, subtitle, segmented control slot, responsive SVG area/line & donut chart primitives — since no chart library is installed, or we can confirm whether to add `recharts`)

### Duplicated Patterns Across Pages
- **Raw `<table>` tags:** Found in **24+ pages** — including most Pharmacy pages (`PharmacyOrdersPage`, `PharmacyInventoryPage`, `PharmacyCustomersPage`, `PharmacyPrescriptionsPage`, `PharmacyPurchasesPage`, `PharmacyDeliveriesPage`, `PharmacyPosPage`, `PharmacyStaffPage`, `PharmacyDashboardPage`) and Customer pages (`OrderListPage`, `OrderDetailPage`, `PharmacyListPage`, `PrescriptionsPage`, `CustomerWalletPage`), which bypass `src/components/ui/Table.tsx`.
- **Ad-hoc KPI cards:** Re-implemented inline with inconsistent spacing, font weights (`font-bold` vs `font-extrabold`), label casing, and icon placement across `PharmacyDashboardPage`, `PharmacyReportsPage`, `AdminOverviewPage`, `AdminReportsPage`, `PharmacyInventoryAiPage`.
- **Ad-hoc Page Headers:** Every page builds its own header bar with differing border colors (`border-sand-300` vs `border-gray-200`), sizes (`text-xl` to `text-3xl`), and padding.
- **Ad-hoc Forms & Buttons:** `PharmacySettingsPage`, `PharmacyInventoryPage`, `PharmacyOrdersPage`, `PharmacyPosPage`, `CustomerWalletPage`, `CheckoutPage`, and `CartPage` frequently render raw `<input>`, `<select>`, and `<button>` elements instead of shared `Input`/`Select`/`Button`.
- **Custom Modal:** `MedicineCatalogPage.tsx` still contains a raw `fixed inset-0` overlay instead of shared `Modal`.
- **Sidebar & Topbar Shells:** `AdminLayout.tsx` and `PharmacyDashboardLayout.tsx` duplicate desktop sidebar, collapse logic, mobile drawer, header chrome, and exit links with divergent styling.

---

## 5. Current Colours, Fonts & Inconsistencies

### Observed Tailwind Colour Usage (counts across `src/`)
| Family | Occurrences | Notes |
| --- | ---: | --- |
| `gray` | 1,830 | Default neutral text/borders (diverges from `#0F172A`/`#64748B` slate tokens) |
| `sand` | 994 | Warm beige theme (`#FAF8F5`–`#C8BEA7`), **must shift to `#F5F5F6` / `#E8EAEC`** |
| `pine` | 529 | Dark green (`#1B4332`), **shift to `#0B3B36` / `#12493F` / `#134436`** |
| `brand` | 393 | Teal (`#14b8a6`/`#0d9488`) used as primary action across Customer & Admin (vs target **lime `#C6F24E`**) |
| `emerald` / `red` / `amber` / `blue` / `sky` / `purple` / `slate` | 235 / 213 / 98 / 11 / 10 / 7 / 128 | Mixed semantic shades; `slate-950` used for both admin/pharmacy sidebars instead of `#0B3B36`. |

### Hard-Coded Hex Colours in `src/`
- `src/index.css`: `#0d9488`, `#F5F2EB`, `#DDD5C2`, `#C8BEA7`
- `PharmacyDashboardPage.tsx`: `#1B4332`, `#143427`, `#DDD5C2`, `#FFFFFF` (SVG chart)
- `PharmacyReportsPage.tsx`: `#1B4332`, `#DDD5C2`, `#FFFFFF` (SVG chart)
- `PharmacyInventoryAiPage.tsx`: `#1B4332`, `#0d9488`, `#14b8a6`, `#94A3B8`, `#DDD5C2` (SVG chart)
- `AuthModal.tsx`: Google brand SVG colors (`#4285F4`, `#34A853`, `#FBBC05`, `#EA4335`) — intentional third-party mark.
- *(False positive in scan: `#84920` in `PrescriptionsPage.tsx` is placeholder text `MMC Reg #84920`.)*

### Typography & Icons
- **Fonts:** `Inter` (300–700) and `JetBrains Mono` loaded via Google Fonts in `index.html`. Target spec calls for `Inter` (400/500/600/700) with crisp hierarchy (`22px/600` page title, `15px/600` card title, `24px/600` KPI value, `14px` body, `12–13px` labels). Currently pages over-use `font-mono` uppercase micro-labels (`text-[10px]`/`text-[11px]`), `font-extrabold`, and inconsistent heading sizes.
- **Icons:** `lucide-react` is the only icon library used (no emoji found in `src/` TSX/TS outside locales/mockData). Stroke width is currently the Lucide default (`2`) instead of the target `1.7`.
- **Border Radius & Shadows:** Currently mix of `rounded`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-2xl` with `shadow-sm`/`shadow-md`/`shadow-xl`. Target is clean `12px` (`rounded-xl`) cards with `1px solid #E8EAEC` and no heavy shadows.

---

## 6. Risks: UI Tightly Coupled to Data / API Logic

1. **Hard-coded Chart Data in `PharmacyDashboardPage.tsx`:** Lines 114–122 use a static `salesData` array for the hourly sales line chart in both Mock Mode and Real API Mode. Must be driven by `reportApi` telemetry or explicitly labeled/empty when unavailable.
2. **Hard-coded User/Badges/Notifications in Layouts:**
   - `PharmacyDashboardLayout.tsx` renders static `Dr. Suresh Mehta` / `SM` / `Apothecary Healthcare`, static nav badges (`orders: '2'`, `prescriptions: '1'`), static notification popover items, and its `Sign Out` link (`<Link to="/login">`) does **not** call `logout()`.
   - `AdminLayout.tsx` renders static `Platform Superadmin` / `A` and an unwired bell icon.
3. **Unused `useApiQuery` / `useApiMutation` Hooks:** All pages perform manual `useEffect` + `useState` fetches with inconsistent loading/error handling (and no abort/cancellation on rapid branch switches or Mock/Real mode toggles).
4. **Inconsistent `medbazar:mock-mode-changed` Handling:** `PharmacyDashboardLayout` and `MockModeToggle` listen for mode changes, but many individual pages do not automatically re-fetch on toggle without a route change/reload.
5. **Direct Service Split & Legacy Shims:**
   - `src/services/api/` has both `*Api.ts` and thin `*Service.ts` re-export facades (`medicineService`, `inventoryService`, etc.), creating mixed import styles across pages.
   - `adminService.ts` mixes Real API delegation (`pharmacyApi`, `medicineApi`, `userApi`, `reportApi` when `!isMockMode()`) with `localStorage` + `MOCK_*` state in Mock Mode.
6. **Hard-coded Expiry Fallback:** `PharmacyInventoryPage.tsx` line 81 defaults missing expiry dates to `'2027-08-31'`, masking missing batch data.
7. **Incomplete i18n Coverage:** 4 pages (`CustomerWalletPage`, `PharmacyOnboardingPage`, `AdminVerificationPage`, `AdminLoyaltyPage`) do not use `useTranslation`. Redesign must preserve existing `t(...)` keys on all translated pages and avoid regressing Hindi/Marathi layouts.
8. **Missing Backend Endpoints for Requested Sub-Modules:** `backend/src/routes/index.ts` has no dedicated routers for `brands`, `units`, `barcode`, or `audit-log`. Any UI views added for these must gracefully degrade or reuse existing `medicine`/`inventory`/`report`/activity data rather than fabricating fake live API responses.
9. **Pre-existing Dirty Working Tree:** ~55 files already have uncommitted changes. Phase 2+ commits should be cleanly scoped per phase/portal without accidentally reverting or entangling prior work.
10. **No Charting Dependency:** Adding `recharts` is optional vs lightweight accessible SVG `ChartCard` components — needs confirmation before adding a new npm dependency.

---

## 7. Proposed Implementation Plan (Awaiting Approval Before Phase 2)

### Phase 2 — Design System & Shared Foundations
1. **Tokens & Theme:** Update `tailwind.config.js` (`darkMode: 'class'`, semantic CSS-variable-backed tokens for `#0B3B36`, `#12493F`, `#134436`, `#C6F24E`, `#B5E43A`, `#0B2E2A`, `#F5F5F6`, `#E8EAEC`, `#0F172A`, `#64748B`, `#15803D`, `#B91C1C`, `#D97706`, 6 soft quick-action/KPI tints) and `src/index.css` (CSS variables for light + dark themes, Inter typography scale, reduced motion, subtle 150–200ms transitions).
2. **Refactor Existing UI Primitives:** `Button` (lime primary w/ dark `#0B2E2A` text, secondary, outline, ghost, danger), `Card`, `Badge`/`StatusPill`, `Input`, `Select`, `Textarea`, `Tabs`, `Table`, `Modal`, `Pagination`, `EmptyState`, `ErrorState`, `LoadingState`, `Toast`, `LanguageSelector`, `MockModeToggle`. Enforce Lucide `strokeWidth={1.7}`.
3. **Add Missing Shared Components:** `AppShell`, `Sidebar` (collapsible groups, 3px lime indicator, tablet icon-rail, mobile drawer), `Topbar` (search, breadcrumb, notifications, theme toggle, user menu), `PageHeader`, `KpiCard`, `QuickAction`, `SegmentedControl`, `DataTable`, `Drawer`, `ProductCard`, `Skeleton`, `ChartCard`.

### Phase 3 — Portal Rollout (small commits, one per portal)
1. **Commit A — Pharmacy Portal Shell & Core:** Refactor `PharmacyDashboardLayout` onto `AppShell` (bind real `useAuth().user`, wire `logout()`, collapsible `Inventory` group, live notification/badge counts where available). Redesign `PharmacyDashboardPage` (Quick Actions card, 8 KPI cards, Sales/Purchase chart w/ Daily/Weekly/Monthly/Yearly toggle bound to `reportApi`, Inventory-by-category donut, Expiring-soon table).
2. **Commit B — Pharmacy Operations Pages:** Redesign `PharmacyPosPage` (fast barcode/search-focused, product grid left, cart/totals right, large lime `Complete sale` button), `PharmacyInventoryPage` (tabs/views for stock levels, batches, adjustments, transfers, expiry alerts), `PharmacyOrdersPage`, `PharmacyPrescriptionsPage`, `PharmacyPurchasesPage`, `PharmacyCustomersPage`, `PharmacyDeliveriesPage`, `PharmacyReportsPage`, `PharmacyInventoryAiPage`, `PharmacyStaffPage`, `PharmacyOnboardingPage`, `PharmacySettingsPage`.
3. **Commit C — Admin Portal:** Refactor `AdminLayout` onto `AppShell`. Redesign `AdminOverviewPage` (`Export` + lime `Add pharmacy`, 4 KPI cards, Pharmacies table w/ status pills, Pending approvals queue), `AdminPharmaciesPage`, `AdminVerificationPage`, `PharmacyDetailsPage`, `AdminBranchesPage`, `AdminUsersPage`, `AdminMedicinesPage`, `AdminReportsPage`, `AdminLoyaltyPage`, `AdminSettingsPage` (and Audit Log view backed by real activities API/store).
4. **Commit D — Customer Marketplace & Auth:** Redesign `CustomerLayout` (clean single-row topnav matching `MedBazar-3`, branch selector, `SmartSearchBar`, `Upload prescription`, lime `Cart (n)`), `CustomerDashboardPage` (dark green `#0B3B36` hero banner, category chips, 4-col `ProductCard` grid), `MedicineCatalogPage` (replace raw modal with `Modal`), `MedicineDetailPage`, `PharmacyListPage`, `CartPage`, `CheckoutPage`, `PrescriptionsPage`, `OrderListPage`, `OrderDetailPage`, `CustomerWalletPage`, `ProfilePage`, plus `PortalLauncherPage`, `AuthModal`, and standalone `/login`, `/register`, `/forgot-password`, `/reset-password` pages.

### Phase 4 — Verification & Deliverables
- Run `npm run lint`, `npm run build`, `npm run server:build`, and `npm run test:backend`.
- Visually inspect every route at `1440px`, `768px`, and `390px` in both **Mock Mode** and **Real API Mode**, comparing the 3 dashboards side-by-side with `docs/design/*.jpg`.
- Update `progress.md` and deliver a page-by-page checklist.

---

## 8. Open Decisions Before Phase 2

1. **Pre-existing dirty git state (~55 modified files):** Should we leave them untouched and commit only our UI changes, or commit/stash them first?
2. **Chart library:** Keep zero new deps with clean, accessible SVG components inside `ChartCard`, or install `recharts`?
3. **New sub-views (`categories`, `brands`, `units`, `barcode`, `finance`, `audit-log`):** Should these be exposed as tabs/sub-routes reusing existing APIs (with clear empty states where backend endpoints don't exist), or should we also add read-only backend endpoints?
