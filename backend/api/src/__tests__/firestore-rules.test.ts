import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import fs from 'fs';
import path from 'path';

const hasEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

describe.runIf(hasEmulator)('Firestore Security Rules (Emulator Suite)', () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    const rules = fs.readFileSync(path.resolve(__dirname, '../../../../firestore.rules'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: 'califnco-water-purifier-18270',
      firestore: { rules, host: '127.0.0.1', port: 8080 },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'users', 'cust-1'), {
        uid: 'cust-1',
        name: 'Arjun',
        email: 'arjun@test.com',
        phone: '9876543210',
        role: 'customer',
        dealerStatus: 'none',
      });
      await setDoc(doc(db, 'users', 'dealer-1'), {
        uid: 'dealer-1',
        name: 'Vikram',
        email: 'vikram@test.com',
        phone: '9876543211',
        role: 'dealer',
        dealerStatus: 'pending',
      });
      await setDoc(doc(db, 'dealers', 'dealer-1'), {
        uid: 'dealer-1',
        businessName: 'Aqua Corp',
        status: 'pending',
      });
      await setDoc(doc(db, 'products', 'prod-1'), {
        id: 'prod-1',
        name: 'AquaPure RO',
        customerPrice: 12000,
        dealerPrice: 9000,
        stockQuantity: 10,
        isActive: true,
      });
      await setDoc(doc(db, 'orders', 'ord-cust-1'), {
        id: 'ord-cust-1',
        userId: 'cust-1',
        totalAmount: 12000,
        paymentStatus: 'pending',
      });
      await setDoc(doc(db, 'addresses', 'addr-cust-1'), {
        id: 'addr-cust-1',
        uid: 'cust-1',
        city: 'Chennai',
      });
    });
  });

  afterAll(async () => {
    if (testEnv) await testEnv.cleanup();
  });

  it('denies unauthenticated reads/writes on private collections', async () => {
    const unauth = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(unauth, 'users', 'cust-1')));
    await assertFails(getDoc(doc(unauth, 'orders', 'ord-cust-1')));
    await assertFails(setDoc(doc(unauth, 'products', 'prod-2'), { name: 'Hack' }));
  });

  it('prevents customer role escalation and dealer self-approval', async () => {
    const cust = testEnv.authenticatedContext('cust-1').firestore();
    await assertFails(updateDoc(doc(cust, 'users', 'cust-1'), { role: 'admin' }));

    const dealer = testEnv.authenticatedContext('dealer-1').firestore();
    await assertFails(updateDoc(doc(dealer, 'users', 'dealer-1'), { dealerStatus: 'approved' }));
    await assertFails(updateDoc(doc(dealer, 'dealers', 'dealer-1'), { status: 'approved' }));
  });

  it('prevents customer from modifying product prices, stock, orders, or payments', async () => {
    const cust = testEnv.authenticatedContext('cust-1').firestore();
    await assertFails(updateDoc(doc(cust, 'products', 'prod-1'), { customerPrice: 1, stockQuantity: 999 }));
    await assertFails(updateDoc(doc(cust, 'orders', 'ord-cust-1'), { paymentStatus: 'paid' }));
    await assertFails(setDoc(doc(cust, 'orders', 'fake-order'), { userId: 'cust-1', totalAmount: 1 }));
    await assertFails(setDoc(doc(cust, 'payments', 'fake-pay'), { userId: 'cust-1', status: 'verified' }));
  });

  it('prevents accessing another user orders or addresses', async () => {
    const other = testEnv.authenticatedContext('cust-2').firestore();
    await assertFails(getDoc(doc(other, 'orders', 'ord-cust-1')));
    await assertFails(getDoc(doc(other, 'addresses', 'addr-cust-1')));
  });

  it('allows owner to read own order and create requested service, but denies setting service completed', async () => {
    const cust = testEnv.authenticatedContext('cust-1').firestore();
    await assertSucceeds(getDoc(doc(cust, 'orders', 'ord-cust-1')));
    await assertSucceeds(
      setDoc(doc(cust, 'services', 'srv-1'), { userId: 'cust-1', status: 'requested', productName: 'RO' })
    );
    await assertFails(
      setDoc(doc(cust, 'services', 'srv-2'), { userId: 'cust-1', status: 'completed', productName: 'RO' })
    );
  });

  it('allows Admin custom claim to update products and services', async () => {
    const adminCtx = testEnv.authenticatedContext('admin-1', { role: 'admin' }).firestore();
    await assertSucceeds(updateDoc(doc(adminCtx, 'products', 'prod-1'), { stockQuantity: 50 }));
    await assertSucceeds(updateDoc(doc(adminCtx, 'dealers', 'dealer-1'), { status: 'approved' }));
  });
});
