import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const customerRegisterSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required'),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const dealerRegisterSchema = customerRegisterSchema.extend({
  businessName: z.string().trim().min(2, 'Business name is required'),
  gstNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Enter a valid 15-character GSTIN'),
  licenseNumber: z.string().trim().optional(),
  address: z.string().trim().min(5, 'Business address is required'),
  city: z.string().trim().min(2, 'City is required'),
  state: z.string().trim().min(2, 'State is required'),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit pincode'),
});

export const addressSchema = z.object({
  label: z.string().trim().min(2, 'Please select an address label (Home, Office, or Other)'),
  recipientName: z.string().trim().min(2, 'Recipient name is required'),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number (starting with 6-9)'),
  line1: z.string().trim().min(5, 'Street / House / Building address must be at least 5 characters'),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(2, 'City is required'),
  state: z.string().trim().min(2, 'State is required'),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must be exactly 6 digits'),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  isDefault: z.boolean().default(false),
});

export const checkoutItemSchema = z.object({
  productId: z.string().trim().min(1),
  quantity: z.number().int().positive().max(1000),
});

export const createOrderSchema = z.object({
  items: z.array(checkoutItemSchema).min(1, 'Cart cannot be empty'),
  addressId: z.string().trim().min(1, 'Delivery address is required'),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const demoPaymentMethodSchema = z.enum(['UPI', 'CARD', 'NETBANKING', 'WALLET']);

export const demoInitializeSchema = z.object({
  items: z.array(checkoutItemSchema).min(1, 'Cart cannot be empty'),
  addressId: z.string().trim().min(1, 'Delivery address is required'),
  existingOrderId: z.string().trim().min(1).optional(),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const demoCompleteSchema = z.object({
  orderId: z.string().trim().min(1, 'Order ID is required'),
  paymentMethod: demoPaymentMethodSchema,
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const demoFailSchema = z.object({
  orderId: z.string().trim().min(1, 'Order ID is required'),
  paymentMethod: demoPaymentMethodSchema,
  failureReason: z.string().trim().min(3).max(300).optional(),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const verifyPaymentSchema = z.object({
  orderId: z.string().trim().min(1),
  razorpayOrderId: z.string().trim().min(1),
  razorpayPaymentId: z.string().trim().min(1),
  razorpaySignature: z.string().trim().min(1),
});

export const productFormSchema = z
  .object({
    sku: z.string().trim().min(3, 'SKU is required'),
    name: z.string().trim().min(3, 'Product name is required'),
    categoryId: z.string().trim().min(1, 'Category is required'),
    categoryName: z.string().trim().min(1),
    description: z.string().trim().min(10, 'Description must be at least 10 characters'),
    specifications: z.record(z.string(), z.string()).default({}),
    customerPrice: z.number().positive('Customer price must be positive'),
    dealerPrice: z.number().positive('Dealer price must be positive'),
    minDealerQty: z.number().int().min(1).default(5),
    stockQuantity: z.number().int().min(0),
    imageUrl: z.string().url('Valid image URL is required'),
    galleryUrls: z.array(z.string().url()).default([]),
    isFeatured: z.boolean().default(false),
    isBestSeller: z.boolean().default(false),
    isActive: z.boolean().default(true),
  })
  .refine((d) => d.dealerPrice < d.customerPrice, {
    message: 'Dealer price must be lower than customer price',
    path: ['dealerPrice'],
  });

export const serviceBookingSchema = z.object({
  serviceType: z.enum(['installation', 'maintenance', 'repair']),
  productName: z.string().trim().min(2, 'Product / Model name is required'),
  preferredDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter preferred date in YYYY-MM-DD format')
    .refine((val) => {
      const parsed = new Date(`${val}T00:00:00`);
      if (Number.isNaN(parsed.getTime())) return false;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return parsed >= today;
    }, 'Preferred date cannot be in the past'),
  addressSnapshot: z.string().trim().min(5, 'Service address is required'),
  issueDescription: z.string().trim().min(10, 'Please describe the issue or request (min 10 characters)'),
});

export const dealerReviewSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  rejectionReason: z.string().trim().optional(),
});

export const orderStatusUpdateSchema = z.object({
  orderStatus: z.enum(['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled']),
  note: z.string().trim().max(300).optional(),
});
