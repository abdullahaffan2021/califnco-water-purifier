import { describe, expect, it } from 'vitest';
import {
  calculateCartTotals,
  calculateDeliveryFee,
  canUserPurchase,
  getEffectiveUnitPrice,
  validateCartItemForRole,
} from '../utils/pricing';
import type { Product } from '../types';

const sampleProduct: Product = {
  id: 'prod-1',
  sku: 'CF-RO-101',
  name: 'Califnco AquaPure RO+UV 12L',
  categoryId: 'water-purifiers',
  categoryName: 'Water Purifiers',
  description: 'Multi-stage RO+UV purifier',
  specifications: { Capacity: '12L' },
  customerPrice: 12999,
  dealerPrice: 9499,
  minDealerQty: 5,
  stockQuantity: 20,
  imageUrl: 'https://example.com/ro.jpg',
  galleryUrls: [],
  isFeatured: true,
  isBestSeller: true,
  isActive: true,
};

describe('Pricing & Role Rules', () => {
  it('returns customerPrice for customer and dealerPrice only for approved dealer', () => {
    expect(getEffectiveUnitPrice(sampleProduct, 'customer', 'none')).toBe(12999);
    expect(getEffectiveUnitPrice(sampleProduct, 'dealer', 'pending')).toBe(12999);
    expect(getEffectiveUnitPrice(sampleProduct, 'dealer', 'approved')).toBe(9499);
  });

  it('blocks pending and rejected dealers from purchasing', () => {
    expect(canUserPurchase('customer', 'none').allowed).toBe(true);
    expect(canUserPurchase('dealer', 'pending').allowed).toBe(false);
    expect(canUserPurchase('dealer', 'rejected').allowed).toBe(false);
    expect(canUserPurchase('dealer', 'approved').allowed).toBe(true);
    expect(canUserPurchase('admin', 'none').allowed).toBe(false);
  });

  it('enforces stock and dealer minimum order quantity', () => {
    expect(validateCartItemForRole(sampleProduct, 25, 'customer', 'none').valid).toBe(false);
    expect(validateCartItemForRole(sampleProduct, 2, 'customer', 'none').valid).toBe(true);
    expect(validateCartItemForRole(sampleProduct, 2, 'dealer', 'approved').valid).toBe(false);
    expect(validateCartItemForRole(sampleProduct, 5, 'dealer', 'approved').valid).toBe(true);
  });

  it('calculates cart totals and delivery fees accurately', () => {
    expect(calculateDeliveryFee(1500, 'customer')).toBe(149);
    expect(calculateDeliveryFee(2500, 'customer')).toBe(0);
    expect(calculateDeliveryFee(10000, 'dealer')).toBe(499);
    expect(calculateDeliveryFee(20000, 'dealer')).toBe(0);

    const dealerTotals = calculateCartTotals(
      [{ product: sampleProduct, quantity: 5 }],
      'dealer',
      'approved'
    );
    expect(dealerTotals.subtotal).toBe(47495);
    expect(dealerTotals.deliveryFee).toBe(0);
    expect(dealerTotals.totalAmount).toBe(47495);
  });
});
