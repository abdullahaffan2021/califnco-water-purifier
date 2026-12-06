import { describe, expect, it, vi, beforeEach } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';

// Mock firebase-admin config module so API security & signature logic can be unit/integration tested cleanly
const mockVerifyIdToken = vi.fn();
const mockUserDocGet = vi.fn();
const mockOrderDocGet = vi.fn();
const mockOrderDocUpdate = vi.fn();
const mockPaymentsGet = vi.fn();
const mockBatchUpdate = vi.fn();
const mockBatchCommit = vi.fn();

vi.mock('../config/firebase', () => ({
  getAuthAdmin: () => ({
    verifyIdToken: mockVerifyIdToken,
    setCustomUserClaims: vi.fn(),
  }),
  getMessagingAdmin: () => ({
    sendEachForMulticast: vi.fn().mockResolvedValue({ successCount: 0 }),
  }),
  getDb: () => ({
    collection: (name: string) => {
      if (name === 'users') {
        return {
          doc: () => ({ get: mockUserDocGet }),
        };
      }
      if (name === 'orders') {
        return {
          doc: () => ({
            id: 'order-123',
            get: mockOrderDocGet,
            update: mockOrderDocUpdate,
          }),
        };
      }
      if (name === 'payments') {
        return {
          where: () => ({
            where: () => ({
              limit: () => ({
                get: mockPaymentsGet,
              }),
            }),
          }),
        };
      }
      if (name === 'notifications') {
        return {
          doc: () => ({ id: 'notif-1', set: vi.fn().mockResolvedValue(undefined) }),
        };
      }
      if (name === 'deviceTokens') {
        return {
          where: () => ({ get: vi.fn().mockResolvedValue({ docs: [] }) }),
        };
      }
      return { doc: () => ({ get: vi.fn() }) };
    },
    batch: () => ({
      update: mockBatchUpdate,
      commit: mockBatchCommit.mockResolvedValue(undefined),
    }),
  }),
}));

import { createApp } from '../app';

describe('Backend API Security & Payment Verification', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.RAZORPAY_KEY_SECRET = 'test_rzp_secret_123';
  });

  it('GET /health returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('rejects unauthenticated requests to protected endpoints with 401', async () => {
    const orderRes = await request(app).post('/api/orders').send({});
    expect(orderRes.status).toBe(401);

    const adminRes = await request(app)
      .patch('/api/admin/dealers/u1/status')
      .send({ status: 'approved' });
    expect(adminRes.status).toBe(401);
  });

  it('blocks customer from calling Admin dealer approval endpoint (403)', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'cust-1', email: 'c@test.com' });
    mockUserDocGet.mockResolvedValue({
      data: () => ({ role: 'customer', dealerStatus: 'none', name: 'Cust', phone: '9999999999' }),
    });

    const res = await request(app)
      .patch('/api/admin/dealers/dealer-1/status')
      .set('Authorization', 'Bearer valid-token')
      .send({ status: 'approved' });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/Admin privileges required/i);
  });

  it('blocks pending dealer from placing wholesale orders (403)', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'dealer-1', email: 'd@test.com' });
    mockUserDocGet.mockResolvedValue({
      data: () => ({ role: 'dealer', dealerStatus: 'pending', name: 'Dealer', phone: '9999999999' }),
    });

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', 'Bearer valid-token')
      .send({
        items: [{ productId: 'cf-wp-001', quantity: 5 }],
        addressId: 'addr-1',
      });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/pending admin approval/i);
  });

  it('rejects tampered Razorpay signature with 400', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'cust-1', email: 'c@test.com' });
    mockUserDocGet.mockResolvedValue({
      data: () => ({ role: 'customer', dealerStatus: 'none', name: 'Cust', phone: '9999999999' }),
    });

    const res = await request(app)
      .post('/api/orders/verify-payment')
      .set('Authorization', 'Bearer valid-token')
      .send({
        orderId: 'order-123',
        razorpayOrderId: 'order_rzp_1',
        razorpayPaymentId: 'pay_rzp_1',
        razorpaySignature: 'tampered_signature',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Invalid payment signature/i);
  });

  it('verifies valid Razorpay HMAC-SHA256 signature and marks order paid', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'cust-1', email: 'c@test.com' });
    mockUserDocGet.mockResolvedValue({
      data: () => ({ role: 'customer', dealerStatus: 'none', name: 'Cust', phone: '9999999999' }),
    });
    mockOrderDocGet.mockResolvedValue({
      exists: true,
      data: () => ({
        userId: 'cust-1',
        orderNumber: 'CF-123456',
        paymentStatus: 'pending',
      }),
    });
    mockPaymentsGet.mockResolvedValue({ empty: true, docs: [] });

    const rzpOrderId = 'order_rzp_valid';
    const rzpPaymentId = 'pay_rzp_valid';
    const sig = crypto
      .createHmac('sha256', 'test_rzp_secret_123')
      .update(`${rzpOrderId}|${rzpPaymentId}`)
      .digest('hex');

    const res = await request(app)
      .post('/api/orders/verify-payment')
      .set('Authorization', 'Bearer valid-token')
      .send({
        orderId: 'order-123',
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: sig,
      });

    expect(res.status).toBe(200);
    expect(res.body.verified).toBe(true);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });
});
