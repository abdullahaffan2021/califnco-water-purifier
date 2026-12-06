import React, { useEffect } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { CALIFNCO_COLORS } from '@califnco/shared';
import { useAuthStore } from '../src/store/authStore';
import { useCartStore } from '../src/store/cartStore';
import { useNotificationStore } from '../src/store/notificationStore';
import { registerDevicePushToken } from '../src/services/notifications';
import { firebaseInitError } from '../src/services/firebase';

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: CALIFNCO_COLORS.background }}>
      <Text style={{ fontSize: 18, fontWeight: '800', color: CALIFNCO_COLORS.error, marginBottom: 8 }}>
        Something went wrong
      </Text>
      <Text style={{ fontSize: 13, color: CALIFNCO_COLORS.textSecondary, textAlign: 'center', marginBottom: 16 }}>
        {error?.message || 'An unexpected startup error occurred.'}
      </Text>
      <Pressable
        onPress={retry}
        style={{ backgroundColor: CALIFNCO_COLORS.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8 }}
      >
        <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Try Again</Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const { firebaseUser, profile, profileError, initialized, init, logout } = useAuthStore();
  const subscribeCart = useCartStore((s) => s.subscribe);
  const subscribeNotifications = useNotificationStore((s) => s.subscribe);

  useEffect(() => {
    const unsub = init();
    return unsub;
  }, [init]);

  useEffect(() => {
    if (!firebaseUser?.uid) return;
    const unsubCart = subscribeCart(firebaseUser.uid);
    const unsubNotifs = subscribeNotifications(firebaseUser.uid);
    registerDevicePushToken(firebaseUser.uid).catch(() => {});
    return () => {
      unsubCart();
      unsubNotifs();
    };
  }, [firebaseUser?.uid, subscribeCart, subscribeNotifications]);

  useEffect(() => {
    if (!initialized || firebaseInitError) return;

    const topSegment = segments[0];

    if (!firebaseUser) {
      if (topSegment !== '(auth)') {
        router.replace('/(auth)/login');
      }
      return;
    }

    if (!profile) return;

    if (profile.role === 'dealer') {
      if (profile.dealerStatus !== 'approved') {
        if (segments.join('/') !== '(dealer)/status') {
          router.replace('/(dealer)/status');
        }
      } else if (topSegment === '(auth)' || segments.join('/') === '(dealer)/status') {
        router.replace('/(dealer)/(tabs)/dashboard');
      }
    } else if (profile.role === 'customer') {
      if (topSegment === '(auth)' || topSegment === '(dealer)') {
        router.replace('/(customer)/(tabs)/home');
      }
    }
  }, [initialized, firebaseUser, profile, segments, router]);

  if (firebaseInitError) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: CALIFNCO_COLORS.background }}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: CALIFNCO_COLORS.error, marginBottom: 8 }}>
          Configuration Error
        </Text>
        <Text style={{ fontSize: 13, color: CALIFNCO_COLORS.textSecondary, textAlign: 'center' }}>
          {firebaseInitError}
        </Text>
      </View>
    );
  }

  if (!initialized) {
    if (firebaseUser && profileError && !profile) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: CALIFNCO_COLORS.background }}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: CALIFNCO_COLORS.error, marginBottom: 8 }}>
          Profile Access Blocked
        </Text>
        <Text style={{ fontSize: 13, color: CALIFNCO_COLORS.textSecondary, textAlign: 'center', marginBottom: 16 }}>
          {profileError}
        </Text>
        <Pressable
          onPress={logout}
          style={{ backgroundColor: CALIFNCO_COLORS.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8 }}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Sign Out</Text>
        </Pressable>
      </View>
    );
  }

  return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: CALIFNCO_COLORS.background }}>
        <ActivityIndicator size="large" color={CALIFNCO_COLORS.primary} />
      </View>
    );
  }

  if (firebaseUser && profileError && !profile) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: CALIFNCO_COLORS.background }}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: CALIFNCO_COLORS.error, marginBottom: 8 }}>
          Profile Access Blocked
        </Text>
        <Text style={{ fontSize: 13, color: CALIFNCO_COLORS.textSecondary, textAlign: 'center', marginBottom: 16 }}>
          {profileError}
        </Text>
        <Pressable
          onPress={logout}
          style={{ backgroundColor: CALIFNCO_COLORS.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8 }}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Sign Out</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(customer)" />
      <Stack.Screen name="(dealer)" />
    </Stack>
  );
}
