# Med Bazar — Phase 1 UI/UX, Theme & Architecture Audit

> **Status:** Phase 1 Complete (no application code changed in this pass).  
> **Updated for:** Light + Dark Theme, Cursor Glow, Brand Assets, and the 12 dark-theme reference mockups.

---

## 1. Reference Assets Status

| Location | Status | Contents |
| --- | --- | --- |
| `docs/design/dark/` | **Extracted (12 files)** | `MedBazar-Dark-01-pharmacy-dashboard.jpg` through `MedBazar-Dark-12-login.jpg` |
| `docs/design/` (light) | **Present (3 files)** | `MedBazar-1-pharmacy-dashboard.jpg`, `MedBazar-2-admin-dashboard.jpg`, `MedBazar-3-customer-marketplace.jpg` *(no `docs/design/light/` subfolder yet)* |
| `public/brand/` | **Missing** | No `public/` directory exists in the repo yet. Need confirmation whether to supply logo files or generate crisp SVG capsule-on-lime logo assets (`logo-dark.svg`, `logo-light.svg`, `favicon.svg`). |

---

## 2. Project & Theme Infrastructure Snapshot

| Area | Current State | Gap vs Target Spec |
| --- | --- | --- |
| Stack | React 18.3, TypeScript 5.5, Vite 5.4, Tailwind 3.4, React Router 6.26, `lucide-react` 0.446, `i18next` (`en`, `hi`, `mr`), Express 5 / Prisma 5 / PostgreSQL backend | Preserved as-is |
| Chart Library | **None installed.** Using zero-dependency SVG `ChartCard` (`AreaLineChart`, `DonutChart`) + inline SVGs in `PharmacyReportsPage` & `PharmacyInventoryAiPage`. | Need `BarChart` + horizontal progress bar primitive in `ChartCard` for `08-reports-analytics` |
| Tailwind `darkMode` | `darkMode: 'class'` configured | OK |
| Dark Palette Tokens (`src/index.css`) | Currently `#0B1413` canvas / `#111F1D` card / `#203733` border / `#072622` sidebar | **Shift to exact spec:** `#08110E` page, `#0E1C18` card, `#1D312B` border, `#E8F1EE` text, `#8FA89F` muted, `#060E0B` sidebar (`#0C1B16` hover, `#10281F` active), `#4ADE80` / `#F87171` / `#FBBF24` statuses w/ 12–14% tinted pill bgs |
| `ThemeProvider` | **Missing.** State is local inside `ThemeToggle.tsx` | Create `ThemeContext.tsx` (`ThemeProvider` + `useTheme`), default to `dark` when unset, `localStorage` wrapped in `try/catch` |
| `ThemeToggle` | Exists (`sun/moon`), missing `aria-pressed` and context sync | Connect to `useTheme`, add `aria-pressed`, accessible label `"Switch to light/dark mode"` |
| Anti-flash script (`index.html`) | **Missing.** | Add tiny inline `<script>` in `<head>` reading `localStorage` before React mounts |
| `color-scheme` CSS | **Missing.** | Set `color-scheme: light` / `color-scheme: dark` on `:root` / `.dark` |
| `<CursorGlow />` | **Missing.** | Add fixed `pointer-events: none` radial-gradient (~420px) overlay using `--mx`/`--my` in `requestAnimationFrame`, dark `rgba(198,242,78,0.11)`, light `rgba(120,190,40,0.16)`, gated on `(pointer: fine)` + no `prefers-reduced-motion` |
| Card Hover Glow (`::before`) | **Missing.** | Single shared pointer listener updating `--x`/`--y` on hovered `Card`s (~260px radial gradient + faint lime border), gated on `(pointer: fine)` + no reduced motion |
| Logo Assets | Inline Lucide `<Pill>` inside lime square | Replace with reusable `<BrandLogo />` component using `public/brand/` SVG assets (dark/light/icon-only when sidebar collapsed) + SVG favicon |
| Data Mode Switch | `isMockMode()` / `setMockMode()` in `src/services/api/client.ts` (`medbazar_mock_mode`, `VITE_USE_MOCK`, `VITE_API_URL`, `medbazar:mock-mode-changed` event) + `MockModeToggle.tsx` | Preserved; ensure all refactored pages re-fetch on `medbazar:mock-mode-changed` |

