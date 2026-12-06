import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CALIFNCO_COLORS, CALIFNCO_RADII, loginSchema } from '@califnco/shared';
import { useAuthStore } from '../../src/store/authStore';
import { Input } from '../../src/components/ui/Input';
import { Button } from '../../src/components/ui/Button';

export default function LoginScreen() {
  const { login, loading } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function handleLogin() {
    setError('');
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid credentials');
      return;
    }
    try {
      await login(parsed.data.email, parsed.data.password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.brandBox}>
            <Text style={styles.brandTag}>PURE WATER TECHNOLOGY</Text>
            <Text style={styles.brandTitle}>Califnco</Text>
            <Text style={styles.subtitle}>
              Sign in to shop water purifiers, book service, or manage wholesale dealer orders.
            </Text>
          </View>

          <View style={styles.card}>
            <Input
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="you@example.com"
            />
            <Input
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Enter password"
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Button title="Sign In" onPress={handleLogin} loading={loading} style={{ marginTop: 8 }} />

            <Link href="/(auth)/forgot-password" asChild>
              <Pressable style={styles.forgotLink}>
                <Text style={styles.linkText}>Forgot Password?</Text>
              </Pressable>
            </Link>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerLabel}>New to Califnco?</Text>
            <View style={styles.registerRow}>
              <Link href="/(auth)/register-customer" asChild>
                <Pressable style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Customer Sign Up</Text>
                </Pressable>
              </Link>
              <Link href="/(auth)/register-dealer" asChild>
                <Pressable style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Dealer Application</Text>
                </Pressable>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  container: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  brandBox: { marginBottom: 24 },
  brandTag: { fontSize: 11, fontWeight: '800', letterSpacing: 1.5, color: CALIFNCO_COLORS.secondary },
  brandTitle: { fontSize: 32, fontWeight: '800', color: CALIFNCO_COLORS.primary, marginTop: 4 },
  subtitle: { fontSize: 14, color: CALIFNCO_COLORS.textSecondary, marginTop: 8, lineHeight: 20 },
  card: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
  },
  error: { color: CALIFNCO_COLORS.error, fontSize: 13, marginBottom: 8, fontWeight: '600' },
  forgotLink: { alignSelf: 'flex-end', marginTop: 14 },
  linkText: { color: CALIFNCO_COLORS.accent, fontWeight: '600', fontSize: 13 },
  footer: { marginTop: 24, alignItems: 'center' },
  footerLabel: { fontSize: 13, color: CALIFNCO_COLORS.textSecondary, marginBottom: 12 },
  registerRow: { flexDirection: 'row', gap: 12, width: '100%' },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.primary,
    alignItems: 'center',
    backgroundColor: CALIFNCO_COLORS.surface,
  },
  secondaryBtnText: { color: CALIFNCO_COLORS.primary, fontWeight: '700', fontSize: 13 },
});
