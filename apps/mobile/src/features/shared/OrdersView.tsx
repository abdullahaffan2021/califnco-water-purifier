import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CALIFNCO_COLORS, CALIFNCO_RADII, formatINR } from '@califnco/shared';
import { useAuthStore } from '../../store/authStore';
import { useMyOrders } from '../../hooks/useFirestoreData';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function OrdersView() {
  const { profile } = useAuthStore();
  const { orders, loading } = useMyOrders(profile?.uid);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Order History & Tracking</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={CALIFNCO_COLORS.primary} />
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.empty}>You have not placed any orders yet.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {orders.map((order) => (
            <View key={order.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.orderNum}>{order.orderNumber}</Text>
                <StatusBadge
                  label={order.orderStatus}
                  tone={
                    order.orderStatus === 'delivered'
                      ? 'success'
                      : order.orderStatus === 'cancelled'
                        ? 'error'
                        : 'info'
                  }
                />
              </View>

              <Text style={styles.meta}>ID: {order.id}</Text>
              <View style={styles.rowBetween}>
                <Text style={styles.itemsText}>{order.items.length} item(s)</Text>
                <StatusBadge
                  label={
                    order.paymentStatus === 'demo_paid'
                      ? 'DEMO PAYMENT — NO REAL MONEY'
                      : `Payment: ${order.paymentStatus}`
                  }
                  tone={
                    order.paymentStatus === 'paid'
                      ? 'success'
                      : order.paymentStatus === 'demo_paid'
                        ? 'info'
                        : 'warning'
                  }
                />
              </View>

              {order.items.map((item) => (
                <Text key={item.productId} style={styles.lineItem}>
                  • {item.quantity} × {item.name} ({formatINR(item.lineTotal)})
                </Text>
              ))}

              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalVal}>{formatINR(order.totalAmount)}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  header: { padding: 16, paddingBottom: 8 },
  title: { fontSize: 22, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  empty: { color: CALIFNCO_COLORS.textSecondary, fontSize: 14 },
  list: { padding: 16, paddingBottom: 32 },
  card: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    padding: 14,
    marginBottom: 12,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  orderNum: { fontSize: 15, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  meta: { fontSize: 11, color: CALIFNCO_COLORS.textSecondary, marginBottom: 8 },
  itemsText: { fontSize: 13, fontWeight: '600', color: CALIFNCO_COLORS.textPrimary },
  lineItem: { fontSize: 12, color: CALIFNCO_COLORS.textSecondary, marginTop: 3 },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: CALIFNCO_COLORS.surfaceMuted,
    paddingTop: 10,
    marginTop: 10,
  },
  totalLabel: { fontSize: 14, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  totalVal: { fontSize: 16, fontWeight: '800', color: CALIFNCO_COLORS.secondary },
});
