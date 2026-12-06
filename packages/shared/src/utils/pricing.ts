import type { DealerStatus, OrderItemSnapshot, Product, UserRole } from '../types';

export const FREE_DELIVERY_THRESHOLD_CUSTOMER = 2000;
export const STANDARD_DELIVERY_FEE_CUSTOMER = 149;
export const FREE_DELIVERY_THRESHOLD_DEALER = 15000;
export const STANDARD_DELIVERY_FEE_DEALER = 499;

export function getEffectiveUnitPrice(
  product: Pick<Product, 'customerPrice' | 'dealerPrice'>,
  role: UserRole,
  dealerStatus: DealerStatus
): number {
  if (role === 'dealer' && dealerStatus === 'approved') {
    return product.dealerPrice;
  }
  return product.customerPrice;
}

export function canUserPurchase(role: UserRole, dealerStatus: DealerStatus): {
  allowed: boolean;
  reason?: string;
} {
  if (role === 'customer') {
    return { allowed: true };
  }
  if (role === 'dealer') {
    if (dealerStatus === 'approved') {
      return { allowed: true };
    }
    if (dealerStatus === 'pending') {
      return { allowed: false, reason: 'Your dealer application is pending admin approval.' };
    }
    return { allowed: false, reason: 'Your dealer application was rejected and cannot place wholesale orders.' };
  }
  return { allowed: false, reason: 'Admin accounts cannot place storefront orders.' };
}

export function validateCartItemForRole(
  product: Pick<Product, 'id' | 'name' | 'stockQuantity' | 'minDealerQty' | 'isActive'>,
  quantity: number,
  role: UserRole,
  dealerStatus: DealerStatus
): { valid: boolean; error?: string } {
  if (!product.isActive) {
    return { valid: false, error: `${product.name} is currently unavailable.` };
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { valid: false, error: `Quantity for ${product.name} must be at least 1.` };
  }
  if (quantity > product.stockQuantity) {
    return {
      valid: false,
      error: `Only ${product.stockQuantity} unit(s) of ${product.name} available in stock.`,
    };
  }
  if (role === 'dealer' && dealerStatus === 'approved' && quantity < product.minDealerQty) {
    return {
      valid: false,
      error: `Minimum wholesale order quantity for ${product.name} is ${product.minDealerQty}.`,
    };
  }
  return { valid: true };
}

export function calculateDeliveryFee(
  subtotal: number,
  role: Exclude<UserRole, 'admin'>
): number {
  if (subtotal <= 0) return 0;
  if (role === 'dealer') {
    return subtotal >= FREE_DELIVERY_THRESHOLD_DEALER ? 0 : STANDARD_DELIVERY_FEE_DEALER;
  }
  return subtotal >= FREE_DELIVERY_THRESHOLD_CUSTOMER ? 0 : STANDARD_DELIVERY_FEE_CUSTOMER;
}

export function calculateCartTotals(
  items: Array<{ product: Product; quantity: number }>,
  role: Exclude<UserRole, 'admin'>,
  dealerStatus: DealerStatus
): {
  snapshots: OrderItemSnapshot[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
} {
  const snapshots: OrderItemSnapshot[] = items.map(({ product, quantity }) => {
    const unitPrice = getEffectiveUnitPrice(product, role, dealerStatus);
    const lineTotal = Math.round(unitPrice * quantity * 100) / 100;
    return {
      productId: product.id,
      sku: product.sku,
      name: product.name,
      imageUrl: product.imageUrl,
      quantity,
      unitPrice,
      lineTotal,
    };
  });

  const subtotal = Math.round(snapshots.reduce((sum, item) => sum + item.lineTotal, 0) * 100) / 100;
  const deliveryFee = calculateDeliveryFee(subtotal, role);
  const totalAmount = Math.round((subtotal + deliveryFee) * 100) / 100;

  return { snapshots, subtotal, deliveryFee, totalAmount };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