---

## 3. Token Adoption & Dark-Mode Risk Scan

Measured across all `.ts` / `.tsx` / `.css` files in `src/`:

- **Semantic CSS-variable tokens already adopted (940 uses):** `ink` (334), `surface` (162), `line` (145), `sidebar` (129), `status` (91), `accent` (71), `tint` (43), `canvas` (8).
- **Legacy hard-coded Tailwind color utilities still remaining (2,311 uses — HIGH dark-mode contrast risk):** `gray` (1,466), `white` (427), `emerald` (171), `red` (165), `amber` (68), `slate` (24), `blue` (7), `sky` (5), `purple` (2), `teal` (2), `black` (1).
- **Hard-coded hex colors in `src/pages/`:** **0** (only placeholder string `MMC Reg #84920` in `PrescriptionsPage.tsx`).

### Pages With ≥10 Legacy `gray`/`slate`/`white` Utilities (34 pages need semantic migration for clean dark mode)
- **Admin (9):** `AdminBranchesPage` (28), `AdminLoyaltyPage` (41), `AdminMedicinesPage` (41), `AdminPharmaciesPage` (31), `AdminReportsPage` (58), `AdminSettingsPage` (121), `AdminUsersPage` (42), `AdminVerificationPage` (40), `PharmacyDetailsPage` (71).
- **Auth (4):** `ForgotPasswordPage` (29), `LoginPage` (27), `RegisterPage` (53), `ResetPasswordPage` (35).
- **Customer (10):** `CartPage` (34), `CheckoutPage` (85), `CustomerWalletPage` (45), `MedicineCatalogPage` (59), `MedicineDetailPage` (52), `OrderDetailPage` (41), `OrderListPage` (32), `PharmacyListPage` (30), `PrescriptionsPage` (27), `ProfilePage` (93).
- **Pharmacy (11):** `PharmacyDeliveriesPage` (134), `PharmacyInventoryAiPage` (104), `PharmacyInventoryPage` (43), `PharmacyOnboardingPage` (56), `PharmacyOrdersPage` (33), `PharmacyPosPage` (36), `PharmacyPrescriptionsPage` (43), `PharmacyPurchasesPage` (41), `PharmacyReportsPage` (48), `PharmacySettingsPage` (73), `PharmacyStaffPage` (41).

### Pages Already Cleanly on Semantic Tokens (5 pages + 3 shells)
`AppShell`, `PharmacyDashboardLayout`, `AdminLayout`, `CustomerLayout`, `PortalLauncherPage`, `PharmacyDashboardPage`, `PharmacyCustomersPage`, `AdminOverviewPage`, `AdminAuditLogPage`, `CustomerDashboardPage`.

---

## 4. Complete Route Inventory & Mockup Alignment

### Auth & Launcher Routes
| Route | Component | Reference Mockup | Current Status & Action |
| --- | --- | --- | --- |
| `/` | `PortalLauncherPage` | — | Clean semantic tokens; add `<BrandLogo />`. |
| `/login` | `LoginPage` | `Dark-12-login.jpg` | Needs split-screen redesign: `#0B3B36` left brand panel + right dark form with `Pharmacy \| Customer \| Admin` segmented tabs, Email, Password, Remember me, Forgot password?, lime `Sign in`. |
| `/register` | `RegisterPage` | `Dark-12-login.jpg` | Match split-screen auth shell + semantic tokens. |
| `/forgot-password` | `ForgotPasswordPage` | `Dark-12-login.jpg` | Match split-screen auth shell + semantic tokens. |
| `/reset-password` | `ResetPasswordPage` | `Dark-12-login.jpg` | Match split-screen auth shell + semantic tokens. |
| `/register-pharmacy` | `PharmacyOnboardingPage` | — | Migrate to semantic tokens & form primitives. |

