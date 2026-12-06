# Califnco — Customer Profile Access Fix Report

**Date:** 2026-12-05  
**Firebase Project:** `califnco-water-purifier-18270`

---

## 1. Exact Root Cause & Failing Operation
- **Failing Operations:**
  1. `setDoc(doc(db, 'users', cred.user.uid), ...)` during Customer signup (`authStore.ts`).
  2. `onSnapshot(doc(db, 'users', user.uid), ...)` during sign-in (`authStore.ts`).
- **Exact Error:** `Missing or insufficient permissions` (`permission-denied`).
- **Root Cause:** The local [firestore.rules](file:///E:/Projects/califnco-water-purifier/firestore.rules) file has **not yet been deployed** to `califnco-water-purifier-18270` (the live project is still in Firebase's default locked mode: `allow read, write: if false;`).

## 2. Authentication UID & Firestore Profile Verification
Inspected live Firebase Auth and Firestore via Admin SDK (`califnco-water-purifier-18270`):
- **Firebase Auth Users:**
  - `DLDH7XUFsqgeTOSPLDRp2HEHjC82` (`califncocustomer@gmail.com`, `disabled: false`, `claims: undefined`)
  - `QLqbK7K9knNeIHFdm4Tjegs8Ui03` (`califnco.customer@gmail.com`, `disabled: false`, `claims: undefined`)
  - `fRIkYukteJbUiqSUWCTLhM18SG13` (`abdullahaffan2021@gmail.com`, `claims: { role: 'admin', dealerStatus: 'none' }`)
- **Firestore `users` Collection:**
  - Only `users/fRIkYukteJbUiqSUWCTLhM18SG13` (`role: 'admin'`) exists.
  - Neither customer UID has a `users/{uid}` document yet because client-side `setDoc` was blocked by the undeployed live Firestore rules.

## 3. Security Rules Inspection (`firestore.rules`)
Verified [firestore.rules](file:///E:/Projects/califnco-water-purifier/firestore.rules#L23-L41):
- `allow read: if isOwner(uid) || isAdmin();` — allows authenticated users to read only their own `users/{uid}` document (or Admin).
- `allow create: if isOwner(uid) && request.resource.data.uid == uid && ((role == 'customer' && dealerStatus == 'none') || (role == 'dealer' && dealerStatus == 'pending'));` — prevents customers from assigning `admin` or `approved` dealer status.
- `allow update` — prevents non-admins from changing `uid`, `role`, or `dealerStatus`.
- No weakening of `firestore.rules` is needed.

## 4. Files Modified
- [apps/mobile/src/store/authStore.ts](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/store/authStore.ts): Updated `registerCustomer` so any Firestore `setDoc` profile initialization error sets `profileError` **and rethrows** so registration visibly reports the failure rather than appearing complete. Preserved automatic `users/{uid}` customer profile recovery on sign-in.

## 5. Verification Results
- `pnpm --filter @califnco/mobile typecheck`: **PASSED**.
- Admin account `abdullahaffan2021@gmail.com` (`fRIkYukteJbUiqSUWCTLhM18SG13`) verified intact with `{ role: 'admin', dealerStatus: 'none' }`.
- Live Customer `users/{uid}` read/write E2E cannot pass until [firestore.rules](file:///E:/Projects/califnco-water-purifier/firestore.rules) is deployed (blocked on user approval to deploy).

## 6. Required Next Step (Awaiting Your Approval)
Approve deploying [firestore.rules](file:///E:/Projects/califnco-water-purifier/firestore.rules) and [firestore.indexes.json](file:///E:/Projects/califnco-water-purifier/firestore.indexes.json) to `califnco-water-purifier-18270`:
```powershell
firebase deploy --only firestore
```
Once deployed, both existing customer accounts (`califncocustomer@gmail.com`, `califnco.customer@gmail.com`) will automatically create their `users/{uid}` customer profile on sign-in, and new signups will succeed end-to-end.
