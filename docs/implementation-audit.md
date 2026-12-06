# Califnco Water Purifier — Implementation Audit Report

**Audit Date:** 2026-12-05  
**Target Firebase Project:** `califnco-water-purifier-18270` (Project Number: `558931662915`, Android Package: `com.califnco.waterpurifier`)

---

## 1. Failed Command Investigation (Previous & Audit Sessions)

### Previous Session Failed Commands
1. **`firebase login:list` (Sandboxed)**
   - **Error:** `EPERM: operation not permitted, open 'C:\Users\ELCOT\.config\configstore\firebase-tools.json'`
   - **Root Cause:** Terminal sandbox blocks reading user-global `configstore` outside workspace.
   - **Resolved:** Yes — re-ran outside sandbox (`BypassSandbox: true`), exited `0`.

2. **`firebase projects:list` (Sandboxed)**
   - **Error:** `EPERM: operation not permitted, open 'C:\Users\ELCOT\.config\configstore\firebase-tools.json'`
   - **Root Cause:** Same sandbox restriction + network access required.
   - **Resolved:** Yes — re-ran outside sandbox (`BypassSandbox: true`), exited `0`, verified access to `califnco-water-purifier-18270`.

3. **`pnpm install` (First Attempt)**
   - **Error:** `ERR_PNPM_NO_MATCHING_VERSION No matching version found for postcss@^10.4.20` in `apps/admin`.
   - **Root Cause:** `postcss` uses `8.x` (`^8.4.49`); `10.4.20` was `autoprefixer`'s version.
   - **Resolved:** Yes — updated `apps/admin/package.json` to `"postcss": "^8.4.49"` and re-ran `pnpm install`, exited `0`.

4. *(Additional compile fixes from previous session)*:
   - `pnpm --filter @califnco/api typecheck` failed on `@types/express` v5 `req.params.*` (`string | string[]`) and `razorpay.orders.create` typing; resolved in `backend/api/src/routes/admin.ts` and `orders.ts`.
   - `pnpm --filter @califnco/admin build` failed on `ImportMeta.env`; resolved by adding `apps/admin/src/vite-env.d.ts`.

### Audit Session Failed Commands & Fixes
1. **`firebase emulators:exec --only firestore "..."`**
   - **Error:** `Error: firebase-tools no longer supports Java version before 21. Please install a JDK at version 21 or above to get a compatible runtime.`
   - **Root Cause:** Installed Java is `17.0.12`, while `firebase-tools@15.38.1` requires JDK 21+.
   - **Resolved:** **Unresolved locally** (requires JDK 21+ installation on host). `backend/api/src/__tests__/firestore-rules.test.ts` is ready and skips cleanly when `FIRESTORE_EMULATOR_HOST` is unset.

2. **`pnpm --filter @califnco/admin exec playwright test` (Initial Runs)**
   - **Error 1:** `net::ERR_CONNECTION_REFUSED at http://localhost:4173/` (sandboxed/localhost IPv6 binding).
   - **Error 2:** `expect(page).toHaveURL(/\/login/)` failed because `apps/admin/src/services/firebase.ts` crashed on boot when `VITE_FIREBASE_API_KEY` was `undefined` (no `.env.local` present).
   - **Resolved:** **Yes** — updated `apps/admin/src/services/firebase.ts`, `useAdminAuth.tsx`, and `useAdminRealtime.ts` to guard `isFirebaseConfigured`, updated `playwright.config.ts` to bind `127.0.0.1:4179`, rebuilt `apps/admin`, and re-ran Playwright: **2/2 tests passed**.

---

## 2. Actual Feature Implementation Audit

