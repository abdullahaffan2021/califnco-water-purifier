import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CALIFNCO_COLORS, CALIFNCO_RADII, dealerRegisterSchema } from '@califnco/shared';
import { useAuthStore } from '../../src/store/authStore';
import { Input } from '../../src/components/ui/Input';
import { Button } from '../../src/components/ui/Button';

export default function RegisterDealerScreen() {
  const { registerDealer, loading } = useAuthStore();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    businessName: '',
    gstNumber: '',
    licenseNumber: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [error, setError] = useState('');

  const update = (key: keyof typeof form) => (val: string) => setForm((f) => ({ ...f, [key]: val }));

  async function handleSubmit() {
    setError('');
    const parsed = dealerRegisterSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please verify your business details');
      return;
    }
    try {
      await registerDealer(parsed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dealer registration failed');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Dealer Partner Application</Text>
        <Text style={styles.subtitle}>
          Submit your business credentials for wholesale pricing. Admin approval is required.
        </Text>

        <View style={styles.card}>
          <Input label="Contact Person Name" value={form.name} onChangeText={update('name')} />
          <Input
            label="Business Email"
            value={form.email}
            onChangeText={update('email')}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Input label="Phone (10 digits)" value={form.phone} onChangeText={update('phone')} keyboardType="phone-pad" maxLength={10} />
          <Input label="Password" value={form.password} onChangeText={update('password')} secureTextEntry />
          <Input label="Business / Firm Name" value={form.businessName} onChangeText={update('businessName')} />
          <Input
            label="GSTIN (15 characters)"
            value={form.gstNumber}
            onChangeText={update('gstNumber')}
            autoCapitalize="characters"
            placeholder="33AABCU9603R1ZM"
          />
          <Input label="Trade License (Optional)" value={form.licenseNumber} onChangeText={update('licenseNumber')} />
          <Input label="Business Address" value={form.address} onChangeText={update('address')} />
          <Input label="City" value={form.city} onChangeText={update('city')} />
          <Input label="State" value={form.state} onChangeText={update('state')} />
          <Input label="Pincode" value={form.pincode} onChangeText={update('pincode')} keyboardType="number-pad" maxLength={6} />

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button title="Submit Dealer Application" onPress={handleSubmit} loading={loading} />
        </View>

        <Link href="/(auth)/login" style={styles.backLink}>
          Back to Sign In
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  container: { padding: 24 },
  title: { fontSize: 24, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  subtitle: { fontSize: 13, color: CALIFNCO_COLORS.textSecondary, marginTop: 4, marginBottom: 16 },
  card: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
  },
  error: { color: CALIFNCO_COLORS.error, fontSize: 13, marginBottom: 10, fontWeight: '600' },
  backLink: { marginTop: 18, marginBottom: 24, textAlign: 'center', color: CALIFNCO_COLORS.accent, fontWeight: '600' },
});
