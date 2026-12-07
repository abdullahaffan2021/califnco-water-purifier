import { Router } from 'express';
import admin from 'firebase-admin';
import { addressSchema, type Address } from '@califnco/shared';
import { getDb } from '../config/firebase';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';

export const addressesRouter = Router();

function getAddressOwnerUid(data: Record<string, unknown> | undefined): string {
  if (!data) return '';
  return String(data.uid || data.userId || '');
}

addressesRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const db = getDb();
    const snap = await db.collection('addresses').where('uid', '==', user.uid).get();
    const addresses = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Address);
    res.json({ addresses });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load addresses' });
  }
});

addressesRouter.get('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const addressId = String(req.params.id || '');
    const db = getDb();
    const docSnap = await db.collection('addresses').doc(addressId).get();
    if (!docSnap.exists) {
      res.status(404).json({ error: 'Delivery address not found' });
      return;
    }
    const data = docSnap.data() as Record<string, unknown>;
    if (getAddressOwnerUid(data) !== user.uid) {
      res.status(403).json({ error: 'Cannot access another user address' });
      return;
    }
    res.json({ address: { id: docSnap.id, ...data } });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load address' });
  }
});

addressesRouter.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const parsed = addressSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid address data' });
      return;
    }

    const db = getDb();
    const docRef = db.collection('addresses').doc();
    const now = admin.firestore.FieldValue.serverTimestamp();
    const payload = {
      label: parsed.data.label,
      recipientName: parsed.data.recipientName,
      phone: parsed.data.phone,
      line1: parsed.data.line1,
      ...(parsed.data.line2 ? { line2: parsed.data.line2 } : {}),
      city: parsed.data.city,
      state: parsed.data.state,
      pincode: parsed.data.pincode,
      ...(typeof parsed.data.latitude === 'number' && typeof parsed.data.longitude === 'number'
        ? { latitude: parsed.data.latitude, longitude: parsed.data.longitude }
        : {}),
      isDefault: parsed.data.isDefault,
      uid: user.uid,
      ownerRole: user.role,
      createdAt: now,
      updatedAt: now,
    };

    await docRef.set(payload);
    res.status(201).json({
      address: {
        id: docRef.id,
        ...payload,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create address' });
  }
});

async function handleUpdateAddress(req: AuthenticatedRequest, res: import('express').Response) {
  try {
    const user = req.user!;
    const addressId = String(req.params.id || '');
    const parsed = addressSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid address data' });
      return;
    }

    const db = getDb();
    const docRef = db.collection('addresses').doc(addressId);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      res.status(404).json({ error: 'Delivery address not found' });
      return;
    }

    const existing = docSnap.data() as Record<string, unknown>;
    if (getAddressOwnerUid(existing) !== user.uid) {
      res.status(403).json({ error: 'Cannot edit another user address' });
      return;
    }

    const updates = {
      label: parsed.data.label,
      recipientName: parsed.data.recipientName,
      phone: parsed.data.phone,
      line1: parsed.data.line1,
      ...(parsed.data.line2 !== undefined ? { line2: parsed.data.line2 } : {}),
      city: parsed.data.city,
      state: parsed.data.state,
      pincode: parsed.data.pincode,
      ...(typeof parsed.data.latitude === 'number' && typeof parsed.data.longitude === 'number'
        ? { latitude: parsed.data.latitude, longitude: parsed.data.longitude }
        : {}),
      isDefault: parsed.data.isDefault,
      uid: user.uid,
      ownerRole: existing.ownerRole || user.role,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    await docRef.update(updates);
    res.json({
      address: {
        ...existing,
        ...updates,
        id: docSnap.id,
        updatedAt: Date.now(),
      },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update address' });
  }
}

addressesRouter.put('/:id', requireAuth, handleUpdateAddress);
addressesRouter.patch('/:id', requireAuth, handleUpdateAddress);

addressesRouter.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const addressId = String(req.params.id || '');
    const db = getDb();
    const docRef = db.collection('addresses').doc(addressId);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      res.status(404).json({ error: 'Delivery address not found' });
      return;
    }

    const existing = docSnap.data() as Record<string, unknown>;
    if (getAddressOwnerUid(existing) !== user.uid) {
      res.status(403).json({ error: 'Cannot delete another user address' });
      return;
    }

    await docRef.delete();
    res.json({ deleted: true, id: addressId });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete address' });
  }
});