| Feature | Classification | Notes / Verification Basis |
| :--- | :--- | :--- |
| Customer registration and login | **IMPLEMENTED BUT NOT TESTED** | Implemented in `apps/mobile/src/store/authStore.ts` & `(auth)/`; Zod schemas tested, live Firebase Auth flow not yet run against live project. |
| Dealer registration and pending approval | **IMPLEMENTED BUT NOT TESTED** | Implemented in `(auth)/register-dealer.tsx` & `(dealer)/status.tsx`; GSTIN schema tested, live signup not yet run. |
| Admin authentication and protected routes | **IMPLEMENTED AND TESTED** | Custom claim check in `useAdminAuth.tsx`; unauthenticated redirect to `/login` & no public signup verified via Playwright E2E (2/2 passed). |
| 54 product catalog | **IMPLEMENTED BUT NOT TESTED** | 54 products across 6 categories defined in `backend/scripts/src/data/products.ts`; seed script typechecked, not yet executed against live Firestore (awaiting service account). |
| Product search and category filters | **IMPLEMENTED BUT NOT TESTED** | Implemented in `apps/mobile/src/features/shared/CatalogView.tsx`; typechecked, not E2E tested on Android device. |
| Product detail and images | **IMPLEMENTED BUT NOT TESTED** | Implemented in `ProductDetailView.tsx` with zoom modal; typechecked, not E2E tested on Android device. |
| Cart persistence | **IMPLEMENTED BUT NOT TESTED** | Firestore `carts/{uid}` real-time sync in `cartStore.ts`; pricing/MOQ/stock math tested (8/8), live Firestore sync not yet run. |
| Customer checkout | **IMPLEMENTED AND TESTED** | Server-authoritative `POST /api/orders` tested via Supertest (`workflows.test.ts`: price lookup, stock decrement, `deliveryFee`, `idempotencyKey`). |
| Dealer wholesale pricing | **IMPLEMENTED AND TESTED** | `getEffectiveUnitPrice` & server checkout verified in `pricing.test.ts` and `workflows.test.ts`. |
| Dealer bulk ordering | **IMPLEMENTED AND TESTED** | `minDealerQty` enforcement & bulk checkout verified in `pricing.test.ts` and `workflows.test.ts`. |
| Order history | **IMPLEMENTED BUT NOT TESTED** | Real-time `useMyOrders` in `OrdersView.tsx`; typechecked, not tested on Android device. |
| Firestore real-time order synchronization | **IMPLEMENTED BUT NOT TESTED** | `onSnapshot` listeners in `useAdminRealtime.ts` and `useFirestoreData.ts`; requires live Firestore or JDK 21+ Emulator to test end-to-end. |
| Admin product management | **IMPLEMENTED BUT NOT TESTED** | CRUD & activate/deactivate in `apps/admin/src/pages/ProductsPage.tsx`; built cleanly, live Firestore write not yet run. |
| Admin dealer approval and rejection | **IMPLEMENTED AND TESTED** | `PATCH /api/admin/dealers/:uid/status` tested in `workflows.test.ts` (Admin custom claims update + RBAC 403 for customers). |
| Admin order management | **IMPLEMENTED AND TESTED** | `PATCH /api/admin/orders/:orderId/status` tested in `workflows.test.ts` + UI in `OrdersPage.tsx`. |
| Service booking and Admin service desk | **IMPLEMENTED AND TESTED** | Customer booking schema (`schemas.test.ts`) and Admin `PATCH /api/admin/services/:serviceId/status` (`workflows.test.ts`) tested. |
| Address and OpenStreetMap integration | **IMPLEMENTED BUT NOT TESTED** | Leaflet WebView + Nominatim + `expo-location` in `OsmMapPicker.tsx`; typechecked, requires Android device/emulator test. |
| Razorpay test checkout | **IMPLEMENTED BUT NOT TESTED** | WebView checkout in `RazorpayCheckoutModal.tsx` + `POST /api/orders/:orderId/razorpay-order`; blocked on Razorpay Test Mode credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`). |
| Server-side payment signature verification | **IMPLEMENTED AND TESTED** | `POST /api/orders/verify-payment` HMAC-SHA256 verification & tampered signature rejection tested in `api.test.ts`. |
| Push notification integration | **BLOCKED BY EXTERNAL CREDENTIALS** | `expo-notifications` + `deviceTokens` + `sendEachForMulticast` implemented; requires EAS Android APK build + Firebase service account to test live delivery. |
| Email and SMS integration | **BLOCKED BY EXTERNAL CREDENTIALS** | EmailJS & TextBee HTTP dispatch implemented in `backend/api/src/services/notifications.ts`; requires `EMAILJS_*` and `TEXTBEE_*` credentials. |

---

## 3. Tests Executed & Results

| Suite | Command | Result | Scope / Notes |
| :--- | :--- | :--- | :--- |
| Workspace Typecheck | `pnpm -r typecheck` | **PASSED (5/5 packages)** | `shared`, `api`, `scripts`, `admin`, `mobile` all exited `0`. |
| Shared Unit & Schema Tests | `pnpm --filter @califnco/shared test` | **PASSED (8/8 tests)** | Pricing, MOQ, stock, delivery fees, Zod validation. |
| Backend API & Security Tests | `pnpm --filter @califnco/api test` | **PASSED (10/10, 6 skipped)** | `api.test.ts` (6/6) + `workflows.test.ts` (4/4) with mocked Firestore/Auth; `firestore-rules.test.ts` (6) skipped because Emulator did not start. |
| Admin Production Build | `pnpm --filter @califnco/admin build` | **PASSED** | `tsc -b && vite build` produced `apps/admin/dist/`. |
| Admin Playwright E2E | `pnpm --filter @califnco/admin exec playwright test` | **PASSED (2/2 tests)** | Verified `/login` redirect, no public signup, and form validation on `http://127.0.0.1:4179`. |
| Firestore Emulator Rules Tests | `firebase emulators:exec --only firestore "..."` | **FAILED (Env Blocker)** | `firebase-tools@15.38.1` requires JDK 21+; host has Java `17.0.12`. |
| Android Mobile E2E | N/A | **NOT RUN** | No Android emulator/device or EAS APK build configured in this environment. |

