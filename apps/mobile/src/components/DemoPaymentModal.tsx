import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  CALIFNCO_COLORS,
  CALIFNCO_RADII,
  formatINR,
  type Address,
  type OrderItemSnapshot,
} from '@califnco/shared';
import { Button } from './ui/Button';

interface DemoPaymentModalProps {
  visible: boolean;
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  items: OrderItemSnapshot[];
  address?: Address;
  submitting: boolean;
  errorMessage?: string | null;
  onSimulateSuccess: () => void;
  onCancel: () => void;
}

const DEMO_METHODS = [
  { id: 'upi', label: 'UPI (Illustrative Demo)', sub: 'Simulated instant confirmation' },
  { id: 'card', label: 'Credit / Debit Card (Illustrative Demo)', sub: 'No card details collected' },
  { id: 'netbanking', label: 'Net Banking (Illustrative Demo)', sub: 'Simulated bank approval' },
] as const;

export function DemoPaymentModal({
  visible,
  subtotal,
  deliveryFee,
  totalAmount,
  items,
  address,
  submitting,
  errorMessage,
  onSimulateSuccess,
  onCancel,
}: DemoPaymentModalProps) {
  const [selectedMethod, setSelectedMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.brand}>Califnco Pure Water</Text>
            <Text style={styles.modeTag}>DEMO PAYMENT MODE</Text>
          </View>
          <Pressable onPress={onCancel} disabled={submitting}>
            <Text style={styles.cancelLink}>Cancel</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.noticeBox}>
            <Text style={styles.noticeTitle}>DEMO PAYMENT — NO REAL MONEY WILL BE CHARGED</Text>
            <Text style={styles.noticeSub}>
              This is an internal Califnco demonstration flow. No bank, card, or Razorpay transaction is performed.
            </Text>
          </View>

          <View style={styles.amountCard}>
            <Text style={styles.amountLabel}>Server-Calculated Payable Amount</Text>
            <Text style={styles.amountValue}>{formatINR(totalAmount)}</Text>
            <Text style={styles.amountMeta}>
              Subtotal {formatINR(subtotal)} + Delivery {deliveryFee === 0 ? 'FREE' : formatINR(deliveryFee)}
            </Text>
          </View>

          <Text style={styles.sectionTitle}>Order Summary ({items.length} item{items.length === 1 ? '' : 's'})</Text>
          <View style={styles.card}>
            {items.map((item) => (
              <View key={item.productId} style={styles.rowBetween}>
                <Text style={styles.itemName} numberOfLines={1}>
                  {item.quantity} × {item.name}
                </Text>
                <Text style={styles.itemPrice}>{formatINR(item.lineTotal)}</Text>
              </View>
            ))}
          </View>

          {address ? (
            <>
              <Text style={styles.sectionTitle}>Delivery Address</Text>
              <View style={styles.card}>
                <Text style={styles.addrTitle}>
                  {address.label} • {address.recipientName}
                </Text>
                <Text style={styles.addrText}>
                  {address.line1}, {address.city}, {address.state} - {address.pincode}
                </Text>
                <Text style={styles.addrText}>Phone: {address.phone}</Text>
              </View>
            </>
          ) : null}

          <Text style={styles.sectionTitle}>Select Simulated Method</Text>
          {DEMO_METHODS.map((m) => {
            const active = selectedMethod === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => setSelectedMethod(m.id)}
                style={[styles.methodCard, active && styles.methodActive]}
              >
                <Text style={styles.methodLabel}>{m.label}</Text>
                <Text style={styles.methodSub}>{m.sub}</Text>
              </Pressable>
            );
          })}

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <Button
            title={submitting ? 'Confirming Demo Order...' : 'Simulate Successful Payment'}
            variant="secondary"
            onPress={onSimulateSuccess}
            loading={submitting}
            disabled={submitting}
            style={{ marginTop: 12 }}
          />

          <Button
            title="Cancel Payment"
            variant="outline"
            onPress={onCancel}
            disabled={submitting}
            style={{ marginTop: 10 }}
          />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  topBar: {
    backgroundColor: CALIFNCO_COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  modeTag: { color: '#5EEAD4', fontSize: 11, fontWeight: '800', letterSpacing: 1, marginTop: 2 },
  cancelLink: { color: '#FCA5A5', fontSize: 14, fontWeight: '700' },
  container: { padding: 16, paddingBottom: 40 },
  noticeBox: {
    backgroundColor: CALIFNCO_COLORS.warningBg,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.warning,
    borderRadius: CALIFNCO_RADII.md,
    padding: 12,
    marginBottom: 14,
  },
  noticeTitle: { color: CALIFNCO_COLORS.warning, fontSize: 12, fontWeight: '800' },
  noticeSub: { color: CALIFNCO_COLORS.textPrimary, fontSize: 12, marginTop: 4, lineHeight: 17 },
  amountCard: {
    backgroundColor: CALIFNCO_COLORS.primary,
    borderRadius: CALIFNCO_RADII.lg,
    padding: 18,
    marginBottom: 18,
  },
  amountLabel: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  amountValue: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', marginTop: 4 },
  amountMeta: { color: '#99F6E4', fontSize: 12, marginTop: 4 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: CALIFNCO_COLORS.primary, marginBottom: 8, marginTop: 6 },
  card: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    padding: 14,
    marginBottom: 12,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6, gap: 10 },
  itemName: { flex: 1, fontSize: 13, color: CALIFNCO_COLORS.textPrimary },
  itemPrice: { fontSize: 13, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  addrTitle: { fontSize: 13, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  addrText: { fontSize: 12, color: CALIFNCO_COLORS.textSecondary, marginTop: 3 },
  methodCard: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1.5,
    borderColor: CALIFNCO_COLORS.border,
    padding: 14,
    marginBottom: 8,
  },
  methodActive: { borderColor: CALIFNCO_COLORS.secondary, backgroundColor: '#F0FDFA' },
  methodLabel: { fontSize: 14, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  methodSub: { fontSize: 12, color: CALIFNCO_COLORS.textSecondary, marginTop: 2 },
  errorBox: {
    backgroundColor: CALIFNCO_COLORS.errorBg,
    borderColor: CALIFNCO_COLORS.error,
    borderWidth: 1,
    borderRadius: CALIFNCO_RADII.md,
    padding: 12,
    marginTop: 8,
  },
  errorText: { color: CALIFNCO_COLORS.error, fontSize: 13, fontWeight: '600' },
});
