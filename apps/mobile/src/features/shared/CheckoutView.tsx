import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  CALIFNCO_COLORS,
  CALIFNCO_RADII,
  calculateCartTotals,
  formatINR,
  type DemoPaymentMethod,
  type Order,
  type Product,
} from '@califnco/shared';
import { db } from '../../services/firebase';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { useAddressStore } from '../../store/addressStore';
import { useMyAddresses, useProducts } from '../../hooks/useFirestoreData';
import { apiRequest } from '../../services/api';
import { loadRazorpayCheckoutScript } from '../../services/razorpayWeb';
import { Button } from '../../components/ui/Button';
import { RazorpayCheckoutModal } from '../../components/RazorpayCheckoutModal';
import { DemoPaymentModal } from '../../components/DemoPaymentModal';

type PaymentPhase =
  | 'idle'
  | 'preparing'
  | 'opening'
  | 'in_progress'
  | 'verifying'
  | 'verified'
  | 'confirmed'
  | 'failed'
  | 'cancelled'
  | 'network_error'
  | 'verification_failed';

const PHASE_MESSAGES: Partial<Record<PaymentPhase, string>> = {
  preparing: 'Preparing payment session...',
  opening: 'Opening Razorpay Checkout...',
  in_progress: 'Payment in progress...',
  verifying: 'Payment successful — verifying signature...',
  verified: 'Payment verified! Finalizing order...',
  cancelled: 'Payment was cancelled. Your cart and address are preserved.',
};

