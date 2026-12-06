import 'dotenv/config';
import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';

function initAdmin() {
  if (admin.apps.length > 0) return admin;
  const projectId = process.env.FIREBASE_PROJECT_ID || 'califnco-water-purifier-18270';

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

async function provisionDemoAdmin() {
  const email = (process.env.DEMO_ADMIN_EMAIL || 'demo.admin@califnco.com').trim().toLowerCase();
  const password = process.env.DEMO_ADMIN_PASSWORD;
  const name = 'Califnco Interviewer Demo Admin';

  if (!password || password.length < 8) {
    console.error('Set DEMO_ADMIN_PASSWORD (min 8 chars) in environment before running provision-demo-admin.');
    process.exit(1);
  }

  const sdk = initAdmin();
  const auth = sdk.auth();
  const db = sdk.firestore();

  let userRecord: admin.auth.UserRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    await auth.updateUser(userRecord.uid, { password, displayName: name, disabled: false });
    console.log(`Updated existing demo admin user: ${userRecord.uid}`);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code !== 'auth/user-not-found') {
      console.error('Firebase Admin SDK lookup error:', (err as Error)?.message || err);
      process.exit(1);
    }
    userRecord = await auth.createUser({
      email,
      password,
      displayName: name,
      emailVerified: true,
    });
    console.log(`Created demo admin user: ${userRecord.uid}`);
  }

  const existingClaims = userRecord.customClaims || {};
  await auth.setCustomUserClaims(userRecord.uid, {
    ...existingClaims,
    role: 'admin',
    isDemoAdmin: true,
    dealerStatus: 'none',
  });

  await db
    .collection('users')
    .doc(userRecord.uid)
    .set(
      {
        uid: userRecord.uid,
        name,
        email,
        phone: '9999999999',
        role: 'admin',
        isDemoAdmin: true,
        dealerStatus: 'none',
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

  const verified = await auth.getUser(userRecord.uid);
  const verifiedDoc = await db.collection('users').doc(userRecord.uid).get();
  console.log(`Verified UID: ${verified.uid}, email: ${verified.email}`);
  console.log(`Verified customClaims:`, verified.customClaims);
  console.log(`Verified Firestore role:`, verifiedDoc.data()?.role);
}

provisionDemoAdmin().catch((err) => {
  console.error('Failed to provision demo admin:', err);
  process.exit(1);
});
