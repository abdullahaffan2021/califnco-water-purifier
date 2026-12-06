import React from 'react';
import { Tabs } from 'expo-router';
import { LayoutDashboard, Grid, ShoppingCart, Package, User } from 'lucide-react-native';
import { CALIFNCO_COLORS } from '@califnco/shared';
import { useCartStore } from '../../../src/store/cartStore';
import { GlobalHeader } from '../../../src/components/GlobalHeader';

export default function DealerTabsLayout() {
  const cartCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        header: () => <GlobalHeader notificationsPath="/(dealer)/notifications" />,
        tabBarActiveTintColor: CALIFNCO_COLORS.secondary,
        tabBarInactiveTintColor: CALIFNCO_COLORS.textSecondary,
        tabBarStyle: {
          backgroundColor: CALIFNCO_COLORS.surface,
          borderTopColor: CALIFNCO_COLORS.border,
          height: 60,
          paddingBottom: 6,
          paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dealer',
          tabBarIcon: ({ color, size }) => <LayoutDashboard color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="catalog"
        options={{
          title: 'Wholesale',
          tabBarIcon: ({ color, size }) => <Grid color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          title: 'Bulk Cart',
          tabBarBadge: cartCount > 0 ? cartCount : undefined,
          tabBarIcon: ({ color, size }) => <ShoppingCart color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarIcon: ({ color, size }) => <Package color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Account',
          tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
