# Califnco — Firestore Rules & Indexes Deployment Report

**Date:** 2026-12-05  
**Firebase Project:** `califnco-water-purifier-18270`  
**Database:** `(default)` (Standard Edition)

---

## 1. Security Fix Applied Before Deployment (`deviceTokens`)
Updated `match /deviceTokens/{tokenId}` in [firestore.rules](file:///E:/Projects/califnco-water-purifier/firestore.rules#L120-L128):
- `read`: `isSignedIn() && resource.data.uid == request.auth.uid`
- `create`: `isSignedIn() && request.resource.data.uid == request.auth.uid`
- `update`: `isSignedIn() && resource.data.uid == request.auth.uid && request.resource.data.uid == request.auth.uid` (prevents transferring an existing device token document to another UID)
- `delete`: `isSignedIn() && resource.data.uid == request.auth.uid`

## 2. Final Security Verification
- Default deny (`match /{document=**} { allow read, write: if false; }`) enabled.
- Customers can read/create only their own `users/{uid}` document and cannot assign `admin` or `approved` dealer roles.
- Only Admin (`request.auth.token.role == 'admin'`) can approve dealers or modify products/categories.
- Active products (`isActive == true`) and categories are readable by storefront clients.
- `orders` and `payments` deny all client writes (`if false`), enforcing Trusted Backend API transactions.
- Zero unintended public write access.

## 3. Deployment Result
Executed approved command:
```powershell
firebase deploy --only firestore --project califnco-water-purifier-18270
```
- **Rules Compilation:** `+ cloud.firestore: rules file firestore.rules compiled successfully`
- **Rules Release:** `+ firestore: released rules firestore.rules to cloud.firestore`
- **Indexes Deployment:** `+ firestore: deployed indexes in firestore.indexes.json successfully for (default) database`
- **Index Verification (`firebase firestore:indexes --project califnco-water-purifier-18270`):** All 7 composite indexes (`notifications`, 3 × `orders`, `products`, 2 × `services`) are present in the live database configuration. *(Note: Firebase CLI `firestore:indexes` outputs the index definitions; if any collection grows large, individual index build state can be monitored in the Firebase Console → Firestore → Indexes.)*

## 4. Live Client End-to-End Verification (`califnco-water-purifier-18270`)
Executed live Web SDK test against `califnco-water-purifier-18270` after deployment:
- **Catalog Read:** `Client categories: 6`, `Client active products: 54` (**PASSED**)
- **Customer Signup & Profile Creation:** `Signup profile exists: true`, `role: customer` (**PASSED**)
- **Customer Sign-Out & Sign-In Profile Retrieval:** `SignIn profile exists: true`, `uidMatches: true` (**PASSED**)
