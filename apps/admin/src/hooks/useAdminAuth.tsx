import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../services/firebase';

interface AdminAuthContextValue {
  user: User | null;
  isAdmin: boolean;
  isDemoAdmin: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isDemoAdmin, setIsDemoAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setUser(null);
      setIsAdmin(false);
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        setUser(null);
        setIsAdmin(false);
        setLoading(false);
        return;
      }
      try {
        const tokenResult = await u.getIdTokenResult(true);
        const adminClaim = tokenResult.claims.role === 'admin';
        if (!adminClaim) {
          await signOut(auth);
          setUser(null);
          setIsAdmin(false);
          setIsDemoAdmin(false);
        } else {
          setUser(u);
          setIsAdmin(true);
          setIsDemoAdmin(tokenResult.claims.isDemoAdmin === true);
        }
      } catch {
        setUser(null);
        setIsAdmin(false);
      } finally {
        setLoading(false);
      }
    });
    return unsub;
  }, []);

  async function login(email: string, password: string) {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase Web SDK environment variables are not configured.');
    }
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const tokenResult = await cred.user.getIdTokenResult(true);
    if (tokenResult.claims.role !== 'admin') {
      await signOut(auth);
      throw new Error('Access denied: this account does not have administrator privileges.');
    }
  }

  async function logout() {
    await signOut(auth);
  }

  return (
    <AdminAuthContext.Provider value={{ user, isAdmin, isDemoAdmin, loading, login, logout }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
}
