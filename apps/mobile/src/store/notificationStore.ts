import { create } from 'zustand';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { AppNotification } from '@califnco/shared';
import { db } from '../services/firebase';

interface NotificationState {
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  subscribe: (uid: string) => () => void;
  reset: () => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: (uid: string) => Promise<void>;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  loading: false,
  error: null,

  subscribe: (uid: string) => {
    set({ loading: true, error: null });
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AppNotification);
        const unreadCount = list.filter((n) => !n.isRead).length;
        set({ notifications: list, unreadCount, loading: false, error: null });
      },
      (err) => {
        set({ loading: false, error: err.message || 'Unable to load notifications.' });
      }
    );
    return () => {
      unsub();
      set({ notifications: [], unreadCount: 0, loading: false, error: null });
    };
  },

  reset: () => set({ notifications: [], unreadCount: 0, loading: false, error: null }),

  markAsRead: async (id: string) => {
    await updateDoc(doc(db, 'notifications', id), { isRead: true });
  },

  markAllAsRead: async (uid: string) => {
    const unread = get().notifications.filter((n) => !n.isRead && n.userId === uid);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    unread.forEach((n) => {
      batch.update(doc(db, 'notifications', n.id), { isRead: true });
    });
    await batch.commit();
  },
}));
