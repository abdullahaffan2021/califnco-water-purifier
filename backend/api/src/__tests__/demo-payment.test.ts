import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';

const mockVerifyIdToken = vi.fn();
const mockRunTransaction = vi.fn();
const mockUserGet = vi.fn();
const mockAddressGet = vi.fn();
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
      if (name === 'orders') {
        return {
          doc: () => ({ id: 'demo-ord-1' }),
          where: () => ({ where: () => ({ limit: () => ({ get: mockOrdersWhereGet }) }) }),
        };
      }
      if (name === 'payments') return { doc: () => ({ id: 'DEMO-TXN-1' }) };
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

describe('Califnco Demo Payment Mode', () => {
  const app = createApp();
  const origEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NODE_ENV = 'development';
    process.env.PAYMENT_MODE = 'demo';
    process.env.ENABLE_DEMO_PAYMENTS = 'true';
  });

  afterEach(() => {
    process.env = { ...origEnv };
  });

  it('reports demo mode enabled in development and disabled in production', async () => {
    const devRes = await request(app).get('/api/orders/payment-config');
    expect(devRes.status).toBe(200);
    expect(devRes.body).toEqual({ paymentMode: 'demo', demoEnabled: true });

    process.env.NODE_ENV = 'production';
    const prodRes = await request(app).get('/api/orders/payment-config');
    expect(prodRes.status).toBe(200);
    expect(prodRes.body).toEqual({ paymentMode: 'razorpay', demoEnabled: false });
  });

  it('rejects demo-checkout in production with 403', async () => {
    process.env.NODE_ENV = 'production';
    mockVerifyIdToken.mockResolvedValue({ uid: 'cust-1', email: 'c@test.com' });
    mockUserGet.mockResolvedValue({
      data: () => ({ role: 'customer', dealerStatus: 'none', name: 'Arjun', phone: '9876543210' }),
    });

    const res = await request(app)
      .post('/api/orders/demo-checkout')
      .set('Authorization', 'Bearer token')
      .send({ items: [{ productId: 'cf-wp-001', quantity: 1 }], addressId: 'addr-1' });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/disabled/i);
  });

  it('creates demo order with paymentProvider=demo, paymentStatus=demo_paid, decrements stock, and clears cart', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'cust-1', email: 'c@test.com' });
    mockUserGet.mockResolvedValue({
      data: () => ({ role: 'customer', dealerStatus: 'none', name: 'Arjun', phone: '9876543210' }),
    });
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

    const txUpdates: Array<Record<string, unknown>> = [];
    const txSets: Array<Record<string, unknown>> = [];

    mockRunTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        get: vi.fn().mockResolvedValue({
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
        }),
        update: (_ref: unknown, data: Record<string, unknown>) => txUpdates.push(data),
        set: (_ref: unknown, data: Record<string, unknown>) => txSets.push(data),
      };
      return fn(tx);
    });

    const res = await request(app)
      .post('/api/orders/demo-checkout')
      .set('Authorization', 'Bearer token')
      .send({
        items: [{ productId: 'cf-wp-001', quantity: 1 }],
        addressId: 'addr-1',
        idempotencyKey: 'demo_idem_12345',
      });

    expect(res.status).toBe(201);
    expect(res.body.order.paymentProvider).toBe('demo');
    expect(res.body.order.paymentMode).toBe('demo');
    expect(res.body.order.paymentStatus).toBe('demo_paid');
    expect(res.body.order.orderStatus).toBe('confirmed');
    expect(res.body.order.totalAmount).toBe(14999);
    expect(txUpdates[0].stockQuantity).toBe(9);
    // Cart cleared
    expect(txSets.some((s) => Array.isArray(s.items) && s.items.length === 0)).toBe(true);
  });

  it('prevents duplicate demo orders when idempotencyKey matches', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'cust-1', email: 'c@test.com' });
    mockUserGet.mockResolvedValue({
      data: () => ({ role: 'customer', dealerStatus: 'none', name: 'Arjun', phone: '9876543210' }),
    });
    mockOrdersWhereGet.mockResolvedValue({
      empty: false,
      docs: [{ id: 'existing-demo-ord', data: () => ({ orderNumber: 'CF-DEMO-123', paymentStatus: 'demo_paid' }) }],
    });

    const res = await request(app)
      .post('/api/orders/demo-checkout')
      .set('Authorization', 'Bearer token')
      .send({
        items: [{ productId: 'cf-wp-001', quantity: 1 }],
        addressId: 'addr-1',
        idempotencyKey: 'demo_idem_12345',
      });

    expect(res.status).toBe(200);
    expect(res.body.duplicate).toBe(true);
    expect(mockRunTransaction).not.toHaveBeenCalled();
  });
});
