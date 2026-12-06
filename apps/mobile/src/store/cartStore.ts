import { create } from 'zustand';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import type { CartItem, Product, UserRole } from '@califnco/shared';
import { db } from '../services/firebase';

interface CartState {
  items: CartItem[];
  syncing: boolean;
  subscribe: (uid: string) => () => void;
  addItem: (uid: string, role: Exclude<UserRole, 'admin'>, product: Product, quantity: number) => Promise<void>;
  updateQuantity: (uid: string, role: Exclude<UserRole, 'admin'>, productId: string, quantity: number) => Promise<void>;
  removeItem: (uid: string, role: Exclude<UserRole, 'admin'>, productId: string) => Promise<void>;
  clearCart: (uid: string, role: Exclude<UserRole, 'admin'>) => Promise<void>;
}

async function persistCart(uid: string, role: Exclude<UserRole, 'admin'>, items: CartItem[]) {
  await setDoc(
    doc(db, 'carts', uid),
    {
      uid,
      role,
      items,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  syncing: false,

  subscribe: (uid: string) => {
    const unsub = onSnapshot(doc(db, 'carts', uid), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        set({ items: Array.isArray(data.items) ? (data.items as CartItem[]) : [] });
      } else {
        set({ items: [] });
      }
    });
    return unsub;
  },

  addItem: async (uid, role, product, quantity) => {
    const current = get().items;
    const existing = current.find((i) => i.productId === product.id);
    const nextQty = Math.min(product.stockQuantity, (existing?.quantity ?? 0) + quantity);
    const nextItems = existing
      ? current.map((i) => (i.productId === product.id ? { ...i, quantity: nextQty } : i))
      : [...current, { productId: product.id, quantity: nextQty, addedAt: Date.now() }];

    set({ items: nextItems });
    await persistCart(uid, role, nextItems);
  },

  updateQuantity: async (uid, role, productId, quantity) => {
    const nextItems =
      quantity <= 0
        ? get().items.filter((i) => i.productId !== productId)
        : get().items.map((i) => (i.productId === productId ? { ...i, quantity } : i));
    set({ items: nextItems });
    await persistCart(uid, role, nextItems);
  },

  removeItem: async (uid, role, productId) => {
    const nextItems = get().items.filter((i) => i.productId !== productId);
    set({ items: nextItems });
    await persistCart(uid, role, nextItems);
  },

  clearCart: async (uid, role) => {
    set({ items: [] });
    await persistCart(uid, role, []);
  },
}));
