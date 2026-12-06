import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CALIFNCO_COLORS, CALIFNCO_RADII, formatINR } from '@califnco/shared';
import { useAuthStore } from '../../../src/store/authStore';
import { useMyOrders, useProducts } from '../../../src/hooks/useFirestoreData';
import { StatusBadge } from '../../../src/components/ui/StatusBadge';

export default function DealerDashboardScreen() {
  const router = useRouter();
  const { profile, dealerApplication } = useAuthStore();
  const { orders } = useMyOrders(profile?.uid);
  const { products } = useProducts();

  const totalSpend = orders
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerCard}>
          <StatusBadge label="Approved B2B Partner" tone="success" />
          <Text style={styles.bizName}>{dealerApplication?.businessName || profile?.name}</Text>
          <Text style={styles.gst}>GSTIN: {dealerApplication?.gstNumber}</Text>
          <Text style={styles.sub}>
            Free wholesale freight on bulk orders above ₹15,000.
          </Text>
        </View>

        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{orders.length}</Text>
            <Text style={styles.kpiLabel}>Bulk Orders</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{formatINR(totalSpend)}</Text>
            <Text style={styles.kpiLabel}>Total Spend</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{products.length}</Text>
            <Text style={styles.kpiLabel}>Wholesale SKUs</Text>
          </View>
        </View>

        <Pressable
          style={styles.ctaCard}
          onPress={() => router.push('/(dealer)/(tabs)/catalog')}
        >
          <Text style={styles.ctaTitle}>Browse Wholesale Catalog →</Text>
          <Text style={styles.ctaSub}>
            View exclusive dealer pricing and minimum order quantities across all 6 categories.
          </Text>
        </Pressable>

        <Pressable
          style={styles.ctaCard}
          onPress={() => router.push('/(dealer)/(tabs)/orders')}
        >
          <Text style={styles.ctaTitle}>Track Wholesale Orders →</Text>
          <Text style={styles.ctaSub}>Real-time order dispatch & payment verification status.</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  container: { padding: 16 },
  headerCard: {
    backgroundColor: CALIFNCO_COLORS.primary,
    borderRadius: CALIFNCO_RADII.lg,
    padding: 20,
    marginBottom: 16,
  },
  bizName: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginTop: 10 },
  gst: { color: '#99F6E4', fontSize: 12, fontWeight: '700', marginTop: 4 },
  sub: { color: '#CBD5E1', fontSize: 13, marginTop: 8 },
  kpiGrid: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  kpiCard: {
    flex: 1,
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    padding: 12,
  },
  kpiVal: { fontSize: 16, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  kpiLabel: { fontSize: 11, color: CALIFNCO_COLORS.textSecondary, marginTop: 4 },
  ctaCard: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    padding: 16,
    marginBottom: 12,
  },
  ctaTitle: { fontSize: 15, fontWeight: '800', color: CALIFNCO_COLORS.secondary },
  ctaSub: { fontSize: 13, color: CALIFNCO_COLORS.textSecondary, marginTop: 4 },
});
