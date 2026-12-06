# Califnco — Expo EAS Preview Environment Variables

Target environment: **Expo Dashboard → Project (`califnco-water-purifier`) → Environment Variables → `preview`**

---

## 1. Environment Variables Table

| Variable Name | Exact Value | Source File | Verification Status |
|---|---|---|---|
| `EXPO_PUBLIC_FIREBASE_API_KEY` | `AIzaSyDTe-e0Ilg_1Hyn3GxNk0FsyL8WlHEWIuA` | `apps/mobile/.env`, `firebase.txt` | **Verified** (Required by `apps/mobile/src/services/firebase.ts:14`) |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | `califnco-water-purifier-18270.firebaseapp.com` | `apps/mobile/.env`, `firebase.txt`, `apps/mobile/src/services/firebase.ts:15` | **Verified** |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | `califnco-water-purifier-18270` | `apps/mobile/.env`, `firebase.txt`, `apps/mobile/google-services.json`, `backend/api/.env` | **Verified** |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` | `califnco-water-purifier-18270.firebasestorage.app` | `apps/mobile/.env`, `firebase.txt`, `apps/mobile/google-services.json` | **Verified** |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `558931662915` | `apps/mobile/.env`, `firebase.txt`, `apps/mobile/google-services.json` | **Verified** |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | `1:558931662915:web:1c79f0508d4e40e0b85cf6` | `apps/mobile/.env`, `firebase.txt` | **Verified** (Web SDK App ID required by `apps/mobile/src/services/firebase.ts:19`) |
| `EXPO_PUBLIC_API_BASE_URL` | **NOT DEPLOYED** | `apps/mobile/.env` (`http://localhost:4000`), `backend/api/vercel.json`, `backend/api/.env` (`NODE_ENV=development`) | **Not Deployed** (No `.vercel/` link or production URL exists; do not use `localhost` for preview APK) |
| `EXPO_PUBLIC_PAYMENT_MODE` | `demo` | `apps/mobile/.env`, `backend/api/.env` (`PAYMENT_MODE=demo`), `apps/mobile/src/features/shared/CheckoutView.tsx:85,183-184` | **Verified** (App checks `=== 'demo'`, otherwise defaults to `'razorpay'`) |

---

## 2. Firebase Configuration Verification (Web JS SDK vs Android Native)

`apps/mobile/src/services/firebase.ts` initializes Firebase using the **Firebase Web JS SDK** (`firebase/app`, `firebase/auth`, `firebase/firestore`), **not** `@react-native-firebase/*` native modules:

- Therefore, `EXPO_PUBLIC_FIREBASE_API_KEY` and `EXPO_PUBLIC_FIREBASE_APP_ID` **must** use the **Web app** values from `firebase.txt` / `apps/mobile/.env` (`1:558931662915:web:1c79f0508d4e40e0b85cf6` and `AIzaSyDTe-e0Ilg_1Hyn3GxNk0FsyL8WlHEWIuA`).
- `apps/mobile/google-services.json` (`1:558931662915:android:aea9d6add0d49ad7b85cf6`) is consumed natively at build time via `android.googleServicesFile` in `apps/mobile/app.json` (for Android push notifications / FCM) and must **not** be substituted into `EXPO_PUBLIC_FIREBASE_APP_ID`.

### Copy-Paste Values for Expo Dashboard (`preview`)

```text
EXPO_PUBLIC_FIREBASE_API_KEY=AIzaSyDTe-e0Ilg_1Hyn3GxNk0FsyL8WlHEWIuA
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=califnco-water-purifier-18270.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=califnco-water-purifier-18270
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=califnco-water-purifier-18270.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=558931662915
EXPO_PUBLIC_FIREBASE_APP_ID=1:558931662915:web:1c79f0508d4e40e0b85cf6
EXPO_PUBLIC_PAYMENT_MODE=demo
```

---

## 3. Backend URL & Missing / Mismatched Configuration Notes

1. **`EXPO_PUBLIC_API_BASE_URL` is `NOT DEPLOYED`**:
   - `apps/mobile/.env` currently sets `http://localhost:4000`, and `backend/api/.env` is configured for local development (`PORT=4000`, `NODE_ENV=development`).
   - `backend/api/vercel.json` is present for Vercel deployment, but no `.vercel/` project metadata or deployed HTTPS backend URL exists in the workspace.
   - `apps/mobile/src/services/api.ts` falls back to `http://10.0.2.2:4000` (Android emulator) if `EXPO_PUBLIC_API_BASE_URL` is unset, which will not reach a local dev server from a physical Android device. Deploy `backend/api` to Vercel (or another HTTPS host) and set `EXPO_PUBLIC_API_BASE_URL` to that `https://...` URL in EAS before testing checkout/API routes on a physical device.
2. **Root `.env`**:
   - No root `.env` file exists in the workspace (`Test-Path .env` returned `False`), which is expected since each app/service manages its own `.env`.
3. **EAS `preview` Profile (`apps/mobile/eas.json`)**:
   - `apps/mobile/eas.json` does not inline `env` values, so setting these variables in **Expo Dashboard → Environment Variables → `preview`** is the right approach and keeps `.env` gitignored.
