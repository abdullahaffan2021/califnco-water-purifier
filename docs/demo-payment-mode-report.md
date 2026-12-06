# Califnco — Demo Payment Mode Implementation Report

**Date:** 2026-12-05  
**Firebase Project:** `califnco-water-purifier-18270`

---

## 1. Why Demo Mode Was Introduced
Razorpay Test Mode credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`) are not yet available. To test and demonstrate the complete end-to-end checkout, stock decrement, cart clearing, Customer Order History, and Admin real-time order synchronization without impersonating Razorpay or simulating real bank transactions, a strictly development-gated **Califnco Demo Payment Mode** was implemented.

## 2. Difference Between Demo Mode & Razorpay Test Mode
| Aspect | Califnco Demo Mode | Official Razorpay Test Mode |
| :--- | :--- | :--- |
| Branding | Califnco Pure Water (`DEMO PAYMENT MODE`) | Official Razorpay Standard Checkout (`checkout.js`) |
| Environment Gate | `NODE_ENV=development`, `ENABLE_DEMO_PAYMENTS=true`, `PAYMENT_MODE=demo` | `PAYMENT_MODE=razorpay` + `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` |
| Production Behavior | **Rejected (`403`)** | Active with real HMAC-SHA256 verification |
| Payment Record | `paymentProvider: "demo"`, `paymentMode: "demo"`, `paymentStatus: "demo_paid"` | `gateway: "razorpay"`, `paymentStatus: "paid"` |

## 3. Environment & Backend Implementation
- **`backend/api/.env`** *(gitignored)*: `NODE_ENV=development`, `PAYMENT_MODE=demo`, `ENABLE_DEMO_PAYMENTS=true`.
- **`apps/mobile/.env`** *(gitignored)*: `EXPO_PUBLIC_PAYMENT_MODE=demo`.
- **`GET /api/orders/payment-config`** ([orders.ts](file:///E:/Projects/califnco-water-purifier/backend/api/src/routes/orders.ts)): Returns `{ paymentMode, demoEnabled }`.
- **`POST /api/orders/demo-preview`** ([orders.ts](file:///E:/Projects/califnco-water-purifier/backend/api/src/routes/orders.ts)): Computes authoritative subtotal, delivery fee, and total on the server.
- **`POST /api/orders/demo-checkout`** ([orders.ts](file:///E:/Projects/califnco-water-purifier/backend/api/src/routes/orders.ts)): Verifies Firebase ID token, rejects production requests (`403`), validates products/stock/address, enforces `idempotencyKey`, atomically creates `orders/{orderId}` (`paymentStatus: 'demo_paid'`, `paymentProvider: 'demo'`), decrements stock, records `payments/DEMO-TXN-...`, and clears `carts/{uid}`.

## 4. Frontend & Admin Display
- **[DemoPaymentModal.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/components/DemoPaymentModal.tsx)**: Califnco-branded modal showing `DEMO PAYMENT MODE`, `"No real money will be charged."`, server-calculated amount, order summary, delivery address, illustrative methods (UPI / Card / Net Banking), `"Simulate Successful Payment"`, and `"Cancel Payment"`.
- **[CheckoutView.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/features/shared/CheckoutView.tsx)**: Routes to `DemoPaymentModal` in demo mode and displays the Order Confirmation card with `order.id`, `orderNumber`, `paymentProvider: demo`, `paymentStatus: demo_paid`, and **View My Orders**.
- **[OrdersView.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/features/shared/OrdersView.tsx)** & **[OrdersPage.tsx](file:///E:/Projects/califnco-water-purifier/apps/admin/src/pages/OrdersPage.tsx)**: Display `DEMO PAYMENT — NO REAL MONEY` badge on demo orders.

## 5. Verification Results
- `pnpm -r typecheck`: **PASSED** (5/5 packages).
- `pnpm --filter @califnco/shared test`: **PASSED (9/9)**.
- `pnpm --filter @califnco/api test`: **PASSED (14/14, 6 Emulator tests skipped pending JDK 21+)** — includes 4 new tests in `demo-payment.test.ts` (dev config, 403 production rejection, atomic demo order/stock/cart clear, idempotency).
- `pnpm --filter @califnco/admin build`: **PASSED**.
- Live `GET http://localhost:4000/api/orders/payment-config`: **PASSED (`200 {"paymentMode":"demo","demoEnabled":true}`)**.

## 6. Re-Enabling Official Razorpay Test Mode
When Razorpay Test Mode credentials are available:
1. Set `PAYMENT_MODE=razorpay`, `ENABLE_DEMO_PAYMENTS=false`, `RAZORPAY_KEY_ID=rzp_test_...`, and `RAZORPAY_KEY_SECRET=...` in `backend/api/.env`.
2. Set `EXPO_PUBLIC_PAYMENT_MODE=razorpay` in `apps/mobile/.env`.
3. The existing `POST /api/orders/checkout-session` and `POST /api/orders/verify-and-create` endpoints and `checkout.js` integration activate automatically.
