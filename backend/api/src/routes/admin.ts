import { Router } from 'express';
import admin from 'firebase-admin';
import { dealerReviewSchema, orderStatusUpdateSchema } from '@califnco/shared';
import { getAuthAdmin, getDb } from '../config/firebase';
import { requireAdmin, requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { dispatchNotification } from '../services/notifications';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.patch('/dealers/:uid/status', async (req: AuthenticatedRequest, res) => {
  try {
    const uid = String(req.params.uid);
    const parsed = dealerReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid dealer status' });
      return;
    }

    const { status, rejectionReason } = parsed.data;
    const db = getDb();
    const dealerRef = db.collection('dealers').doc(uid);
    const userRef = db.collection('users').doc(uid);

    const dealerSnap = await dealerRef.get();
    if (!dealerSnap.exists) {
      res.status(404).json({ error: 'Dealer application not found' });
      return;
    }

    const dealerData = dealerSnap.data()!;
    const batch = db.batch();
    batch.update(dealerRef, {
      status,
      rejectionReason: status === 'rejected' ? (rejectionReason ?? 'Application did not meet criteria') : '',
      reviewedBy: req.user!.uid,
      reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    batch.update(userRef, {
      dealerStatus: status,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    await batch.commit();

    await getAuthAdmin().setCustomUserClaims(uid, {
      role: 'dealer',
      dealerStatus: status,
    });

    await dispatchNotification({
      userId: uid,
      userEmail: dealerData.email,
      userPhone: dealerData.phone,
      title: status === 'approved' ? 'Dealer Application Approved' : 'Dealer Application Update',
      body:
        status === 'approved'
          ? 'Congratulations! Your Califnco dealer account is approved for wholesale ordering.'
          : `Your dealer application was rejected: ${rejectionReason ?? 'Contact support for details.'}`,
      type: 'dealer',
      referenceId: uid,
    });

    res.json({ uid, status });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update dealer status';
    res.status(500).json({ error: message });
  }
});

adminRouter.patch('/orders/:orderId/status', async (req: AuthenticatedRequest, res) => {
  try {
    const orderId = String(req.params.orderId);
    const parsed = orderStatusUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid status' });
      return;
    }

    const { orderStatus, note } = parsed.data;
    const db = getDb();
    const orderRef = db.collection('orders').doc(orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    const order = orderSnap.data()!;
    await orderRef.update({
      orderStatus,
      statusHistory: admin.firestore.FieldValue.arrayUnion({
        status: orderStatus,
        timestamp: Date.now(),
        note: note ?? `Order marked as ${orderStatus}`,
        updatedBy: req.user!.uid,
      }),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    await dispatchNotification({
      userId: order.userId,
      userEmail: order.userEmail,
      userPhone: order.userPhone,
      title: `Order ${order.orderNumber} ${orderStatus.toUpperCase()}`,
      body: note || `Your order status has been updated to ${orderStatus}.`,
      type: 'order',
      referenceId: orderId,
    });

    res.json({ orderId, orderStatus });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update order status';
    res.status(500).json({ error: message });
  }
});

adminRouter.patch('/services/:serviceId/status', async (req: AuthenticatedRequest, res) => {
  try {
    const serviceId = String(req.params.serviceId);
    const {
      status,
      technicianNote,
      assignedTo,
      assignedTechnicianId,
      assignedTechnicianName,
      scheduledDate,
      adminNotes,
      rejectionReason,
    } = req.body as {
      status?: string;
      technicianNote?: string;
      assignedTo?: string;
      assignedTechnicianId?: string;
      assignedTechnicianName?: string;
      scheduledDate?: string;
      adminNotes?: string;
      rejectionReason?: string;
    };

    const allowed = [
      'requested',
      'confirmed',
      'rejected',
      'technician_assigned',
      'scheduled',
      'in_progress',
      'completed',
      'cancelled',
    ];
    if (!status || !allowed.includes(status)) {
      res.status(400).json({ error: 'Invalid service status' });
      return;
    }

    const db = getDb();
    const serviceRef = db.collection('services').doc(serviceId);
    const snap = await serviceRef.get();
    if (!snap.exists) {
      res.status(404).json({ error: 'Service request not found' });
      return;
    }

    const service = snap.data()!;
    await serviceRef.update({
      status,
      ...(technicianNote !== undefined ? { technicianNote } : {}),
      ...(assignedTo !== undefined ? { assignedTo } : {}),
      ...(assignedTechnicianId !== undefined ? { assignedTechnicianId } : {}),
      ...(assignedTechnicianName !== undefined ? { assignedTechnicianName } : {}),
      ...(scheduledDate !== undefined ? { scheduledDate } : {}),
      ...(adminNotes !== undefined ? { adminNotes } : {}),
      ...(rejectionReason !== undefined ? { rejectionReason } : {}),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const label = status.replace(/_/g, ' ').toUpperCase();
    const bodyMsg =
      status === 'rejected'
        ? `Your ${service.serviceType} request (${service.productName}) was rejected: ${rejectionReason || 'Contact support.'}`
        : status === 'technician_assigned'
          ? `Technician ${assignedTechnicianName || assignedTo || ''} assigned for ${service.productName}.`
          : status === 'scheduled'
            ? `Your ${service.serviceType} visit for ${service.productName} is scheduled for ${scheduledDate || service.preferredDate}.`
            : technicianNote || adminNotes || `Your ${service.serviceType} request for ${service.productName} is now ${label}.`;

    await dispatchNotification({
      userId: service.userId,
      userEmail: service.customerEmail,
      userPhone: service.userPhone,
      title: `Service Request ${label}`,
      body: bodyMsg,
      type: 'service',
      referenceId: serviceId,
    });

    res.json({ serviceId, status });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update service request';
    res.status(500).json({ error: message });
  }
});
