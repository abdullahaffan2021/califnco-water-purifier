# Califnco — Delivery Address & Checkout Fix Report

**Date:** 2026-12-05  
**Firebase Project:** `califnco-water-purifier-18270`

---

## 1. Exact Root Causes
1. **Silent Validation Failure on Web (`Alert.alert` No-Op):** `AddressPickerView.tsx` used `Alert.alert('Validation Error', ...)` which is a silent no-op on React Native Web. Entering a 9-digit phone number failed `addressSchema` (`^[6-9]\d{9}$`) silently with no visible feedback and no Firestore write.
2. **Hardcoded Default Coordinates:** `AddressPickerView.tsx` initialized `coords` to `{ latitude: 13.0827, longitude: 80.2707 }` and `addressSchema` required coordinates, forcing fake coordinates even when GPS was denied.
3. **Browser Geolocation & Web Map Handling:** `OsmMapPicker.tsx` did not handle browser geolocation denial/timeout or Web `iframe` `postMessage` pinning cleanly.
4. **Backend `undefined` Coordinate Guard:** `backend/api/src/routes/orders.ts` passed `addressData.latitude` / `longitude` directly to Firestore `tx.set(...)`, which would throw if optional coordinates were omitted.

## 2. Address Schema & Security Findings
- **Schema (`packages/shared/src/schemas/index.ts` & `types/index.ts`):**
  - `uid`, `label`, `recipientName`, `phone` (10-digit Indian mobile `^[6-9]\d{9}$`), `line1`, `city`, `state`, `pincode` (6 digits), optional `latitude` / `longitude`, `isDefault`, `createdAt`, `updatedAt`.
- **Firestore Rules (`firestore.rules`):**
  - `addresses/{addressId}` allows `read` by owner or Admin, `create` by owner (`request.resource.data.uid == request.auth.uid`), and `update`/`delete` by owner (`resource.data.uid == request.auth.uid`). *(Note: `request.resource.data.uid == request.auth.uid` on `update` can be tightened in a future approved rules deploy.)*

## 3. Files Modified
- [packages/shared/src/types/index.ts](file:///E:/Projects/califnco-water-purifier/packages/shared/src/types/index.ts): Made `Address.latitude` and `Address.longitude` optional.
- [packages/shared/src/schemas/index.ts](file:///E:/Projects/califnco-water-purifier/packages/shared/src/schemas/index.ts): Made `latitude` / `longitude` optional in `addressSchema` with clear phone & pincode messages.
- [backend/api/src/routes/orders.ts](file:///E:/Projects/califnco-water-purifier/backend/api/src/routes/orders.ts): Conditionally included `latitude` / `longitude` in order `shippingAddress` snapshot only when defined.
- [apps/mobile/src/hooks/useFirestoreData.ts](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/hooks/useFirestoreData.ts): Exposed `error` from `useMyAddresses`.
- [apps/mobile/src/components/OsmMapPicker.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/components/OsmMapPicker.tsx): On-demand GPS permission, browser denial/timeout/unavailable handling, Web `iframe` + Native `WebView` pin selection, and Clear Pin option.
- [apps/mobile/src/features/shared/AddressPickerView.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/features/shared/AddressPickerView.tsx): Added Home/Office/Other label selector, inline field-level errors, auth check, duplicate-submit guard, `getDoc` write confirmation, explicit success/error banners, and Edit mode.
- [apps/mobile/src/features/shared/CheckoutView.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/features/shared/CheckoutView.tsx): Added address loading/error states, Edit & Delete actions, inline status/error banners, and preserved order summary + Razorpay checkout.
- [packages/shared/src/__tests__/schemas.test.ts](file:///E:/Projects/califnco-water-purifier/packages/shared/src/__tests__/schemas.test.ts): Added tests for manual address without GPS, 9-digit phone rejection, and 5-digit pincode rejection.

## 4. Verification & Test Results
- **Live Firestore Address E2E (`califnco-water-purifier-18270`):**
  - Created 2 manual addresses without `latitude`/`longitude` -> retrieved `2` addresses with `uidMatches: true` (**PASSED**).
  - Second customer blocked from reading (`permission-denied`) and updating (`permission-denied`) first customer's address (**PASSED**).
- **Shared Unit & Schema Tests:** `pnpm --filter @califnco/shared test` — **PASSED (8/8)**.
- **Backend API & Workflow Tests:** `pnpm --filter @califnco/api test` — **PASSED (10/10, 6 Emulator tests skipped pending JDK 21+)**.
- **Workspace Typecheck:** `pnpm -r typecheck` — **PASSED (5/5 packages)**.
