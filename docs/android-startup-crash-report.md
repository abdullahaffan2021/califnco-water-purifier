# Califnco Android APK — Startup Crash Investigation & Fix Report

## 1. Actual Root Cause

In a fresh EAS cloud build (`preview` profile), `apps/mobile/.env` is excluded from the build archive by root `.gitignore` (`.env`), and `apps/mobile/eas.json` does not define `env` variables for `preview` or `production`.

When `apps/mobile` is bundled in EAS without `EXPO_PUBLIC_FIREBASE_API_KEY` and `EXPO_PUBLIC_FIREBASE_APP_ID` configured in EAS Environment Variables:

1. At app launch, Expo Router loads `apps/mobile/app/_layout.tsx`.
2. `_layout.tsx` imports `apps/mobile/src/store/authStore.ts`, which imports `apps/mobile/src/services/firebase.ts` at **top-level module evaluation time**.
3. `firebase.ts` calls `initializeApp(firebaseConfig)` with `apiKey: undefined` and then immediately calls `initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })`.
4. `@firebase/auth` **synchronously throws** `FirebaseError: Firebase: Error (auth/invalid-api-key)` during module evaluation—before React mounts or any `ErrorBoundary` / `try-catch` can handle it—terminating the JS runtime and causing Android to display `"Califnco Water Purifier has stopped."` before the login screen can render.

---

## 2. Exact Failing File and Line

- **File:** `apps/mobile/src/services/firebase.ts`
- **Lines (before fix):**
  - Line 14: `apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,` (evaluates to `undefined` in EAS when `.env` is excluded and EAS env vars are not set)
  - Line 19: `appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,` (evaluates to `undefined` under the same condition)
  - Lines 38–40: `authInstance = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });` (synchronously throws `FirebaseError: Firebase: Error (auth/invalid-api-key)`)

---

## 3. Android Crash Log Evidence

### ADB Device Check
`adb` was located at `C:\Users\ELCOT\AppData\Local\Android\Sdk\platform-tools\adb.exe` and executed:

```text
* daemon not running; starting now at tcp:5037
* daemon started successfully
List of devices attached
```

No Android device or emulator was connected via ADB at investigation time, so live `adb logcat` output could not be captured from hardware.

### Direct Reproduction of the Startup Exception
Reproducing the exact module-load initialization call against the installed `firebase@10.14.1` (`@firebase/auth@1.7.9`) package with `apiKey: undefined`:

```text
FirebaseError: Firebase: Error (auth/invalid-api-key).
    at createErrorInternal (node_modules/@firebase/auth/dist/node/totp-259483a2.js:522:47)
    at _assert (node_modules/@firebase/auth/dist/node/totp-259483a2.js:530:35)
    at Component.instanceFactory (node_modules/@firebase/auth/dist/node/totp-259483a2.js:8313:9)
    at Provider.getOrInitializeService (node_modules/@firebase/component/dist/index.cjs.js:342:39)
    at Provider.initialize (node_modules/@firebase/component/dist/index.cjs.js:264:29)
    at initializeAuth (node_modules/@firebase/auth/dist/node/totp-259483a2.js:4074:25)
    at getAuth (node_modules/@firebase/auth/dist/node/totp-259483a2.js:8375:16)
```

All native dependencies in `apps/mobile/package.json` were also cross-checked against `node_modules/expo/bundledNativeModules.json` for Expo SDK 52 and confirmed compatible.

---

## 4. Files Modified

- `apps/mobile/src/services/firebase.ts`
- `apps/mobile/src/store/authStore.ts`
- `apps/mobile/app/_layout.tsx`
- `apps/mobile/scripts/eas-build-post-install.mjs`

---

## 5. Fix Implemented

1. **Non-crashing Firebase initialization (`apps/mobile/src/services/firebase.ts`):**
   - Validates `EXPO_PUBLIC_FIREBASE_API_KEY` and `EXPO_PUBLIC_FIREBASE_APP_ID` before calling `initializeApp` / `initializeAuth`.
   - Wraps Firebase app, auth, and Firestore initialization in `try/catch` (also handling `auth/already-initialized` by falling back to `getAuth(app)`).
   - Exports `firebaseInitError: string | null` instead of throwing an uncaught top-level exception at module evaluation time.
2. **Safe auth store guards (`apps/mobile/src/store/authStore.ts`):**
   - `init()` checks `firebaseInitError || !auth || !db` and sets `profileError` + `initialized: true` with a no-op cleanup instead of calling `onAuthStateChanged` on `null`.
   - `login`, `registerCustomer`, `registerDealer`, `resetPassword`, and `logout` guard against uninitialized `auth`/`db` and throw descriptive errors instead of crashing.
3. **Startup UI & ErrorBoundary (`apps/mobile/app/_layout.tsx`):**
   - Exports an Expo Router `ErrorBoundary` component for recoverable unexpected render errors.
   - Renders a clear `Configuration Error` screen when `firebaseInitError` is present and prevents navigation redirects while misconfigured.
4. **EAS Build warning (`apps/mobile/scripts/eas-build-post-install.mjs`):**
   - Logs a clear warning during `EAS_BUILD=true` if `EXPO_PUBLIC_FIREBASE_API_KEY` or `EXPO_PUBLIC_FIREBASE_APP_ID` is missing in the EAS Build environment.

---

## 6. Commands Executed

1. `& "C:\Users\ELCOT\AppData\Local\Android\Sdk\platform-tools\adb.exe" devices`
2. `node -e "..."` (reproducing `firebase/app` + `firebase/auth` initialization with `apiKey: undefined`)
3. `pnpm --filter @califnco/shared build`
4. `pnpm --filter @califnco/mobile typecheck`
5. `pnpm --filter @califnco/mobile run eas-build-post-install`
6. `$env:EXPO_NO_TELEMETRY='1'; Set-Location E:\Projects\califnco-water-purifier\apps\mobile; pnpm exec expo export --platform android`

---

## 7. Verification Results

- `pnpm --filter @califnco/shared build`: **Passed** (exit code `0`).
- `pnpm --filter @califnco/mobile typecheck`: **Passed** (`tsc --noEmit`, exit code `0`).
- `pnpm --filter @califnco/mobile run eas-build-post-install`: **Passed** (exit code `0`, verified `packages/shared/dist/index.js`).
- `pnpm exec expo export --platform android`: **Passed** (exit code `0`, `Android Bundled 12308ms node_modules\expo-router\entry.js (2787 modules)`, `Exported: dist`).
- **Device launch verification:** **Not run** because no Android device was attached via ADB (`adb devices` returned empty).

---

## 8. Whether a Fresh EAS APK Build Is Required

**Yes — a fresh EAS APK build is required.**

Before running the next EAS build, ensure the public Firebase client config variables from `apps/mobile/.env` (`EXPO_PUBLIC_FIREBASE_API_KEY` and `EXPO_PUBLIC_FIREBASE_APP_ID`, plus any other `EXPO_PUBLIC_*` values) are configured in EAS Environment Variables for the `preview` (and `production`) environment on expo.dev or via `eas env:create`. With those variables present in EAS, the fresh APK will initialize Firebase Auth and Firestore and launch to the login screen; without them, the app will now display the `Configuration Error` message instead of crashing.
