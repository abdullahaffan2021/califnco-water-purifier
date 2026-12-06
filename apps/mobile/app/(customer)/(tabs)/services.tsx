import React, { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addDoc, collection, doc, getDoc, serverTimestamp } from 'firebase/firestore';
import {
  CALIFNCO_COLORS,
  CALIFNCO_RADII,
  serviceBookingSchema,
  type ServiceRequest,
  type ServiceStatus,
  type ServiceType,
} from '@califnco/shared';
import { auth, db } from '../../../src/services/firebase';
import { useAuthStore } from '../../../src/store/authStore';
import { useMyServices } from '../../../src/hooks/useFirestoreData';
import { Input } from '../../../src/components/ui/Input';
import { Button } from '../../../src/components/ui/Button';
import { StatusBadge } from '../../../src/components/ui/StatusBadge';

type FieldErrors = Partial<
  Record<'productName' | 'preferredDate' | 'addressSnapshot' | 'issueDescription', string>
>;

function getStatusTone(status: ServiceStatus): 'success' | 'warning' | 'error' | 'info' | 'neutral' {
  switch (status) {
    case 'completed':
      return 'success';
    case 'rejected':
    case 'cancelled':
      return 'error';
    case 'requested':
      return 'warning';
    default:
      return 'info';
  }
}

