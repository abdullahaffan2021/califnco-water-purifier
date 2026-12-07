import { Router } from 'express';
import crypto from 'crypto';
import admin from 'firebase-admin';
import {
  calculateCartTotals,
  canUserPurchase,
  demoCompleteSchema,
  demoFailSchema,
  demoInitializeSchema,
  validateCartItemForRole,
  type Address,
  type DemoPaymentAttempt,
  type Product,
} from '@califnco/shared';
import { getDb } from '../config/firebase';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { dispatchNotification } from '../services/notifications';

export const paymentsRouter = Router();

function isDemoModeAllowed(): boolean {
  return (
    process.env.NODE_ENV === 'development' &&
    process.env.ENABLE_DEMO_PAYMENTS === 'true' &&
    process.env.PAYMENT_MODE === 'demo'
  );
}

function generateDemoTxnRef(prefix: 'DEMO' | 'DEMO-FAIL'): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

function isOrderPayable(order: { paymentStatus?: string; orderStatus?: string }): boolean {
  const status = order.paymentStatus;
  if (status === 'DEMO_SUCCESS' || status === 'demo_paid' || status === 'paid') {
    return false;
  }
  if (order.orderStatus === 'cancelled') {
    return false;
  }
  return status === 'PENDING' || status === 'pending' || status === 'DEMO_FAILED' || status === 'failed';
}

