import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import type {
  Category,
  DealerApplication,
  Order,
  Product,
  ServiceRequest,
  UserProfile,
} from '@califnco/shared';
import { db, isFirebaseConfigured } from '../services/firebase';

export function useRealtimeCollection<T>(
  collectionName: string,
  orderField?: string,
  direction: 'asc' | 'desc' = 'desc'
) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      setLoading(false);
      return;
    }
    const colRef = collection(db, collectionName);
    const q = orderField ? query(colRef, orderBy(orderField, direction)) : colRef;

    const unsub = onSnapshot(
      q,
      (snap) => {
        setData(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T));
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );

    return unsub;
  }, [collectionName, orderField, direction]);

  return { data, loading, error };
}

export function useAdminDashboardData() {
  const orders = useRealtimeCollection<Order>('orders', 'createdAt', 'desc');
  const dealers = useRealtimeCollection<DealerApplication>('dealers', 'createdAt', 'desc');
  const products = useRealtimeCollection<Product>('products');
  const categories = useRealtimeCollection<Category>('categories', 'displayOrder', 'asc');
  const services = useRealtimeCollection<ServiceRequest>('services', 'createdAt', 'desc');
  const users = useRealtimeCollection<UserProfile>('users');

  return { orders, dealers, products, categories, services, users };
}
