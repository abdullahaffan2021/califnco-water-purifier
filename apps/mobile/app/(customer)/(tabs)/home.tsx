import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CALIFNCO_COLORS, CALIFNCO_RADII } from '@califnco/shared';
import { useAuthStore } from '../../../src/store/authStore';
import { useCategories, useProducts } from '../../../src/hooks/useFirestoreData';
import { ProductCard } from '../../../src/components/ProductCard';
import { useCartStore } from '../../../src/store/cartStore';

export default function CustomerHomeScreen() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const { categories } = useCategories();
  const { products, loading } = useProducts();
  const addItem = useCartStore((s) => s.addItem);

  const featured = products.filter((p) => p.isFeatured).slice(0, 4);
  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 4);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome back, {profile?.name || 'Customer'}</Text>
            <Text style={styles.brand}>Califnco Pure Water</Text>
          </View>
          <Pressable style={styles.cartPill} onPress={() => router.push('/(customer)/(tabs)/cart')}>
            <Text style={styles.cartPillText}>Cart</Text>
          </Pressable>
        </View>

        <Pressable style={styles.searchBar} onPress={() => router.push('/(customer)/(tabs)/catalog')}>
          <Text style={styles.searchPlaceholder}>Search RO purifiers, filters, membranes...</Text>
        </Pressable>

        <View style={styles.banner}>
          <Text style={styles.bannerTag}>PURE & MINERAL-RICH</Text>
          <Text style={styles.bannerTitle}>7-Stage RO+UV+Copper Protection</Text>
          <Text style={styles.bannerSub}>
            Free delivery on retail orders above ₹2,000. Genuine spare parts & AMC service.
          </Text>
        </View>

        <View style={styles.shortcutRow}>
          <Pressable style={styles.shortcutCard} onPress={() => router.push('/(customer)/(tabs)/services')}>
            <Text style={styles.shortcutTitle}>Book Installation</Text>
            <Text style={styles.shortcutSub}>Technician visit</Text>
          </Pressable>
          <Pressable style={styles.shortcutCard} onPress={() => router.push('/(customer)/(tabs)/orders')}>
            <Text style={styles.shortcutTitle}>Track Orders</Text>
            <Text style={styles.shortcutSub}>Live status</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Shop by Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
          {categories.map((cat) => (
            <Pressable
              key={cat.id}
              style={styles.catChip}
              onPress={() => router.push({ pathname: '/(customer)/(tabs)/catalog', params: { category: cat.id } })}
            >
              <Text style={styles.catChipText}>{cat.name}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.sectionTitle}>Featured Purifiers & Systems</Text>
        {loading ? (
          <ActivityIndicator color={CALIFNCO_COLORS.primary} style={{ marginVertical: 20 }} />
        ) : (
          featured.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              onPress={() => router.push(`/(customer)/product/${p.id}`)}
              onQuickAdd={() => profile && addItem(profile.uid, 'customer', p, 1)}
            />
          ))
        )}

        <Text style={[styles.sectionTitle, { marginTop: 12 }]}>Best Sellers</Text>
        {bestSellers.map((p) => (
          <ProductCard
            key={p.id}
            product={p}
            onPress={() => router.push(`/(customer)/product/${p.id}`)}
            onQuickAdd={() => profile && addItem(profile.uid, 'customer', p, 1)}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  container: { padding: 16, paddingBottom: 32 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  greeting: { fontSize: 12, color: CALIFNCO_COLORS.textSecondary, fontWeight: '600' },
  brand: { fontSize: 22, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  cartPill: {
    backgroundColor: CALIFNCO_COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: CALIFNCO_RADII.pill,
  },
  cartPillText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  searchBar: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    borderRadius: CALIFNCO_RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  searchPlaceholder: { color: CALIFNCO_COLORS.textSecondary, fontSize: 14 },
  banner: {
    backgroundColor: CALIFNCO_COLORS.primary,
    borderRadius: CALIFNCO_RADII.lg,
    padding: 18,
    marginBottom: 16,
  },
  bannerTag: { color: '#5EEAD4', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  bannerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginTop: 6 },
  bannerSub: { color: '#CBD5E1', fontSize: 13, marginTop: 6, lineHeight: 18 },
  shortcutRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  shortcutCard: {
    flex: 1,
    backgroundColor: CALIFNCO_COLORS.surface,
    padding: 14,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
  },
  shortcutTitle: { fontSize: 14, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  shortcutSub: { fontSize: 12, color: CALIFNCO_COLORS.secondary, marginTop: 2, fontWeight: '600' },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: CALIFNCO_COLORS.primary, marginBottom: 12 },
  catChip: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: CALIFNCO_RADII.pill,
    marginRight: 8,
  },
  catChipText: { fontSize: 13, fontWeight: '600', color: CALIFNCO_COLORS.primary },
});
