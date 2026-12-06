# Testing & Deployment Guide

## Automated Tests
- **Shared Unit & Schema Tests**: `pnpm --filter @califnco/shared test` (8 tests: pricing, MOQ, stock, delivery fees, Zod validation)
- **Backend API & Security Tests**: `pnpm --filter @califnco/api test` (6 tests: auth 401, admin RBAC 403, pending dealer block 403, Razorpay HMAC-SHA256 verification)
- **Admin TypeScript + Production Build**: `pnpm --filter @califnco/admin build`
- **Mobile TypeScript Check**: `pnpm --filter @califnco/mobile typecheck`
- **Admin Playwright E2E**: `npx playwright test` inside `apps/admin`

## Deployment
- **Firestore Rules & Indexes**: Deploy `firestore.rules` and `firestore.indexes.json` to `califnco-water-purifier-18270` (`firebase deploy --only firestore`).
- **Admin & Backend API (Vercel)**: Deploy `apps/admin` and `backend/api` to Vercel with environment variables configured in Vercel Project Settings.
- **Android APK (EAS Build)**: Run `eas build -p android --profile preview` inside `apps/mobile` (package `com.califnco.waterpurifier`, `google-services.json` configured).