### Pharmacy Portal (`PharmacyDashboardLayout` → `AppShell`)
| Route | Component | Reference Mockup | Current Status & Action |
| --- | --- | --- | --- |
| `/pharmacy` | `PharmacyDashboardPage` | `Dark-01` & Light-01 | Done structurally; polish exact dark tokens, solid quick-action icon tiles, card hover glow, and `<BrandLogo />`. |
| `/pharmacy/pos` | `PharmacyPosPage` | `Dark-04-pos-new-sale.jpg` | Add `Hold sale` / `Scan barcode` header buttons, invoice subtitle, `Tax` row, `Cash \| Card \| UPI` segmented control, `Complete sale · ₹total` lime CTA, clean semantic tokens. |
| `/pharmacy/inventory` | `PharmacyInventoryPage` | `Dark-05` & `Dark-06` | Add `Export` / `Import CSV` / lime `Add medicine` actions, Category/Status/Supplier filters, pagination footer, and clean 3-section `Add medicine` form view (`Basic information`, `Pricing & stock`, `Prescription required` lime toggle). Keep all `?view=` tabs (`medicines`, `categories`, `brands`, `units`, `batches`, `levels`, `expiry`, `barcode`) + existing modals. |
| `/pharmacy/purchases` | `PharmacyPurchasesPage` | `Dark-09-purchase-orders.jpg` | Redesign: `Suppliers` + lime `Create PO`, 4 KPI cards (`Open POs`, `This month`, `Overdue`, `Received`), status filter pills, `DataTable` w/ `StatusPill`. |
| `/pharmacy/prescriptions` | `PharmacyPrescriptionsPage` | `Dark-10-prescription-review.jpg` | Redesign: `Pending \| Approved \| Rejected` control, **split-pane** queue list (left) + Rx image preview, matched medicines table, `Request info` / `Reject` / lime `Approve & create order` (right). |
| `/pharmacy/reports` | `PharmacyReportsPage` | `Dark-08-reports-analytics.jpg` | Redesign: `7 days \| 30 days \| 12 months` + `Export PDF`, 4 KPI cards, `Monthly revenue` vertical bar chart (current bar lime), `Revenue by category` progress bars, `Top selling medicines` table w/ tinted trend pills. |
| `/pharmacy/customers` | `PharmacyCustomersPage` | `Dark-01` style | Done structurally; verify dark-mode contrast & pagination. |
| `/pharmacy/orders` | `PharmacyOrdersPage` | `Dark-05` style | Migrate table & modals to `DataTable` / semantic tokens. |
| `/pharmacy/deliveries` | `PharmacyDeliveriesPage` | — | Migrate 134 legacy color classes & raw `<table>` to semantic tokens. |
| `/pharmacy/ai-inventory` | `PharmacyInventoryAiPage` | `Dark-08` style | Migrate 104 legacy color classes & raw `<table>` to semantic tokens. |
| `/pharmacy/staff` | `PharmacyStaffPage` | `Dark-05` style | Migrate to `PageHeader` + `DataTable` + semantic tokens. |
| `/pharmacy/onboarding` | `PharmacyOnboardingPage` | `Dark-06` style | Migrate to semantic card sections + semantic tokens. |
| `/pharmacy/settings` | `PharmacySettingsPage` | `Dark-06` style | Migrate to semantic card sections + `Input`/`Button` + lime toggle switches. |

### Admin Portal (`AdminLayout` → `AppShell`)
| Route | Component | Reference Mockup | Current Status & Action |
| --- | --- | --- | --- |
| `/admin` | `AdminOverviewPage` | `Dark-02` & Light-02 | Done structurally; polish exact dark tokens + `<BrandLogo />`. |
| `/admin/pharmacies` | `AdminPharmaciesPage` | `Dark-02` / `Dark-05` | Migrate to `DataTable` + `StatusPill` + semantic tokens. |
| `/admin/verifications` | `AdminVerificationPage` | `Dark-10` style | Migrate to semantic tokens + `StatusPill` + split review polish. |
| `/admin/pharmacies/:id` | `PharmacyDetailsPage` | — | Migrate 71 legacy color classes to semantic tokens. |
| `/admin/branches` | `AdminBranchesPage` | `Dark-05` style | Migrate to semantic tokens + `DataTable`. |
| `/admin/users` | `AdminUsersPage` | `Dark-05` style | Migrate to semantic tokens + `DataTable`. |
| `/admin/medicines` | `AdminMedicinesPage` | `Dark-05` style | Migrate to semantic tokens + `DataTable`. |
| `/admin/reports` | `AdminReportsPage` | `Dark-08` style | Add `BarChart` / progress bars + semantic tokens. |
| `/admin/loyalty` | `AdminLoyaltyPage` | — | Migrate to semantic tokens + `StatusPill`. |
| `/admin/audit-log` | `AdminAuditLogPage` | `Dark-02` style | Done structurally. |
| `/admin/settings` | `AdminSettingsPage` | `Dark-06` style | Migrate 121 legacy color classes to semantic tokens. |

