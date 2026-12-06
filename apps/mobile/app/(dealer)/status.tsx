import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CALIFNCO_COLORS, CALIFNCO_RADII } from '@califnco/shared';
import { useAuthStore } from '../../src/store/authStore';
import { StatusBadge } from '../../src/components/ui/StatusBadge';
import { Button } from '../../src/components/ui/Button';

export default function DealerStatusScreen() {
  const { profile, dealerApplication, logout } = useAuthStore();
  const status = profile?.dealerStatus ?? 'pending';
  const isRejected = status === 'rejected';

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.card}>
          <StatusBadge
            label={isRejected ? 'Application Rejected' : 'Pending Admin Approval'}
            tone={isRejected ? 'error' : 'warning'}
          />
          <Text style={styles.title}>
            {isRejected ? 'Dealer Application Not Approved' : 'Dealer Verification in Progress'}
          </Text>
          <Text style={styles.desc}>
            {isRejected
              ? dealerApplication?.rejectionReason ||
                'Your dealer application was rejected by the administrator.'
              : 'Your business credentials are under review by the Califnco Admin team. Once approved, wholesale pricing and bulk ordering will unlock automatically.'}
          </Text>

          {dealerApplication ? (
            <View style={styles.details}>
              <Text style={styles.detailRow}>Business: {dealerApplication.businessName}</Text>
              <Text style={styles.detailRow}>GSTIN: {dealerApplication.gstNumber}</Text>
              <Text style={styles.detailRow}>
                Location: {dealerApplication.city}, {dealerApplication.state} - {dealerApplication.pincode}
              </Text>
            </View>
          ) : null}

          <Button title="Sign Out" variant="outline" onPress={logout} style={{ marginTop: 20 }} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  container: { flex: 1, padding: 24, justifyContent: 'center' },
  card: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.lg,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    padding: 22,
  },
  title: { fontSize: 20, fontWeight: '800', color: CALIFNCO_COLORS.primary, marginTop: 14 },
  desc: { fontSize: 14, color: CALIFNCO_COLORS.textSecondary, marginTop: 8, lineHeight: 21 },
  details: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: CALIFNCO_COLORS.surfaceMuted,
    gap: 4,
  },
  detailRow: { fontSize: 13, color: CALIFNCO_COLORS.textPrimary, fontWeight: '600' },
});
