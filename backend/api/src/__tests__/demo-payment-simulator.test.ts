import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';

const mockVerifyIdToken = vi.fn();
const mockRunTransaction = vi.fn();
const mockUserGet = vi.fn();
const mockAddressGet = vi.fn();
const mockOrderDocGet = vi.fn();
const mockProductDocGet = vi.fn();
const mockOrdersWhereGet = vi.fn();

vi.mock('../config/firebase', () => ({
  getAuthAdmin: () => ({
    verifyIdToken: mockVerifyIdToken,
  }),
  getMessagingAdmin: () => ({
    sendEachForMulticast: vi.fn().mockResolvedValue({ successCount: 0 }),
  }),
  getDb: () => ({
    runTransaction: mockRunTransaction,
    collection: (name: string) => {
      if (name === 'users') return { doc: () => ({ get: mockUserGet }) };
      if (name === 'addresses') return { doc: () => ({ get: mockAddressGet }) };
      if (name === 'products') return { doc: () => ({ get: mockProductDocGet }) };
      if (name === 'orders') {
        return {
          doc: (id?: string) => ({ id: id || 'demo-ord-101', get: mockOrderDocGet }),
          where: () => ({ where: () => ({ limit: () => ({ get: mockOrdersWhereGet }) }) }),
        };
      }
      if (name === 'payments') return { doc: (id?: string) => ({ id: id || 'DEMO-PAY-1' }) };
      if (name === 'carts') return { doc: () => ({ id: 'cust-1' }) };
      if (name === 'notifications') {
        return { doc: () => ({ id: 'notif-1', set: vi.fn().mockResolvedValue(undefined) }) };
      }
      if (name === 'deviceTokens') {
        return { where: () => ({ get: vi.fn().mockResolvedValue({ docs: [] }) }) };
      }
      return { doc: () => ({ get: vi.fn() }) };
    },
  }),
}));

import { createApp } from '../app';

