# Califnco Water Purifier — Architecture

## Monorepo Structure
- `apps/mobile`: Unified React Native (Expo Router + TypeScript) Android/iOS app for **Customer** and **Dealer** roles.
- `apps/admin`: Separate React + Vite + Tailwind CSS + Recharts Admin Web Dashboard.
- `packages/shared`: Shared TypeScript interfaces, Zod schemas, pricing/cart/MOQ calculators, and design tokens.
- `backend/api`: Express + TypeScript + Firebase Admin SDK + Razorpay Test Mode trusted server (with Vercel Serverless adapter).
- `backend/scripts`: Idempotent Firestore category/product seeders (54 products across 6 categories) and server-side Admin provisioning.
- `automation`: Daily AI Instagram product publisher (`n8n` + Gemini + Meta Graph API).

## Real-Time Data Flow
1. Mobile client authenticates via Firebase Auth and submits checkout `{ items, addressId }` to `POST /api/orders`.
2. Backend verifies ID token, checks role & dealer approval status, loads authoritative prices from Firestore, validates stock & MOQ, decrements stock, and creates `orders/{orderId}` inside a Firestore transaction.
3. Admin Dashboard (`onSnapshot`) receives the new order immediately without page refresh.
4. Admin updates order status via `PATCH /api/admin/orders/:orderId/status`; Mobile App (`onSnapshot`) reflects the new status in real time.
