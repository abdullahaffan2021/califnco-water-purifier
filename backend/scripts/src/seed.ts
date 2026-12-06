import 'dotenv/config';
import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { DEFAULT_CATEGORIES } from '@califnco/shared';
import { SEED_PRODUCTS } from './data/products';

function initAdmin() {
  if (admin.apps.length > 0) return admin;
  const projectId = process.env.FIREBASE_PROJECT_ID || 'califnco-water-purifier-18270';

  if (process.env.FIRESTORE_EMULATOR_HOST) {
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

  const saPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || '../../backend/service-account.json';
  const resolved = path.resolve(process.cwd(), saPath);
  if (fs.existsSync(resolved)) {
    admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(fs.readFileSync(resolved, 'utf8'))),
      projectId,
    });
    return admin;
  }

  admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId });
  return admin;
}

const CATEGORY_IMAGES: Record<string, string> = {
  'water-purifiers': 'https://images.unsplash.com/photo-1585834766402-6c7a0b6f3777?auto=format&fit=crop&w=600&q=80',
  'water-dispensers': 'https://images.unsplash.com/photo-1564419320461-6870880221ad?auto=format&fit=crop&w=600&q=80',
  'ro-pumps': 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
  filters: 'https://images.unsplash.com/photo-1584467541268-b040f83be3fd?auto=format&fit=crop&w=600&q=80',
  membranes: 'https://images.unsplash.com/photo-1581093458791-9d42e3c7e117?auto=format&fit=crop&w=600&q=80',
  'spare-parts': 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=600&q=80',
};

async function runSeed() {
  const sdk = initAdmin();
  const db = sdk.firestore();

  console.log(`Seeding ${DEFAULT_CATEGORIES.length} categories...`);
  const catBatch = db.batch();
  for (const cat of DEFAULT_CATEGORIES) {
    const ref = db.collection('categories').doc(cat.id);
    const snap = await ref.get();
    if (!snap.exists) {
      catBatch.set(ref, {
        ...cat,
        imageUrl: CATEGORY_IMAGES[cat.id] || '',
        isActive: true,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
  }
  await catBatch.commit();

  console.log(`Idempotently seeding ${SEED_PRODUCTS.length} products...`);
  let createdCount = 0;
  let skippedCount = 0;

  // Batch in chunks of 400
  const prodBatch = db.batch();
  for (const product of SEED_PRODUCTS) {
    const ref = db.collection('products').doc(product.id);
    const snap = await ref.get();
    if (!snap.exists) {
      prodBatch.set(ref, {
        ...product,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      createdCount++;
    } else {
      skippedCount++;
    }
  }

  if (createdCount > 0) {
    await prodBatch.commit();
  }

  console.log(`Seed complete. Created: ${createdCount}, Skipped existing: ${skippedCount} (Total catalog: ${SEED_PRODUCTS.length}).`);
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
