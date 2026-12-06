# Califnco — Razorpay Test Mode Integration Report

**Date:** 2026-12-05  
**Firebase Project:** `califnco-water-purifier-18270`

---

## 1. Root Cause of `ERR_CONNECTION_REFUSED`
1. No process was listening on port `4000` because `pnpm dev:api` had not been started.
2. Neither `backend/api/.env` nor root `.env` existed, and `backend/api/src/server.ts` only loaded `dotenv/config` from `backend/api/` without falling back to monorepo root `.env`.
3. On Expo Web, `RazorpayCheckoutModal.tsx` previously relied on `react-native-webview` rather than loading the official `https://checkout.razorpay.com/v1/checkout.js` script in the browser.

## 2. Backend & API URL Configuration
- **Backend Start Command:** `pnpm dev:api` (currently running on `http://localhost:4000`, bound to `0.0.0.0:4000`).
- **Platform-Aware API URL ([apps/mobile/src/services/api.ts](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/services/api.ts)):**
  - **Expo Web:** `http://localhost:4000` (or `EXPO_PUBLIC_API_BASE_URL`)
  - **Android Emulator:** Automatically maps `localhost`/`127.0.0.1` to `http://10.0.2.2:4000`
  - **Physical Android Device / Production:** Configured via `EXPO_PUBLIC_API_BASE_URL` (LAN IP or deployed Vercel URL)

## 3. Official Razorpay Test Mode & Order Lifecycle
- **Step 1 (`POST /api/orders/checkout-session` in [orders.ts](file:///E:/Projects/califnco-water-purifier/backend/api/src/routes/orders.ts)):** Verifies Firebase ID token, checks role/dealer approval, computes authoritative prices/delivery fee from Firestore, validates stock & delivery address ownership, creates a Razorpay Test Mode order, and stores a `payments/{razorpayOrderId}` intent (`status: 'created'`) **without** creating a paid Firestore order or decrementing stock yet.
- **Step 2 (Official Checkout):**
  - **Expo Web ([razorpayWeb.ts](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/services/razorpayWeb.ts)):** Loads `https://checkout.razorpay.com/v1/checkout.js` and opens the official Razorpay Checkout modal.
  - **Android ([RazorpayCheckoutModal.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/components/RazorpayCheckoutModal.tsx)):** Loads `https://checkout.razorpay.com/v1/checkout.js` in `WebView` (note: native `react-native-razorpay` SDK requires a custom EAS Dev Client / prebuild).
- **Step 3 (`POST /api/orders/verify-and-create` in [orders.ts](file:///E:/Projects/califnco-water-purifier/backend/api/src/routes/orders.ts)):** Verifies `razorpay_order_id|razorpay_payment_id` HMAC-SHA256 signature with server-only `RAZORPAY_KEY_SECRET`, handles duplicate verification idempotently, and atomically creates `orders/{orderId}` (`paymentStatus: 'paid'`, `orderStatus: 'confirmed'`), decrements stock, marks `payments/{razorpayOrderId}` as `verified`, clears `carts/{uid}`, and dispatches notification.
- **Frontend Payment States ([CheckoutView.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/features/shared/CheckoutView.tsx)):** Implements preparing, opening, in-progress, verifying, verified, confirmed (with full Order Confirmation card & View My Orders CTA), failed, cancelled, network error (with **Retry Payment Verification**), and verification failed.

## 4. Verification Results
- **TEST 1 (`GET http://localhost:4000/health`):** **PASSED** (`200 ok`).
- **TEST 2–3 (`POST http://localhost:4000/api/orders/checkout-session` without token):** **PASSED** (`401 Missing or invalid Authorization header`).
- **Workspace Typecheck (`pnpm -r typecheck`):** **PASSED** (5/5 packages).
- **Backend API & Security Tests (`pnpm --filter @califnco/api test`):** **PASSED (10/10, 6 Emulator tests skipped pending JDK 21+)** — includes HMAC-SHA256 signature verification, tampered signature rejection, stock decrement, and RBAC checks.
- **TEST 4–14 (Live Razorpay Test Mode Order & Payment):** **BLOCKED ON MISSING CREDENTIALS** — `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are not yet configured in `backend/api/.env` or root `.env` (`Razorpay Test Mode configured: false`).

## 5. Remaining Manual Step to Enable Live Test Mode Payments
Create `backend/api/.env` (or root `.env`, both gitignored) with your Razorpay Test Mode keys:
```env
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxx
```
The running `pnpm dev:api` (`tsx watch`) server will automatically reload with `Razorpay Test Mode configured: true`.
