import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CALIFNCO_COLORS, CALIFNCO_RADII, formatINR } from '@califnco/shared';
import { Button } from '../../components/ui/Button';

export function DemoPaymentFailedView({
  checkoutPath,
  cartPath,
}: {
  checkoutPath: string;
  cartPath: string;
}) {
  const router = useRouter();
  const params = useLocalSearchParams<{
    orderId?: string;
    orderNumber?: string;
    amount?: string;
    failureReason?: string;
    paymentMethod?: string;
  }>();

  const amountNum = Number(params.amount || 0);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconText}>✕</Text>
        </View>

        <Text style={styles.title}>Demo Payment Failed</Text>
        <Text style={styles.subtitle}>
          The simulated payment did not succeed. Your order remains unpaid and no stock was deducted.
        </Text>

        <View style={styles.noticePill}>
          <Text style={styles.noticePillText}>SIMULATED FAILURE • PAYMENT_STATUS: DEMO_FAILED</Text>
        </View>

        <View style={styles.card}>
          <DetailRow label="Order Reference" value={params.orderNumber || '—'} />
          <DetailRow label="Attempted Amount" value={formatINR(amountNum)} />
          <DetailRow label="Payment Method" value={params.paymentMethod || 'UPI'} />
          <DetailRow
            label="Failure Reason"
            value={params.failureReason || 'Simulated payment failure'}
            error
            last
          />
        </View>

        <Button
          title="Retry Payment"
          variant="primary"
          onPress={() =>
            router.replace({
              pathname: checkoutPath as never,
              params: params.orderId ? { retryOrderId: params.orderId } : undefined,
            })
          }
          style={{ marginTop: 18, width: '100%' }}
        />

        <Button
          title="Back to Cart"
          variant="outline"
          onPress={() => router.replace(cartPath as never)}
          style={{ marginTop: 10, width: '100%' }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({
  label,
  value,
  error,
  last,
}: {
  label: string;
  value: string;
  error?: boolean;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, error && styles.rowError]}>{value}</Text>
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
    backgroundColor: '#FEE2E2',
    borderWidth: 2,
    borderColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  iconText: { fontSize: 34, fontWeight: '800', color: '#DC2626' },
  title: { fontSize: 22, fontWeight: '800', color: '#991B1B', marginTop: 16, textAlign: 'center' },
  subtitle: {
    fontSize: 14,
    color: CALIFNCO_COLORS.textSecondary,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 20,
  },
  noticePill: {
    marginTop: 14,
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  noticePillText: { fontSize: 11, fontWeight: '800', color: '#991B1B', textAlign: 'center' },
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
  rowError: { color: '#DC2626' },
});
