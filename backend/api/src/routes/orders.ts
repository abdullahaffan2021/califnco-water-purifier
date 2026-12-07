import { Router } from 'express';
import crypto from 'crypto';
import admin from 'firebase-admin';
import Razorpay from 'razorpay';
import {
  calculateCartTotals,
  canUserPurchase,
  createOrderSchema,
  validateCartItemForRole,
  verifyPaymentSchema,
  type Address,
  type Product,
} from '@califnco/shared';
import { getDb } from '../config/firebase';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { dispatchNotification } from '../services/notifications';

export const ordersRouter = Router();

function isDemoModeAllowed(): boolean {
  return (
    process.env.NODE_ENV === 'development' &&
    process.env.ENABLE_DEMO_PAYMENTS === 'true' &&
    process.env.PAYMENT_MODE === 'demo'
  );
}

ordersRouter.get('/payment-config', (_req, res) => {
  const demoEnabled = isDemoModeAllowed();
  res.json({
    paymentMode: demoEnabled ? 'demo' : 'razorpay',
    demoEnabled,
  });
});

ordersRouter.post('/demo-preview', requireAuth, async (req: AuthenticatedRequest, res) => {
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

    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid checkout payload' });
      return;
    }

    const { items, addressId } = parsed.data;
    const db = getDb();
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
    res.json({
      paymentMode: 'demo',
      subtotal: totals.subtotal,
      deliveryFee: totals.deliveryFee,
      totalAmount: totals.totalAmount,
      items: totals.snapshots,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to prepare demo checkout' });
  }
});

