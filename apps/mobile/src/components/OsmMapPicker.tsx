import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { WebView } from 'react-native-webview';
import * as Location from 'expo-location';
import { CALIFNCO_COLORS, CALIFNCO_RADII } from '@califnco/shared';
import { Button } from './ui/Button';

export interface OsmLocationResult {
  latitude?: number;
  longitude?: number;
  displayName?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

interface OsmMapPickerProps {
  initialLat?: number;
  initialLng?: number;
  onSelectLocation: (loc: OsmLocationResult) => void;
}

const DEFAULT_CENTER = { lat: 13.0827, lng: 80.2707 };

export function OsmMapPicker({ initialLat, initialLng, onSelectLocation }: OsmMapPickerProps) {
  const [mapCenter, setMapCenter] = useState({
    lat: initialLat ?? DEFAULT_CENTER.lat,
    lng: initialLng ?? DEFAULT_CENTER.lng,
  });
  const [pinnedCoords, setPinnedCoords] = useState<{ lat: number; lng: number } | null>(
    typeof initialLat === 'number' && typeof initialLng === 'number'
      ? { lat: initialLat, lng: initialLng }
      : null
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const html = useMemo(
    () => `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>html,body,#map{margin:0;padding:0;width:100%;height:100%;}</style>
</head>
<body>
  <div id="map"></div>
  <script>
    const map = L.map('map').setView([${mapCenter.lat}, ${mapCenter.lng}], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap'
    }).addTo(map);
    const marker = L.marker([${mapCenter.lat}, ${mapCenter.lng}], { draggable: true }).addTo(map);
    function sendCoords(latlng) {
      const payload = JSON.stringify({ type: 'OSM_PIN', lat: latlng.lat, lng: latlng.lng });
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(payload);
      } else if (window.parent) {
        window.parent.postMessage(payload, '*');
      }
    }
    marker.on('dragend', () => sendCoords(marker.getLatLng()));
    map.on('click', (e) => {
      marker.setLatLng(e.latlng);
      sendCoords(e.latlng);
    });
  </script>
</body>
</html>`,
    [mapCenter.lat, mapCenter.lng]
  );

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const win = globalThis as unknown as {
      addEventListener?: (t: string, cb: (e: { data?: unknown }) => void) => void;
      removeEventListener?: (t: string, cb: (e: { data?: unknown }) => void) => void;
    };
    const handler = (event: { data?: unknown }) => {
      try {
        const parsed = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (parsed?.type === 'OSM_PIN' && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
          setPinnedCoords({ lat: parsed.lat, lng: parsed.lng });
          setMapCenter({ lat: parsed.lat, lng: parsed.lng });
          reverseGeocode(parsed.lat, parsed.lng);
        }
      } catch {
        // ignore unrelated postMessage events
      }
    };
    win.addEventListener?.('message', handler);
    return () => win.removeEventListener?.('message', handler);
  }, []);

