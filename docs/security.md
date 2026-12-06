# Security Architecture

- **Default-Deny Firestore Rules** (`firestore.rules`): Unauthenticated access to private collections is denied.
- **Role Escalation Prevention**: Users cannot modify `users/{uid}.role` or `users/{uid}.dealerStatus`. Admin privileges require Firebase Auth Custom Claim `{ role: 'admin' }` provisioned server-side.
- **Dealer Gating**: Pending or rejected dealers are blocked at both UI navigation (`/(dealer)/status`) and server checkout (`403 Forbidden`).
- **Server-Authoritative Pricing & Stock**: Clients never submit prices. `backend/api` reads `customerPrice` / `dealerPrice` directly from Firestore and decrements `stockQuantity` atomically.
- **Razorpay Signature Verification**: `RAZORPAY_KEY_SECRET` is server-only. Orders are marked `paid` only after HMAC-SHA256 verification.
