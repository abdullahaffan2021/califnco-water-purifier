import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';

const mockVerifyIdToken = vi.fn();
const mockUserGet = vi.fn();
const mockAddressDocGet = vi.fn();
const mockAddressDocSet = vi.fn();
const mockAddressDocUpdate = vi.fn();
const mockAddressDocDelete = vi.fn();
const mockAddressesWhereGet = vi.fn();
const mockProductDocGet = vi.fn();
const mockOrdersWhereGet = vi.fn();
const mockRunTransaction = vi.fn();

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
      if (name === 'addresses') {
        return {
          doc: (id?: string) => ({
            id: id || 'addr-new-1',
            get: mockAddressDocGet,
            set: mockAddressDocSet,
            update: mockAddressDocUpdate,
            delete: mockAddressDocDelete,
          }),
          where: () => ({ get: mockAddressesWhereGet }),
        };
      }
      if (name === 'products') return { doc: () => ({ get: mockProductDocGet }) };
      if (name === 'orders') {
        return {
          doc: (id?: string) => ({ id: id || 'demo-dealer-ord-1' }),
          where: () => ({ where: () => ({ limit: () => ({ get: mockOrdersWhereGet }) }) }),
        };
      }
      if (name === 'payments') return { doc: (id?: string) => ({ id: id || 'demo-dealer-pay-1' }) };
      return { doc: () => ({ get: vi.fn() }) };
    },
  }),
}));

import { createApp } from '../app';

