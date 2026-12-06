# Califnco — Delivery Address Form Validation Fix Report

**Date:** 2026-12-05  
**Firebase Project:** `califnco-water-purifier-18270`

---

## 1. Exact Root Cause of the Red `"Required"` Error
- **Missing / Stale Compiled Dist:** When `packages/shared/src/schemas/index.ts` was updated to make `latitude` and `longitude` optional, `packages/shared` (`"main": "./dist/index.js"`) had **not been rebuilt**.
- Expo Metro resolved `@califnco/shared` to the stale compiled `packages/shared/dist/schemas/index.js`, where `latitude: z.number()` and `longitude: z.number()` were still **required**.
- Submitting the form without GPS coordinates caused Zod to emit `{ path: ['latitude'], message: 'Required' }`. Because `fieldErrors` only mapped the 7 visible fields, the error banner displayed `"Required"` right above the **Save Delivery Address** button.

## 2. Files Modified & Rebuilt
- Rebuilt `packages/shared` (`pnpm --filter @califnco/shared build`) so `packages/shared/dist/schemas/index.js` exports `latitude` and `longitude` as optional.
- [apps/mobile/src/features/shared/AddressPickerView.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/features/shared/AddressPickerView.tsx): Updated the error banner to prefix any unexpected Zod issue with its field path (`${firstIssue.path.join('.')}: ${firstIssue.message}`) so no field error can ever appear without its field name.
- [packages/shared/src/__tests__/schemas.test.ts](file:///E:/Projects/califnco-water-purifier/packages/shared/src/__tests__/schemas.test.ts): Added Tests 1–8 covering all address validation cases.

## 3. Results of All 10 Tests
- **TEST 1–8 (`pnpm --filter @califnco/shared test` — 9/9 passed):**
  - TEST 1 (All visible required fields valid, no GPS): **PASSED**
  - TEST 2 (All visible required fields valid, with GPS): **PASSED**
  - TEST 3 (9-digit phone): **PASSED** (`phone` validation error)
  - TEST 4 (5-digit pincode): **PASSED** (`pincode` validation error)
  - TEST 5 (Empty city): **PASSED** (`city` validation error)
  - TEST 6 (Empty state): **PASSED** (`state` validation error)
  - TEST 7 (Empty label): **PASSED** (`label` validation error)
  - TEST 8 (Empty optional `line2`): **PASSED**
- **TEST 9 & 10 (Live Firestore with compiled `@califnco/shared` dist):**
  - Validated `Home`, `califncocustomer`, `9578478501`, `Test,Test,Tamilnadu`, `Test`, `TamilNadu`, `629300` without GPS (`addressSchema.safeParse: true`), saved to `addresses` in `califnco-water-purifier-18270`, signed out, signed back in, and retrieved `1` persisted document matching the saved `docId` (**PASSED**).

## 4. Remaining Notes
- If Metro dev server (`pnpm dev:mobile`) is currently running, restart it with `--clear` (`npx expo start --clear`) so Metro picks up the newly rebuilt `packages/shared/dist/schemas/index.js`.
