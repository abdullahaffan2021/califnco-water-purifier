import { describe, expect, it } from 'vitest';
import {
  addressSchema,
  customerRegisterSchema,
  dealerRegisterSchema,
  productFormSchema,
  serviceBookingSchema,
} from '../schemas';

describe('Validation Schemas', () => {
  it('validates customer registration', () => {
    expect(
      customerRegisterSchema.safeParse({
        name: 'Arjun',
        email: 'arjun@example.com',
        phone: '9876543210',
        password: 'password123',
      }).success
    ).toBe(true);

    expect(
      customerRegisterSchema.safeParse({
        name: 'Arjun',
        email: 'bad-email',
        phone: '123',
        password: '123',
      }).success
    ).toBe(false);
  });

  it('validates dealer GSTIN and pincode', () => {
    expect(
      dealerRegisterSchema.safeParse({
        name: 'Vikram',
        email: 'vikram@aquadealers.in',
        phone: '9876543210',
        password: 'password123',
        businessName: 'Aqua Dealers Pvt Ltd',
        gstNumber: '33AABCU9603R1ZM',
        address: '12 Industrial Estate',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600032',
      }).success
    ).toBe(true);
  });

  it('enforces dealerPrice < customerPrice in productFormSchema', () => {
    const valid = productFormSchema.safeParse({
      sku: 'CF-01',
      name: 'Califnco RO 12L',
      categoryId: 'water-purifiers',
      categoryName: 'Water Purifiers',
      description: 'Seven stage RO purifier',
      customerPrice: 12000,
      dealerPrice: 9000,
      minDealerQty: 3,
      stockQuantity: 10,
      imageUrl: 'https://example.com/img.jpg',
    });
    expect(valid.success).toBe(true);

    const invalid = productFormSchema.safeParse({
      sku: 'CF-01',
      name: 'Califnco RO 12L',
      categoryId: 'water-purifiers',
      categoryName: 'Water Purifiers',
      description: 'Seven stage RO purifier',
      customerPrice: 9000,
      dealerPrice: 12000,
      minDealerQty: 3,
      stockQuantity: 10,
      imageUrl: 'https://example.com/img.jpg',
    });
    expect(invalid.success).toBe(false);
  });

  it('TEST 1-8: validates address form rules (with/without GPS, phone, pincode, city, state, label, optional line2)', () => {
    const baseValid = {
      label: 'Home',
      recipientName: 'califncocustomer',
      phone: '9578478501',
      line1: 'Test,Test,Tamilnadu',
      city: 'Test',
      state: 'TamilNadu',
      pincode: '629300',
    };

    // TEST 1: All visible required fields valid, no GPS coordinates
    expect(addressSchema.safeParse(baseValid).success).toBe(true);

    // TEST 2: All visible required fields valid, with GPS coordinates
    expect(
      addressSchema.safeParse({ ...baseValid, latitude: 13.0827, longitude: 80.2707 }).success
    ).toBe(true);

    // TEST 3: Phone number has 9 digits
    const t3 = addressSchema.safeParse({ ...baseValid, phone: '957847850' });
    expect(t3.success).toBe(false);
    if (!t3.success) expect(t3.error.issues[0]?.path[0]).toBe('phone');

    // TEST 4: Pincode has 5 digits
    const t4 = addressSchema.safeParse({ ...baseValid, pincode: '62930' });
    expect(t4.success).toBe(false);
    if (!t4.success) expect(t4.error.issues[0]?.path[0]).toBe('pincode');

    // TEST 5: City is empty
    const t5 = addressSchema.safeParse({ ...baseValid, city: '' });
    expect(t5.success).toBe(false);
    if (!t5.success) expect(t5.error.issues[0]?.path[0]).toBe('city');

    // TEST 6: State is empty
    const t6 = addressSchema.safeParse({ ...baseValid, state: '' });
    expect(t6.success).toBe(false);
    if (!t6.success) expect(t6.error.issues[0]?.path[0]).toBe('state');

    // TEST 7: Address Label is not selected
    const t7 = addressSchema.safeParse({ ...baseValid, label: '' });
    expect(t7.success).toBe(false);
    if (!t7.success) expect(t7.error.issues[0]?.path[0]).toBe('label');

    // TEST 8: Optional line2 / landmark is empty
    expect(addressSchema.safeParse({ ...baseValid, line2: '' }).success).toBe(true);
  });

  it('validates service booking', () => {
    expect(
      serviceBookingSchema.safeParse({
        serviceType: 'installation',
        productName: 'Califnco AquaPure Pro',
        preferredDate: '2026-12-15',
        addressSnapshot: '42 Anna Nagar, Chennai',
        issueDescription: 'New wall-mount installation needed',
      }).success
    ).toBe(true);
  });
});
