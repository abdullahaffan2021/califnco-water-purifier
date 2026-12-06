# Califnco — Post-Save Address Navigation Fix Report

**Date:** 2026-12-05  
**Firebase Project:** `califnco-water-purifier-18270`

---

## 1. Root Cause
1. **History-Dependent `router.back()` inside `setTimeout`:** `AddressPickerView.tsx` called `setTimeout(() => router.back(), 350)` after saving to Firestore. On Expo Router Web, if `router.canGoBack()` is `false` (for example after a page refresh or direct route entry), `router.back()` is a silent no-op, leaving the user on the Add Delivery Address screen.
2. **Local-Only `selectedAddressId` in `CheckoutView.tsx`:** `CheckoutView` held `selectedAddressId` in local component `useState`, so newly saved addresses were not automatically selected upon returning to Checkout, nor optimistically available before the Firestore listener round-trip completed.

## 2. Navigation & State Changes Implemented
- **[apps/mobile/src/store/addressStore.ts](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/store/addressStore.ts)** *(new)*: Shared Zustand store holding `selectedAddressId`, `optimisticAddress`, `setSelectedAddressId`, `setOptimisticAddress`, and `clearAddressSelection`.
- **[apps/mobile/src/features/shared/AddressPickerView.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/features/shared/AddressPickerView.tsx)**:
  - Accepts `fallbackPath` (defaulting to `/(customer)/checkout`) and `returnTo` route param.
  - Confirms the Firestore `addDoc`/`updateDoc` write with `getDoc`, updates `setSelectedAddressId` and `setOptimisticAddress`, prevents duplicate submissions/navigations with `saving` + `navigatedRef`, and navigates immediately via `router.canGoBack() ? router.back() : router.replace(returnTo || fallbackPath)`.
  - Cancel button uses the same `canGoBack()` / `replace()` guard.
- **[apps/mobile/src/features/shared/CheckoutView.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/features/shared/CheckoutView.tsx)**:
  - Subscribes to `useAddressStore`, merges `optimisticAddress` with real-time `useMyAddresses` Firestore results (deduplicated by `id`), and preserves Cart items, subtotal, delivery fee, and total payable.
- **[apps/mobile/app/(customer)/address-picker.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/app/(customer)/address-picker.tsx)** & **[apps/mobile/app/(dealer)/address-picker.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/app/(dealer)/address-picker.tsx)**: Configured explicit `fallbackPath` for Customer and Dealer flows.

## 3. Verification Results
- `pnpm --filter @califnco/mobile typecheck`: **PASSED** (0 errors).
- `pnpm --filter @califnco/shared test`: **PASSED (9/9)**.
- `pnpm --filter @califnco/api test`: **PASSED (10/10, 6 Emulator tests skipped pending JDK 21+)**.
- **Live Firestore Save & Persistence (verified in previous & current checks against `califnco-water-purifier-18270`)**: Saved addresses persist in `addresses` under the authenticated UID and reload across sessions.
