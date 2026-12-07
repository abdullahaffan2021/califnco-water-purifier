import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CALIFNCO_COLORS, CALIFNCO_RADII, formatINR } from '@califnco/shared';
import { Button } from '../../components/ui/Button';

export function DemoPaymentSuccessView({
  homePath,
  ordersPath,
}: {
  homePath: string;
  ordersPath: string;
}) {
  const router = useRouter();
  const params = useLocalSearchParams<{
    orderNumber?: string;
    amount?: string;
    transactionReference?: string;
    paymentMethod?: string;
    addressText?: string;
  }>();

  const amountNum = Number(params.amount || 0);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconText}>✓</Text>
        </View>

        <Text style={styles.title}>Demo Payment Successful</Text>
        <Text style={styles.subtitle}>
          Your simulated order is confirmed. No real money was collected.
        </Text>

        <View style={styles.noticePill}>
          <Text style={styles.noticePillText}>SIMULATED DEMO TRANSACTION • PAYMENT_STATUS: DEMO_SUCCESS</Text>
        </View>

        <View style={styles.card}>
          <DetailRow label="Order Reference" value={params.orderNumber || '—'} highlight />
          <DetailRow label="Amount Paid (Simulated)" value={formatINR(amountNum)} highlight />
          <DetailRow label="Demo Transaction Ref" value={params.transactionReference || '—'} />
          <DetailRow label="Payment Mode" value="DEMO" />
          <DetailRow label="Payment Method" value={params.paymentMethod || 'UPI'} />
          <DetailRow label="Delivery Address" value={params.addressText || 'Saved delivery address'} last />
        </View>

        <Button
          title="View My Orders"
          variant="primary"
          onPress={() => router.replace(ordersPath as never)}
          style={{ marginTop: 18, width: '100%' }}
        />

        <Button
          title="Continue Shopping"
          variant="outline"
          onPress={() => router.replace(homePath as never)}
          style={{ marginTop: 10, width: '100%' }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({
  label,
  value,
  highlight,
  last,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, highlight && styles.rowHighlight]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  container: { padding: 20, alignItems: 'center', paddingBottom: 40 },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#DCFCE7',
    borderWidth: 2,
    borderColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  iconText: { fontSize: 36, fontWeight: '800', color: '#16A34A' },
  title: { fontSize: 22, fontWeight: '800', color: CALIFNCO_COLORS.primary, marginTop: 16, textAlign: 'center' },
  subtitle: {
    fontSize: 14,
    color: CALIFNCO_COLORS.textSecondary,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 20,
  },
  noticePill: {
    marginTop: 14,
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  noticePillText: { fontSize: 11, fontWeight: '800', color: '#92400E', textAlign: 'center' },
  card: {
    width: '100%',
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.lg,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    padding: 16,
    marginTop: 20,
  },
  row: { paddingVertical: 10 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  rowLabel: { fontSize: 12, color: CALIFNCO_COLORS.textSecondary, fontWeight: '600' },
  rowValue: { fontSize: 14, color: CALIFNCO_COLORS.textPrimary, fontWeight: '700', marginTop: 3 },
  rowHighlight: { color: '#0F766E', fontSize: 16 },
});
