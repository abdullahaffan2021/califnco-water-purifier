# Califnco — Service & AMC Booking Workflow Report

**Date:** 2026-12-05  
**Firebase Project:** `califnco-water-purifier-18270`

---

## 1. Exact Root Cause of the Submission Failure
- [apps/mobile/app/(customer)/(tabs)/services.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/app/(customer)/(tabs)/services.tsx) previously used `Alert.alert(...)` for validation errors, success confirmation, and Firestore errors — which is a silent no-op on React Native Web.
- `preferredDate` lacked `YYYY-MM-DD` and past-date validation, `useMyServices` swallowed Firestore errors, there was no post-write `getDoc` confirmation or Confirmation Card, and the lifecycle statuses were missing `confirmed`, `rejected`, `technician_assigned`, and `scheduled`.

## 2. Files Modified
- **[packages/shared/src/types/index.ts](file:///E:/Projects/califnco-water-purifier/packages/shared/src/types/index.ts)** & **[schemas/index.ts](file:///E:/Projects/califnco-water-purifier/packages/shared/src/schemas/index.ts)**: Updated `ServiceStatus` to the 8 lifecycle states (`requested`, `confirmed`, `rejected`, `technician_assigned`, `scheduled`, `in_progress`, `completed`, `cancelled`), added `customerName`, `customerEmail`, `assignedTechnicianId`, `assignedTechnicianName`, `scheduledDate`, `adminNotes`, `rejectionReason` to `ServiceRequest`, and added `YYYY-MM-DD` + non-past-date validation to `serviceBookingSchema`.
- **[backend/api/src/routes/admin.ts](file:///E:/Projects/califnco-water-purifier/backend/api/src/routes/admin.ts)**: Updated `PATCH /api/admin/services/:serviceId/status` to accept all 8 statuses, persist technician/schedule/notes/rejection fields, and dispatch customer notifications to `notifications`.
- **[apps/mobile/src/hooks/useFirestoreData.ts](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/hooks/useFirestoreData.ts)**: Exposed `error` from `useMyServices`.
- **[apps/mobile/app/(customer)/(tabs)/services.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/app/(customer)/(tabs)/services.tsx)**: Added inline field errors, duplicate-submit lock, `getDoc` write confirmation, Confirmation Card (Request ID, type, model, date, address, status, View My Service Requests, Back to Home), real-time history, and tap-to-view detail modal.
- **[apps/admin/src/pages/ServicesPage.tsx](file:///E:/Projects/califnco-water-purifier/apps/admin/src/pages/ServicesPage.tsx)**: Added Service ID/customer/product search, type & status filters, and a full Manage modal (Confirm, Reject with reason, Assign Technician, Schedule Visit Date, Admin Notes, In Progress, Completed).
- **[backend/api/src/__tests__/workflows.test.ts](file:///E:/Projects/califnco-water-purifier/backend/api/src/__tests__/workflows.test.ts)**: Updated service status workflow test to `technician_assigned`.

## 3. Verification & Test Results
- **Live Firestore Service E2E (`califnco-water-purifier-18270`):**
  - Unauthenticated write to `services`: **DENIED (`unauthBlocked: true`)**
  - Authenticated customer `installation` request creation (`status: 'requested'`): **PASSED (`created: true`)**
  - Sign-out & sign-in persistence check: **PASSED (`persisted: true`)**
  - Customer self-update to `status: 'completed'`: **DENIED (`selfUpdateBlocked: true`)**
  - Second customer reading first customer's service request: **DENIED (`otherReadBlocked: true`)**
- **`pnpm -r typecheck`**: **PASSED (5/5 packages)**
- **`pnpm --filter @califnco/shared test`**: **PASSED (9/9 tests)**
- **`pnpm --filter @califnco/api test`**: **PASSED (14/14 tests, 6 Emulator tests skipped pending JDK 21+)**
- **`pnpm --filter @califnco/admin build`**: **PASSED** (`tsc -b && vite build`)
