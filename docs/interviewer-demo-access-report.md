# Califnco — Interviewer Demo Access Report

**Date:** 2026-12-05  
**Firebase Project:** `califnco-water-purifier-18270`

---

## 1. Implementation Summary
- **Dedicated Demo Provisioning Script ([provision-demo-admin.ts](file:///E:/Projects/califnco-water-purifier/backend/scripts/src/provision-demo-admin.ts)):**
  - Provisions or updates `demo.admin@califnco.com` via Firebase Admin SDK (`backend/service-account.json`) without creating duplicate users or modifying `abdullahaffan2021@gmail.com`.
  - Assigns `{ role: 'admin', isDemoAdmin: true, dealerStatus: 'none' }` custom claims and sets `users/{uid}.role = 'admin'`, `isDemoAdmin: true`.
  - Requires `DEMO_ADMIN_PASSWORD` from the environment (never hardcoded in source control or frontend code).
- **Admin Auth & Layout ([useAdminAuth.tsx](file:///E:/Projects/califnco-water-purifier/apps/admin/src/hooks/useAdminAuth.tsx), [AdminLayout.tsx](file:///E:/Projects/califnco-water-purifier/apps/admin/src/layouts/AdminLayout.tsx)):**
  - Continues enforcing `tokenResult.claims.role === 'admin'` via `getIdTokenResult(true)`.
  - Exposes `isDemoAdmin` and displays a `"Demo Evaluation Session"` badge in the Admin header when signed in with the demo account.
- **Admin Login Page ([LoginPage.tsx](file:///E:/Projects/califnco-water-purifier/apps/admin/src/pages/LoginPage.tsx)):**
  - Added **INTERVIEWER DEMO ACCESS** card showing `demo.admin@califnco.com`, a **Copy Email** button (which also pre-fills the email input), and an evaluation-only notice.
  - Temporary demo password is displayed **only** if `import.meta.env.DEV && VITE_ENABLE_DEMO_ACCESS === 'true' && VITE_DEMO_ADMIN_PASSWORD` are explicitly set locally (never exposed in production builds).

## 2. How to Provision the Demo Account
Run from the workspace root with your chosen temporary evaluation password:
```powershell
$env:DEMO_ADMIN_PASSWORD="YourTempEvalPassword123"; pnpm --filter @califnco/scripts provision-demo-admin
```

## 3. Verification Results
- `pnpm --filter @califnco/scripts typecheck`: **PASSED**.
- `pnpm --filter @califnco/admin build`: **PASSED** (`tsc -b && vite build`).
- `pnpm --filter @califnco/admin exec playwright test`: **PASSED (3/3)** — verified `/login` redirect, **Interviewer Demo Access** card (`demo.admin@califnco.com` & **Copy Email** button), form validation, and Firebase Auth invocation.
- **Live Demo Account Provisioning:** Ready to run via `provision-demo-admin` once you supply `DEMO_ADMIN_PASSWORD` in your shell (no password was invented or hardcoded).
