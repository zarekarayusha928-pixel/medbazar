# Med Bazar — Public Landing Page Audit (`/` Route)

> **Status:** Step 1 Audit Complete — **no application code modified.**  
> **Reference files checked:**
> - `docs/design/MedBazar-FrontPage-Map-Enhanced-dark.jpg` (extracted & visually inspected)
> - `docs/design/MedBazar-FrontPage-Map-Enhanced-light-search.jpg` (extracted & visually inspected)
> - `docs/design/medbazar-pharmacy-map-home.html` (**not present** in repo or uploaded archive)

---

## 1. Current Landing Page & Elements Found

| Element | Current Location | Current Behaviour |
| --- | --- | --- |
| Route & Component | `/` in `src/App.tsx` → `src/pages/PortalLauncherPage.tsx` (169 lines) | Root entry page with no portal layout shell. |
| Header | `PortalLauncherPage.tsx` lines 22–75 | Sticky `h-16` white/dark bar (`max-w-6xl`): `<BrandLogo variant="auto" />`, `<ThemeToggle />`, `<LanguageSelector />`, `Sign in` / `Sign up` (or Dashboard / Sign out when authenticated). |
| Auth Actions | `useAuthModal()` (`openLogin()`, `openSignup()`) | Opens global `<AuthModal />` mounted in `src/App.tsx` without navigating away. Standalone `/login` and `/register` routes also exist. |
| Theme Toggle | `src/components/ui/ThemeToggle.tsx` + `src/context/ThemeContext.tsx` | Persists `medbazar_theme` in `localStorage` (`try/catch`), defaults to `dark`, `aria-pressed`, `"Switch to light/dark mode"` label, anti-flash `<script>` in `index.html`. |
| Language Switcher | `src/components/ui/LanguageSelector.tsx` + `src/i18n.ts` | Supports English (`en`), Hindi (`hi`), Marathi (`mr`) via `i18next`. `src/locales/{en,hi,mr}/landing.json` holds landing copy. |
| Hero | `PortalLauncherPage.tsx` lines 79–89 | Static centered `bg-hero` (`#0B3B36`) banner with pill icon, `"Med Bazar Platform"` heading, and subtitle — **no map, no search, no nearby pharmacy list.** |
| Portal Cards | `PortalLauncherPage.tsx` lines 92–154 | 3-column grid of `<Card hoverable>` links: **Customer Marketplace** (`/customer`), **Pharmacy & POS** (`/pharmacy`), **Platform Admin** (`/admin`). |
| Data Source Badge | `src/components/ui/MockModeToggle.tsx` (`showApiUrl`) | Centered row below portal cards; toggles `medbazar_mock_mode` via `setMockMode()`, dispatches `medbazar:mock-mode-changed`, and shows `/health` DB/API state in Real API Mode. |
| Floating AI Assistant | `src/components/chat/MedBazarChatbot.tsx` (536 lines) | Mounted globally inside `BrowserRouter` in `src/App.tsx` — appears on `/` automatically as a floating bottom-right button. Will remain untouched. |

---

## 2. Data Layer: Pharmacies, Branches, Medicines & Inventory

| Module | File | Mock Mode Source | Real API Mode Endpoint |
| --- | --- | --- | --- |
| Central HTTP Client | `src/services/api/client.ts` | `isMockMode()` reads `medbazar_mock_mode`, `VITE_USE_MOCK`, `VITE_API_URL` | Base URL `VITE_API_URL` or `/api/v1`; `medbazar:mock-mode-changed` event |
| Pharmacies | `src/services/api/pharmacyApi.ts` | `MOCK_PHARMACIES` (5 orgs in Pune, Mumbai, Nashik, Nagpur) | `GET /pharmacies` |
| Branches | `src/services/api/pharmacyApi.ts` | `MOCK_BRANCHES` (4 branches w/ `operatingHours`, `address`, `city`, `status`) | `GET /branches` |
| Medicines | `src/services/api/medicineApi.ts` | `MOCK_MEDICINES` (catalog) | `GET /medicines` |
| Inventory (availability) | `src/services/api/inventoryApi.ts` | `MOCK_INVENTORY` (per-branch stock) | `GET /inventory` |
| Cart / Branch Context | `src/context/CartContext.tsx` | Calls `pharmacyApi.getBranches()`, stores `selectedBranch` in `medbazar_branch_v1` | Same; re-fetches on `medbazar:mock-mode-changed` |

### Data-Model Gaps (Must Extend Backward-Compatibly)
- Neither `prisma/schema.prisma` (`Organization`, `Branch`) nor `src/types/index.ts` (`Pharmacy`, `Branch`) currently has:
  - `latitude?: number` / `longitude?: number`
  - `supportsDelivery?: boolean`
