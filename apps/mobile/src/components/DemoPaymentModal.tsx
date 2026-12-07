import React, { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  CALIFNCO_COLORS,
  CALIFNCO_RADII,
  formatINR,
  type Address,
  type DemoPaymentMethod,
  type OrderItemSnapshot,
} from '@califnco/shared';
import { Button } from './ui/Button';

interface DemoPaymentModalProps {
  visible: boolean;
  orderNumber: string;
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  items: OrderItemSnapshot[];
  address?: Pick<Address, 'label' | 'recipientName' | 'line1' | 'city' | 'state' | 'pincode' | 'phone'>;
  submitting: boolean;
  errorMessage?: string | null;
  onSimulateSuccess: (method: DemoPaymentMethod) => void;
  onSimulateFailure: (method: DemoPaymentMethod, reason: string) => void;
  onCancel: () => void;
}

const DEMO_METHODS: Array<{ id: DemoPaymentMethod; label: string; sub: string; badge: string }> = [
  { id: 'UPI', label: 'UPI (GPay / PhonePe / BHIM)', sub: 'Simulated instant UPI approval', badge: 'INSTANT' },
  { id: 'CARD', label: 'Credit / Debit Card', sub: 'Simulated Visa / Mastercard / RuPay', badge: 'DEMO' },
  { id: 'NETBANKING', label: 'Net Banking', sub: 'Simulated bank portal authorization', badge: 'DEMO' },
  { id: 'WALLET', label: 'Wallets', sub: 'Simulated digital wallet debit', badge: 'DEMO' },
];

export function DemoPaymentModal({
  visible,
  orderNumber,
  subtotal,
  deliveryFee,
  totalAmount,
  items,
  address,
  submitting,
  errorMessage,
  onSimulateSuccess,
  onSimulateFailure,
  onCancel,
}: DemoPaymentModalProps) {
  const [selectedMethod, setSelectedMethod] = useState<DemoPaymentMethod>('UPI');
  const [simulatingAction, setSimulatingAction] = useState<'success' | 'fail' | null>(null);

  const isBusy = submitting || simulatingAction !== null;

  function triggerSimulation(type: 'success' | 'fail') {
    if (isBusy) return;
    setSimulatingAction(type);
    setTimeout(() => {
      setSimulatingAction(null);
      if (type === 'success') {
        onSimulateSuccess(selectedMethod);
      } else {
        onSimulateFailure(selectedMethod, 'Simulated payment failure');
      }
    }, 650);
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.brand}>Califnco Pure Water</Text>
            <Text style={styles.modeTag}>RAZORPAY-STYLE DEMO CHECKOUT • {orderNumber}</Text>
          </View>
          <Pressable onPress={onCancel} disabled={isBusy}>
            <Text style={styles.cancelLink}>Close</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.noticeBox}>
            <Text style={styles.noticeTitle}>DEMO PAYMENT SIMULATOR — NO REAL MONEY CHARGED</Text>
            <Text style={styles.noticeSub}>
              Simulates Razorpay Checkout for evaluation. No bank, card, or real payment gateway transaction occurs.
            </Text>
          </View>

          <View style={styles.amountCard}>
            <Text style={styles.amountLabel}>Authoritative Payable Amount</Text>
            <Text style={styles.amountValue}>{formatINR(totalAmount)}</Text>
            <Text style={styles.amountMeta}>
              Subtotal {formatINR(subtotal)} + Delivery {deliveryFee === 0 ? 'FREE' : formatINR(deliveryFee)} • INR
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

          <Text style={styles.sectionTitle}>Select Payment Method</Text>
          {DEMO_METHODS.map((m) => {
            const active = selectedMethod === m.id;
            return (
              <Pressable
                key={m.id}
                disabled={isBusy}
                onPress={() => setSelectedMethod(m.id)}
                style={[styles.methodCard, active && styles.methodActive]}
              >
                <View style={styles.methodRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.methodLabel}>{m.label}</Text>
                    <Text style={styles.methodSub}>{m.sub}</Text>
                  </View>
                  <View style={[styles.badge, active && styles.badgeActive]}>
                    <Text style={[styles.badgeText, active && styles.badgeTextActive]}>{m.badge}</Text>
                  </View>
                </View>
              </Pressable>
            );
          })}

          {isBusy ? (
            <View style={styles.processingBox}>
              <ActivityIndicator color={CALIFNCO_COLORS.primary} />
              <Text style={styles.processingText}>
                {simulatingAction === 'fail'
                  ? `Simulating ${selectedMethod} payment decline...`
                  : `Processing ${selectedMethod} demo authorization with server...`}
              </Text>
            </View>
          ) : null}

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <Button
            title={`Simulate Success — Pay ${formatINR(totalAmount)}`}
            variant="secondary"
            onPress={() => triggerSimulation('success')}
            loading={submitting || simulatingAction === 'success'}
            disabled={isBusy}
            style={{ marginTop: 14 }}
          />

          <Button
            title="Simulate Payment Failure"
            variant="outline"
            onPress={() => triggerSimulation('fail')}
            loading={simulatingAction === 'fail'}
            disabled={isBusy}
            style={{ marginTop: 10, borderColor: CALIFNCO_COLORS.error }}
          />

          <Button
            title="Cancel & Return to Checkout"
            variant="outline"
            onPress={onCancel}
            disabled={isBusy}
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
  modeTag: { color: '#5EEAD4', fontSize: 11, fontWeight: '800', letterSpacing: 0.7, marginTop: 2 },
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
  methodRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  methodLabel: { fontSize: 14, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  methodSub: { fontSize: 12, color: CALIFNCO_COLORS.textSecondary, marginTop: 2 },
  badge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeActive: { backgroundColor: '#CCFBF1' },
  badgeText: { fontSize: 10, fontWeight: '800', color: '#475569' },
  badgeTextActive: { color: '#0F766E' },
  processingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EFF6FF',
    borderRadius: CALIFNCO_RADII.md,
    padding: 12,
    marginTop: 10,
  },
  processingText: { flex: 1, color: CALIFNCO_COLORS.primary, fontSize: 13, fontWeight: '600' },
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