### Customer Portal (`CustomerLayout`)
| Route | Component | Reference Mockup | Current Status & Action |
| --- | --- | --- | --- |
| `/customer` | `CustomerDashboardPage` | `Dark-03` & `Dark-07` | Desktop hero/chips/4-col grid done. Add mobile (`< md`) lime promo banner (`Upload your prescription` — using `#0B2E2A` dark text for ≥4.5:1 contrast, fixing the low-contrast white heading in `Dark-07`!) & active lime chip in dark mode. |
| `/customer/checkout` | `CheckoutPage` | `Dark-11-customer-checkout.jpg` | Redesign: 3-step indicator (`1 Delivery`, `Payment`, `Confirm`), left cards (`Delivery address`, `Delivery option` w/ lime active border, `Payment` segmented `UPI \| Card \| Cash on delivery`), right `Order summary` w/ large lime `Place order`. |
| `/customer/medicines` | `MedicineCatalogPage` | `Dark-03` style | Migrate 59 legacy classes to semantic tokens + `ProductCard` grid. |
| `/customer/medicines/:id` | `MedicineDetailPage` | — | Migrate 52 legacy classes to semantic tokens. |
| `/customer/pharmacies` | `PharmacyListPage` | — | Migrate 30 legacy classes & raw `<table>`. |
| `/customer/cart` | `CartPage` | `Dark-11` style | Migrate 34 legacy classes to semantic tokens. |
| `/customer/prescriptions` | `PrescriptionsPage` | `Dark-10` style | Migrate 27 legacy classes & raw `<table>`. |
| `/customer/orders` | `OrderListPage` | — | Migrate 32 legacy classes & raw `<table>`. |
| `/customer/orders/:id` | `OrderDetailPage` | — | Migrate 41 legacy classes & raw `<table>`. |
| `/customer/wallet` | `CustomerWalletPage` | — | Migrate 45 legacy classes & raw `<table>`. |
| `/customer/profile` | `ProfilePage` | — | Migrate 93 legacy classes to semantic tokens. |

---

## 5. Key Risks & Data-Coupling Findings

1. **Dark-Mode Readability Risk (2,311 legacy classes across 34 pages):** `bg-white`, `text-gray-900`, `border-gray-200`, etc. do not invert when `.dark` is active. Every page needs semantic token migration (`bg-surface`, `text-ink`, `border-line`).
2. **Missing Brand Assets (`public/brand/`):** Need user confirmation before creating generated SVG logo files vs waiting for uploaded originals.
3. **Mockup Contrast Defect (`Dark-07-mobile-marketplace.jpg`):** White heading `"Upload your prescription"` over lime `#C6F24E` fails WCAG AA contrast (<1.5:1). We will use `#0B2E2A` dark ink on lime surfaces (contrast >12:1).
4. **Raw `<table>` Duplication:** 22 pages still render hand-rolled `<table>` tags instead of `DataTable`.
5. **Pre-existing Dirty Working Tree:** ~55 modified files across `backend/`, `prisma/seed.ts`, `progress.md`, and `src/` remain uncommitted — commits will need careful selective staging.
6. **Backend Gaps (Unchanged):** No standalone backend routers for `brands`, `units`, `barcode`, or `audit-log`; UI views reuse existing APIs (`inventory`, `medicine`, `adminService.getPharmacyActivities`) with honest empty states.
7. **Live DB / Browser Automation Availability:** Chrome remote debugging (`DevToolsActivePort`) and PostgreSQL reachability were unavailable in the prior verification pass; in-memory backend suite (255/255) passes.
8. **i18n Coverage:** 4 pages (`CustomerWalletPage`, `PharmacyOnboardingPage`, `AdminVerificationPage`, `AdminLoyaltyPage`) still lack `useTranslation`; redesign will preserve all existing translation keys on all translated pages.

