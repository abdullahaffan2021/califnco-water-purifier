import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CALIFNCO_COLORS, CALIFNCO_RADII } from '@califnco/shared';
import { useAuthStore } from '../../src/store/authStore';
import { Input } from '../../src/components/ui/Input';
import { Button } from '../../src/components/ui/Button';

export default function ForgotPasswordScreen() {
  const { resetPassword } = useAuthStore();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleReset() {
    setError('');
    setMessage('');
    if (!email.trim()) {
      setError('Enter your registered email address');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(email);
      setMessage('Password reset email sent. Check your inbox.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.title}>Reset Password</Text>
        <Text style={styles.subtitle}>We will send a secure password reset link to your email.</Text>
        <View style={styles.card}>
          <Input
            label="Email Address"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {message ? <Text style={styles.success}>{message}</Text> : null}
          <Button title="Send Reset Link" onPress={handleReset} loading={loading} />
        </View>
        <Link href="/(auth)/login" style={styles.backLink}>
          Return to Sign In
        </Link>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  container: { flex: 1, padding: 24, justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '800', color: CALIFNCO_COLORS.primary },
  subtitle: { fontSize: 14, color: CALIFNCO_COLORS.textSecondary, marginTop: 4, marginBottom: 20 },
  card: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
  },
  error: { color: CALIFNCO_COLORS.error, fontSize: 13, marginBottom: 8 },
  success: { color: CALIFNCO_COLORS.success, fontSize: 13, marginBottom: 8 },
  backLink: { marginTop: 20, textAlign: 'center', color: CALIFNCO_COLORS.accent, fontWeight: '600' },
});