  async function reverseGeocode(lat: number, lng: number) {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
        { headers: { 'User-Agent': 'CalifncoWaterPurifier/1.0' } }
      );
      const data = await res.json();
      const addr = data.address || {};
      onSelectLocation({
        latitude: lat,
        longitude: lng,
        displayName: data.display_name,
        city: addr.city || addr.town || addr.village || addr.state_district || '',
        state: addr.state || '',
        pincode: addr.postcode || '',
      });
    } catch {
      onSelectLocation({ latitude: lat, longitude: lng });
    }
  }

  async function handleUseCurrentLocation() {
    setLoading(true);
    setStatusMsg('');
    try {
      if (Platform.OS === 'web') {
        const nav = (globalThis as unknown as {
          navigator?: {
            geolocation?: {
              getCurrentPosition: (
                ok: (pos: { coords: { latitude: number; longitude: number } }) => void,
                err: (e: { code?: number }) => void,
                opts: { enableHighAccuracy: boolean; timeout: number; maximumAge: number }
              ) => void;
            };
          };
        }).navigator;
        if (!nav?.geolocation) {
          setStatusMsg('Browser geolocation is unavailable. You can tap the map or enter your address manually.');
          return;
        }
        const pos = await new Promise<{ coords: { latitude: number; longitude: number } }>((resolve, reject) => {
          nav.geolocation!.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0,
          });
        });
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setMapCenter({ lat, lng });
        setPinnedCoords({ lat, lng });
        await reverseGeocode(lat, lng);
        return;
      }

      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        setStatusMsg('Device location services are disabled. Please enable GPS or enter your address manually.');
        return;
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setStatusMsg('Location permission denied. You can tap the map or enter your address manually.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      setMapCenter({ lat, lng });
      setPinnedCoords({ lat, lng });
      await reverseGeocode(lat, lng);
    } catch (err) {
      const code = (err as { code?: number })?.code;
      if (code === 1) {
        setStatusMsg(
          'Location permission denied. Enable location access in your browser site settings, or enter your address manually below.'
        );
      } else if (code === 3) {
        setStatusMsg('Location request timed out. Tap the map or enter your address manually.');
      } else {
        setStatusMsg('Unable to fetch GPS location. You can still enter and save your address manually.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch() {
    if (!searchQuery.trim()) return;
    setLoading(true);
    setStatusMsg('');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(searchQuery)}`,
        { headers: { 'User-Agent': 'CalifncoWaterPurifier/1.0' } }
      );
      const list = await res.json();
      if (!Array.isArray(list) || list.length === 0) {
        setStatusMsg('Location not found. Try a nearby landmark or enter your address manually.');
        return;
      }
      const lat = parseFloat(list[0].lat);
      const lng = parseFloat(list[0].lon);
      setMapCenter({ lat, lng });
      setPinnedCoords({ lat, lng });
      await reverseGeocode(lat, lng);
    } catch {
      setStatusMsg('Map search unavailable. You can tap on the map or enter your address manually.');
    } finally {
      setLoading(false);
    }
  }

  function handleClearPin() {
    setPinnedCoords(null);
    onSelectLocation({ latitude: undefined, longitude: undefined });
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchRow}>
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search area, street or pincode (optional)..."
          placeholderTextColor={CALIFNCO_COLORS.textSecondary}
          style={styles.searchInput}
        />
        <Button title="Find" onPress={handleSearch} style={styles.findBtn} />
      </View>

      <Button
        title="Use Current GPS Location (Optional)"
        variant="outline"
        onPress={handleUseCurrentLocation}
        loading={loading}
        style={styles.gpsBtn}
      />

      {statusMsg ? <Text style={styles.status}>{statusMsg}</Text> : null}

      <View style={styles.mapBox}>
        {loading ? (
          <View style={styles.loader}>
            <ActivityIndicator color={CALIFNCO_COLORS.primary} />
          </View>
        ) : Platform.OS === 'web' ? (
          <iframe title="OpenStreetMap Picker" srcDoc={html} style={{ width: '100%', height: '100%', border: 0 }} />
        ) : (
          <WebView
            source={{ html }}
            style={styles.webview}
            onMessage={(e) => {
              try {
                const parsed = JSON.parse(e.nativeEvent.data);
                if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
                  setMapCenter({ lat: parsed.lat, lng: parsed.lng });
                  setPinnedCoords({ lat: parsed.lat, lng: parsed.lng });
                  reverseGeocode(parsed.lat, parsed.lng);
                }
              } catch {
                // ignore malformed message
              }
            }}
          />
        )}
      </View>

      <View style={styles.coordsRow}>
        <Text style={styles.coordsText}>
          {pinnedCoords
            ? `Pinned: ${pinnedCoords.lat.toFixed(5)}, ${pinnedCoords.lng.toFixed(5)} (OpenStreetMap)`
            : 'No GPS coordinates pinned (optional — manual address entry works without GPS)'}
        </Text>
        {pinnedCoords ? (
          <Pressable onPress={handleClearPin}>
            <Text style={styles.clearPin}>Clear Pin</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    height: 46,
    backgroundColor: CALIFNCO_COLORS.surface,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    borderRadius: CALIFNCO_RADII.md,
    paddingHorizontal: 12,
    color: CALIFNCO_COLORS.textPrimary,
  },
  findBtn: {
    minWidth: 72,
  },
  gpsBtn: {
    marginBottom: 8,
  },
  status: {
    fontSize: 12,
    color: CALIFNCO_COLORS.warning,
    marginBottom: 8,
    lineHeight: 17,
  },
  mapBox: {
    height: 220,
    borderRadius: CALIFNCO_RADII.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    backgroundColor: CALIFNCO_COLORS.surfaceMuted,
  },
  webview: {
    flex: 1,
  },
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coordsRow: {
    marginTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  coordsText: {
    flex: 1,
    fontSize: 11,
    color: CALIFNCO_COLORS.textSecondary,
  },
  clearPin: {
    fontSize: 11,
    fontWeight: '700',
    color: CALIFNCO_COLORS.error,
  },
});
