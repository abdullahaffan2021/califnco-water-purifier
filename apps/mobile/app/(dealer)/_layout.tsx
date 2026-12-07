import { Stack } from 'expo-router';

export default function DealerLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="status" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="product/[id]" />
      <Stack.Screen name="checkout" />
      <Stack.Screen name="demo-success" />
      <Stack.Screen name="demo-failed" />
      <Stack.Screen name="address-picker" />
      <Stack.Screen name="notifications" />
    </Stack>
  );
}
