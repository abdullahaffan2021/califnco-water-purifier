# Califnco — Customer Auth & Product Catalog Fix Report

**Date:** 2026-12-05  
**Firebase Project:** `califnco-water-purifier-18270`

---

## 1. Root Cause of the Empty Catalog (`0 products`)
1. **Firestore Not Seeded:** Live Admin SDK inspection showed `categories: 0` and `products: 0` in `califnco-water-purifier-18270` (`pnpm seed` had not yet been run).
2. **Firestore Rules Not Yet Deployed:** Live client SDK read on `products` returned `permission-denied: Missing or insufficient permissions.` because `firestore.rules` has not yet been deployed to `califnco-water-purifier-18270` (live project is still in locked mode).
3. **Silent Error Swallowing:** `apps/mobile/src/hooks/useFirestoreData.ts` swallowed `onSnapshot` errors (`() => setLoading(false)`), causing `CatalogView.tsx` to display `"0 products"` / `"No products match your search."` instead of surfacing the Firestore permission/network error.

## 2. Actual Firestore Counts & Seeding Result
- **Before Seeding:** `categories = 0`, `products = 0`, `users = 1` (Admin).
- **After `pnpm seed` (Run 1):** `Created: 54, Skipped existing: 0 (Total catalog: 54)` across `6` categories (`water-purifiers`, `water-dispensers`, `ro-pumps`, `filters`, `membranes`, `spare-parts`).
- **Idempotency Check (`pnpm seed` Run 2):** `Created: 0, Skipped existing: 54 (Total catalog: 54)`.

## 3. Root Cause of `auth/invalid-credential` & Profile Sync Issue
1. **Email Normalization Mismatch:** `registerCustomer` normalized `email.trim().toLowerCase()` for Firestore while passing `email.trim()` to Firebase Auth; `login` also passed `email.trim()` without `.toLowerCase()`.
2. **Partial Registration Failure (`users/{uid}` Missing):** Live Admin SDK inspection showed `califnco.customer@gmail.com` (`QLqbK7K9knNeIHFdm4Tjegs8Ui03`) exists in Firebase Auth (`provider: password`, `disabled: false`), but had **no `users/{uid}` Firestore document** because client-side `setDoc(doc(db, 'users', uid), ...)` was blocked by undeployed Firestore rules.
3. **Silent Profile Block:** If `users/{uid}` was missing or `permission-denied`, `authStore` left `profile = null` and `_layout.tsx` stalled on the login screen.

## 4. Files Modified
- [apps/mobile/src/hooks/useFirestoreData.ts](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/hooks/useFirestoreData.ts): Exposed `error` state from `useCategories()` and `useProducts()`.
- [apps/mobile/src/features/shared/CatalogView.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/features/shared/CatalogView.tsx): Rendered clear `"Unable to load catalog"` error state when Firestore errors occur.
- [apps/mobile/src/store/authStore.ts](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/store/authStore.ts): Normalized email (`email.trim().toLowerCase()`) across `login`, `registerCustomer`, `registerDealer`, and `resetPassword` (without altering passwords); added user-friendly Auth error mapping (`mapAuthError`); added automatic `users/{uid}` customer profile recovery on sign-in if the Firestore doc is missing; surfaced `profileError` cleanly on partial failure.
- [apps/mobile/app/_layout.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/app/_layout.tsx): Added `"Profile Access Blocked"` screen with Sign Out button when `firebaseUser` is authenticated but `profileError` prevents loading `users/{uid}`.

## 5. Verification & Test Results
- **Firebase Project Verification:** `apps/mobile/.env` and Admin SDK both target `califnco-water-purifier-18270`.
- **Live Customer Auth Flow (Web SDK against `califnco-water-purifier-18270`):**
  - `createUserWithEmailAndPassword` -> `signOut` -> `signInWithEmailAndPassword` with a unique test email: **PASSED** (`Signup OK`, `SignOut OK`, `SignIn OK uidMatches: true`; temporary test user deleted).
- **Mobile TypeScript Check:** `pnpm --filter @califnco/mobile typecheck` — **PASSED**.
- **Shared Unit & Schema Tests:** `pnpm --filter @califnco/shared test` — **PASSED (8/8)**.
- **Backend API & Workflow Tests (Mocked DB/Auth):** `pnpm --filter @califnco/api test` — **PASSED (10/10, 6 Emulator tests skipped pending JDK 21+)**.
- **Admin Playwright E2E:** `pnpm --filter @califnco/admin exec playwright test` — **PASSED (3/3)**.
- **Live Client Catalog Read:** Still returns `permission-denied` until `firestore.rules` is deployed (awaiting user approval).

## 6. Remaining Manual Step (Requires Approval)
Deploy [firestore.rules](file:///E:/Projects/califnco-water-purifier/firestore.rules) and [firestore.indexes.json](file:///E:/Projects/califnco-water-purifier/firestore.indexes.json) to `califnco-water-purifier-18270`:
```powershell
firebase deploy --only firestore
```
Once deployed, the mobile app will immediately load all 54 seeded products and 6 categories, and `califnco.customer@gmail.com` will automatically recover its `users/{uid}` customer profile on sign-in.
