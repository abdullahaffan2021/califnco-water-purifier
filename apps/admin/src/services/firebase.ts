import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const requiredKeys = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

const envStatus = Object.fromEntries(
  requiredKeys.map((key) => {
    const val = import.meta.env[key];
    return [key, { exists: val !== undefined, nonEmpty: typeof val === 'string' && val.trim().length > 0 }];
  })
);

const projectIdMatches = import.meta.env.VITE_FIREBASE_PROJECT_ID === 'califnco-water-purifier-18270';

if (import.meta.env.DEV) {
  console.info('[Califnco Firebase Env Check]', {
    vars: envStatus,
    projectIdMatches,
  });
}

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const appId = import.meta.env.VITE_FIREBASE_APP_ID;

export const isFirebaseConfigured = Boolean(
  apiKey &&
    appId &&
    import.meta.env.VITE_FIREBASE_PROJECT_ID &&
    !String(apiKey).includes('your_') &&
    !String(appId).includes('your_')
);

const firebaseConfig = {
  apiKey: apiKey || 'missing-api-key',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'califnco-water-purifier-18270.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'califnco-water-purifier-18270',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'califnco-water-purifier-18270.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '558931662915',
  appId: appId || 'missing-app-id',
};

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (isFirebaseConfigured) {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
  authInstance = getAuth(app);
  dbInstance = getFirestore(app);
}

export const auth = authInstance as Auth;
export const db = dbInstance as Firestore;
