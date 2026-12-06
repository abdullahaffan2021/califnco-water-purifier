# Califnco — Admin Provisioning & Authorization Verification Report

**Date:** 2026-12-05  
**Target Firebase Project:** `califnco-water-purifier-18270`  
**Admin Email:** `abdullahaffan2021@gmail.com`

---

## 1. Service Account Validation Result
- **Original File Found:** `backend/service-account.json.json` (Windows double `.json` extension), renamed to `backend/service-account.json`.
- **Validation:** `exists=true`, `validJson=true`, `projectIdMatches=True`, `hasRequiredFields=True` (`type`, `project_id`, `private_key_id`, `private_key`, `client_email`, `token_uri`).
- **Confidentiality:** No private keys, client emails, or credentials were printed or committed.

## 2. Git-Ignore Verification Result
- Executed `git check-ignore backend/service-account.json` -> returned `backend/service-account.json` (exit code `0`).
- Confirmed ignored by root `.gitignore` (`**/service-account*.json`).

## 3. Firebase Project Verification
- Service account `project_id` verified as `califnco-water-purifier-18270`.
- `apps/admin/.env.local` and `apps/admin/src/services/firebase.ts` verified to target `califnco-water-purifier-18270`.

## 4. Admin User Lookup Result
- Executed `pnpm --filter @califnco/scripts provision-admin` with `ADMIN_EMAIL="abdullahaffan2021@gmail.com"`.
- Found existing Firebase Auth user without creating any duplicate account:
  - **UID:** `fRIkYukteJbUiqSUWCTLhM18SG13`
  - **Prior Custom Claims:** `{}`

## 5. Admin Custom Claim Verification
- Assigned `{ role: 'admin', dealerStatus: 'none' }` via Firebase Admin SDK (`auth.setCustomUserClaims`), preserving any unrelated claims.
- Read back via `auth.getUser('fRIkYukteJbUiqSUWCTLhM18SG13')`:
  - **Verified Custom Claims:** `{ role: 'admin', dealerStatus: 'none' }`

## 6. Firestore Role Verification
- Updated `users/fRIkYukteJbUiqSUWCTLhM18SG13` via Admin SDK (`merge: true`).
- Read back via `db.collection('users').doc('fRIkYukteJbUiqSUWCTLhM18SG13').get()`:
  - **Verified `users/fRIkYukteJbUiqSUWCTLhM18SG13.role`:** `admin`

## 7. Admin Frontend Authorization Verification
- Inspected `apps/admin/src/hooks/useAdminAuth.tsx`:
  - Uses Firebase Authentication (`onAuthStateChanged` and `signInWithEmailAndPassword`).
  - Forces ID token refresh via `getIdTokenResult(true)`.
  - Checks `tokenResult.claims.role === 'admin'` (never trusts client-editable Firestore role fields).
  - Signs out and rejects any user without `claims.role === 'admin'`.
- Ran `pnpm --filter @califnco/admin exec playwright test`: **3/3 tests passed** (unauthenticated redirect to `/login`, no public signup, form validation, and Firebase Auth invocation without configuration errors).

## 8. Remaining Errors / Next User Action
- **Remaining Errors:** None in provisioning or Admin authorization.
- **Next User Action:** Refresh or sign in again on the Admin Dashboard (`http://localhost:5173/login`) with `abdullahaffan2021@gmail.com` so the browser receives a fresh ID token with `{ role: "admin" }`.
