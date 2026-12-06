import 'dotenv/config';
import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';

function initAdmin() {
  if (admin.apps.length > 0) return admin;
  const projectId = process.env.FIREBASE_PROJECT_ID || 'califnco-water-purifier-18270';

  if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    admin.initializeApp({ projectId });
    return admin;
  }

  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (inlineJson) {
    admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(inlineJson)),
      projectId,
    });
    return admin;
  }

  const candidates = [
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH
      ? path.resolve(process.cwd(), process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
      : null,
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH
      ? path.resolve(__dirname, '../../..', process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
      : null,
    path.resolve(__dirname, '../../service-account.json'),
  ].filter((p): p is string => Boolean(p));

  const foundPath = candidates.find((p) => fs.existsSync(p));
  if (foundPath) {
    const serviceAccount = JSON.parse(fs.readFileSync(foundPath, 'utf8'));
    if (serviceAccount.project_id && serviceAccount.project_id !== projectId) {
      throw new Error(`Service account project_id (${serviceAccount.project_id}) does not match ${projectId}`);
    }
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId,
    });
    return admin;
  }

  admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId });
  return admin;
}

async function provisionAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || 'Califnco Administrator';

  if (!email) {
    console.error('Set ADMIN_EMAIL environment variable to provision an admin.');
    process.exit(1);
  }

  const sdk = initAdmin();
  const auth = sdk.auth();
  const db = sdk.firestore();

  let userRecord: admin.auth.UserRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    console.log(`Found existing user for ${email}: ${userRecord.uid}`);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code !== 'auth/user-not-found') {
      console.error('Firebase Admin SDK failed to look up user:', (err as Error)?.message || err);
      process.exit(1);
    }
    if (!password) {
      console.error(`User ${email} not found in Firebase Auth and ADMIN_PASSWORD was not provided.`);
      process.exit(1);
    }
    userRecord = await auth.createUser({
      email,
      password,
      displayName: name,
      emailVerified: true,
    });
    console.log(`Created admin auth user: ${userRecord.uid}`);
  }

  const existingClaims = userRecord.customClaims || {};
  console.log(`Existing customClaims for ${userRecord.uid}:`, existingClaims);

  await auth.setCustomUserClaims(userRecord.uid, {
    ...existingClaims,
    role: 'admin',
    dealerStatus: 'none',
  });

  await db
    .collection('users')
    .doc(userRecord.uid)
    .set(
      {
        uid: userRecord.uid,
        name: userRecord.displayName || name,
        email,
        phone: process.env.ADMIN_PHONE || '9999999999',
        role: 'admin',
        dealerStatus: 'none',
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

  const verifiedUser = await auth.getUser(userRecord.uid);
  const verifiedUserDoc = await db.collection('users').doc(userRecord.uid).get();
  console.log(`Verified email: ${verifiedUser.email}, UID: ${verifiedUser.uid}`);
  console.log(`Verified customClaims:`, verifiedUser.customClaims);
  console.log(`Verified Firestore users/${verifiedUser.uid}.role:`, verifiedUserDoc.data()?.role);
}

provisionAdmin().catch((err) => {
  console.error('Failed to provision admin:', err);
  process.exit(1);
});
