export type UserRole = 'customer' | 'dealer' | 'admin';
export type DealerStatus = 'none' | 'pending' | 'approved' | 'rejected';

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus =
  | 'pending'
  | 'PENDING'
  | 'paid'
  | 'demo_paid'
  | 'DEMO_SUCCESS'
  | 'DEMO_FAILED'
  | 'failed'
  | 'refunded';
export type PaymentProvider = 'razorpay' | 'demo';
export type PaymentMode = 'razorpay' | 'demo' | 'DEMO';
export type DemoPaymentMethod = 'UPI' | 'CARD' | 'NETBANKING' | 'WALLET';

export interface DemoPaymentAttempt {
  attemptId: string;
  status: 'DEMO_SUCCESS' | 'DEMO_FAILED' | 'PENDING';
  paymentMethod: DemoPaymentMethod | string;
  transactionReference?: string;
  failureReason?: string;
  timestamp: number;
}

export type ServiceType = 'installation' | 'maintenance' | 'repair';
export type ServiceStatus =
  | 'requested'
  | 'confirmed'
  | 'rejected'
  | 'technician_assigned'
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type NotificationType = 'order' | 'dealer' | 'service';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  dealerStatus: DealerStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DealerApplication {
  uid: string;
  businessName: string;
  gstNumber: string;
  licenseNumber?: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  status: Exclude<DealerStatus, 'none'>;
  reviewedBy?: string;
  reviewedAt?: unknown;
  rejectionReason?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  displayOrder: number;
  isActive: boolean;
  createdAt?: unknown;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  categoryName: string;
  description: string;
  specifications: Record<string, string>;
  customerPrice: number;
  dealerPrice: number;
  minDealerQty: number;
  stockQuantity: number;
  imageUrl: string;
  galleryUrls: string[];
  isFeatured: boolean;
  isBestSeller: boolean;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  quantity: number;
  addedAt: number;
}

export interface Cart {
  uid: string;
  role: Exclude<UserRole, 'admin'>;
  items: CartItem[];
  updatedAt?: unknown;
}

export interface Address {
  id: string;
  uid: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  latitude?: number;
  longitude?: number;
  isDefault: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItemSnapshot {
  productId: string;
  sku: string;
  name: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderStatusEntry {
  status: OrderStatus;
  timestamp: number;
  note?: string;
  updatedBy: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  userRole: Exclude<UserRole, 'admin'>;
  items: OrderItemSnapshot[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  shippingAddress: Omit<Address, 'id' | 'uid' | 'isDefault' | 'createdAt' | 'updatedAt'>;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentProvider?: PaymentProvider;
  paymentMode?: PaymentMode;
  paymentMethod?: string;
  transactionReference?: string;
  failureReason?: string;
  isSimulated?: boolean;
  paymentTimestamp?: unknown;
  demoAttempts?: DemoPaymentAttempt[];
  paymentId?: string;
  razorpayOrderId?: string;
  statusHistory: OrderStatusEntry[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  userId: string;
  gateway: 'razorpay' | 'demo';
  paymentMode?: PaymentMode;
  paymentStatus?: PaymentStatus;
  paymentMethod?: string;
  transactionReference?: string;
  failureReason?: string;
  isSimulated?: boolean;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  amount: number;
  currency: 'INR';
  status: 'created' | 'verified' | 'demo_paid' | 'DEMO_SUCCESS' | 'DEMO_FAILED' | 'PENDING' | 'failed';
  verifiedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServiceRequest {
  id: string;
  serviceId?: string;
  userId: string;
  userName: string;
  customerName?: string;
  customerEmail?: string;
  userPhone: string;
  serviceType: ServiceType;
  productName: string;
  preferredDate: string;
  addressSnapshot: string;
  issueDescription: string;
  status: ServiceStatus;
  assignedTechnicianId?: string;
  assignedTechnicianName?: string;
  scheduledDate?: string;
  adminNotes?: string;
  rejectionReason?: string;
  technicianNote?: string;
  assignedTo?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: NotificationType;
  referenceId: string;
  channels: {
    push: boolean;
    email: boolean;
    sms: boolean;
  };
  isRead: boolean;
  createdAt?: unknown;
}

export interface DeviceToken {
  uid: string;
  token: string;
  platform: 'android' | 'web';
  updatedAt?: unknown;
}