export function CheckoutView({ addressPickerPath, ordersPath }: { addressPickerPath: string; ordersPath: string }) {
  const router = useRouter();
  const { retryOrderId } = useLocalSearchParams<{ retryOrderId?: string }>();
  const isDealer = ordersPath.includes('(dealer)');
  const demoSuccessPath = isDealer ? '/(dealer)/demo-success' : '/(customer)/demo-success';
  const demoFailedPath = isDealer ? '/(dealer)/demo-failed' : '/(customer)/demo-failed';
  const { profile } = useAuthStore();
  const cartItems = useCartStore((s) => s.items);
  const { products } = useProducts();
  const { addresses: firestoreAddresses, loading: addressesLoading, error: addressesError } = useMyAddresses(profile?.uid);
  const { selectedAddressId, optimisticAddress, setSelectedAddressId, setOptimisticAddress } = useAddressStore();

  const addresses = useMemo(() => {
    if (!optimisticAddress || (profile?.uid && optimisticAddress.uid !== profile.uid)) {
      return firestoreAddresses;
    }
    const exists = firestoreAddresses.some((a) => a.id === optimisticAddress.id);
    return exists ? firestoreAddresses : [optimisticAddress, ...firestoreAddresses];
  }, [firestoreAddresses, optimisticAddress, profile?.uid]);

  const [paymentPhase, setPaymentPhase] = useState<PaymentPhase>('idle');
  const [statusBanner, setStatusBanner] = useState<{ type: 'error' | 'success' | 'info'; text: string } | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [pendingVerificationPayload, setPendingVerificationPayload] = useState<{
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  } | null>(null);

  const [razorpaySession, setRazorpaySession] = useState<{
    razorpayOrderId: string;
    amountPaise: number;
    keyId: string;
  } | null>(null);

  const [demoSession, setDemoSession] = useState<{
    orderId: string;
    orderNumber: string;
    subtotal: number;
    deliveryFee: number;
    totalAmount: number;
    items: Order['items'];
    shippingAddress?: Order['shippingAddress'];
    idempotencyKey: string;
  } | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [activePaymentMode, setActivePaymentMode] = useState<'demo' | 'razorpay'>(
    process.env.EXPO_PUBLIC_PAYMENT_MODE === 'demo' ? 'demo' : 'razorpay'
  );

  const activeAddressId =
    (selectedAddressId && addresses.some((a) => a.id === selectedAddressId) ? selectedAddressId : '') ||
    addresses.find((a) => a.isDefault)?.id ||
    addresses[0]?.id ||
    '';

  const resolvedItems = useMemo(() => {
    return cartItems
      .map((ci) => {
        const product = products.find((p) => p.id === ci.productId);
        return product ? { product, quantity: ci.quantity } : null;
      })
      .filter((x): x is { product: Product; quantity: number } => x !== null);
  }, [cartItems, products]);

  const role = (profile?.role === 'dealer' ? 'dealer' : 'customer') as 'customer' | 'dealer';
  const totals = useMemo(
    () => calculateCartTotals(resolvedItems, role, profile?.dealerStatus ?? 'none'),
    [resolvedItems, role, profile?.dealerStatus]
  );

  const busy = ['preparing', 'opening', 'in_progress', 'verifying', 'verified'].includes(paymentPhase);

  async function performDeleteAddress(id: string) {
    setStatusBanner(null);
    try {
      await apiRequest<{ deleted: boolean; id: string }>(`/api/addresses/${id}`, {
        method: 'DELETE',
      });
      if (optimisticAddress?.id === id) setOptimisticAddress(null);
      if (selectedAddressId === id) setSelectedAddressId('');
      setStatusBanner({ type: 'success', text: 'Address removed.' });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete address.',
      });
    }
  }

  function handleDeleteAddress(id: string) {
    if (Platform.OS === 'web') {
      const confirmFn = (globalThis as { confirm?: (msg: string) => boolean }).confirm;
      if (!confirmFn || confirmFn('Delete this delivery address?')) {
        performDeleteAddress(id);
      }
      return;
    }
    Alert.alert('Delete Address', 'Are you sure you want to delete this delivery address?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => performDeleteAddress(id) },
    ]);
  }

  async function verifyAndCreateOrder(payload: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) {
    setPendingVerificationPayload(payload);
    setPaymentPhase('verifying');
    setStatusBanner({ type: 'info', text: 'Payment successful — verifying signature with server...' });

    try {
      const resp = await apiRequest<{ verified: boolean; order: Order }>('/api/orders/verify-and-create', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setPaymentPhase('verified');
      setPendingVerificationPayload(null);
      setConfirmedOrder(resp.order);
      setPaymentPhase('confirmed');
      setStatusBanner({
        type: 'success',
        text: `Order ${resp.order.orderNumber} confirmed!`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Payment verification failed';
      if (msg.toLowerCase().includes('fetch') || msg.toLowerCase().includes('network')) {
        setPaymentPhase('network_error');
        setStatusBanner({
          type: 'error',
          text: 'Network error during verification. Do not pay again — tap Retry Verification below.',
        });
      } else {
        setPaymentPhase('verification_failed');
        setStatusBanner({ type: 'error', text: msg });
      }
    }
  }

  async function handleProceedToPayment() {
    if (busy) return;
    setStatusBanner(null);

    if (!activeAddressId) {
      setStatusBanner({ type: 'error', text: 'Please add and select a delivery address.' });
      return;
    }
    if (resolvedItems.length === 0) {
      setStatusBanner({ type: 'error', text: 'Your cart is empty.' });
      return;
    }

    setPaymentPhase('preparing');
    setDemoError(null);
    try {
      const cfg = await apiRequest<{ paymentMode: 'demo' | 'razorpay'; demoEnabled: boolean }>(
        '/api/orders/payment-config'
      ).catch(() => ({
        paymentMode: (process.env.EXPO_PUBLIC_PAYMENT_MODE === 'demo' ? 'demo' : 'razorpay') as 'demo' | 'razorpay',
        demoEnabled: process.env.EXPO_PUBLIC_PAYMENT_MODE === 'demo',
      }));

      setActivePaymentMode(cfg.paymentMode);
      const idempotencyKey = `chk_${profile?.uid}_${Date.now()}`;

      if (cfg.paymentMode === 'demo' && cfg.demoEnabled) {
        const initResp = await apiRequest<{
          orderId: string;
          orderNumber: string;
          subtotal: number;
          deliveryFee: number;
          totalAmount: number;
          items: Order['items'];
          shippingAddress?: Order['shippingAddress'];
        }>('/api/payments/demo/initialize', {
          method: 'POST',
          body: JSON.stringify({
            items: resolvedItems.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
            addressId: activeAddressId,
            ...(retryOrderId ? { existingOrderId: retryOrderId } : {}),
            idempotencyKey,
          }),
        });
        setPaymentPhase('opening');
        setDemoSession({
          ...initResp,
          idempotencyKey: `attempt_${profile?.uid}_${Date.now()}`,
        });
        return;
      }

      const session = await apiRequest<{
        razorpayOrderId: string;
        amount: number;
        currency: string;
        keyId: string;
      }>('/api/orders/checkout-session', {
        method: 'POST',
        body: JSON.stringify({
          items: resolvedItems.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
          addressId: activeAddressId,
          idempotencyKey,
        }),
      });

      setPaymentPhase('opening');

      if (Platform.OS === 'web') {
        const Razorpay = await loadRazorpayCheckoutScript();
        setPaymentPhase('in_progress');
        const rzp = new Razorpay({
          key: session.keyId,
          amount: session.amount,
          currency: session.currency || 'INR',
          name: 'Califnco Water Purifier',
          description: 'Water Purifier Order',
          order_id: session.razorpayOrderId,
          prefill: {
            name: profile?.name || '',
            email: profile?.email || '',
            contact: profile?.phone || '',
          },
          theme: { color: '#0B1F3A' },
          handler: (resp) => {
            verifyAndCreateOrder({
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
          },
          modal: {
            ondismiss: () => {
              setPaymentPhase('cancelled');
              setStatusBanner({ type: 'info', text: PHASE_MESSAGES.cancelled! });
            },
          },
        });
        rzp.on('payment.failed', (resp) => {
          setPaymentPhase('failed');
          setStatusBanner({
            type: 'error',
            text: `Payment failed: ${resp.error?.description || 'Transaction declined'}`,
          });
        });
        rzp.open();
      } else {
        setPaymentPhase('in_progress');
        setRazorpaySession({
          razorpayOrderId: session.razorpayOrderId,
          amountPaise: session.amount,
          keyId: session.keyId,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Checkout failed';
      if (msg.toLowerCase().includes('fetch') || msg.toLowerCase().includes('network')) {
        setPaymentPhase('network_error');
        setStatusBanner({
          type: 'error',
          text: 'Cannot reach Califnco API server. Please ensure the backend API is running and try again.',
        });
      } else {
        setPaymentPhase('failed');
        setStatusBanner({ type: 'error', text: msg });
      }
    }
  }

  async function handleDemoSimulateSuccess(method: DemoPaymentMethod) {
    if (!demoSession) return;
    setDemoError(null);
    setPaymentPhase('verifying');
    try {
      const resp = await apiRequest<{
        order: Order;
        transactionReference: string;
      }>('/api/payments/demo/complete', {
        method: 'POST',
        body: JSON.stringify({
          orderId: demoSession.orderId,
          paymentMethod: method,
          idempotencyKey: demoSession.idempotencyKey,
        }),
      });
      const addr = resp.order.shippingAddress || demoSession.shippingAddress;
      const addressText = addr
        ? `${addr.recipientName}, ${addr.line1}, ${addr.city}, ${addr.state} - ${addr.pincode}`
        : '';
      setDemoSession(null);
      setPaymentPhase('confirmed');
      router.replace({
        pathname: demoSuccessPath as never,
        params: {
          orderNumber: resp.order.orderNumber,
          amount: String(resp.order.totalAmount),
          transactionReference: resp.transactionReference || resp.order.transactionReference || '',
          paymentMethod: method,
          addressText,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Demo order confirmation failed';
      setDemoError(msg);
      setPaymentPhase('failed');
    }
  }

  async function handleDemoSimulateFailure(method: DemoPaymentMethod, reason: string) {
    if (!demoSession) return;
    setDemoError(null);
    setPaymentPhase('verifying');
    try {
      const resp = await apiRequest<{
        order: Order;
        failureReason: string;
      }>('/api/payments/demo/fail', {
        method: 'POST',
        body: JSON.stringify({
          orderId: demoSession.orderId,
          paymentMethod: method,
          failureReason: reason,
          idempotencyKey: demoSession.idempotencyKey,
        }),
      });
      const orderNum = resp.order?.orderNumber || demoSession.orderNumber;
      const amt = String(resp.order?.totalAmount ?? demoSession.totalAmount);
      const oid = demoSession.orderId;
      setDemoSession(null);
      setPaymentPhase('failed');
      router.replace({
        pathname: demoFailedPath as never,
        params: {
          orderId: oid,
          orderNumber: orderNum,
          amount: amt,
          failureReason: resp.failureReason || reason,
          paymentMethod: method,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to record demo payment failure';
      setDemoError(msg);
      setPaymentPhase('failed');
    }
  }

  if (paymentPhase === 'confirmed' && confirmedOrder) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmBadge}>
              {confirmedOrder.paymentMode === 'demo' ? 'DEMO ORDER CONFIRMED (NO REAL MONEY)' : 'ORDER CONFIRMED'}
            </Text>
            <Text style={styles.confirmTitle}>Thank you for your order!</Text>
            <Text style={styles.confirmOrderNum}>Order #{confirmedOrder.orderNumber}</Text>
            <Text style={styles.confirmId}>Califnco ID: {confirmedOrder.id}</Text>
            <Text style={styles.confirmStatus}>
              Provider: {(confirmedOrder.paymentProvider || 'razorpay').toUpperCase()} • Payment:{' '}
              {confirmedOrder.paymentStatus.toUpperCase()} • Status: {confirmedOrder.orderStatus.toUpperCase()}
            </Text>

            <View style={styles.divider} />
            {confirmedOrder.items.map((item) => (
              <View key={item.productId} style={styles.summaryRow}>
                <Text style={styles.itemName}>
                  {item.quantity} × {item.name}
                </Text>
                <Text style={styles.itemPrice}>{formatINR(item.lineTotal)}</Text>
              </View>
            ))}
            <View style={styles.divider} />
            <View style={styles.summaryRow}>
              <Text style={styles.totalLabel}>Total Paid</Text>
              <Text style={styles.totalVal}>{formatINR(confirmedOrder.totalAmount)}</Text>
            </View>

            <Text style={styles.confirmAddrLabel}>Delivering to:</Text>
            <Text style={styles.addrLine}>
              {confirmedOrder.shippingAddress.recipientName} ({confirmedOrder.shippingAddress.phone})
              {'\n'}
              {confirmedOrder.shippingAddress.line1}, {confirmedOrder.shippingAddress.city},{' '}
              {confirmedOrder.shippingAddress.state} - {confirmedOrder.shippingAddress.pincode}
            </Text>

            <Button
              title="View My Orders"
              onPress={() => router.replace(ordersPath as never)}
              style={{ marginTop: 20 }}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>← Back to Cart</Text>
        </Pressable>

        <Text style={styles.title}>Checkout</Text>

        {PHASE_MESSAGES[paymentPhase] && !statusBanner ? (
          <View style={[styles.banner, styles.bannerInfo]}>
            <Text style={[styles.bannerText, { color: CALIFNCO_COLORS.info }]}>
              {PHASE_MESSAGES[paymentPhase]}
            </Text>
          </View>
        ) : null}

        {statusBanner ? (
          <View
            style={[
              styles.banner,
              statusBanner.type === 'success'
                ? styles.bannerSuccess
                : statusBanner.type === 'info'
                  ? styles.bannerInfo
                  : styles.bannerError,
            ]}
          >
            <Text
              style={[
                styles.bannerText,
                {
                  color:
                    statusBanner.type === 'success'
                      ? CALIFNCO_COLORS.success
                      : statusBanner.type === 'info'
                        ? CALIFNCO_COLORS.info
                        : CALIFNCO_COLORS.error,
                },
              ]}
            >
              {statusBanner.text}
            </Text>
          </View>
        ) : null}

        {pendingVerificationPayload ? (
          <Button
            title="Retry Payment Verification"
            variant="secondary"
            onPress={() => verifyAndCreateOrder(pendingVerificationPayload)}
            style={{ marginBottom: 14 }}
          />
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Delivery Address</Text>
          <Pressable onPress={() => router.push(addressPickerPath as never)}>
            <Text style={styles.addLink}>+ Add New</Text>
          </Pressable>
        </View>

        {addressesLoading ? (
          <View style={styles.emptyBox}>
            <ActivityIndicator color={CALIFNCO_COLORS.primary} />
          </View>
        ) : addressesError ? (
          <View style={styles.emptyBox}>
            <Text style={[styles.emptyText, { color: CALIFNCO_COLORS.error }]}>{addressesError}</Text>
          </View>
        ) : addresses.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>No saved addresses yet.</Text>
            <Button title="Add Delivery Address" onPress={() => router.push(addressPickerPath as never)} />
          </View>
        ) : (
          addresses.map((addr) => {
            const selected = addr.id === activeAddressId;
            return (
              <Pressable
                key={addr.id}
                onPress={() => setSelectedAddressId(addr.id)}
                style={[styles.addrCard, selected && styles.addrSelected]}
              >
                <View style={styles.addrTopRow}>
                  <Text style={styles.addrLabel}>
                    {addr.label} • {addr.recipientName}
                  </Text>
                  <View style={styles.addrActions}>
                    <Pressable
                      onPress={() =>
                        router.push({ pathname: addressPickerPath as never, params: { addressId: addr.id } })
                      }
                    >
                      <Text style={styles.editLink}>Edit</Text>
                    </Pressable>
                    <Pressable onPress={() => handleDeleteAddress(addr.id)}>
                      <Text style={styles.deleteLink}>Delete</Text>
                    </Pressable>
                  </View>
                </View>
                <Text style={styles.addrLine}>
                  {addr.line1}, {addr.city}, {addr.state} - {addr.pincode}
                </Text>
                <Text style={styles.addrPhone}>Phone: {addr.phone}</Text>
              </Pressable>
            );
          })
        )}

        <Text style={[styles.sectionTitle, { marginTop: 20, marginBottom: 10 }]}>Order Summary</Text>
        <View style={styles.summaryCard}>
          {totals.snapshots.map((item) => (
            <View key={item.productId} style={styles.summaryRow}>
              <Text style={styles.itemName} numberOfLines={1}>
                {item.quantity} × {item.name}
              </Text>
              <Text style={styles.itemPrice}>{formatINR(item.lineTotal)}</Text>
            </View>
          ))}
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={styles.muted}>Subtotal</Text>
            <Text style={styles.itemPrice}>{formatINR(totals.subtotal)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.muted}>Delivery Fee</Text>
            <Text style={styles.itemPrice}>
              {totals.deliveryFee === 0 ? 'FREE' : formatINR(totals.deliveryFee)}
            </Text>
          </View>
          <View style={[styles.summaryRow, { marginTop: 8 }]}>
            <Text style={styles.totalLabel}>Total Payable</Text>
            <Text style={styles.totalVal}>{formatINR(totals.totalAmount)}</Text>
          </View>
        </View>

        <Button
          title={
            busy
              ? PHASE_MESSAGES[paymentPhase] || 'Processing...'
              : activePaymentMode === 'demo'
                ? `Continue to Demo Payment (${formatINR(totals.totalAmount)})`
                : `Pay ${formatINR(totals.totalAmount)} with Razorpay`
          }
          onPress={handleProceedToPayment}
          loading={busy}
          disabled={busy || resolvedItems.length === 0 || !activeAddressId}
          style={{ marginTop: 20 }}
        />
      </ScrollView>

      {demoSession ? (
        <DemoPaymentModal
          visible={true}
          orderNumber={demoSession.orderNumber}
          subtotal={demoSession.subtotal}
          deliveryFee={demoSession.deliveryFee}
          totalAmount={demoSession.totalAmount}
          items={demoSession.items}
          address={demoSession.shippingAddress || addresses.find((a) => a.id === activeAddressId)}
          submitting={paymentPhase === 'verifying'}
          errorMessage={demoError}
          onSimulateSuccess={handleDemoSimulateSuccess}
          onSimulateFailure={handleDemoSimulateFailure}
          onCancel={() => {
            setDemoSession(null);
            setDemoError(null);
            setPaymentPhase('cancelled');
            setStatusBanner({ type: 'info', text: PHASE_MESSAGES.cancelled! });
          }}
        />
      ) : null}

      {razorpaySession ? (
        <RazorpayCheckoutModal
          visible={true}
          keyId={razorpaySession.keyId}
          razorpayOrderId={razorpaySession.razorpayOrderId}
          amountPaise={razorpaySession.amountPaise}
          orderNumber="Califnco Order"
          userName={profile?.name || ''}
          userEmail={profile?.email || ''}
          userPhone={profile?.phone || ''}
          onSuccess={(payload) => {
            setRazorpaySession(null);
            verifyAndCreateOrder(payload);
          }}
          onFailure={(reason) => {
            setRazorpaySession(null);
            setPaymentPhase('failed');
            setStatusBanner({ type: 'error', text: `Payment failed: ${reason}` });
          }}
          onClose={() => {
            setRazorpaySession(null);
            setPaymentPhase('cancelled');
            setStatusBanner({ type: 'info', text: PHASE_MESSAGES.cancelled! });
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  container: { padding: 16, paddingBottom: 40 },
  backBtn: { marginBottom: 8 },
  backText: { fontSize: 14, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  title: { fontSize: 24, fontWeight: '800', color: CALIFNCO_COLORS.primary, marginBottom: 16 },
  banner: { padding: 12, borderRadius: CALIFNCO_RADII.md, marginBottom: 12, borderWidth: 1 },
  bannerSuccess: { backgroundColor: CALIFNCO_COLORS.successBg, borderColor: CALIFNCO_COLORS.success },
  bannerInfo: { backgroundColor: CALIFNCO_COLORS.infoBg, borderColor: CALIFNCO_COLORS.info },
  bannerError: { backgroundColor: CALIFNCO_COLORS.errorBg, borderColor: CALIFNCO_COLORS.error },
  bannerText: { fontSize: 13, fontWeight: '600' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  addLink: { fontSize: 14, fontWeight: '700', color: CALIFNCO_COLORS.secondary },
  emptyBox: {
    backgroundColor: CALIFNCO_COLORS.surface,
    padding: 16,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    gap: 10,
  },
  emptyText: { color: CALIFNCO_COLORS.textSecondary, fontSize: 13 },
  addrCard: {
    backgroundColor: CALIFNCO_COLORS.surface,
    padding: 14,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1.5,
    borderColor: CALIFNCO_COLORS.border,
    marginBottom: 10,
  },
  addrSelected: { borderColor: CALIFNCO_COLORS.secondary, backgroundColor: '#F0FDFA' },
  addrTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  addrLabel: { fontSize: 14, fontWeight: '700', color: CALIFNCO_COLORS.primary, flex: 1 },
  addrActions: { flexDirection: 'row', gap: 12 },
  editLink: { fontSize: 12, fontWeight: '700', color: CALIFNCO_COLORS.accent },
  deleteLink: { fontSize: 12, fontWeight: '700', color: CALIFNCO_COLORS.error },
  addrLine: { fontSize: 13, color: CALIFNCO_COLORS.textPrimary, marginTop: 4 },
  addrPhone: { fontSize: 12, color: CALIFNCO_COLORS.textSecondary, marginTop: 4 },
  summaryCard: {
    backgroundColor: CALIFNCO_COLORS.surface,
    padding: 16,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, gap: 12 },
  itemName: { flex: 1, fontSize: 13, color: CALIFNCO_COLORS.textPrimary },
  itemPrice: { fontSize: 13, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  divider: { height: 1, backgroundColor: CALIFNCO_COLORS.border, marginVertical: 8 },
  muted: { fontSize: 13, color: CALIFNCO_COLORS.textSecondary },
  totalLabel: { fontSize: 16, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  totalVal: { fontSize: 18, fontWeight: '800', color: CALIFNCO_COLORS.secondary },
  confirmCard: {
    backgroundColor: CALIFNCO_COLORS.surface,
    padding: 20,
    borderRadius: CALIFNCO_RADII.lg,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
  },
  confirmBadge: { fontSize: 11, fontWeight: '800', color: CALIFNCO_COLORS.success, letterSpacing: 1 },
  confirmTitle: { fontSize: 22, fontWeight: '800', color: CALIFNCO_COLORS.primary, marginTop: 6 },
  confirmOrderNum: { fontSize: 16, fontWeight: '700', color: CALIFNCO_COLORS.secondary, marginTop: 4 },
  confirmId: { fontSize: 12, color: CALIFNCO_COLORS.textSecondary, marginTop: 2 },
  confirmStatus: { fontSize: 12, fontWeight: '700', color: CALIFNCO_COLORS.primary, marginTop: 8 },
  confirmAddrLabel: { fontSize: 13, fontWeight: '700', color: CALIFNCO_COLORS.primary, marginTop: 12, marginBottom: 4 },
});
