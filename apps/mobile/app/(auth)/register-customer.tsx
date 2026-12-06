import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CALIFNCO_COLORS, CALIFNCO_RADII, customerRegisterSchema } from '@califnco/shared';
import { useAuthStore } from '../../src/store/authStore';
import { Input } from '../../src/components/ui/Input';
import { Button } from '../../src/components/ui/Button';

export default function RegisterCustomerScreen() {
  const { registerCustomer, loading } = useAuthStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function handleRegister() {
    setError('');
    const parsed = customerRegisterSchema.safeParse({ name, email, phone, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check your details');
      return;
    }
    try {
      await registerCustomer(parsed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Create Customer Account</Text>
        <Text style={styles.subtitle}>Shop genuine Califnco purifiers, filters & book service.</Text>

        <View style={styles.card}>
          <Input label="Full Name" value={name} onChangeText={setName} placeholder="Arjun Kumar" />
          <Input
            label="Email Address"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="arjun@example.com"
          />
          <Input
            label="Mobile Number (10 digits)"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            maxLength={10}
            placeholder="9876543210"
          />
          <Input
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Minimum 6 characters"
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button title="Create Account" onPress={handleRegister} loading={loading} />
        </View>

        <Link href="/(auth)/login" style={styles.backLink}>
          Already have an account? Sign In
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  container: { padding: 24 },
  title: { fontSize: 24, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  subtitle: { fontSize: 14, color: CALIFNCO_COLORS.textSecondary, marginTop: 4, marginBottom: 20 },
  card: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
  },
  error: { color: CALIFNCO_COLORS.error, fontSize: 13, marginBottom: 10, fontWeight: '600' },
  backLink: { marginTop: 20, textAlign: 'center', color: CALIFNCO_COLORS.accent, fontWeight: '600' },
});