---

## 6. Ordered Implementation Plan (STOP — Awaiting Approval Before Phase 2)

1. **Phase 2 — Exact Tokens, Theme & Brand Logo:**
   - Update `src/index.css` & `tailwind.config.js` with exact Light (`#F5F5F6` / `#FFFFFF` / `#E8EAEC` / `#0B3B36` / `#C6F24E`) and Dark (`#08110E` / `#0E1C18` / `#1D312B` / `#E8F1EE` / `#8FA89F` / `#060E0B`) CSS variables, 12–14% tinted status pill backgrounds, and `color-scheme: light | dark`.
   - Create `public/brand/` SVG assets (`logo-dark.svg`, `logo-light.svg`, `logo-icon.svg`, `favicon.svg`) and `<BrandLogo />` component *(unless you supply original files first)*.
2. **Phase 3 — `ThemeProvider`, `ThemeToggle`, Anti-Flash Script & `<CursorGlow />`:**
   - Add `src/context/ThemeContext.tsx` (default `dark` when unset, `try/catch` `localStorage`), wire `ThemeToggle` w/ `aria-pressed`, add inline `<script>` in `index.html`.
   - Add `<CursorGlow />` (`requestAnimationFrame` + `--mx`/`--my`, gated on `(pointer: fine)` & no `prefers-reduced-motion`).
   - Add single shared pointer listener + `::before` radial-gradient (~260px) & faint lime border hover glow inside shared `Card.tsx`.
3. **Phase 4A — Shared Components & Auth Redesign (`Dark-12`):**
   - Add `BarChart` + `ProgressBarList` to `ChartCard.tsx`, `ToggleSwitch` primitive for forms, polish `KpiCard`/`StatusPill`/`QuickAction`/`ProductCard`/`AppShell`.
   - Redesign `LoginPage` (`Pharmacy | Customer | Admin` split-screen), `RegisterPage`, `ForgotPasswordPage`, `ResetPasswordPage`, and `AuthModal` to match `Dark-12-login.jpg`.
4. **Phase 4B — Pharmacy Portal (`Dark-01, 04, 05, 06, 08, 09, 10`):**
   - Redesign `PharmacyPosPage` (`Hold sale`, `Scan barcode`, `Tax`, `Cash | Card | UPI`, `Complete sale · ₹total`), `PharmacyInventoryPage` (`Export`/`Import CSV`/`Add medicine`, 3-card Add Medicine form w/ lime Rx toggle, `units` tab), `PharmacyPurchasesPage` (4 KPIs + status pills + PO table), `PharmacyPrescriptionsPage` (split-pane Rx review), `PharmacyReportsPage` (4 KPIs, `Monthly revenue` bar chart, `Revenue by category` bars, top-selling table), and migrate remaining pharmacy pages to semantic dark-safe tokens.
5. **Phase 4C — Admin Portal (`Dark-02`):**
   - Polish `AdminOverviewPage` & `AdminAuditLogPage`; migrate all 9 remaining admin pages from `gray`/`white` utilities to semantic tokens and `DataTable`.
6. **Phase 4D — Customer Marketplace & Checkout (`Dark-03, 07, 11`):**
   - Add mobile lime promo banner (`Dark-07`, accessible `#0B2E2A` text) & dark-mode lime active category chip; redesign `CheckoutPage` (3-step indicator, lime active delivery card, segmented payment, `Place order`); migrate all remaining customer pages to semantic dark-safe tokens.
7. **Phase 5 — Verification & Deliverables:**
   - Run `npm run lint`, `npm run build`, `npm run server:build`, `npm run test:backend`.
   - Verify 0 unintended `bg-white`/`text-gray-*` dark-mode leaks via automated scan.
   - Verify all routes in **both themes** at `1440 / 768 / 390px` (once Chrome remote debugging is enabled), confirm theme persistence + no-flash + cursor glow gating, update `progress.md`, and deliver a light + dark page-by-page checklist.
