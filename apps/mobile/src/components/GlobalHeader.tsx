import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Droplets } from 'lucide-react-native';
import { CALIFNCO_COLORS } from '@califnco/shared';
import { useNotificationStore } from '../store/notificationStore';

interface GlobalHeaderProps {
  notificationsPath: string;
}

export function GlobalHeader({ notificationsPath }: GlobalHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const unreadCount = useNotificationStore((s) => s.unreadCount);

  const badgeText = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <View style={[styles.wrapper, { paddingTop: Math.max(insets.top, 10) }]}>
      <View style={styles.row}>
        <View style={styles.brandRow}>
          <View style={styles.logoCircle}>
            <Droplets color="#5EEAD4" size={18} />
          </View>
          <View>
            <Text style={styles.brandTitle}>Califnco</Text>
            <Text style={styles.brandSub}>Pure Water Technology</Text>
          </View>
        </View>

        <Pressable
          onPress={() => router.push(notificationsPath as never)}
          style={styles.bellBtn}
          accessibilityLabel="Open notifications"
        >
          <Bell color="#FFFFFF" size={22} />
          {unreadCount > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badgeText}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: CALIFNCO_COLORS.primary,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(13, 148, 136, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 20,
  },
  brandSub: {
    color: '#99F6E4',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  bellBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: CALIFNCO_COLORS.secondary,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: CALIFNCO_COLORS.primary,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
});