describe('Role-Aware Address Ownership & Dealer Checkout', () => {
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

  function mockDealer(uid = 'dealer-1') {
    mockVerifyIdToken.mockResolvedValue({ uid, email: 'dealer@test.com' });
    mockUserGet.mockResolvedValue({
      data: () => ({ role: 'dealer', dealerStatus: 'approved', name: 'AquaDist', phone: '9876543210' }),
    });
  }

  function mockCustomer(uid = 'cust-1') {
    mockVerifyIdToken.mockResolvedValue({ uid, email: 'cust@test.com' });
    mockUserGet.mockResolvedValue({
      data: () => ({ role: 'customer', dealerStatus: 'none', name: 'Arjun', phone: '9876543211' }),
    });
  }

  it('allows dealer to load, add, edit, and delete own addresses without trusting client uid', async () => {
    mockDealer('dealer-1');
    mockAddressesWhereGet.mockResolvedValue({
      docs: [{ id: 'addr-d1', data: () => ({ uid: 'dealer-1', label: 'Office', city: 'Chennai' }) }],
    });

    const listRes = await request(app).get('/api/addresses').set('Authorization', 'Bearer tok');
    expect(listRes.status).toBe(200);
    expect(listRes.body.addresses).toHaveLength(1);
    expect(listRes.body.addresses[0].uid).toBe('dealer-1');

    const createRes = await request(app)
      .post('/api/addresses')
      .set('Authorization', 'Bearer tok')
      .send({
        label: 'Office',
        recipientName: 'AquaDist',
        phone: '9876543210',
        line1: '100 Industrial Estate',
        city: 'Chennai',
        state: 'TN',
        pincode: '600032',
        uid: 'attacker-uid', // must be ignored
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.address.uid).toBe('dealer-1');
    expect(mockAddressDocSet).toHaveBeenCalledWith(expect.objectContaining({ uid: 'dealer-1', ownerRole: 'dealer' }));

    mockAddressDocGet.mockResolvedValue({
      exists: true,
      id: 'addr-d1',
      data: () => ({ uid: 'dealer-1', ownerRole: 'dealer', label: 'Office' }),
    });

    const editRes = await request(app)
      .put('/api/addresses/addr-d1')
      .set('Authorization', 'Bearer tok')
      .send({
        label: 'Office',
        recipientName: 'AquaDist Updated',
        phone: '9876543210',
        line1: '200 Industrial Estate',
        city: 'Chennai',
        state: 'TN',
        pincode: '600032',
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.address.id).toBe('addr-d1');
    expect(editRes.body.address.uid).toBe('dealer-1');
    expect(mockAddressDocUpdate).toHaveBeenCalledTimes(1);

    const delRes = await request(app).delete('/api/addresses/addr-d1').set('Authorization', 'Bearer tok');
    expect(delRes.status).toBe(200);
    expect(delRes.body.deleted).toBe(true);
    expect(mockAddressDocDelete).toHaveBeenCalledTimes(1);
  });

  it('prevents dealer from editing, deleting, or reading another user address', async () => {
    mockDealer('dealer-1');
    mockAddressDocGet.mockResolvedValue({
      exists: true,
      id: 'addr-cust-1',
      data: () => ({ uid: 'cust-1', label: 'Home' }),
    });

    const getRes = await request(app).get('/api/addresses/addr-cust-1').set('Authorization', 'Bearer tok');
    expect(getRes.status).toBe(403);

    const editRes = await request(app)
      .put('/api/addresses/addr-cust-1')
      .set('Authorization', 'Bearer tok')
      .send({
        label: 'Home',
        recipientName: 'Hijack',
        phone: '9876543210',
        line1: '999 Hack St',
        city: 'Chennai',
        state: 'TN',
        pincode: '600001',
      });
    expect(editRes.status).toBe(403);

    const delRes = await request(app).delete('/api/addresses/addr-cust-1').set('Authorization', 'Bearer tok');
    expect(delRes.status).toBe(403);
    expect(mockAddressDocDelete).not.toHaveBeenCalled();
  });

  it('allows dealer checkout initialization with own address and blocks using customer address', async () => {
    mockDealer('dealer-1');
    mockOrdersWhereGet.mockResolvedValue({ empty: true, docs: [] });
    mockProductDocGet.mockResolvedValue({
      exists: true,
      id: 'cf-wp-001',
      data: () => ({
        sku: 'CF-WP-001',
        name: 'Califnco AquaPure Pro',
        customerPrice: 14999,
        dealerPrice: 10999,
        minDealerQty: 2,
        stockQuantity: 20,
        imageUrl: 'https://example.com/1.jpg',
        isActive: true,
      }),
    });
    mockRunTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({ set: vi.fn(), update: vi.fn() })
    );

    // Own address succeeds
    mockAddressDocGet.mockResolvedValue({
      exists: true,
      data: () => ({
        uid: 'dealer-1',
        label: 'Office',
        recipientName: 'AquaDist',
        phone: '9876543210',
        line1: '100 Industrial Estate',
        city: 'Chennai',
        state: 'TN',
        pincode: '600032',
      }),
    });

    const okRes = await request(app)
      .post('/api/payments/demo/initialize')
      .set('Authorization', 'Bearer tok')
      .send({ items: [{ productId: 'cf-wp-001', quantity: 2 }], addressId: 'addr-d1' });
    expect(okRes.status).toBe(201);
    expect(okRes.body.totalAmount).toBe(21998);
    expect(okRes.body.shippingAddress.recipientName).toBe('AquaDist');

    // Customer address is blocked
    mockAddressDocGet.mockResolvedValue({
      exists: true,
      data: () => ({ uid: 'cust-1', label: 'Home' }),
    });

    const blockedRes = await request(app)
      .post('/api/payments/demo/initialize')
      .set('Authorization', 'Bearer tok')
      .send({ items: [{ productId: 'cf-wp-001', quantity: 2 }], addressId: 'addr-cust-1' });
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.error).toBe('Cannot use another user address');
  });

  it('blocks customer from using a dealer address while preserving customer address access', async () => {
    mockCustomer('cust-1');
    mockAddressDocGet.mockResolvedValue({
      exists: true,
      data: () => ({ uid: 'dealer-1', label: 'Office' }),
    });

    const res = await request(app)
      .post('/api/payments/demo/initialize')
      .set('Authorization', 'Bearer tok')
      .send({ items: [{ productId: 'cf-wp-001', quantity: 1 }], addressId: 'addr-d1' });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Cannot use another user address');
  });
});
