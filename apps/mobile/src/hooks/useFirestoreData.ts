import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import type {
  Address,
  AppNotification,
  Category,
  Order,
  Product,
  ServiceRequest,
} from '@califnco/shared';
import { db } from '../services/firebase';

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'categories'), orderBy('displayOrder', 'asc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setCategories(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Category));
        setError(null);
        setLoading(false);
      },
      (err) => {
        setError(err.message || 'Unable to load categories.');
        setLoading(false);
      }
    );
    return unsub;
  }, []);

  return { categories, loading, error };
}

export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'products'), where('isActive', '==', true));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Product));
        setError(null);
        setLoading(false);
      },
      (err) => {
        setError(err.message || 'Unable to load products.');
        setLoading(false);
      }
    );
    return unsub;
  }, []);

  return { products, loading, error };
}

export function useMyOrders(uid?: string) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setOrders([]);
      setLoading(false);
      return;
    }
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Order));
        setLoading(false);
      },
      () => setLoading(false)
    );
    return unsub;
  }, [uid]);

  return { orders, loading };
}

export function useMyAddresses(uid?: string) {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) {
      setAddresses([]);
      setError(null);
      setLoading(false);
      return;
    }
    const q = query(collection(db, 'addresses'), where('uid', '==', uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setAddresses(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Address));
        setError(null);
        setLoading(false);
      },
      (err) => {
        setError(err.message || 'Unable to load saved addresses.');
        setLoading(false);
      }
    );
    return unsub;
  }, [uid]);

  return { addresses, loading, error };
}

export function useMyServices(uid?: string) {
  const [services, setServices] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) {
      setServices([]);
      setError(null);
      setLoading(false);
      return;
    }
    const q = query(
      collection(db, 'services'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setServices(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ServiceRequest));
        setError(null);
        setLoading(false);
      },
      (err) => {
        setError(err.message || 'Unable to load service requests.');
        setLoading(false);
      }
    );
    return unsub;
  }, [uid]);

  return { services, loading, error };
}

export function useMyNotifications(uid?: string) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    if (!uid) {
      setNotifications([]);
      return;
    }
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setNotifications(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AppNotification));
    });
    return unsub;
  }, [uid]);

  return { notifications };
}
