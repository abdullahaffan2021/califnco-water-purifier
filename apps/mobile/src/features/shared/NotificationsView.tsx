import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CALIFNCO_COLORS, CALIFNCO_RADII } from '@califnco/shared';
import { useAuthStore } from '../../store/authStore';
import { useNotificationStore } from '../../store/notificationStore';
import { StatusBadge } from '../../components/ui/StatusBadge';

function formatTimestamp(ts: unknown): string {
  if (!ts) return '';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleString();
  }
  return '';
}

export function NotificationsView() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const { notifications, unreadCount, loading, error, markAsRead, markAllAsRead } =
    useNotificationStore();
  const [markingAll, setMarkingAll] = useState(false);

  async function handleMarkAll() {
    if (!profile?.uid || markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await markAllAsRead(profile.uid);
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Notifications</Text>
          {unreadCount > 0 ? (
            <Pressable onPress={handleMarkAll} disabled={markingAll} style={styles.markAllBtn}>
              <Text style={styles.markAllText}>
                {markingAll ? 'Updating...' : `Mark All Read (${unreadCount})`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={CALIFNCO_COLORS.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>You are all caught up</Text>
          <Text style={styles.emptySub}>Order, dealer, and service updates will appear here.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {notifications.map((n) => (
            <Pressable
              key={n.id}
              onPress={() => {
                if (!n.isRead) markAsRead(n.id).catch(() => {});
              }}
              style={[styles.card, !n.isRead && styles.cardUnread]}
            >
              <View style={styles.rowBetween}>
                <StatusBadge label={n.type} tone={n.isRead ? 'neutral' : 'info'} />
                <Text style={styles.readState}>{n.isRead ? 'Read' : 'Unread'}</Text>
              </View>
              <Text style={styles.notifTitle}>{n.title}</Text>
              <Text style={styles.notifBody}>{n.body}</Text>
              <View style={styles.metaRow}>
                {n.referenceId ? <Text style={styles.ref}>Ref: {n.referenceId}</Text> : <View />}
                <Text style={styles.date}>{formatTimestamp(n.createdAt)}</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  header: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: CALIFNCO_COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: CALIFNCO_COLORS.border,
  },
  backBtn: { marginBottom: 6 },
  backText: { fontSize: 14, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 22, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  markAllBtn: {
    backgroundColor: CALIFNCO_COLORS.secondaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: CALIFNCO_RADII.sm,
  },
  markAllText: { color: CALIFNCO_COLORS.secondary, fontSize: 12, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  emptySub: { fontSize: 13, color: CALIFNCO_COLORS.textSecondary, marginTop: 4, textAlign: 'center' },
  errorText: { color: CALIFNCO_COLORS.error, fontSize: 13, textAlign: 'center' },
  list: { padding: 16, paddingBottom: 32 },
  card: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    padding: 14,
    marginBottom: 10,
  },
  cardUnread: { borderColor: CALIFNCO_COLORS.secondary, backgroundColor: '#F0FDFA' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  readState: { fontSize: 11, fontWeight: '700', color: CALIFNCO_COLORS.textSecondary },
  notifTitle: { fontSize: 15, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  notifBody: { fontSize: 13, color: CALIFNCO_COLORS.textPrimary, marginTop: 4, lineHeight: 19 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, gap: 8 },
  ref: { fontSize: 11, color: CALIFNCO_COLORS.accent, fontWeight: '600' },
  date: { fontSize: 11, color: CALIFNCO_COLORS.textSecondary },
});
