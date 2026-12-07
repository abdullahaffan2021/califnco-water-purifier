import { create } from 'zustand';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import type { DealerApplication, UserProfile } from '@califnco/shared';
import { auth, db, firebaseInitError } from '../services/firebase';
import { useAddressStore } from './addressStore';

function mapAuthError(err: unknown, fallback: string): string {
  const code = (err as { code?: string })?.code;
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    default:
      return err instanceof Error ? err.message : fallback;
  }
}

interface AuthState {
  firebaseUser: User | null;
  profile: UserProfile | null;
  dealerApplication: DealerApplication | null;
  profileError: string | null;
  loading: boolean;
  initialized: boolean;
  init: () => () => void;
  login: (email: string, password: string) => Promise<void>;
  registerCustomer: (data: { name: string; email: string; phone: string; password: string }) => Promise<void>;
  registerDealer: (data: {
    name: string;
    email: string;
    phone: string;
    password: string;
    businessName: string;
    gstNumber: string;
    licenseNumber?: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
  }) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  firebaseUser: null,
  profile: null,
  dealerApplication: null,
  profileError: null,
  loading: false,
  initialized: false,

  init: () => {
    if (firebaseInitError || !auth || !db) {
      set({
        firebaseUser: null,
        profile: null,
        dealerApplication: null,
        profileError: firebaseInitError || 'Firebase is not configured.',
        initialized: true,
      });
      return () => {};
    }

    let unsubProfile: (() => void) | null = null;
    let unsubDealer: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (unsubDealer) {
        unsubDealer();
        unsubDealer = null;
      }

      if (!user) {
        useAddressStore.getState().clearAddressSelection();
        set({
          firebaseUser: null,
          profile: null,
          dealerApplication: null,
          profileError: null,
          initialized: true,
        });
        return;
      }

      const prevOpt = useAddressStore.getState().optimisticAddress;
      if (prevOpt && prevOpt.uid !== user.uid) {
        useAddressStore.getState().clearAddressSelection();
      }

      set({ firebaseUser: user, profileError: null });

      unsubProfile = onSnapshot(
        doc(db, 'users', user.uid),
        async (snap) => {
          if (!snap.exists()) {
            // Recover customer profile if Auth user exists without a Firestore profile doc
            try {
              const fallbackProfile: UserProfile = {
                uid: user.uid,
                name: user.displayName || (user.email ? user.email.split('@')[0] : 'Customer'),
                email: (user.email || '').toLowerCase(),
                phone: user.phoneNumber || '',
                role: 'customer',
                dealerStatus: 'none',
              };
              await setDoc(doc(db, 'users', user.uid), {
                ...fallbackProfile,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              set({ profile: fallbackProfile, profileError: null, initialized: true });
            } catch (err) {
              set({
                profile: null,
                profileError: err instanceof Error ? err.message : 'Unable to initialize user profile.',
                initialized: true,
              });
            }
            return;
          }

          const profile = snap.data() as UserProfile;
          set({ profile, profileError: null, initialized: true });

          if (profile.role === 'dealer' && !unsubDealer) {
            unsubDealer = onSnapshot(doc(db, 'dealers', user.uid), (dSnap) => {
              set({ dealerApplication: dSnap.exists() ? (dSnap.data() as DealerApplication) : null });
            });
          }
        },
        (err) => {
          set({
            profileError: err.message || 'Unable to load user profile.',
            initialized: true,
          });
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
      if (unsubDealer) unsubDealer();
    };
  },

  login: async (email, password) => {
    if (firebaseInitError || !auth) {
      throw new Error(firebaseInitError || 'Firebase authentication is not configured.');
    }
    set({ loading: true });
    try {
      await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    } catch (err) {
      throw new Error(mapAuthError(err, 'Login failed'));
    } finally {
      set({ loading: false });
    }
  },

  registerCustomer: async ({ name, email, phone, password }) => {
    if (firebaseInitError || !auth || !db) {
      throw new Error(firebaseInitError || 'Firebase authentication is not configured.');
    }
    set({ loading: true });
    const normalizedEmail = email.trim().toLowerCase();
    try {
      const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
      try {
        await setDoc(doc(db, 'users', cred.user.uid), {
          uid: cred.user.uid,
          name: name.trim(),
          email: normalizedEmail,
          phone: phone.trim(),
          role: 'customer',
          dealerStatus: 'none',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (profileErr) {
        const msg =
          profileErr instanceof Error
            ? `Account created, but profile initialization failed: ${profileErr.message}`
            : 'Account created, but profile initialization failed.';
        set({ profileError: msg });
        throw new Error(msg);
      }
    } catch (err) {
      throw new Error(mapAuthError(err, 'Registration failed'));
    } finally {
      set({ loading: false });
    }
  },

  registerDealer: async (data) => {
    if (firebaseInitError || !auth || !db) {
      throw new Error(firebaseInitError || 'Firebase authentication is not configured.');
    }
    set({ loading: true });
    const normalizedEmail = data.email.trim().toLowerCase();
    try {
      const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, data.password);
      const uid = cred.user.uid;

      await setDoc(doc(db, 'users', uid), {
        uid,
        name: data.name.trim(),
        email: normalizedEmail,
        phone: data.phone.trim(),
        role: 'dealer',
        dealerStatus: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'dealers', uid), {
        uid,
        businessName: data.businessName.trim(),
        gstNumber: data.gstNumber.trim().toUpperCase(),
        licenseNumber: data.licenseNumber?.trim() || '',
        contactName: data.name.trim(),
        email: normalizedEmail,
        phone: data.phone.trim(),
        address: data.address.trim(),
        city: data.city.trim(),
        state: data.state.trim(),
        pincode: data.pincode.trim(),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      throw new Error(mapAuthError(err, 'Dealer registration failed'));
    } finally {
      set({ loading: false });
    }
  },

  resetPassword: async (email) => {
    if (firebaseInitError || !auth) {
      throw new Error(firebaseInitError || 'Firebase authentication is not configured.');
    }
    try {
      await sendPasswordResetEmail(auth, email.trim().toLowerCase());
    } catch (err) {
      throw new Error(mapAuthError(err, 'Unable to send reset email'));
    }
  },

  logout: async () => {
    if (auth) {
      await signOut(auth);
    }
    useAddressStore.getState().clearAddressSelection();
    set({ firebaseUser: null, profile: null, dealerApplication: null, profileError: null });
  },
}));
