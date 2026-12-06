# Califnco — Global Header, Notifications & Add-to-Cart Navigation Report

**Date:** 2026-12-05  
**Firebase Project:** `califnco-water-purifier-18270`

---

## 1. Root Cause of Add-to-Cart Navigation Behaviour
- [apps/mobile/src/features/shared/ProductDetailView.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/features/shared/ProductDetailView.tsx) previously called `Alert.alert('Added to Cart', ...)` after `addItem(...)`, which was a silent no-op on Expo Web and never navigated to the Customer (`/(customer)/(tabs)/cart`) or Dealer (`/(dealer)/(tabs)/cart`) Cart screen.
- Notifications were previously only fetched inside `ProfileView` via a local hook rather than a global safe-area-aware header with a live unread badge and dedicated Notifications screens.

## 2. Files Created & Modified
- **[apps/mobile/src/store/notificationStore.ts](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/store/notificationStore.ts)** *(new)*: Real-time `onSnapshot` listener for `notifications` filtered by `userId == uid`, computes `unreadCount`, cleans up on sign-out, and implements `markAsRead` + `markAllAsRead`.
- **[apps/mobile/src/components/GlobalHeader.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/components/GlobalHeader.tsx)** *(new)*: Safe-area-aware global header (`#0B1F3A` Deep Navy, `#0D9488` Mineral Teal) with Califnco brand + `"Pure Water Technology"` on the left and Notification Bell + live unread badge (`99+` cap, hidden when `0`) on the right.
- **[apps/mobile/src/features/shared/NotificationsView.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/features/shared/NotificationsView.tsx)** *(new)*: Role-agnostic Notifications screen displaying title, message, timestamp, read/unread state, reference ID, tap-to-mark-read, Mark All Read, and empty state.
- **[apps/mobile/app/(customer)/notifications.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/app/(customer)/notifications.tsx)** & **[apps/mobile/app/(dealer)/notifications.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/app/(dealer)/notifications.tsx)** *(new)*: Role-specific notification routes registered in `(customer)/_layout.tsx` and `(dealer)/_layout.tsx`.
- **[apps/mobile/app/(customer)/(tabs)/_layout.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/app/(customer)/(tabs)/_layout.tsx)** & **[apps/mobile/app/(dealer)/(tabs)/_layout.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/app/(dealer)/(tabs)/_layout.tsx)**: Configured `GlobalHeader` across all Customer and Dealer tab screens.
- **[apps/mobile/app/_layout.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/app/_layout.tsx)**: Subscribes to `useNotificationStore` on login and cleans up on sign-out.
- **[apps/mobile/src/features/shared/ProductDetailView.tsx](file:///E:/Projects/califnco-water-purifier/apps/mobile/src/features/shared/ProductDetailView.tsx)**: Added combined-stock validation, inline error/success feedback, double-click prevention, top-bar notification bell, and automatic navigation to `/(customer)/(tabs)/cart` (Customer) or `/(dealer)/(tabs)/cart` (Dealer) after Firestore write succeeds.

## 3. Verification Results
- **Live Firestore Cart Persistence & Isolation (`califnco-water-purifier-18270`):**
  - Customer cart persisted (`qty: 2`), Dealer cart separate, and cross-user cart read blocked (`crossCartBlocked: true`, `permission-denied`) (**PASSED**).
- **`pnpm -r typecheck`**: **PASSED (5/5 packages)**.
- **`pnpm --filter @califnco/shared test`**: **PASSED (9/9 tests)**.
- **`pnpm --filter @califnco/api test`**: **PASSED (14/14 tests, 6 Emulator tests skipped pending JDK 21+)**.