describe('Califnco Razorpay-Style Demo Payment Simulator API', () => {
  const app = createApp();
  const origEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NODE_ENV = 'development';
    process.env.PAYMENT_MODE = 'demo';
    process.env.ENABLE_DEMO_PAYMENTS = 'true';
    mockVerifyIdToken.mockResolvedValue({ uid: 'cust-1', email: 'c@test.com' });
    mockUserGet.mockResolvedValue({
      data: () => ({ role: 'customer', dealerStatus: 'none', name: 'Arjun', phone: '9876543210' }),
    });
  });

  afterEach(() => {
    process.env = { ...origEnv };
  });

  it('initializes a PENDING demo order using backend-calculated amounts without deducting stock', async () => {
    mockOrdersWhereGet.mockResolvedValue({ empty: true, docs: [] });
    mockAddressGet.mockResolvedValue({
      exists: true,
      data: () => ({
        uid: 'cust-1',
        label: 'Home',
        recipientName: 'Arjun',
        phone: '9876543210',
        line1: '42 Anna Nagar',
        city: 'Chennai',
        state: 'TN',
        pincode: '600040',
      }),
    });
    mockProductDocGet.mockResolvedValue({
      exists: true,
      id: 'cf-wp-001',
      data: () => ({
        sku: 'CF-WP-001',
        name: 'Califnco AquaPure Pro',
        customerPrice: 14999,
        dealerPrice: 10999,
        minDealerQty: 3,
        stockQuantity: 10,
        imageUrl: 'https://example.com/1.jpg',
        isActive: true,
      }),
    });

    const txSets: Array<Record<string, unknown>> = [];
    const txUpdates: Array<Record<string, unknown>> = [];
    mockRunTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
      return fn({
        set: (_ref: unknown, data: Record<string, unknown>) => txSets.push(data),
        update: (_ref: unknown, data: Record<string, unknown>) => txUpdates.push(data),
      });
    });

    const res = await request(app)
      .post('/api/payments/demo/initialize')
      .set('Authorization', 'Bearer token')
      .send({
        items: [{ productId: 'cf-wp-001', quantity: 1 }],
        addressId: 'addr-1',
        totalAmount: 1, // attempted client-side manipulation must be ignored
      });

    expect(res.status).toBe(201);
    expect(res.body.totalAmount).toBe(14999);
    expect(res.body.paymentMode).toBe('DEMO');
    expect(res.body.paymentStatus).toBe('PENDING');
    expect(res.body.isSimulated).toBe(true);
    expect(txUpdates).toHaveLength(0); // stock not deducted on initialize
  });

  it('completes demo payment atomically with DEMO_SUCCESS, deducts stock, and prevents duplicate deduction', async () => {
    const baseOrder = {
      id: 'demo-ord-101',
      orderNumber: 'CF-DEMO-111111',
      userId: 'cust-1',
      userRole: 'customer',
      totalAmount: 14999,
      orderStatus: 'placed',
      paymentStatus: 'PENDING',
      items: [{ productId: 'cf-wp-001', name: 'AquaPure', quantity: 2 }],
      demoAttempts: [],
      statusHistory: [],
    };

    const txUpdates: Array<Record<string, unknown>> = [];
    mockRunTransaction.mockImplementationOnce(async (fn: (tx: unknown) => Promise<unknown>) => {
      let call = 0;
      return fn({
        get: vi.fn().mockImplementation(async () => {
          call += 1;
          if (call === 1) return { exists: true, id: 'demo-ord-101', data: () => baseOrder };
          return { exists: true, id: 'cf-wp-001', data: () => ({ stockQuantity: 10 }) };
        }),
        update: (_ref: unknown, data: Record<string, unknown>) => txUpdates.push(data),
        set: vi.fn(),
      });
    });

    const res1 = await request(app)
      .post('/api/payments/demo/complete')
      .set('Authorization', 'Bearer token')
      .send({ orderId: 'demo-ord-101', paymentMethod: 'UPI', idempotencyKey: 'idem_complete_1' });

    expect(res1.status).toBe(200);
    expect(res1.body.paymentStatus).toBe('DEMO_SUCCESS');
    expect(res1.body.paymentMode).toBe('DEMO');
    expect(res1.body.isSimulated).toBe(true);
    expect(res1.body.transactionReference).toMatch(/^DEMO-/);
    expect(res1.body.order.orderStatus).toBe('confirmed');
    expect(txUpdates[0].stockQuantity).toBe(8);

    // Duplicate call on already DEMO_SUCCESS order must NOT deduct stock again
    const txUpdates2: Array<Record<string, unknown>> = [];
    mockRunTransaction.mockImplementationOnce(async (fn: (tx: unknown) => Promise<unknown>) => {
      return fn({
        get: vi.fn().mockResolvedValue({
          exists: true,
          id: 'demo-ord-101',
          data: () => ({
            ...baseOrder,
            paymentStatus: 'DEMO_SUCCESS',
            orderStatus: 'confirmed',
            transactionReference: 'DEMO-EXISTING-1',
          }),
        }),
        update: (_ref: unknown, data: Record<string, unknown>) => txUpdates2.push(data),
        set: vi.fn(),
      });
    });

    const res2 = await request(app)
      .post('/api/payments/demo/complete')
      .set('Authorization', 'Bearer token')
      .send({ orderId: 'demo-ord-101', paymentMethod: 'UPI', idempotencyKey: 'idem_complete_1' });

    expect(res2.status).toBe(200);
    expect(res2.body.duplicate).toBe(true);
    expect(txUpdates2).toHaveLength(0);
  });

  it('records DEMO_FAILED without confirming order or deducting stock', async () => {
    const txUpdates: Array<Record<string, unknown>> = [];
    mockRunTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
      return fn({
        get: vi.fn().mockResolvedValue({
          exists: true,
          id: 'demo-ord-101',
          data: () => ({
            id: 'demo-ord-101',
            orderNumber: 'CF-DEMO-111111',
            userId: 'cust-1',
            totalAmount: 14999,
            orderStatus: 'placed',
            paymentStatus: 'PENDING',
            demoAttempts: [],
          }),
        }),
        update: (_ref: unknown, data: Record<string, unknown>) => txUpdates.push(data),
        set: vi.fn(),
      });
    });

    const res = await request(app)
      .post('/api/payments/demo/fail')
      .set('Authorization', 'Bearer token')
      .send({
        orderId: 'demo-ord-101',
        paymentMethod: 'CARD',
        failureReason: 'Simulated bank decline',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(false);
    expect(res.body.paymentStatus).toBe('DEMO_FAILED');
    expect(res.body.order.orderStatus).toBe('placed');
    expect(txUpdates).toHaveLength(1); // only order doc updated, no product stock update
  });

  it('blocks a customer from accessing another customer order status', async () => {
    mockOrderDocGet.mockResolvedValue({
      exists: true,
      id: 'demo-ord-999',
      data: () => ({ userId: 'other-cust', orderNumber: 'CF-DEMO-999' }),
    });

    const res = await request(app)
      .get('/api/payments/demo/status/demo-ord-999')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(403);
  });
});