export default function CustomerServicesScreen() {
  const router = useRouter();
  const { profile, firebaseUser } = useAuthStore();
  const { services, loading: servicesLoading, error: servicesError } = useMyServices(profile?.uid);

  const [serviceType, setServiceType] = useState<ServiceType>('installation');
  const [productName, setProductName] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [addressSnapshot, setAddressSnapshot] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [confirmedService, setConfirmedService] = useState<ServiceRequest | null>(null);
  const [selectedService, setSelectedService] = useState<ServiceRequest | null>(null);

  async function handleBookService() {
    if (submitting) return;
    setBanner(null);
    setFieldErrors({});

    const uid = auth.currentUser?.uid || firebaseUser?.uid || profile?.uid;
    if (!uid) {
      setBanner({ type: 'error', text: 'Please sign in again to submit a service request.' });
      return;
    }

    const parsed = serviceBookingSchema.safeParse({
      serviceType,
      productName: productName.trim(),
      preferredDate: preferredDate.trim(),
      addressSnapshot: addressSnapshot.trim(),
      issueDescription: issueDescription.trim(),
    });

    if (!parsed.success) {
      const nextErr: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        if (key && !nextErr[key]) nextErr[key] = issue.message;
      }
      setFieldErrors(nextErr);
      setBanner({
        type: 'error',
        text: parsed.error.issues[0]?.message ?? 'Please correct the highlighted fields.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const ref = await addDoc(collection(db, 'services'), {
        ...parsed.data,
        userId: uid,
        userName: profile?.name || 'Customer',
        customerName: profile?.name || 'Customer',
        customerEmail: profile?.email || firebaseUser?.email || '',
        userPhone: profile?.phone || '',
        status: 'requested',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const confirmed = await getDoc(doc(db, 'services', ref.id));
      if (!confirmed.exists()) {
        throw new Error('Service request write could not be confirmed.');
      }

      const createdRecord = { id: confirmed.id, serviceId: confirmed.id, ...confirmed.data() } as ServiceRequest;

      setProductName('');
      setPreferredDate('');
      setAddressSnapshot('');
      setIssueDescription('');
      setConfirmedService(createdRecord);
      setBanner({ type: 'success', text: 'Service request submitted successfully.' });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      setBanner({
        type: 'error',
        text:
          code === 'permission-denied'
            ? 'Permission denied while saving service request. Please sign in again.'
            : err instanceof Error
              ? err.message
              : 'Failed to submit service request.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Service & AMC Desk</Text>

        {confirmedService ? (
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTag}>SERVICE REQUEST SUBMITTED SUCCESSFULLY</Text>
            <Text style={styles.confirmId}>Request ID: {confirmedService.id}</Text>
            <Text style={styles.confirmLine}>Service Type: {confirmedService.serviceType.toUpperCase()}</Text>
            <Text style={styles.confirmLine}>Product / Model: {confirmedService.productName}</Text>
            <Text style={styles.confirmLine}>Preferred Date: {confirmedService.preferredDate}</Text>
            <Text style={styles.confirmLine}>Address: {confirmedService.addressSnapshot}</Text>
            <View style={{ marginTop: 8 }}>
              <StatusBadge label="Current Status: Requested" tone="warning" />
            </View>
            <View style={styles.confirmBtns}>
              <Button
                title="View My Service Requests"
                variant="secondary"
                onPress={() => setConfirmedService(null)}
                style={{ flex: 1 }}
              />
              <Button
                title="Back to Home"
                variant="outline"
                onPress={() => {
                  setConfirmedService(null);
                  router.push('/(customer)/(tabs)/home');
                }}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Book Technician Visit</Text>
            <View style={styles.typeRow}>
              {(['installation', 'maintenance', 'repair'] as const).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setServiceType(t)}
                  style={[styles.typeChip, serviceType === t && styles.typeChipActive]}
                >
                  <Text style={[styles.typeText, serviceType === t && styles.typeTextActive]}>{t}</Text>
                </Pressable>
              ))}
            </View>

            <Input
              label="Product / Model Name"
              value={productName}
              onChangeText={setProductName}
              placeholder="e.g. Califnco AquaPure Pro 12L"
              error={fieldErrors.productName}
            />
            <Input
              label="Preferred Date (YYYY-MM-DD)"
              value={preferredDate}
              onChangeText={setPreferredDate}
              placeholder="2026-12-20"
              error={fieldErrors.preferredDate}
            />
            <Input
              label="Service Address"
              value={addressSnapshot}
              onChangeText={setAddressSnapshot}
              placeholder="Flat 4B, Anna Nagar, Chennai"
              error={fieldErrors.addressSnapshot}
            />
            <Input
              label="Issue / Request Details"
              value={issueDescription}
              onChangeText={setIssueDescription}
              multiline
              numberOfLines={3}
              placeholder="Describe installation or repair requirement..."
              error={fieldErrors.issueDescription}
            />

            {banner ? (
              <View
                style={[
                  styles.banner,
                  banner.type === 'success' ? styles.bannerSuccess : styles.bannerError,
                ]}
              >
                <Text
                  style={[
                    styles.bannerText,
                    { color: banner.type === 'success' ? CALIFNCO_COLORS.success : CALIFNCO_COLORS.error },
                  ]}
                >
                  {banner.text}
                </Text>
              </View>
            ) : null}

            <Button
              title="Submit Service Request"
              onPress={handleBookService}
              loading={submitting}
              disabled={submitting}
            />
          </View>
        )}

        <Text style={styles.sectionTitle}>Your Service Requests ({services.length})</Text>
        {servicesLoading ? (
          <ActivityIndicator color={CALIFNCO_COLORS.primary} style={{ marginVertical: 16 }} />
        ) : servicesError ? (
          <Text style={[styles.empty, { color: CALIFNCO_COLORS.error }]}>{servicesError}</Text>
        ) : services.length === 0 ? (
          <Text style={styles.empty}>No service requests yet.</Text>
        ) : (
          services.map((srv) => (
            <Pressable key={srv.id} style={styles.srvCard} onPress={() => setSelectedService(srv)}>
              <View style={styles.rowBetween}>
                <Text style={styles.srvTitle}>{srv.productName}</Text>
                <StatusBadge label={srv.status.replace(/_/g, ' ')} tone={getStatusTone(srv.status)} />
              </View>
              <Text style={styles.srvId}>ID: {srv.id}</Text>
              <Text style={styles.srvMeta}>
                {srv.serviceType.toUpperCase()} • Preferred: {srv.preferredDate}
                {srv.scheduledDate ? ` • Scheduled: ${srv.scheduledDate}` : ''}
              </Text>
              <Text style={styles.srvDesc} numberOfLines={2}>
                {srv.issueDescription}
              </Text>
              {srv.assignedTechnicianName ? (
                <Text style={styles.techNote}>Technician: {srv.assignedTechnicianName}</Text>
              ) : null}
            </Pressable>
          ))
        )}
      </ScrollView>

      <Modal visible={Boolean(selectedService)} transparent animationType="fade" onRequestClose={() => setSelectedService(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Service Request Details</Text>
            {selectedService ? (
              <>
                <Text style={styles.srvId}>ID: {selectedService.id}</Text>
                <View style={{ marginVertical: 6 }}>
                  <StatusBadge
                    label={selectedService.status.replace(/_/g, ' ')}
                    tone={getStatusTone(selectedService.status)}
                  />
                </View>
                <Text style={styles.confirmLine}>Type: {selectedService.serviceType.toUpperCase()}</Text>
                <Text style={styles.confirmLine}>Product: {selectedService.productName}</Text>
                <Text style={styles.confirmLine}>Preferred Date: {selectedService.preferredDate}</Text>
                {selectedService.scheduledDate ? (
                  <Text style={styles.confirmLine}>Scheduled Visit: {selectedService.scheduledDate}</Text>
                ) : null}
                {selectedService.assignedTechnicianName ? (
                  <Text style={styles.confirmLine}>
                    Technician: {selectedService.assignedTechnicianName}
                    {selectedService.assignedTechnicianId ? ` (${selectedService.assignedTechnicianId})` : ''}
                  </Text>
                ) : null}
                <Text style={styles.confirmLine}>Address: {selectedService.addressSnapshot}</Text>
                <Text style={[styles.confirmLine, { marginTop: 6 }]}>Issue: {selectedService.issueDescription}</Text>
                {selectedService.rejectionReason ? (
                  <Text style={[styles.confirmLine, { color: CALIFNCO_COLORS.error, marginTop: 6 }]}>
                    Rejection Reason: {selectedService.rejectionReason}
                  </Text>
                ) : null}
                {selectedService.adminNotes || selectedService.technicianNote ? (
                  <Text style={[styles.techNote, { marginTop: 6 }]}>
                    Note: {selectedService.adminNotes || selectedService.technicianNote}
                  </Text>
                ) : null}
              </>
            ) : null}
            <Button title="Close" onPress={() => setSelectedService(null)} style={{ marginTop: 16 }} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  container: { padding: 16, paddingBottom: 36 },
  title: { fontSize: 22, fontWeight: '800', color: CALIFNCO_COLORS.primary, marginBottom: 14 },
  card: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.lg,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    padding: 16,
    marginBottom: 20,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: CALIFNCO_COLORS.primary, marginBottom: 12 },
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  typeChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: CALIFNCO_RADII.sm,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    alignItems: 'center',
  },
  typeChipActive: { backgroundColor: CALIFNCO_COLORS.primary, borderColor: CALIFNCO_COLORS.primary },
  typeText: { fontSize: 12, fontWeight: '600', textTransform: 'capitalize', color: CALIFNCO_COLORS.textPrimary },
  typeTextActive: { color: '#FFFFFF' },
  banner: { padding: 12, borderRadius: CALIFNCO_RADII.md, marginBottom: 12, borderWidth: 1 },
  bannerSuccess: { backgroundColor: CALIFNCO_COLORS.successBg, borderColor: CALIFNCO_COLORS.success },
  bannerError: { backgroundColor: CALIFNCO_COLORS.errorBg, borderColor: CALIFNCO_COLORS.error },
  bannerText: { fontSize: 13, fontWeight: '600' },
  confirmCard: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.lg,
    borderWidth: 1.5,
    borderColor: CALIFNCO_COLORS.secondary,
    padding: 18,
    marginBottom: 20,
  },
  confirmTag: { fontSize: 11, fontWeight: '800', color: CALIFNCO_COLORS.success, letterSpacing: 0.8 },
  confirmId: { fontSize: 14, fontWeight: '800', color: CALIFNCO_COLORS.primary, marginTop: 6, marginBottom: 6 },
  confirmLine: { fontSize: 13, color: CALIFNCO_COLORS.textPrimary, marginTop: 3 },
  confirmBtns: { flexDirection: 'row', gap: 10, marginTop: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: CALIFNCO_COLORS.primary, marginBottom: 10 },
  empty: { color: CALIFNCO_COLORS.textSecondary, fontSize: 13 },
  srvCard: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    padding: 14,
    marginBottom: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  srvTitle: { fontSize: 14, fontWeight: '700', color: CALIFNCO_COLORS.primary, flex: 1, marginRight: 8 },
  srvId: { fontSize: 11, color: CALIFNCO_COLORS.textSecondary, fontFamily: 'monospace', marginBottom: 4 },
  srvMeta: { fontSize: 12, color: CALIFNCO_COLORS.secondary, fontWeight: '600', marginBottom: 4 },
  srvDesc: { fontSize: 13, color: CALIFNCO_COLORS.textPrimary },
  techNote: { fontSize: 12, color: CALIFNCO_COLORS.accent, marginTop: 6, fontWeight: '600' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 31, 58, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: CALIFNCO_COLORS.surface,
    borderRadius: CALIFNCO_RADII.lg,
    padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: CALIFNCO_COLORS.primary, marginBottom: 8 },
});
