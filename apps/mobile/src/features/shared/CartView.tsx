import React, { useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  CALIFNCO_COLORS,
  CALIFNCO_RADII,
  calculateCartTotals,
  formatINR,
  type Product,
} from '@califnco/shared';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { useProducts } from '../../hooks/useFirestoreData';
import { Button } from '../../components/ui/Button';

export function CartView({ isDealer = false }: { isDealer?: boolean }) {
  const router = useRouter();
  const { profile } = useAuthStore();
  const { items, updateQuantity, removeItem } = useCartStore();
  const { products } = useProducts();

  const resolved = useMemo(() => {
    return items
      .map((ci) => {
        const product = products.find((p) => p.id === ci.productId);
        return product ? { product, quantity: ci.quantity } : null;
      })
      .filter((x): x is { product: Product; quantity: number } => x !== null);
  }, [items, products]);

  const role = isDealer ? 'dealer' : 'customer';
  const totals = useMemo(
    () => calculateCartTotals(resolved, role, profile?.dealerStatus ?? 'none'),
    [resolved, role, profile?.dealerStatus]
  );

  const checkoutPath = isDealer ? '/(dealer)/checkout' : '/(customer)/checkout';

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>{isDealer ? 'Bulk Wholesale Cart' : 'Shopping Cart'}</Text>
      </View>

      {resolved.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptySub}>Browse our water purifiers and spare parts to add items.</Text>
          <Button
            title="Browse Catalog"
            onPress={() => router.push((isDealer ? '/(dealer)/(tabs)/catalog' : '/(customer)/(tabs)/catalog') as never)}
            style={{ marginTop: 16 }}
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          {resolved.map(({ product, quantity }) => {
            const unitPrice = isDealer ? product.dealerPrice : product.customerPrice;
            const minQty = isDealer ? product.minDealerQty : 1;

            return (
              <View key={product.id} style={styles.itemCard}>
                <Image source={{ uri: product.imageUrl }} style={styles.thumb} />
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {product.name}
                  </Text>
                  <Text style={styles.itemPrice}>{formatINR(unitPrice)} / unit</Text>

                  <View style={styles.actionsRow}>
                    <View style={styles.stepper}>
                      <Pressable
                        style={styles.stepBtn}
                        onPress={() => {
                          if (!profile) return;
                          if (quantity <= minQty) {
                            removeItem(profile.uid, role, product.id);
                          } else {
                            updateQuantity(profile.uid, role, product.id, quantity - 1);
                          }
                        }}
                      >
                        <Text style={styles.stepText}>−</Text>
                      </Pressable>
                      <Text style={styles.qtyText}>{quantity}</Text>
                      <Pressable
                        style={styles.stepBtn}
                        onPress={() => {
                          if (!profile) return;
                          if (quantity < product.stockQuantity) {
                            updateQuantity(profile.uid, role, product.id, quantity + 1);
                          }
                        }}
                      >
                        <Text style={styles.stepText}>+</Text>
                      </Pressable>
                    </View>
                    <Pressable onPress={() => profile && removeItem(profile.uid, role, product.id)}>
                      <Text style={styles.remove}>Remove</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })}

          <View style={styles.summaryCard}>
            <View style={styles.row}>
              <Text style={styles.label}>Subtotal</Text>
              <Text style={styles.val}>{formatINR(totals.subtotal)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Delivery Charges</Text>
              <Text style={styles.val}>{totals.deliveryFee === 0 ? 'FREE' : formatINR(totals.deliveryFee)}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.row}>
              <Text style={styles.totalLabel}>Total Amount</Text>
              <Text style={styles.totalVal}>{formatINR(totals.totalAmount)}</Text>
            </View>
          </View>

          <Button
            title="Proceed to Checkout"
            onPress={() => router.push(checkoutPath as never)}
            style={{ marginTop: 16 }}
          />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  header: { padding: 16, paddingBottom: 8 },
  title: { fontSize: 22, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  emptySub: { fontSize: 13, color: CALIFNCO_COLORS.textSecondary, marginTop: 6, textAlign: 'center' },
  container: { padding: 16, paddingBottom: 32 },
  itemCard: {
    flexDirection: 'row',
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    padding: 12,
    marginBottom: 12,
    gap: 12,
  },
  thumb: { width: 76, height: 76, borderRadius: CALIFNCO_RADII.sm, backgroundColor: CALIFNCO_COLORS.surfaceMuted },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 14, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  itemPrice: { fontSize: 13, fontWeight: '700', color: CALIFNCO_COLORS.secondary, marginTop: 4 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 16, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  qtyText: { fontSize: 14, fontWeight: '800', color: CALIFNCO_COLORS.primary, minWidth: 22, textAlign: 'center' },
  remove: { fontSize: 12, color: CALIFNCO_COLORS.error, fontWeight: '600' },
  summaryCard: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    padding: 16,
    marginTop: 8,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  label: { fontSize: 13, color: CALIFNCO_COLORS.textSecondary },
  val: { fontSize: 14, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  divider: { height: 1, backgroundColor: CALIFNCO_COLORS.border, marginVertical: 8 },
  totalLabel: { fontSize: 16, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  totalVal: { fontSize: 18, fontWeight: '800', color: CALIFNCO_COLORS.secondary },
});