paymentsRouter.post('/demo/initialize', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    if (!isDemoModeAllowed()) {
      res.status(403).json({ error: 'Demo payment mode is disabled in this environment.' });
      return;
    }

    const user = req.user!;
    const purchaseCheck = canUserPurchase(user.role, user.dealerStatus);
    if (!purchaseCheck.allowed) {
      res.status(403).json({ error: purchaseCheck.reason });
      return;
    }

    const parsed = demoInitializeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid demo payment initialization payload' });
      return;
    }

    const { items, addressId, existingOrderId, idempotencyKey } = parsed.data;
    const db = getDb();

    // Reuse an eligible pending/failed order on retry without creating a duplicate order
    if (existingOrderId) {
      const existingSnap = await db.collection('orders').doc(existingOrderId).get();
      if (!existingSnap.exists) {
        res.status(404).json({ error: 'Pending order not found' });
        return;
      }
      const existingOrder = existingSnap.data() as Record<string, unknown>;
      if (existingOrder.userId !== user.uid) {
        res.status(403).json({ error: 'Cannot access another customer order' });
        return;
      }
      if (!isOrderPayable(existingOrder as { paymentStatus?: string; orderStatus?: string })) {
        res.status(409).json({ error: 'Order is no longer payable' });
        return;
      }
      res.status(200).json({
        orderId: existingSnap.id,
        orderNumber: existingOrder.orderNumber,
        subtotal: existingOrder.subtotal,
        deliveryFee: existingOrder.deliveryFee,
        totalAmount: existingOrder.totalAmount,
        currency: 'INR',
        items: existingOrder.items,
        shippingAddress: existingOrder.shippingAddress,
        paymentMode: 'DEMO',
        paymentStatus: existingOrder.paymentStatus,
        isSimulated: true,
        reused: true,
      });
      return;
    }

    if (idempotencyKey) {
      const existingByKey = await db
        .collection('orders')
        .where('userId', '==', user.uid)
        .where('idempotencyKey', '==', idempotencyKey)
        .limit(1)
        .get();
      if (!existingByKey.empty) {
        const doc = existingByKey.docs[0];
        const data = doc.data();
        res.status(200).json({
          orderId: doc.id,
          orderNumber: data.orderNumber,
          subtotal: data.subtotal,
          deliveryFee: data.deliveryFee,
          totalAmount: data.totalAmount,
          currency: 'INR',
          items: data.items,
          shippingAddress: data.shippingAddress,
          paymentMode: 'DEMO',
          paymentStatus: data.paymentStatus,
          isSimulated: true,
          reused: true,
        });
        return;
      }
    }

    const addressDoc = await db.collection('addresses').doc(addressId).get();
    if (!addressDoc.exists) {
      res.status(404).json({ error: 'Delivery address not found' });
      return;
    }
    const addressData = addressDoc.data() as Address & { userId?: string };
    const addressOwnerUid = addressData.uid || addressData.userId;
    if (addressOwnerUid !== user.uid) {
      res.status(403).json({ error: 'Cannot use another user address' });
      return;
    }

    const userRole = user.role as 'customer' | 'dealer';
    const loadedItems: Array<{ product: Product; quantity: number }> = [];
    for (const reqItem of items) {
      const prodSnap = await db.collection('products').doc(reqItem.productId).get();
      if (!prodSnap.exists) {
        res.status(404).json({ error: `Product ${reqItem.productId} not found` });
        return;
      }
      const product = { id: prodSnap.id, ...prodSnap.data() } as Product;
      const validation = validateCartItemForRole(product, reqItem.quantity, userRole, user.dealerStatus);
      if (!validation.valid) {
        res.status(400).json({ error: validation.error });
        return;
      }
      loadedItems.push({ product, quantity: reqItem.quantity });
    }

    const totals = calculateCartTotals(loadedItems, userRole, user.dealerStatus);
    const orderRef = db.collection('orders').doc();
    const orderNumber = `CF-DEMO-${Date.now().toString().slice(-6)}`;
    const shippingAddress = {
      label: addressData.label,
      recipientName: addressData.recipientName,
      phone: addressData.phone,
      line1: addressData.line1,
      line2: addressData.line2 ?? '',
      city: addressData.city,
      state: addressData.state,
      pincode: addressData.pincode,
      ...(typeof addressData.latitude === 'number' ? { latitude: addressData.latitude } : {}),
      ...(typeof addressData.longitude === 'number' ? { longitude: addressData.longitude } : {}),
    };

    const orderPayload = {
      id: orderRef.id,
      orderNumber,
      userId: user.uid,
      userName: user.name,
      userEmail: user.email,
      userPhone: user.phone,
      userRole,
      items: totals.snapshots,
      subtotal: totals.subtotal,
      deliveryFee: totals.deliveryFee,
      totalAmount: totals.totalAmount,
      shippingAddress,
      orderStatus: 'placed',
      paymentStatus: 'PENDING',
      paymentProvider: 'demo',
      paymentMode: 'DEMO',
      isSimulated: true,
      demoAttempts: [],
      ...(idempotencyKey ? { idempotencyKey } : {}),
      statusHistory: [
        {
          status: 'placed',
          timestamp: Date.now(),
          note: 'Pending demo payment initialized (no real money collected)',
          updatedBy: user.uid,
        },
      ],
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    await db.runTransaction(async (tx) => {
      tx.set(orderRef, orderPayload);
      tx.set(db.collection('payments').doc(orderRef.id), {
        id: orderRef.id,
        orderId: orderRef.id,
        userId: user.uid,
        gateway: 'demo',
        paymentMode: 'DEMO',
        paymentStatus: 'PENDING',
        status: 'PENDING',
        amount: totals.totalAmount,
        currency: 'INR',
        isSimulated: true,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    res.status(201).json({
      orderId: orderRef.id,
      orderNumber,
      subtotal: totals.subtotal,
      deliveryFee: totals.deliveryFee,
      totalAmount: totals.totalAmount,
      currency: 'INR',
      items: totals.snapshots,
      shippingAddress,
      paymentMode: 'DEMO',
      paymentStatus: 'PENDING',
      isSimulated: true,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to initialize demo payment' });
  }
});

paymentsRouter.post('/demo/complete', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    if (!isDemoModeAllowed()) {
      res.status(403).json({ error: 'Demo payment mode is disabled in this environment.' });
      return;
    }

    const parsed = demoCompleteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid demo completion payload' });
      return;
    }

    const user = req.user!;
    const { orderId, paymentMethod, idempotencyKey } = parsed.data;
    const db = getDb();

    const result = await db.runTransaction(async (tx) => {
      const orderRef = db.collection('orders').doc(orderId);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) {
        throw Object.assign(new Error('Order not found'), { statusCode: 404 });
      }

      const order = orderSnap.data() as Record<string, unknown>;
      if (order.userId !== user.uid) {
        throw Object.assign(new Error('Cannot access another customer order'), { statusCode: 403 });
      }

      if (order.paymentStatus === 'DEMO_SUCCESS' || order.paymentStatus === 'demo_paid') {
        return {
          duplicate: true,
          order: { id: orderSnap.id, ...order },
          transactionReference: String(order.transactionReference || ''),
        };
      }

      if (!isOrderPayable(order as { paymentStatus?: string; orderStatus?: string })) {
        throw Object.assign(new Error('Order is not in a payable state'), { statusCode: 409 });
      }

      const existingAttempts = Array.isArray(order.demoAttempts) ? (order.demoAttempts as DemoPaymentAttempt[]) : [];
      if (idempotencyKey && existingAttempts.some((a) => a.attemptId === idempotencyKey)) {
        return {
          duplicate: true,
          order: { id: orderSnap.id, ...order },
          transactionReference: String(order.transactionReference || ''),
        };
      }

      const items = (order.items as Array<{ productId: string; quantity: number; name: string }>) || [];
      const productUpdates: Array<{ ref: FirebaseFirestore.DocumentReference; newStock: number }> = [];
      for (const item of items) {
        const prodRef = db.collection('products').doc(item.productId);
        const prodSnap = await tx.get(prodRef);
        if (!prodSnap.exists) {
          throw Object.assign(new Error(`Product ${item.productId} not found`), { statusCode: 404 });
        }
        const prod = prodSnap.data() as Product;
        if (prod.stockQuantity < item.quantity) {
          throw Object.assign(new Error(`Insufficient stock for ${item.name}`), { statusCode: 409 });
        }
        productUpdates.push({ ref: prodRef, newStock: prod.stockQuantity - item.quantity });
      }

      for (const upd of productUpdates) {
        tx.update(upd.ref, {
          stockQuantity: upd.newStock,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }

      const transactionReference = generateDemoTxnRef('DEMO');
      const attemptId = idempotencyKey || transactionReference;
      const nowMs = Date.now();
      const statusHistory = Array.isArray(order.statusHistory) ? [...order.statusHistory] : [];
      statusHistory.push({
        status: 'confirmed',
        timestamp: nowMs,
        note: `Demo payment simulated via ${paymentMethod} (no real money collected)`,
        updatedBy: user.uid,
      });

      const nextAttempts: DemoPaymentAttempt[] = [
        ...existingAttempts,
        {
          attemptId,
          status: 'DEMO_SUCCESS',
          paymentMethod,
          transactionReference,
          timestamp: nowMs,
        },
      ];

      const updatedFields = {
        orderStatus: 'confirmed',
        paymentStatus: 'DEMO_SUCCESS',
        paymentMode: 'DEMO',
        paymentProvider: 'demo',
        paymentMethod,
        transactionReference,
        failureReason: admin.firestore.FieldValue.delete(),
        isSimulated: true,
        paymentTimestamp: admin.firestore.FieldValue.serverTimestamp(),
        demoAttempts: nextAttempts,
        statusHistory,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };

      tx.update(orderRef, updatedFields);

      tx.set(db.collection('payments').doc(transactionReference), {
        id: transactionReference,
        orderId,
        userId: user.uid,
        gateway: 'demo',
        paymentMode: 'DEMO',
        paymentStatus: 'DEMO_SUCCESS',
        status: 'DEMO_SUCCESS',
        paymentMethod,
        transactionReference,
        amount: Number(order.totalAmount),
        currency: 'INR',
        isSimulated: true,
        verifiedAt: admin.firestore.FieldValue.serverTimestamp(),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      tx.set(
        db.collection('carts').doc(user.uid),
        {
          uid: user.uid,
          role: order.userRole || user.role,
          items: [],
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      return {
        duplicate: false,
        order: {
          ...order,
          id: orderId,
          orderStatus: 'confirmed',
          paymentStatus: 'DEMO_SUCCESS',
          paymentMode: 'DEMO',
          paymentProvider: 'demo',
          paymentMethod,
          transactionReference,
          isSimulated: true,
          demoAttempts: nextAttempts,
          statusHistory,
        },
        transactionReference,
      };
    });

    if (!result.duplicate) {
      await dispatchNotification({
        userId: user.uid,
        userEmail: user.email,
        userPhone: user.phone,
        title: 'Demo Order Confirmed',
        body: `Demo Order ${(result.order as Record<string, unknown>).orderNumber} for ₹${(result.order as Record<string, unknown>).totalAmount} confirmed (simulated — no real money collected).`,
        type: 'order',
        referenceId: orderId,
      });
    }

    res.status(200).json({
      success: true,
      duplicate: result.duplicate,
      paymentMode: 'DEMO',
      paymentStatus: 'DEMO_SUCCESS',
      transactionReference: result.transactionReference,
      isSimulated: true,
      order: result.order,
    });
  } catch (err) {
    const statusCode = (err as { statusCode?: number })?.statusCode || 500;
    res.status(statusCode).json({ error: err instanceof Error ? err.message : 'Failed to complete demo payment' });
  }
});

paymentsRouter.post('/demo/fail', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    if (!isDemoModeAllowed()) {
      res.status(403).json({ error: 'Demo payment mode is disabled in this environment.' });
      return;
    }

    const parsed = demoFailSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid demo failure payload' });
      return;
    }

    const user = req.user!;
    const { orderId, paymentMethod, failureReason = 'Simulated payment failure', idempotencyKey } = parsed.data;
    const db = getDb();

    const result = await db.runTransaction(async (tx) => {
      const orderRef = db.collection('orders').doc(orderId);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) {
        throw Object.assign(new Error('Order not found'), { statusCode: 404 });
      }

      const order = orderSnap.data() as Record<string, unknown>;
      if (order.userId !== user.uid) {
        throw Object.assign(new Error('Cannot access another customer order'), { statusCode: 403 });
      }

      if (order.paymentStatus === 'DEMO_SUCCESS' || order.paymentStatus === 'demo_paid' || order.paymentStatus === 'paid') {
        throw Object.assign(new Error('Cannot mark an already paid order as failed'), { statusCode: 409 });
      }

      const existingAttempts = Array.isArray(order.demoAttempts) ? (order.demoAttempts as DemoPaymentAttempt[]) : [];
      if (idempotencyKey && existingAttempts.some((a) => a.attemptId === idempotencyKey)) {
        return {
          duplicate: true,
          order: { id: orderSnap.id, ...order },
        };
      }

      const attemptRef = generateDemoTxnRef('DEMO-FAIL');
      const attemptId = idempotencyKey || attemptRef;
      const nowMs = Date.now();
      const nextAttempts: DemoPaymentAttempt[] = [
        ...existingAttempts,
        {
          attemptId,
          status: 'DEMO_FAILED',
          paymentMethod,
          failureReason,
          timestamp: nowMs,
        },
      ];

      tx.update(orderRef, {
        orderStatus: 'placed',
        paymentStatus: 'DEMO_FAILED',
        paymentMode: 'DEMO',
        paymentProvider: 'demo',
        paymentMethod,
        failureReason,
        isSimulated: true,
        paymentTimestamp: admin.firestore.FieldValue.serverTimestamp(),
        demoAttempts: nextAttempts,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      tx.set(db.collection('payments').doc(attemptRef), {
        id: attemptRef,
        orderId,
        userId: user.uid,
        gateway: 'demo',
        paymentMode: 'DEMO',
        paymentStatus: 'DEMO_FAILED',
        status: 'DEMO_FAILED',
        paymentMethod,
        failureReason,
        amount: Number(order.totalAmount),
        currency: 'INR',
        isSimulated: true,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      return {
        duplicate: false,
        order: {
          ...order,
          id: orderId,
          orderStatus: 'placed',
          paymentStatus: 'DEMO_FAILED',
          paymentMode: 'DEMO',
          paymentProvider: 'demo',
          paymentMethod,
          failureReason,
          isSimulated: true,
          demoAttempts: nextAttempts,
        },
      };
    });

    res.status(200).json({
      success: false,
      duplicate: result.duplicate,
      paymentMode: 'DEMO',
      paymentStatus: 'DEMO_FAILED',
      failureReason,
      isSimulated: true,
      order: result.order,
    });
  } catch (err) {
    const statusCode = (err as { statusCode?: number })?.statusCode || 500;
    res.status(statusCode).json({ error: err instanceof Error ? err.message : 'Failed to record demo payment failure' });
  }
});

paymentsRouter.get('/demo/status/:orderId', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const orderId = String(req.params.orderId || '');
    const db = getDb();
    const orderSnap = await db.collection('orders').doc(orderId).get();
    if (!orderSnap.exists) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    const order = orderSnap.data() as Record<string, unknown>;
    if (order.userId !== user.uid && user.role !== 'admin') {
      res.status(403).json({ error: 'Cannot access another customer order' });
      return;
    }

    res.json({
      orderId: orderSnap.id,
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      paymentMode: order.paymentMode || 'DEMO',
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod || null,
      transactionReference: order.transactionReference || null,
      failureReason: order.failureReason || null,
      totalAmount: order.totalAmount,
      currency: 'INR',
      isSimulated: Boolean(order.isSimulated ?? (order.paymentMode === 'DEMO' || order.paymentMode === 'demo')),
      demoAttempts: order.demoAttempts || [],
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch demo payment status' });
  }
});