- **Impact:** Map pins and distance/ETA must be computed via a small pure utility (`src/utils/mapGeometry.ts`):
  - If a branch/pharmacy has real `latitude`/`longitude`, project lat/lng to normalised `(x, y)` map coordinates and compute Haversine distance + estimated delivery time (clearly labelled as estimated).
  - If Real API Mode returns branches without coordinates, place them deterministically on the stylised city grid (hashed by branch id/index, never overlapping the overlay card or edges) and label distance/ETA clearly as `"Est."` or omit when unknown.
- **Open/Closed parsing:** Parse `branch.operatingHours` (e.g., `"24 Hours Open"`, `"08:00 AM - 11:00 PM"`) cleanly, falling back to `branch.status === 'ACTIVE'` if unparseable.
- **Deep-linking to Customer Marketplace:** `CustomerDashboardPage` / `CartContext` currently reads `selectedBranch` from state/localStorage, not `?branch=` query params. On clicking `"Order from this pharmacy"`, we will call `setSelectedBranch(branch)` AND navigate to `/customer?branch=<branch.id>` (and read `?branch=` safely on mount in `CartContext` if provided).

---

## 3. Existing Shared System to Reuse

| Capability | Existing Asset | Reuse Plan |
| --- | --- | --- |
| Theme system | `ThemeProvider`, `ThemeToggle`, `index.html` anti-flash script, `src/index.css` CSS vars | Reuse directly; add only the new `--mb-map-*` CSS variables for both Light & Dark themes. |
| Cursor & Card Glow | `src/components/ui/CursorGlow.tsx` (rAF `--mx`/`--my`, `(pointer: fine)` + reduced motion) + `.mb-card-glow` in `Card.tsx` | Already mounted globally in `App.tsx`! Zero duplicate listeners needed. |
| Brand Logo | `src/components/ui/BrandLogo.tsx` + `public/brand/logo-icon.svg` | Reuse in the landing header. |
| Language & Mock Switch | `LanguageSelector`, `MockModeToggle` | Reuse in header / footer row. |
| Auth Modal | `useAuthModal()` + `AuthModal` | Reuse for `Sign In` / `Register` buttons (keeps users on `/` without losing map state). |
| AI Chatbot | `MedBazarChatbot` | Keep untouched (globally mounted in `App.tsx`). |
| Icons | `lucide-react` (`strokeWidth={1.7}`) | No emojis, no new icon packages. |

### CSS Tokens to Add (`src/index.css` & `tailwind.config.js`)
| Token | Dark Value | Light Value |
| --- | --- | --- |
| `--mb-map-bg` | `#0A1613` | `#EDF0EA` |
| `--mb-map-block` | `#0E1E19` | `#E2E7DF` |
| `--mb-map-road` | `#15302A` | `#FFFFFF` |
| `--mb-map-park` | `#10281F` | `#D6EAC4` |
| `--mb-map-water` | `#0D2230` | `#D3E5F1` |
| `--mb-map-pin` | `#C6F24E` | `#0B3B36` |
| `--mb-map-pin-closed` | `#647E75` | `#94A3B8` |
| `--mb-map-you` | `#60A5FA` | `#2563EB` |

---

## 4. Risks & Safeguards

1. **No hard-coded pharmacy names/distances/stock:** All list items, pins, and selected-card medicine tags must come from `pharmacyApi.getBranches()` + `inventoryApi.getInventory()` (+ optional `pharmacyApi.getPharmacies()` fallback if no branches exist in Real API Mode).
2. **Real API Mode & Offline Fallback:** If the backend is offline or returns `503 DATABASE_UNAVAILABLE`, show a clear error state with a `Retry` button inside the overlay card (never silently display fake pharmacies in Real API Mode).
3. **Geolocation Privacy:** Never call `navigator.geolocation` on mount. Request it ONLY when the user clicks `"Use my location"`, falling back smoothly to the city default if denied/unavailable.
4. **Future Real Map Swap:** Wrap the SVG map behind a clean `MapView` interface (`pharmacies`, `userLocation`, `selectedId`, `onSelect`, `className`) inside `src/components/landing/PharmacyMap.tsx` so Leaflet/Mapbox can replace it later with zero changes to `PortalLauncherPage`.
5. **Accessibility & Motion:** Pins are real `<button aria-label="...">` elements; list items are `<button aria-pressed="...">` with ArrowUp/ArrowDown keyboard navigation; filter chips use `aria-pressed`; dashed route animation & pulsing ring stop under `prefers-reduced-motion: reduce`.
6. **Pre-existing dirty git state:** Keep changes strictly scoped to the landing page, its new `src/components/landing/` components, `src/utils/mapGeometry.ts`, optional coordinate fields on `Branch`/`MOCK_BRANCHES`, and `--mb-map-*` tokens.
7. **Browser Verification Availability:** Chrome remote debugging (`DevToolsActivePort`) was unavailable in earlier turns; Step 3 will verify build/lint/tests and attempt browser screenshots (reporting clearly if Chrome debugging is still not enabled).
