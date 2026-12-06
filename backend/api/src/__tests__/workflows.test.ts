import { describe, expect, it, vi, beforeEach } from 'vitest';
import request from 'supertest';

const mockVerifyIdToken = vi.fn();
const mockSetCustomUserClaims = vi.fn();
const mockRunTransaction = vi.fn();
const mockUserGet = vi.fn();
const mockAddressGet = vi.fn();
const mockOrderGet = vi.fn();
const mockOrderUpdate = vi.fn();
const mockOrdersWhereGet = vi.fn();
const mockDealerGet = vi.fn();
const mockServiceGet = vi.fn();
const mockServiceUpdate = vi.fn();
const mockBatchUpdate = vi.fn();
const mockBatchCommit = vi.fn();

vi.mock('../config/firebase', () => ({
  getAuthAdmin: () => ({
    verifyIdToken: mockVerifyIdToken,
    setCustomUserClaims: mockSetCustomUserClaims.mockResolvedValue(undefined),
  }),
  getMessagingAdmin: () => ({
    sendEachForMulticast: vi.fn().mockResolvedValue({ successCount: 0 }),
  }),
  getDb: () => ({
    runTransaction: mockRunTransaction,
    collection: (name: string) => {
      if (name === 'users') {
        return { doc: () => ({ get: mockUserGet }) };
      }
      if (name === 'addresses') {
        return { doc: () => ({ get: mockAddressGet }) };
      }
      if (name === 'dealers') {
        return { doc: () => ({ get: mockDealerGet }) };
      }
      if (name === 'services') {
        return { doc: () => ({ get: mockServiceGet, update: mockServiceUpdate.mockResolvedValue(undefined) }) };
      }
      if (name === 'orders') {
        return {
          doc: () => ({ id: 'ord-999', get: mockOrderGet, update: mockOrderUpdate.mockResolvedValue(undefined) }),
          where: () => ({
            where: () => ({
              limit: () => ({ get: mockOrdersWhereGet }),
            }),
          }),
        };
      }
      if (name === 'notifications') {
        return { doc: () => ({ id: 'notif-1', set: vi.fn().mockResolvedValue(undefined) }) };
      }
      if (name === 'deviceTokens') {
        return { where: () => ({ get: vi.fn().mockResolvedValue({ docs: [] }) }) };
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

describe('Customer, Dealer & Admin Business Workflows', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates customer order using authoritative Firestore customerPrice and decrements stock', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'cust-1', email: 'cust@test.com' });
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
        line1: '10 Main St',
        city: 'Chennai',
        state: 'TN',
        pincode: '600001',
        latitude: 13.08,
        longitude: 80.27,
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
      .post('/api/orders')
      .set('Authorization', 'Bearer token')
      .send({
        items: [{ productId: 'cf-wp-001', quantity: 2 }],
        addressId: 'addr-1',
        idempotencyKey: 'idem_key_123456',
      });

    expect(res.status).toBe(201);
    expect(res.body.order.subtotal).toBe(29998);
    expect(res.body.order.deliveryFee).toBe(0);
    expect(res.body.order.paymentStatus).toBe('pending');
    expect(txUpdates[0].stockQuantity).toBe(8);
  });

  it('enforces wholesale MOQ for approved dealer and applies dealerPrice', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'dealer-1', email: 'd@test.com' });
    mockUserGet.mockResolvedValue({
      data: () => ({ role: 'dealer', dealerStatus: 'approved', name: 'Vikram', phone: '9876543210' }),
    });
    mockAddressGet.mockResolvedValue({
      exists: true,
      data: () => ({
        uid: 'dealer-1',
        label: 'Warehouse',
        recipientName: 'Vikram',
        phone: '9876543210',
        line1: 'Plot 5',
        city: 'Chennai',
        state: 'TN',
        pincode: '600032',
        latitude: 13.0,
        longitude: 80.2,
      }),
    });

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
            stockQuantity: 20,
            imageUrl: 'https://example.com/1.jpg',
            isActive: true,
          }),
        }),
        update: vi.fn(),
        set: vi.fn(),
      };
      return fn(tx);
    });

    // Below MOQ (1 < 3) should fail
    const failRes = await request(app)
      .post('/api/orders')
      .set('Authorization', 'Bearer token')
      .send({ items: [{ productId: 'cf-wp-001', quantity: 1 }], addressId: 'addr-1' });
    expect(failRes.status).toBe(400);
    expect(failRes.body.error).toMatch(/Minimum wholesale order quantity/i);

    // Meeting MOQ (3 >= 3) succeeds at dealerPrice (10999 * 3 = 32997)
    const okRes = await request(app)
      .post('/api/orders')
      .set('Authorization', 'Bearer token')
      .send({ items: [{ productId: 'cf-wp-001', quantity: 3 }], addressId: 'addr-1' });
    expect(okRes.status).toBe(201);
    expect(okRes.body.order.subtotal).toBe(32997);
    expect(okRes.body.order.userRole).toBe('dealer');
  });

  it('blocks using another user address or accessing another user order payment', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'cust-1', email: 'c@test.com' });
    mockUserGet.mockResolvedValue({
      data: () => ({ role: 'customer', dealerStatus: 'none', name: 'Arjun', phone: '9876543210' }),
    });
    mockAddressGet.mockResolvedValue({
      exists: true,
      data: () => ({ uid: 'other-user-99' }),
    });

    const addrRes = await request(app)
      .post('/api/orders')
      .set('Authorization', 'Bearer token')
      .send({ items: [{ productId: 'cf-wp-001', quantity: 1 }], addressId: 'addr-other' });
    expect(addrRes.status).toBe(403);

    mockOrderGet.mockResolvedValue({
      exists: true,
      data: () => ({ userId: 'other-user-99', totalAmount: 1000, paymentStatus: 'pending' }),
    });
    const payRes = await request(app)
      .post('/api/orders/ord-999/razorpay-order')
      .set('Authorization', 'Bearer token');
    expect(payRes.status).toBe(403);
  });

  it('allows Admin to approve dealer, update order status, and update service status', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'admin-1', role: 'admin', email: 'admin@califnco.com' });
    mockUserGet.mockResolvedValue({
      data: () => ({ role: 'admin', dealerStatus: 'none', name: 'Admin', phone: '9999999999' }),
    });

    mockDealerGet.mockResolvedValue({
      exists: true,
      data: () => ({ email: 'dealer@test.com', phone: '9876543210' }),
    });
    const dealerRes = await request(app)
      .patch('/api/admin/dealers/dealer-1/status')
      .set('Authorization', 'Bearer admin-token')
      .send({ status: 'approved' });
    expect(dealerRes.status).toBe(200);
    expect(mockSetCustomUserClaims).toHaveBeenCalledWith('dealer-1', {
      role: 'dealer',
      dealerStatus: 'approved',
    });

    mockOrderGet.mockResolvedValue({
      exists: true,
      data: () => ({ userId: 'cust-1', orderNumber: 'CF-100', userEmail: 'c@test.com', userPhone: '9876543210' }),
    });
    const orderRes = await request(app)
      .patch('/api/admin/orders/ord-999/status')
      .set('Authorization', 'Bearer admin-token')
      .send({ orderStatus: 'shipped', note: 'Dispatched via BlueDart' });
    expect(orderRes.status).toBe(200);

    mockServiceGet.mockResolvedValue({
      exists: true,
      data: () => ({ userId: 'cust-1', userPhone: '9876543210', serviceType: 'installation', productName: 'AquaPure' }),
    });
    const srvRes = await request(app)
      .patch('/api/admin/services/srv-1/status')
      .set('Authorization', 'Bearer admin-token')
      .send({
        status: 'technician_assigned',
        assignedTechnicianId: 'TECH-01',
        assignedTechnicianName: 'Ramesh Kumar',
        adminNotes: 'Tech assigned for 4 PM',
      });
    expect(srvRes.status).toBe(200);
  });
});
