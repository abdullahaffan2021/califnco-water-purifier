import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { doc, updateDoc } from 'firebase/firestore';
import { CALIFNCO_COLORS, CALIFNCO_RADII } from '@califnco/shared';
import { useAuthStore } from '../../store/authStore';
import { useMyAddresses, useMyNotifications } from '../../hooks/useFirestoreData';
import { db } from '../../services/firebase';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function ProfileView({ addressPickerPath }: { addressPickerPath: string }) {
  const router = useRouter();
  const { profile, dealerApplication, logout } = useAuthStore();
  const { addresses } = useMyAddresses(profile?.uid);
  const { notifications } = useMyNotifications(profile?.uid);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Account Profile</Text>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.name}>{profile?.name}</Text>
            <StatusBadge label={profile?.role || 'customer'} tone="info" />
          </View>
          <Text style={styles.info}>{profile?.email}</Text>
          <Text style={styles.info}>Phone: {profile?.phone}</Text>
          {dealerApplication ? (
            <View style={styles.dealerBox}>
              <Text style={styles.dealerTitle}>{dealerApplication.businessName}</Text>
              <Text style={styles.info}>GSTIN: {dealerApplication.gstNumber}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Saved Addresses ({addresses.length})</Text>
          <Pressable onPress={() => router.push(addressPickerPath as never)}>
            <Text style={styles.link}>+ Add Address</Text>
          </Pressable>
        </View>

        {addresses.map((addr) => (
          <View key={addr.id} style={styles.addrCard}>
            <Text style={styles.addrLabel}>{addr.label}</Text>
            <Text style={styles.info}>
              {addr.line1}, {addr.city}, {addr.state} - {addr.pincode}
            </Text>
          </View>
        ))}

        <Text style={[styles.sectionTitle, { marginTop: 18, marginBottom: 10 }]}>
          Notifications ({notifications.filter((n) => !n.isRead).length} unread)
        </Text>
        {notifications.slice(0, 8).map((n) => (
          <Pressable
            key={n.id}
            style={[styles.notifCard, !n.isRead && styles.notifUnread]}
            onPress={() => updateDoc(doc(db, 'notifications', n.id), { isRead: true }).catch(() => {})}
          >
            <Text style={styles.notifTitle}>{n.title}</Text>
            <Text style={styles.info}>{n.body}</Text>
          </Pressable>
        ))}

        <Button title="Sign Out" variant="danger" onPress={logout} style={{ marginTop: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  container: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '800', color: CALIFNCO_COLORS.primary, marginBottom: 14 },
  card: {
    backgroundColor: CALIFNCO_COLORS.surface,
    padding: 16,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    marginBottom: 18,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  name: { fontSize: 18, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  info: { fontSize: 13, color: CALIFNCO_COLORS.textSecondary, marginTop: 3 },
  dealerBox: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: CALIFNCO_COLORS.surfaceMuted },
  dealerTitle: { fontSize: 14, fontWeight: '700', color: CALIFNCO_COLORS.secondary },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  link: { fontSize: 13, fontWeight: '700', color: CALIFNCO_COLORS.secondary },
  addrCard: {
    backgroundColor: CALIFNCO_COLORS.surface,
    padding: 12,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    marginBottom: 8,
  },
  addrLabel: { fontSize: 13, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  notifCard: {
    backgroundColor: CALIFNCO_COLORS.surface,
    padding: 12,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    marginBottom: 8,
  },
  notifUnread: { borderColor: CALIFNCO_COLORS.accent, backgroundColor: '#F0F9FF' },
  notifTitle: { fontSize: 13, fontWeight: '700', color: CALIFNCO_COLORS.primary },
});
