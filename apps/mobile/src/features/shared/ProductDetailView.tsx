import React, { useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell } from 'lucide-react-native';
import {
  CALIFNCO_COLORS,
  CALIFNCO_RADII,
  formatINR,
  validateCartItemForRole,
} from '@califnco/shared';
import { useProducts } from '../../hooks/useFirestoreData';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { useNotificationStore } from '../../store/notificationStore';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function ProductDetailView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { products } = useProducts();
  const { profile } = useAuthStore();
  const cartItems = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);
  const unreadCount = useNotificationStore((s) => s.unreadCount);

  const product = products.find((p) => p.id === id);
  const isDealer = profile?.role === 'dealer' && profile.dealerStatus === 'approved';
  const minQty = isDealer && product ? product.minDealerQty : 1;

  const [quantity, setQuantity] = useState(minQty);
  const [zoomVisible, setZoomVisible] = useState(false);
  const [adding, setAdding] = useState(false);
  const [cartFeedback, setCartFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  if (!product) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <Text style={styles.notFound}>Loading product details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const unitPrice = isDealer ? product.dealerPrice : product.customerPrice;
  const effectiveQty = Math.max(minQty, quantity);

  async function handleAddToCart() {
    if (adding || !profile || !product) return;
    setCartFeedback(null);

    const existingInCart = cartItems.find((i) => i.productId === product.id)?.quantity ?? 0;
    const totalTargetQty = existingInCart + effectiveQty;

    if (totalTargetQty > product.stockQuantity) {
      setCartFeedback({
        type: 'error',
        text: `Only ${product.stockQuantity} unit(s) in stock (${existingInCart} already in your cart).`,
      });
      return;
    }

    const check = validateCartItemForRole(product, effectiveQty, profile.role, profile.dealerStatus);
    if (!check.valid) {
      setCartFeedback({ type: 'error', text: check.error || 'Invalid quantity' });
      return;
    }

    setAdding(true);
    try {
      await addItem(profile.uid, profile.role as 'customer' | 'dealer', product, effectiveQty);
      const targetCartRoute = isDealer ? '/(dealer)/(tabs)/cart' : '/(customer)/(tabs)/cart';
      setCartFeedback({ type: 'success', text: `Added ${effectiveQty} × ${product.name} to cart.` });
      router.replace(targetCartRoute as never);
    } catch (err) {
      setCartFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to add item to cart.',
      });
    } finally {
      setAdding(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backText}>← Back</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              router.push((isDealer ? '/(dealer)/notifications' : '/(customer)/notifications') as never)
            }
            style={styles.bellBtn}
          >
            <Bell color={CALIFNCO_COLORS.primary} size={20} />
            {unreadCount > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        <Pressable onPress={() => setZoomVisible(true)}>
          <Image source={{ uri: product.imageUrl }} style={styles.image} resizeMode="cover" />
          <Text style={styles.zoomHint}>Tap image to zoom</Text>
        </Pressable>

        <View style={styles.content}>
          <View style={styles.rowBetween}>
            <StatusBadge label={product.categoryName} tone="info" />
            <StatusBadge
              label={product.stockQuantity > 0 ? `${product.stockQuantity} Available` : 'Out of Stock'}
              tone={product.stockQuantity > 0 ? 'success' : 'error'}
            />
          </View>

          <Text style={styles.title}>{product.name}</Text>
          <Text style={styles.sku}>SKU: {product.sku}</Text>

          <View style={styles.priceBlock}>
            <Text style={styles.price}>{formatINR(unitPrice)}</Text>
            {isDealer ? (
              <Text style={styles.retailStrike}>Retail: {formatINR(product.customerPrice)}</Text>
            ) : null}
          </View>

          {isDealer ? (
            <Text style={styles.moqBanner}>
              Wholesale Minimum Order Quantity: {product.minDealerQty} units
            </Text>
          ) : null}

          <Text style={styles.sectionHeading}>Description</Text>
          <Text style={styles.description}>{product.description}</Text>

          <Text style={styles.sectionHeading}>Technical Specifications</Text>
          <View style={styles.specsCard}>
            {Object.entries(product.specifications || {}).map(([k, v]) => (
              <View key={k} style={styles.specRow}>
                <Text style={styles.specKey}>{k}</Text>
                <Text style={styles.specVal}>{v}</Text>
              </View>
            ))}
          </View>

          <View style={styles.qtyRow}>
            <Text style={styles.qtyLabel}>Quantity</Text>
            <View style={styles.stepper}>
              <Pressable
                style={styles.stepBtn}
                onPress={() => setQuantity((q) => Math.max(minQty, q - 1))}
              >
                <Text style={styles.stepBtnText}>−</Text>
              </Pressable>
              <Text style={styles.qtyVal}>{effectiveQty}</Text>
              <Pressable
                style={styles.stepBtn}
                onPress={() => setQuantity((q) => Math.min(product.stockQuantity, q + 1))}
              >
                <Text style={styles.stepBtnText}>+</Text>
              </Pressable>
            </View>
          </View>

          {cartFeedback ? (
            <View
              style={[
                styles.feedbackBox,
                cartFeedback.type === 'success' ? styles.feedbackSuccess : styles.feedbackError,
              ]}
            >
              <Text
                style={{
                  color: cartFeedback.type === 'success' ? CALIFNCO_COLORS.success : CALIFNCO_COLORS.error,
                  fontSize: 13,
                  fontWeight: '600',
                }}
              >
                {cartFeedback.text}
              </Text>
            </View>
          ) : null}

          <Button
            title={
              product.stockQuantity <= 0
                ? 'Out of Stock'
                : adding
                  ? 'Adding to Cart...'
                  : `Add to Cart • ${formatINR(unitPrice * effectiveQty)}`
            }
            onPress={handleAddToCart}
            disabled={adding || product.stockQuantity <= 0}
            loading={adding}
          />
        </View>
      </ScrollView>

      <Modal visible={zoomVisible} transparent animationType="fade" onRequestClose={() => setZoomVisible(false)}>
        <Pressable style={styles.zoomOverlay} onPress={() => setZoomVisible(false)}>
          <Image source={{ uri: product.imageUrl }} style={styles.zoomImage} resizeMode="contain" />
          <Text style={styles.zoomClose}>Tap anywhere to close</Text>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  scroll: { paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notFound: { color: CALIFNCO_COLORS.textSecondary, fontSize: 15 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: { paddingVertical: 4 },
  backText: { fontSize: 15, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: CALIFNCO_COLORS.surface,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: CALIFNCO_COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  feedbackBox: { padding: 12, borderRadius: CALIFNCO_RADII.md, marginBottom: 12, borderWidth: 1 },
  feedbackSuccess: { backgroundColor: CALIFNCO_COLORS.successBg, borderColor: CALIFNCO_COLORS.success },
  feedbackError: { backgroundColor: CALIFNCO_COLORS.errorBg, borderColor: CALIFNCO_COLORS.error },
  image: { width: '100%', height: 260, backgroundColor: CALIFNCO_COLORS.surfaceMuted },
  zoomHint: { textAlign: 'center', fontSize: 11, color: CALIFNCO_COLORS.textSecondary, marginTop: 6 },
  content: { padding: 16 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  title: { fontSize: 22, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  sku: { fontSize: 12, color: CALIFNCO_COLORS.textSecondary, marginTop: 4 },
  priceBlock: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 12 },
  price: { fontSize: 24, fontWeight: '800', color: CALIFNCO_COLORS.secondary },
  retailStrike: { fontSize: 14, color: CALIFNCO_COLORS.textSecondary, textDecorationLine: 'line-through' },
  moqBanner: {
    marginTop: 8,
    backgroundColor: CALIFNCO_COLORS.infoBg,
    color: CALIFNCO_COLORS.info,
    padding: 10,
    borderRadius: CALIFNCO_RADII.sm,
    fontSize: 12,
    fontWeight: '700',
  },
  sectionHeading: { fontSize: 15, fontWeight: '700', color: CALIFNCO_COLORS.primary, marginTop: 20, marginBottom: 8 },
  description: { fontSize: 14, lineHeight: 21, color: CALIFNCO_COLORS.textPrimary },
  specsCard: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    padding: 12,
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: CALIFNCO_COLORS.surfaceMuted,
  },
  specKey: { fontSize: 13, color: CALIFNCO_COLORS.textSecondary, fontWeight: '600' },
  specVal: { fontSize: 13, color: CALIFNCO_COLORS.textPrimary, fontWeight: '700' },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 16,
  },
  qtyLabel: { fontSize: 15, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: CALIFNCO_RADII.sm,
    backgroundColor: CALIFNCO_COLORS.surface,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 18, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  qtyVal: { fontSize: 16, fontWeight: '800', color: CALIFNCO_COLORS.primary, minWidth: 28, textAlign: 'center' },
  zoomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 31, 58, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  zoomImage: { width: '100%', height: '75%' },
  zoomClose: { color: '#FFFFFF', marginTop: 16, fontSize: 13 },
});
