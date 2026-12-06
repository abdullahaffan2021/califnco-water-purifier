import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  // @ts-expect-error getReactNativePersistence is exported in firebase/auth react-native bundle
  getReactNativePersistence,
  type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'califnco-water-purifier-18270.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'califnco-water-purifier-18270',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'califnco-water-purifier-18270.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '558931662915',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

if (typeof __DEV__ !== 'undefined' && __DEV__) {
  console.info('[Califnco Mobile Firebase Env]', {
    apiKeyPresent: Boolean(firebaseConfig.apiKey),
    appIdPresent: Boolean(firebaseConfig.appId),
    projectIdMatches: firebaseConfig.projectId === 'califnco-water-purifier-18270',
  });
}

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let initError: string | null = null;

const missingEnvKeys: string[] = [];
if (!firebaseConfig.apiKey) missingEnvKeys.push('EXPO_PUBLIC_FIREBASE_API_KEY');
if (!firebaseConfig.appId) missingEnvKeys.push('EXPO_PUBLIC_FIREBASE_APP_ID');

if (missingEnvKeys.length > 0) {
  initError = `Missing Firebase configuration: ${missingEnvKeys.join(', ')}. Ensure EXPO_PUBLIC_FIREBASE_* environment variables are configured in EAS Build.`;
  console.error('[Califnco Mobile Firebase]', initError);
} else {
  try {
    if (getApps().length === 0) {
      app = initializeApp(firebaseConfig);
      if (Platform.OS === 'web') {
        authInstance = getAuth(app);
      } else {
        try {
          authInstance = initializeAuth(app, {
            persistence: getReactNativePersistence(AsyncStorage),
          });
        } catch (authErr) {
          const code = (authErr as { code?: string })?.code;
          if (code === 'auth/already-initialized') {
            authInstance = getAuth(app);
          } else {
            throw authErr;
          }
        }
      }
    } else {
      app = getApp();
      authInstance = getAuth(app);
    }
    dbInstance = getFirestore(app);
  } catch (err) {
    initError = err instanceof Error ? err.message : 'Failed to initialize Firebase.';
    console.error('[Califnco Mobile Firebase Init Error]', err);
  }
}

export const firebaseInitError: string | null = initError;
export const firebaseApp = app as FirebaseApp;
export const auth = authInstance as Auth;
export const db: Firestore = dbInstance as Firestore;
