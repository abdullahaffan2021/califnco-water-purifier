import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addDoc, collection, doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { addressSchema, CALIFNCO_COLORS, CALIFNCO_RADII, type Address } from '@califnco/shared';
import { auth, db } from '../../services/firebase';
import { useAuthStore } from '../../store/authStore';
import { useAddressStore } from '../../store/addressStore';
import { OsmMapPicker } from '../../components/OsmMapPicker';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

const LABEL_PRESETS = ['Home', 'Office', 'Other'] as const;

type FieldErrors = Partial<
  Record<'label' | 'recipientName' | 'phone' | 'line1' | 'city' | 'state' | 'pincode', string>
>;

export function AddressPickerView({ fallbackPath = '/(customer)/checkout' }: { fallbackPath?: string }) {
  const router = useRouter();
  const { addressId, returnTo } = useLocalSearchParams<{ addressId?: string; returnTo?: string }>();
  const { profile, firebaseUser } = useAuthStore();
  const { setSelectedAddressId, setOptimisticAddress } = useAddressStore();
  const navigatedRef = useRef(false);

  const [labelPreset, setLabelPreset] = useState<'Home' | 'Office' | 'Other'>('Home');
  const [customLabel, setCustomLabel] = useState('');
  const [recipientName, setRecipientName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [coords, setCoords] = useState<{ latitude?: number; longitude?: number }>({});
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!addressId) return;
    getDoc(doc(db, 'addresses', addressId))
      .then((snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Address;
        if (data.label === 'Home' || data.label === 'Office') {
          setLabelPreset(data.label);
        } else {
          setLabelPreset('Other');
          setCustomLabel(data.label);
        }
        setRecipientName(data.recipientName || '');
        setPhone(data.phone || '');
        setLine1(data.line1 || '');
        setCity(data.city || '');
        setState(data.state || '');
        setPincode(data.pincode || '');
        if (typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          setCoords({ latitude: data.latitude, longitude: data.longitude });
        }
      })
      .catch(() => {});
  }, [addressId]);

  async function handleSave() {
    if (saving) return;
    setBanner(null);
    setFieldErrors({});

    const currentUid = auth.currentUser?.uid || firebaseUser?.uid || profile?.uid;
    if (!currentUid) {
      setBanner({ type: 'error', text: 'Please sign in again to save your address.' });
      return;
    }

    const effectiveLabel = labelPreset === 'Other' ? customLabel.trim() || 'Other' : labelPreset;

    const candidate = {
      label: effectiveLabel,
      recipientName: recipientName.trim(),
      phone: phone.trim(),
      line1: line1.trim(),
      city: city.trim(),
      state: state.trim(),
      pincode: pincode.trim(),
      ...(typeof coords.latitude === 'number' && typeof coords.longitude === 'number'
        ? { latitude: coords.latitude, longitude: coords.longitude }
        : {}),
      isDefault: true,
    };

    const parsed = addressSchema.safeParse(candidate);
    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      const firstIssue = parsed.error.issues[0];
      const fieldLabel = firstIssue?.path?.length ? `${firstIssue.path.join('.')}: ` : '';
      setBanner({
        type: 'error',
        text: firstIssue ? `${fieldLabel}${firstIssue.message}` : 'Please correct the highlighted fields.',
      });
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        label: parsed.data.label,
        recipientName: parsed.data.recipientName,
        phone: parsed.data.phone,
        line1: parsed.data.line1,
        city: parsed.data.city,
        state: parsed.data.state,
        pincode: parsed.data.pincode,
        isDefault: parsed.data.isDefault,
        uid: currentUid,
        updatedAt: serverTimestamp(),
      };
      if (typeof parsed.data.latitude === 'number' && typeof parsed.data.longitude === 'number') {
        payload.latitude = parsed.data.latitude;
        payload.longitude = parsed.data.longitude;
      }

      let savedId = addressId || '';
      let savedDocData: Address | null = null;

      if (addressId) {
        const ref = doc(db, 'addresses', addressId);
        await updateDoc(ref, payload);
        const confirmed = await getDoc(ref);
        if (confirmed.exists()) {
          savedDocData = { id: confirmed.id, ...confirmed.data() } as Address;
        }
      } else {
        const ref = await addDoc(collection(db, 'addresses'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        const confirmed = await getDoc(ref);
        if (!confirmed.exists()) {
          throw new Error('Address write could not be confirmed.');
        }
        savedId = confirmed.id;
        savedDocData = { id: confirmed.id, ...confirmed.data() } as Address;
      }

      if (savedId) {
        setSelectedAddressId(savedId);
      }
      if (savedDocData) {
        setOptimisticAddress(savedDocData);
      }

      setBanner({ type: 'success', text: 'Delivery address saved successfully.' });

      if (!navigatedRef.current) {
        navigatedRef.current = true;
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace((returnTo || fallbackPath) as never);
        }
      }
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'permission-denied') {
        setBanner({
          type: 'error',
          text: 'Permission denied while saving address to Firestore. Please ensure you are signed in.',
        });
      } else if (code === 'unavailable' || code === 'network-request-failed') {
        setBanner({
          type: 'error',
          text: 'Unable to save your address. Please check your connection and try again.',
        });
      } else {
        setBanner({
          type: 'error',
          text: err instanceof Error ? err.message : 'Unable to save your address. Please try again.',
        });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Pressable
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace((returnTo || fallbackPath) as never);
            }
          }}
          style={styles.backBtn}
        >
          <Text style={styles.backText}>← Cancel</Text>
        </Pressable>

        <Text style={styles.title}>{addressId ? 'Edit Delivery Address' : 'Select Delivery Location'}</Text>

        <OsmMapPicker
          initialLat={coords.latitude}
          initialLng={coords.longitude}
          onSelectLocation={(loc) => {
            setCoords({ latitude: loc.latitude, longitude: loc.longitude });
            if (loc.displayName && !line1) setLine1(loc.displayName.slice(0, 100));
            if (loc.city) setCity(loc.city);
            if (loc.state) setState(loc.state);
            if (loc.pincode) setPincode(loc.pincode);
          }}
        />

        <View style={styles.card}>
          <Text style={styles.labelHeading}>Address Label</Text>
          <View style={styles.labelRow}>
            {LABEL_PRESETS.map((preset) => {
              const active = labelPreset === preset;
              return (
                <Pressable
                  key={preset}
                  onPress={() => setLabelPreset(preset)}
                  style={[styles.labelChip, active && styles.labelChipActive]}
                >
                  <Text style={[styles.labelChipText, active && styles.labelChipTextActive]}>{preset}</Text>
                </Pressable>
              );
            })}
          </View>
          {labelPreset === 'Other' ? (
            <Input
              label="Custom Label"
              value={customLabel}
              onChangeText={setCustomLabel}
              placeholder="e.g. Warehouse, Parents Home"
              error={fieldErrors.label}
            />
          ) : null}

          <Input
            label="Recipient Name"
            value={recipientName}
            onChangeText={setRecipientName}
            placeholder="Full name"
            error={fieldErrors.recipientName}
          />
          <Input
            label="Phone Number (10 digits)"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            maxLength={10}
            placeholder="9876543210"
            error={fieldErrors.phone}
          />
          <Input
            label="Street / House / Building"
            value={line1}
            onChangeText={setLine1}
            placeholder="Flat 4B, Lake View Road"
            error={fieldErrors.line1}
          />
          <Input label="City" value={city} onChangeText={setCity} placeholder="Chennai" error={fieldErrors.city} />
          <Input label="State" value={state} onChangeText={setState} placeholder="Tamil Nadu" error={fieldErrors.state} />
          <Input
            label="Pincode (6 digits)"
            value={pincode}
            onChangeText={setPincode}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="600001"
            error={fieldErrors.pincode}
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

          <Button title="Save Delivery Address" onPress={handleSave} loading={saving} disabled={saving} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CALIFNCO_COLORS.background },
  container: { padding: 16, paddingBottom: 40 },
  backBtn: { marginBottom: 8 },
  backText: { fontSize: 14, fontWeight: '700', color: CALIFNCO_COLORS.primary },
  title: { fontSize: 22, fontWeight: '800', color: CALIFNCO_COLORS.primary, marginBottom: 12 },
  card: {
    backgroundColor: CALIFNCO_COLORS.surface,
    padding: 16,
    borderRadius: CALIFNCO_RADII.lg,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
  },
  labelHeading: { fontSize: 13, fontWeight: '600', color: CALIFNCO_COLORS.textPrimary, marginBottom: 8 },
  labelRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  labelChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: CALIFNCO_RADII.md,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    alignItems: 'center',
    backgroundColor: CALIFNCO_COLORS.surface,
  },
  labelChipActive: { backgroundColor: CALIFNCO_COLORS.primary, borderColor: CALIFNCO_COLORS.primary },
  labelChipText: { fontSize: 13, fontWeight: '700', color: CALIFNCO_COLORS.textPrimary },
  labelChipTextActive: { color: '#FFFFFF' },
  banner: {
    padding: 12,
    borderRadius: CALIFNCO_RADII.md,
    marginBottom: 12,
    borderWidth: 1,
  },
  bannerSuccess: { backgroundColor: CALIFNCO_COLORS.successBg, borderColor: CALIFNCO_COLORS.success },
  bannerError: { backgroundColor: CALIFNCO_COLORS.errorBg, borderColor: CALIFNCO_COLORS.error },
  bannerText: { fontSize: 13, fontWeight: '600' },
});
