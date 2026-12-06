import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';

let initialized = false;

export function getFirebaseAdmin(): typeof admin {
  if (initialized || admin.apps.length > 0) {
    return admin;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || 'califnco-water-purifier-18270';

  if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    admin.initializeApp({ projectId });
    initialized = true;
    return admin;
  }

  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (inlineJson) {
    const serviceAccount = JSON.parse(inlineJson);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId,
    });
    initialized = true;
    return admin;
  }

  const saCandidates = [
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH
      ? path.resolve(process.cwd(), process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
      : null,
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH
      ? path.resolve(__dirname, '../../../..', process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
      : null,
    path.resolve(__dirname, '../../../service-account.json'),
  ].filter((p): p is string => Boolean(p));

  const foundSaPath = saCandidates.find((p) => fs.existsSync(p));
  if (foundSaPath) {
    const serviceAccount = JSON.parse(fs.readFileSync(foundSaPath, 'utf8'));
    if (serviceAccount.project_id && serviceAccount.project_id !== projectId) {
      throw new Error(`Service account project_id (${serviceAccount.project_id}) does not match ${projectId}`);
    }
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId,
    });
    initialized = true;
    return admin;
  }

  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId,
  });
  initialized = true;
  return admin;
}

export function getDb(): FirebaseFirestore.Firestore {
  return getFirebaseAdmin().firestore();
}

export function getAuthAdmin(): admin.auth.Auth {
  return getFirebaseAdmin().auth();
}

export function getMessagingAdmin(): admin.messaging.Messaging {
  return getFirebaseAdmin().messaging();
}
