import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CALIFNCO_COLORS, CALIFNCO_RADII } from '@califnco/shared';
import { useCategories, useProducts } from '../../hooks/useFirestoreData';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { ProductCard } from '../../components/ProductCard';

export function CatalogView({ isDealer = false }: { isDealer?: boolean }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string }>();
  const { categories } = useCategories();
  const { products, loading, error } = useProducts();
  const { profile } = useAuthStore();
  const addItem = useCartStore((s) => s.addItem);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(params.category || 'all');
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc'>('default');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = products.filter((p) => {
      const matchCat = selectedCategory === 'all' || p.categoryId === selectedCategory;
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) =>
        (isDealer ? a.dealerPrice : a.customerPrice) - (isDealer ? b.dealerPrice : b.customerPrice)
      );
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) =>
        (isDealer ? b.dealerPrice : b.customerPrice) - (isDealer ? a.dealerPrice : a.customerPrice)
      );
    }
    return list;
  }, [products, search, selectedCategory, sortBy, isDealer]);

  const detailBase = isDealer ? '/(dealer)/product' : '/(customer)/product';

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>{isDealer ? 'Wholesale Catalog' : 'Product Catalog'}</Text>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search by product name or SKU..."
          placeholderTextColor={CALIFNCO_COLORS.textSecondary}
          style={styles.search}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catRow}>
          <Pressable
            onPress={() => setSelectedCategory('all')}
            style={[styles.chip, selectedCategory === 'all' && styles.chipActive]}
          >
            <Text style={[styles.chipText, selectedCategory === 'all' && styles.chipTextActive]}>All</Text>
          </Pressable>
          {categories.map((cat) => (
            <Pressable
              key={cat.id}
              onPress={() => setSelectedCategory(cat.id)}
              style={[styles.chip, selectedCategory === cat.id && styles.chipActive]}
            >
              <Text style={[styles.chipText, selectedCategory === cat.id && styles.chipTextActive]}>
                {cat.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.sortRow}>
          <Text style={styles.countText}>{filtered.length} products</Text>
          <View style={styles.sortBtns}>
            {(['default', 'price_asc', 'price_desc'] as const).map((s) => (
              <Pressable
                key={s}
                onPress={() => setSortBy(s)}
                style={[styles.sortPill, sortBy === s && styles.sortPillActive]}
              >
                <Text style={[styles.sortText, sortBy === s && styles.sortTextActive]}>
                  {s === 'default' ? 'Featured' : s === 'price_asc' ? 'Low-High' : 'High-Low'}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={CALIFNCO_COLORS.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorTitle}>Unable to load catalog</Text>
          <Text style={styles.empty}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              isDealer={isDealer}
              onPress={() => router.push(`${detailBase}/${item.id}` as never)}
              onQuickAdd={() => {
                if (!profile) return;
                const qty = isDealer ? item.minDealerQty : 1;
                addItem(profile.uid, isDealer ? 'dealer' : 'customer', item, qty);
              }}
            />
          )}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.empty}>No products match your search.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  header: { padding: 16, paddingBottom: 8 },
  title: { fontSize: 22, fontWeight: '800', color: CALIFNCO_COLORS.primary, marginBottom: 10 },
  search: {
    height: 44,
    backgroundColor: CALIFNCO_COLORS.surface,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    borderRadius: CALIFNCO_RADII.md,
    paddingHorizontal: 14,
    color: CALIFNCO_COLORS.textPrimary,
    marginBottom: 10,
  },
  catRow: { marginBottom: 10 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: CALIFNCO_RADII.pill,
    backgroundColor: CALIFNCO_COLORS.surface,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    marginRight: 8,
  },
  chipActive: { backgroundColor: CALIFNCO_COLORS.primary, borderColor: CALIFNCO_COLORS.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: CALIFNCO_COLORS.textPrimary },
  chipTextActive: { color: '#FFFFFF' },
  sortRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  countText: { fontSize: 12, color: CALIFNCO_COLORS.textSecondary, fontWeight: '600' },
  sortBtns: { flexDirection: 'row', gap: 6 },
  sortPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: CALIFNCO_RADII.sm,
    backgroundColor: CALIFNCO_COLORS.surfaceMuted,
  },
  sortPillActive: { backgroundColor: CALIFNCO_COLORS.secondary },
  sortText: { fontSize: 11, fontWeight: '600', color: CALIFNCO_COLORS.textSecondary },
  sortTextActive: { color: '#FFFFFF' },
  list: { padding: 16, paddingTop: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  errorTitle: { color: CALIFNCO_COLORS.error, fontSize: 16, fontWeight: '700', marginBottom: 6 },
  empty: { color: CALIFNCO_COLORS.textSecondary, fontSize: 14, textAlign: 'center' },
});
