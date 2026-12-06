# Setup Guide

1. Copy `.env.example` to `.env` (and `.env.local` inside `apps/admin` / `apps/mobile` as needed) and populate your Firebase Web SDK values from `firebase.txt` plus server credentials (`FIREBASE_SERVICE_ACCOUNT_PATH`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`).
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Build shared package:
   ```bash
   pnpm build:shared
   ```
4. Provision an Admin user (requires Firebase Admin service account):
   ```bash
   ADMIN_EMAIL=admin@califnco.com ADMIN_PASSWORD=StrongPassword123 pnpm --filter @califnco/scripts provision-admin
   ```
5. Seed 6 categories and 54 products (idempotent):
   ```bash
   pnpm seed
   ```
6. Run services locally:
   - Backend API: `pnpm dev:api`
   - Admin Dashboard: `pnpm dev:admin`
   - Mobile App: `pnpm dev:mobile`
