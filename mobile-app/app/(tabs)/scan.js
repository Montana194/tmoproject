import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, Image, Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { scanLicense } from '../../src/api/drivers';
import { errorMessage } from '../../src/api/client';

async function runCloudOcr(base64Data, mimeType = 'image/jpeg') {
  const form = new FormData();
  form.append('base64Image', `data:${mimeType};base64,${base64Data}`);
  form.append('language', 'eng');
  form.append('isOverlayRequired', 'false');
  form.append('OCREngine', '2');

  const response = await fetch('https://api.ocr.space/parse/image', {
    method: 'POST',
    headers: {
      apikey: 'helloworld',
    },
    body: form,
  });

  if (!response.ok) {
    throw new Error('OCR service unavailable.');
  }

  const json = await response.json();
  const parsed = json?.ParsedResults?.[0]?.ParsedText || '';
  return parsed.trim();
}

export default function ScanLicenseScreen() {
  const [photoUri, setPhotoUri] = useState('');
  const [licenseInput, setLicenseInput] = useState('');
  const [rawText, setRawText] = useState('');
  const [scanning, setScanning] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function verifyWithBackend(ocrText, manualLicense = '') {
    setBusy(true);
    setError('');
    try {
      const res = await scanLicense({
        license_number: manualLicense,
        raw_text: ocrText,
      });
      const data = res.data.data;
      setResult(data);
      if (data.detected_license && !manualLicense) {
        setLicenseInput(data.detected_license);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function processImageAsset(asset) {
    if (!asset) return;
    setPhotoUri(asset.uri);
    setResult(null);
    setError('');
    setRawText('');
    setLicenseInput('');

    if (!asset.base64) {
      setError('Photo captured, but image data could not be read. Enter license number below.');
      return;
    }

    setScanning(true);
    setStatusText('Analyzing license photo with AI OCR…');
    try {
      const extracted = await runCloudOcr(asset.base64, asset.mimeType || 'image/jpeg');
      setRawText(extracted);
      setStatusText('Matching with Bongabong TMO registry…');
      await verifyWithBackend(extracted, '');
    } catch (e) {
      setError('Could not auto-read text from the photo. Please retake in better lighting or type the license number below.');
    } finally {
      setScanning(false);
      setStatusText('');
    }
  }

  async function handleCaptureCamera() {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera Permission', 'Please allow camera access so TrafficGuard can scan licenses.');
        return;
      }
      const picked = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.6,
        base64: true,
      });
      if (!picked.canceled && picked.assets?.[0]) {
        await processImageAsset(picked.assets[0]);
      }
    } catch (e) {
      setError('Unable to open camera on this device.');
    }
  }

  async function handlePickGallery() {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Photo Permission', 'Please allow photo library access to pick a license image.');
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.6,
        base64: true,
      });
      if (!picked.canceled && picked.assets?.[0]) {
        await processImageAsset(picked.assets[0]);
      }
    } catch (e) {
      setError('Unable to open photo gallery.');
    }
  }

  function handleManualVerify() {
    if (!licenseInput.trim() && !rawText.trim()) {
      setError('Capture a license photo or enter a license number first.');
      return;
    }
    verifyWithBackend(rawText.trim(), licenseInput.trim());
  }

  function reset() {
    setPhotoUri('');
    setLicenseInput('');
    setRawText('');
    setResult(null);
    setError('');
    setStatusText('');
  }

  const driver = result?.driver;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#F3F4F6' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.badgeRow}>
            <View style={styles.aiBadge}>
              <Text style={styles.aiBadgeText}>AI OCR · COMPUTER VISION</Text>
            </View>
            {(result || licenseInput || photoUri) ? (
              <TouchableOpacity onPress={reset}>
                <Text style={styles.resetText}>Reset</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <Text style={styles.title}>Scan Driver’s License or Plate</Text>
          <Text style={styles.sub}>
            Use your camera to scan an LTO Driver’s License or vehicle plate. AI OCR extracts the license number and verifies violation history instantly.
          </Text>

          <View style={styles.btnStack}>
            <TouchableOpacity
              style={[styles.primaryBtn, (scanning || busy) && { opacity: 0.65 }]}
              onPress={handleCaptureCamera}
              disabled={scanning || busy}
            >
              <Text style={styles.primaryBtnText}>
                {scanning ? 'Scanning with AI…' : '📷 Capture License / Plate Photo'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryBtn, (scanning || busy) && { opacity: 0.65 }]}
              onPress={handlePickGallery}
              disabled={scanning || busy}
            >
              <Text style={styles.secondaryBtnText}>🖼️ Choose Photo from Gallery</Text>
            </TouchableOpacity>
          </View>

          {!!photoUri && (
            <Image source={{ uri: photoUri }} style={styles.preview} resizeMode="cover" />
          )}

          {(scanning || !!statusText) && (
            <View style={styles.statusRowBox}>
              <ActivityIndicator size="small" color="#1B4FD8" />
              <Text style={styles.statusText}>{statusText || 'Processing…'}</Text>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Detected License / Plate Number</Text>
          <TextInput
            style={styles.input}
            value={licenseInput}
            onChangeText={(v) => setLicenseInput(v.toUpperCase())}
            placeholder="e.g. D01-23-456789"
            autoCapitalize="characters"
            placeholderTextColor="#9CA3AF"
          />

          {!!rawText && (
            <View style={styles.rawBox}>
              <Text style={styles.rawLabel}>Extracted OCR Text:</Text>
              <Text style={styles.rawContent} numberOfLines={4}>{rawText}</Text>
            </View>
          )}

          {!!error && <Text style={styles.errorText}>{error}</Text>}

          <TouchableOpacity
            style={[styles.primaryBtn, (busy || scanning) && { opacity: 0.65 }]}
            onPress={handleManualVerify}
            disabled={busy || scanning}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>🔍 Verify Driver Record</Text>
            )}
          </TouchableOpacity>
        </View>

        {driver && (
          <View style={styles.card}>
            <View style={styles.driverHeader}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {(driver.first_name?.[0] || '') + (driver.last_name?.[0] || '')}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.driverName}>{driver.first_name} {driver.last_name}</Text>
                <View style={styles.statusRow}>
                  <View style={[styles.statusBadge, driver.status === 'pending' || driver.deleted_at ? styles.badgeAmber : styles.badgeGreen]}>
                    <Text style={styles.statusBadgeText}>
                      {driver.deleted_at ? 'Inactive' : driver.status === 'pending' ? 'Pending Approval' : 'Verified Active'}
                    </Text>
                  </View>
                  {result.repeat_offender && (
                    <View style={[styles.statusBadge, styles.badgeRed]}>
                      <Text style={styles.statusBadgeText}>⚠ Repeat Offender ({driver.tickets_count})</Text>
                    </View>
                  )}
                </View>
              </View>
            </View>

            <Text style={styles.detailRow}>License: <Text style={styles.detailVal}>{driver.license_number}</Text></Text>
            <Text style={styles.detailRow}>Contact: <Text style={styles.detailVal}>{driver.phone}</Text></Text>
            <Text style={styles.detailRow}>Total Tickets: <Text style={styles.detailVal}>{driver.tickets_count}</Text></Text>

            {!driver.deleted_at && driver.status !== 'pending' && (
              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 14 }]}
                onPress={() => router.push({ pathname: '/(tabs)/issue', params: { driver_id: String(driver.id) } })}
              >
                <Text style={styles.primaryBtnText}>+ Issue Traffic Ticket →</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {result && result.scan_status === 'not_found' && (
          <View style={styles.card}>
            <Text style={styles.notFoundTitle}>No Matching Driver Found</Text>
            <Text style={styles.sub}>
              No registered driver matched "{result.detected_license || licenseInput || 'the scanned photo'}". Drivers must create an account at tmotrafficguard.online and be confirmed by the Administrator.
            </Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  badgeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  aiBadge: { backgroundColor: '#DBEAFE', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  aiBadgeText: { color: '#1D4ED8', fontSize: 11, fontWeight: '700' },
  resetText: { color: '#1B4FD8', fontWeight: '600', fontSize: 13 },
  title: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 4 },
  sub: { fontSize: 13, color: '#6B7280', marginBottom: 14, lineHeight: 19 },
  btnStack: { gap: 10 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 12,
    fontSize: 15, color: '#111827', marginBottom: 12, backgroundColor: '#F9FAFB',
  },
  primaryBtn: { backgroundColor: '#1B4FD8', borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  secondaryBtn: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  secondaryBtnText: { color: '#1D4ED8', fontWeight: '700', fontSize: 14 },
  preview: { width: '100%', height: 190, borderRadius: 10, marginTop: 14, borderWidth: 1, borderColor: '#E5E7EB' },
  statusRowBox: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, backgroundColor: '#EFF6FF', padding: 10, borderRadius: 8 },
  statusText: { color: '#1D4ED8', fontSize: 13, fontWeight: '600' },
  rawBox: { backgroundColor: '#F9FAFB', borderRadius: 8, padding: 10, marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  rawLabel: { fontSize: 11, fontWeight: '700', color: '#6B7280', marginBottom: 4 },
  rawContent: { fontSize: 12, color: '#374151' },
  errorText: { color: '#DC2626', fontSize: 13, marginBottom: 10 },
  driverHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#1B4FD8', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  driverName: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 4 },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeGreen: { backgroundColor: '#D1FAE5' },
  badgeAmber: { backgroundColor: '#FEF3C7' },
  badgeRed: { backgroundColor: '#FEE2E2' },
  statusBadgeText: { fontSize: 11, fontWeight: '700', color: '#111827' },
  detailRow: { fontSize: 14, color: '#4B5563', marginBottom: 4 },
  detailVal: { fontWeight: '600', color: '#111827' },
  notFoundTitle: { fontSize: 16, fontWeight: '700', color: '#B45309', marginBottom: 6 },
});