ordersRouter.post('/demo-checkout', requireAuth, async (req: AuthenticatedRequest, res) => {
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

    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid demo checkout payload' });
      return;
    }

    const { items, addressId, idempotencyKey } = parsed.data;
    const db = getDb();

    if (idempotencyKey) {
      const existing = await db
        .collection('orders')
        .where('userId', '==', user.uid)
        .where('idempotencyKey', '==', idempotencyKey)
        .limit(1)
        .get();
      if (!existing.empty) {
        const doc = existing.docs[0];
        res.status(200).json({ order: { id: doc.id, ...doc.data() }, duplicate: true });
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

    const orderResult = await db.runTransaction(async (tx) => {
      const loadedItems: Array<{ product: Product; quantity: number; ref: FirebaseFirestore.DocumentReference }> = [];
      for (const reqItem of items) {
        const prodRef = db.collection('products').doc(reqItem.productId);
        const prodSnap = await tx.get(prodRef);
        if (!prodSnap.exists) {
          throw new Error(`Product ${reqItem.productId} not found`);
        }
        const product = { id: prodSnap.id, ...prodSnap.data() } as Product;
        const validation = validateCartItemForRole(product, reqItem.quantity, userRole, user.dealerStatus);
        if (!validation.valid) {
          throw new Error(validation.error);
        }
        loadedItems.push({ product, quantity: reqItem.quantity, ref: prodRef });
      }

      const totals = calculateCartTotals(
        loadedItems.map(({ product, quantity }) => ({ product, quantity })),
        userRole,
        user.dealerStatus
      );

      for (const { product, quantity, ref } of loadedItems) {
        tx.update(ref, {
          stockQuantity: product.stockQuantity - quantity,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }

      const orderRef = db.collection('orders').doc();
      const orderNumber = `CF-DEMO-${Date.now().toString().slice(-6)}-${orderRef.id.slice(0, 4).toUpperCase()}`;
      const demoPaymentRef = `DEMO-TXN-${Date.now().toString().slice(-8)}-${orderRef.id.slice(0, 4).toUpperCase()}`;

      const orderPayload = {
        id: orderRef.id,
        orderNumber,
        userId: user.uid,
        userName: user.name,
        userEmail: user.email ?? '',
        userPhone: user.phone,
        userRole,
        items: totals.snapshots,
        subtotal: totals.subtotal,
        deliveryFee: totals.deliveryFee,
        totalAmount: totals.totalAmount,
        shippingAddress: {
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
        },
        orderStatus: 'confirmed',
        paymentStatus: 'demo_paid',
        paymentProvider: 'demo',
        paymentMode: 'demo',
        paymentId: demoPaymentRef,
        statusHistory: [
          {
            status: 'confirmed',
            timestamp: Date.now(),
            note: 'Order placed via Califnco Demo Payment Mode (no real money charged)',
            updatedBy: 'demo-system',
          },
        ],
        ...(idempotencyKey ? { idempotencyKey } : {}),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };

      tx.set(orderRef, orderPayload);

      const payDocRef = db.collection('payments').doc(demoPaymentRef);
      tx.set(payDocRef, {
        id: demoPaymentRef,
        orderId: orderRef.id,
        userId: user.uid,
        gateway: 'demo',
        paymentMode: 'demo',
        amount: totals.totalAmount,
        currency: 'INR',
        status: 'demo_paid',
        verifiedAt: admin.firestore.FieldValue.serverTimestamp(),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      tx.set(
        db.collection('carts').doc(user.uid),
        {
          uid: user.uid,
          role: userRole,
          items: [],
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      return orderPayload;
    });

    await dispatchNotification({
      userId: user.uid,
      userEmail: user.email,
      userPhone: user.phone,
      title: 'Demo Order Confirmed',
      body: `Demo Order ${orderResult.orderNumber} for ₹${orderResult.totalAmount} confirmed (no real money charged).`,
      type: 'order',
      referenceId: orderResult.id,
    });

    res.status(201).json({ order: orderResult });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Demo checkout failed';
    res.status(400).json({ error: message });
  }
});

function getRazorpayClient(): Razorpay | null {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret || keyId.includes('your_key')) {
    return null;
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

ordersRouter.post('/checkout-session', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const purchaseCheck = canUserPurchase(user.role, user.dealerStatus);
    if (!purchaseCheck.allowed) {
      res.status(403).json({ error: purchaseCheck.reason });
      return;
    }

    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid checkout payload' });
      return;
    }

    const razorpay = getRazorpayClient();
    if (!razorpay) {
      res.status(503).json({
        error: 'Razorpay Test Mode credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured on the server.',
        setupRequired: true,
      });
      return;
    }

    const { items, addressId, idempotencyKey } = parsed.data;
    const db = getDb();

    if (idempotencyKey) {
      const existingPay = await db
        .collection('payments')
        .where('userId', '==', user.uid)
        .where('idempotencyKey', '==', idempotencyKey)
        .limit(1)
        .get();
      if (!existingPay.empty) {
        const payDoc = existingPay.docs[0].data();
        res.json({
          razorpayOrderId: payDoc.razorpayOrderId,
          amount: Math.round(Number(payDoc.amount) * 100),
          currency: 'INR',
          keyId: process.env.RAZORPAY_KEY_ID,
          subtotal: payDoc.subtotal,
          deliveryFee: payDoc.deliveryFee,
          totalAmount: payDoc.amount,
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
    const amountPaise = Math.round(totals.totalAmount * 100);
    const receipt = `rcpt_${Date.now().toString().slice(-8)}`;

    const rzpOrder = (await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt,
      notes: { userId: user.uid, addressId },
    })) as unknown as { id: string };

    await db
      .collection('payments')
      .doc(rzpOrder.id)
      .set({
        id: rzpOrder.id,
        userId: user.uid,
        userRole,
        gateway: 'razorpay',
        razorpayOrderId: rzpOrder.id,
        amount: totals.totalAmount,
        subtotal: totals.subtotal,
        deliveryFee: totals.deliveryFee,
        currency: 'INR',
        items,
        addressId,
        status: 'created',
        ...(idempotencyKey ? { idempotencyKey } : {}),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

    res.json({
      razorpayOrderId: rzpOrder.id,
      amount: amountPaise,
      currency: 'INR',
      keyId: process.env.RAZORPAY_KEY_ID,
      subtotal: totals.subtotal,
      deliveryFee: totals.deliveryFee,
      totalAmount: totals.totalAmount,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create checkout session';
    res.status(500).json({ error: message });
  }
});

ordersRouter.post('/verify-and-create', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body as {
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
      razorpaySignature?: string;
    };

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      res.status(400).json({ error: 'Missing Razorpay payment verification fields' });
      return;
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      res.status(503).json({ error: 'Razorpay secret is not configured on the server' });
      return;
    }

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (expectedSignature !== razorpaySignature) {
      res.status(400).json({ error: 'Invalid payment signature' });
      return;
    }

    const db = getDb();
    const payRef = db.collection('payments').doc(razorpayOrderId);
    const paySnap = await payRef.get();
    if (!paySnap.exists) {
      res.status(404).json({ error: 'Payment session not found' });
      return;
    }

    const payData = paySnap.data()!;
    if (payData.userId !== user.uid) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    // Idempotent duplicate verification handling
    if (payData.status === 'verified' && payData.orderId) {
      const existingOrder = await db.collection('orders').doc(payData.orderId).get();
      res.json({
        verified: true,
        duplicate: true,
        order: existingOrder.exists ? { id: existingOrder.id, ...existingOrder.data() } : null,
      });
      return;
    }

    const addressDoc = await db.collection('addresses').doc(payData.addressId).get();
    if (!addressDoc.exists) {
      res.status(404).json({ error: 'Delivery address not found' });
      return;
    }
    const addressData = addressDoc.data() as Address;
    const userRole = (payData.userRole || user.role) as 'customer' | 'dealer';
    const items = payData.items as Array<{ productId: string; quantity: number }>;

    const orderResult = await db.runTransaction(async (tx) => {
      const loadedItems: Array<{ product: Product; quantity: number; ref: FirebaseFirestore.DocumentReference }> = [];
      for (const reqItem of items) {
        const prodRef = db.collection('products').doc(reqItem.productId);
        const prodSnap = await tx.get(prodRef);
        if (!prodSnap.exists) {
          throw new Error(`Product ${reqItem.productId} not found`);
        }
        const product = { id: prodSnap.id, ...prodSnap.data() } as Product;
        const validation = validateCartItemForRole(product, reqItem.quantity, userRole, user.dealerStatus);
        if (!validation.valid) {
          throw new Error(validation.error);
        }
        loadedItems.push({ product, quantity: reqItem.quantity, ref: prodRef });
      }

      const totals = calculateCartTotals(
        loadedItems.map(({ product, quantity }) => ({ product, quantity })),
        userRole,
        user.dealerStatus
      );

      for (const { product, quantity, ref } of loadedItems) {
        tx.update(ref, {
          stockQuantity: product.stockQuantity - quantity,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }

      const orderRef = db.collection('orders').doc();
      const orderNumber = `CF-${Date.now().toString().slice(-6)}-${orderRef.id.slice(0, 4).toUpperCase()}`;

      const orderPayload = {
        id: orderRef.id,
        orderNumber,
        userId: user.uid,
        userName: user.name,
        userEmail: user.email ?? '',
        userPhone: user.phone,
        userRole,
        items: totals.snapshots,
        subtotal: totals.subtotal,
        deliveryFee: totals.deliveryFee,
        totalAmount: totals.totalAmount,
        shippingAddress: {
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
        },
        orderStatus: 'confirmed',
        paymentStatus: 'paid',
        paymentId: razorpayPaymentId,
        razorpayOrderId,
        statusHistory: [
          {
            status: 'confirmed',
            timestamp: Date.now(),
            note: 'Payment verified via Razorpay Test Mode',
            updatedBy: 'system',
          },
        ],
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };

      tx.set(orderRef, orderPayload);
      tx.update(payRef, {
        orderId: orderRef.id,
        razorpayPaymentId,
        status: 'verified',
        verifiedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      tx.set(
        db.collection('carts').doc(user.uid),
        {
          uid: user.uid,
          role: userRole,
          items: [],
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      return orderPayload;
    });

    await dispatchNotification({
      userId: user.uid,
      userEmail: user.email,
      userPhone: user.phone,
      title: 'Order Confirmed',
      body: `Order ${orderResult.orderNumber} for ₹${orderResult.totalAmount} is paid and confirmed.`,
      type: 'order',
      referenceId: orderResult.id,
    });

    res.status(201).json({ verified: true, order: orderResult });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Payment verification failed';
    res.status(500).json({ error: message });
  }
});

ordersRouter.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const purchaseCheck = canUserPurchase(user.role, user.dealerStatus);
    if (!purchaseCheck.allowed) {
      res.status(403).json({ error: purchaseCheck.reason });
      return;
    }

    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid order payload' });
      return;
    }

    const { items, addressId, idempotencyKey } = parsed.data;
    const db = getDb();

    // Prevent duplicate order submission if idempotencyKey is provided
    if (idempotencyKey) {
      const existing = await db
        .collection('orders')
        .where('userId', '==', user.uid)
        .where('idempotencyKey', '==', idempotencyKey)
        .limit(1)
        .get();
      if (!existing.empty) {
        const doc = existing.docs[0];
        res.status(200).json({ order: { id: doc.id, ...doc.data() }, duplicate: true });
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

    const result = await db.runTransaction(async (tx) => {
      const loadedItems: Array<{ product: Product; quantity: number; ref: FirebaseFirestore.DocumentReference }> = [];

      for (const reqItem of items) {
        const prodRef = db.collection('products').doc(reqItem.productId);
        const prodSnap = await tx.get(prodRef);
        if (!prodSnap.exists) {
          throw new Error(`Product ${reqItem.productId} not found`);
        }
        const product = { id: prodSnap.id, ...prodSnap.data() } as Product;
        const validation = validateCartItemForRole(product, reqItem.quantity, userRole, user.dealerStatus);
        if (!validation.valid) {
          throw new Error(validation.error);
        }
        loadedItems.push({ product, quantity: reqItem.quantity, ref: prodRef });
      }

      const totals = calculateCartTotals(
        loadedItems.map(({ product, quantity }) => ({ product, quantity })),
        userRole,
        user.dealerStatus
      );

      for (const { product, quantity, ref } of loadedItems) {
        tx.update(ref, {
          stockQuantity: product.stockQuantity - quantity,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }

      const orderRef = db.collection('orders').doc();
      const orderNumber = `CF-${Date.now().toString().slice(-6)}-${orderRef.id.slice(0, 4).toUpperCase()}`;

      const orderPayload = {
        id: orderRef.id,
        orderNumber,
        userId: user.uid,
        userName: user.name,
        userEmail: user.email ?? '',
        userPhone: user.phone,
        userRole,
        items: totals.snapshots,
        subtotal: totals.subtotal,
        deliveryFee: totals.deliveryFee,
        totalAmount: totals.totalAmount,
        shippingAddress: {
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
        },
        orderStatus: 'placed',
        paymentStatus: 'pending',
        statusHistory: [
          {
            status: 'placed',
            timestamp: Date.now(),
            note: 'Order placed and awaiting payment verification',
            updatedBy: user.uid,
          },
        ],
        ...(idempotencyKey ? { idempotencyKey } : {}),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };

      tx.set(orderRef, orderPayload);

      // Clear user cart inside transaction
      const cartRef = db.collection('carts').doc(user.uid);
      tx.set(
        cartRef,
        {
          uid: user.uid,
          role: userRole,
          items: [],
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      return orderPayload;
    });

    await dispatchNotification({
      userId: user.uid,
      userEmail: user.email,
      userPhone: user.phone,
      title: 'Order Placed',
      body: `Order ${result.orderNumber} for ₹${result.totalAmount} has been created.`,
      type: 'order',
      referenceId: result.id,
    });

    res.status(201).json({ order: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create order';
    res.status(400).json({ error: message });
  }
});

ordersRouter.post('/:orderId/razorpay-order', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const orderId = String(req.params.orderId);
    const db = getDb();

    const orderDoc = await db.collection('orders').doc(orderId).get();
    if (!orderDoc.exists) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    const order = orderDoc.data()!;
    if (order.userId !== user.uid) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    if (order.paymentStatus === 'paid') {
      res.status(400).json({ error: 'Order is already paid' });
      return;
    }

    const razorpay = getRazorpayClient();
    if (!razorpay) {
      res.status(503).json({
        error: 'Razorpay test credentials are not configured on the server.',
        setupRequired: true,
      });
      return;
    }

    const amountPaise = Math.round(Number(order.totalAmount) * 100);
    const rzpOrder = (await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: order.orderNumber,
      notes: {
        orderId,
        userId: user.uid,
      },
    })) as unknown as { id: string };

    const paymentRef = db.collection('payments').doc();
    await paymentRef.set({
      id: paymentRef.id,
      orderId,
      userId: user.uid,
      gateway: 'razorpay',
      razorpayOrderId: rzpOrder.id,
      amount: order.totalAmount,
      currency: 'INR',
      status: 'created',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    await orderDoc.ref.update({
      razorpayOrderId: rzpOrder.id,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    res.json({
      razorpayOrderId: rzpOrder.id,
      amount: amountPaise,
      currency: 'INR',
      keyId: process.env.RAZORPAY_KEY_ID,
      orderNumber: order.orderNumber,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create Razorpay order';
    res.status(500).json({ error: message });
  }
});

ordersRouter.post('/verify-payment', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const parsed = verifyPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid payment payload' });
      return;
    }

    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = parsed.data;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      res.status(503).json({ error: 'Razorpay secret is not configured on the server' });
      return;
    }

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (expectedSignature !== razorpaySignature) {
      res.status(400).json({ error: 'Invalid payment signature' });
      return;
    }

    const db = getDb();
    const orderRef = db.collection('orders').doc(orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    const orderData = orderSnap.data()!;
    if (orderData.userId !== user.uid) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    // Handle duplicate verification safely
    if (orderData.paymentStatus === 'paid') {
      res.json({ verified: true, duplicate: true, orderId });
      return;
    }

    const paymentsSnap = await db
      .collection('payments')
      .where('orderId', '==', orderId)
      .where('razorpayOrderId', '==', razorpayOrderId)
      .limit(1)
      .get();

    const batch = db.batch();
    if (!paymentsSnap.empty) {
      batch.update(paymentsSnap.docs[0].ref, {
        razorpayPaymentId,
        status: 'verified',
        verifiedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }

    batch.update(orderRef, {
      paymentStatus: 'paid',
      orderStatus: 'confirmed',
      paymentId: razorpayPaymentId,
      statusHistory: admin.firestore.FieldValue.arrayUnion({
        status: 'confirmed',
        timestamp: Date.now(),
        note: 'Payment verified via Razorpay',
        updatedBy: 'system',
      }),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    await batch.commit();

    await dispatchNotification({
      userId: user.uid,
      userEmail: user.email,
      userPhone: user.phone,
      title: 'Payment Confirmed',
      body: `Payment for order ${orderData.orderNumber} is verified and your order is confirmed.`,
      type: 'order',
      referenceId: orderId,
    });

    res.json({ verified: true, orderId });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Payment verification failed';
    res.status(500).json({ error: message });
  }
});
