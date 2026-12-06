import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  CALIFNCO_COLORS,
  CALIFNCO_RADII,
  formatINR,
  type Product,
} from '@califnco/shared';

interface ProductCardProps {
  product: Product;
  isDealer?: boolean;
  onPress: () => void;
  onQuickAdd?: () => void;
}

export function ProductCard({ product, isDealer = false, onPress, onQuickAdd }: ProductCardProps) {
  const price = isDealer ? product.dealerPrice : product.customerPrice;
  const outOfStock = product.stockQuantity <= 0;

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <Image source={{ uri: product.imageUrl }} style={styles.image} resizeMode="cover" />
      <View style={styles.body}>
        <Text style={styles.category} numberOfLines={1}>
          {product.categoryName}
        </Text>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>

        <View style={styles.priceRow}>
          <Text style={styles.price}>{formatINR(price)}</Text>
          {isDealer ? (
            <Text style={styles.mrp}>{formatINR(product.customerPrice)}</Text>
          ) : null}
        </View>

        {isDealer ? (
          <Text style={styles.moq}>Min. Qty: {product.minDealerQty} units</Text>
        ) : null}

        <View style={styles.footer}>
          <Text style={[styles.stock, { color: outOfStock ? CALIFNCO_COLORS.error : CALIFNCO_COLORS.success }]}>
            {outOfStock ? 'Out of Stock' : `${product.stockQuantity} in stock`}
          </Text>
          {onQuickAdd && !outOfStock ? (
            <Pressable style={styles.addBtn} onPress={onQuickAdd}>
              <Text style={styles.addBtnText}>{isDealer ? `+${product.minDealerQty}` : '+ Add'}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    overflow: 'hidden',
    marginBottom: 12,
  },
  image: {
    width: '100%',
    height: 140,
    backgroundColor: CALIFNCO_COLORS.surfaceMuted,
  },
  body: {
    padding: 12,
  },
  category: {
    fontSize: 11,
    fontWeight: '600',
    color: CALIFNCO_COLORS.secondary,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    color: CALIFNCO_COLORS.textPrimary,
    marginBottom: 8,
    minHeight: 36,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  price: {
    fontSize: 16,
    fontWeight: '800',
    color: CALIFNCO_COLORS.primary,
  },
  mrp: {
    fontSize: 12,
    color: CALIFNCO_COLORS.textSecondary,
    textDecorationLine: 'line-through',
  },
  moq: {
    fontSize: 11,
    color: CALIFNCO_COLORS.accent,
    fontWeight: '600',
    marginTop: 2,
  },
  footer: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stock: {
    fontSize: 11,
    fontWeight: '600',
  },
  addBtn: {
    backgroundColor: CALIFNCO_COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: CALIFNCO_RADII.sm,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