---

## 4. Security Test Results

- **Unauthenticated Access (`api.test.ts`):** `POST /api/orders` and `PATCH /api/admin/*` return `401 Unauthorized` without a valid Bearer token.
- **Role Escalation (`api.test.ts`):** Customer calling `PATCH /api/admin/dealers/:uid/status` returns `403 Admin privileges required`.
- **Pending Dealer Block (`api.test.ts` & `workflows.test.ts`):** Pending dealer attempting `POST /api/orders` returns `403`; approved dealer below `minDealerQty` returns `400`.
- **Unauthorized Address / Order Access (`workflows.test.ts`):** Using another user's `addressId` or initiating payment on another user's `orderId` returns `403`.
- **Tampered Payment Signature (`api.test.ts`):** Invalid `razorpaySignature` returns `400 Invalid payment signature` and does not mark the order paid.
- **Firestore Rules (`firestore.rules`):** Default-deny rules + role/dealerStatus immutability + client write denial on `orders` and `payments` are written and ready, pending JDK 21+ to execute `firestore-rules.test.ts` in the Emulator.

---

## 5. Real Firebase Readiness (`califnco-water-purifier-18270`)

- `firebase.txt` & `google-services.json` both target `califnco-water-purifier-18270` (`558931662915`), Android package `com.califnco.waterpurifier`.
- `firebase.json`, `firestore.rules`, and `firestore.indexes.json` are configured locally (not yet deployed).
- **Missing local files:** `.env` / `.env.local` (for `apps/admin`, `apps/mobile`, `backend/api`) and `backend/service-account.json` (required for `backend/api` and `backend/scripts`).

---

## 6. Payment & Notification Audit

- **Razorpay:** `RAZORPAY_KEY_SECRET` is strictly server-side; `orders` can only transition to `paymentStatus: 'paid'` inside `POST /api/orders/verify-payment` after HMAC-SHA256 verification.
- **Notifications:** `apps/mobile/app.json` configures `expo-notifications`, `POST_NOTIFICATIONS`, and `googleServicesFile: "./google-services.json"`. Missing credentials: `FIREBASE_SERVICE_ACCOUNT_*`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `EMAILJS_*`, `TEXTBEE_*`.

---

## 7. Exact Commands for Next Stage

1. **Install JDK 21+** (for Firebase Emulator Suite) and run Firestore Security Rules tests:
   ```powershell
   firebase emulators:exec --only firestore "pnpm --filter @califnco/api exec vitest run src/__tests__/firestore-rules.test.ts"
   ```
2. **Create `.env` / `.env.local` and place `backend/service-account.json`**, then provision Admin & seed Firestore:
   ```powershell
   $env:ADMIN_EMAIL="admin@califnco.com"; $env:ADMIN_PASSWORD="YourStrongPassword"; pnpm --filter @califnco/scripts provision-admin
   pnpm seed
   ```
3. **Deploy Firestore Rules & Indexes** (after your approval):
   ```powershell
   firebase deploy --only firestore
   ```
