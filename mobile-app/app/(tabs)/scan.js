import { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, Image, Alert, Switch, Animated,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { quickCreateRoadsideDriver, scanLicense } from '../../src/api/drivers';
import client, { errorMessage } from '../../src/api/client';

function IdScanSkeletonCard({ statusLabel }) {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 650, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={skeletonStyles.card}>
      <View style={skeletonStyles.topRow}>
        <Animated.View style={[skeletonStyles.pill, { opacity: pulse }]} />
        <Text style={skeletonStyles.label}>{statusLabel || 'AI Identifying ID & Driver Record…'}</Text>
      </View>

      <View style={skeletonStyles.headerRow}>
        <Animated.View style={[skeletonStyles.avatar, { opacity: pulse }]} />
        <View style={{ flex: 1, gap: 8 }}>
          <Animated.View style={[skeletonStyles.lineLg, { opacity: pulse }]} />
          <Animated.View style={[skeletonStyles.lineMd, { opacity: pulse }]} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Animated.View style={[skeletonStyles.badge, { opacity: pulse }]} />
            <Animated.View style={[skeletonStyles.badgeWide, { opacity: pulse }]} />
          </View>
        </View>
      </View>

      <View style={skeletonStyles.gridRow}>
        <Animated.View style={[skeletonStyles.statBox, { opacity: pulse }]} />
        <Animated.View style={[skeletonStyles.statBox, { opacity: pulse }]} />
      </View>

      <Animated.View style={[skeletonStyles.lineFull, { opacity: pulse }]} />
      <Animated.View style={[skeletonStyles.lineShort, { opacity: pulse }]} />
      <Animated.View style={[skeletonStyles.buttonBar, { opacity: pulse }]} />
    </View>
  );
}

const skeletonStyles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    shadowColor: '#1B4FD8',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  pill: {
    width: 10,
    height: 10,
    borderRadius: 99,
    backgroundColor: '#2563EB',
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E40AF',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#E2E8F0',
  },
  lineLg: {
    height: 16,
    width: '72%',
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  lineMd: {
    height: 12,
    width: '50%',
    borderRadius: 6,
    backgroundColor: '#E5E7EB',
  },
  badge: {
    height: 20,
    width: 78,
    borderRadius: 99,
    backgroundColor: '#DBEAFE',
  },
  badgeWide: {
    height: 20,
    width: 112,
    borderRadius: 99,
    backgroundColor: '#E2E8F0',
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  statBox: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  lineFull: {
    height: 12,
    width: '92%',
    borderRadius: 6,
    backgroundColor: '#E5E7EB',
    marginBottom: 8,
  },
  lineShort: {
    height: 12,
    width: '65%',
    borderRadius: 6,
    backgroundColor: '#E5E7EB',
    marginBottom: 14,
  },
  buttonBar: {
    height: 44,
    width: '100%',
    borderRadius: 10,
    backgroundColor: '#DBEAFE',
  },
});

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

const emptyQuickForm = {
  first_name: '',
  last_name: '',
  license_number: '',
  phone: '',
  date_of_birth: '1995-01-01',
  address: 'Bongabong, Oriental Mindoro',
};

export default function ScanLicenseScreen() {
  const [photoUri, setPhotoUri] = useState('');
  const [licenseInput, setLicenseInput] = useState('');
  const [rawText, setRawText] = useState('');
  const [scanning, setScanning] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [mlRisk, setMlRisk] = useState(null);

  // Quick Roadside Profile & Ticket state
  const [showQuickForm, setShowQuickForm] = useState(false);
  const [noLicense, setNoLicense] = useState(false);
  const [quickForm, setQuickForm] = useState(emptyQuickForm);
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickError, setQuickError] = useState('');

  function applyExtractedProfile(data, fallbackLicense = '') {
    const prof = data?.extracted_profile || {};
    const detectedLic = data?.detected_license || fallbackLicense || '';
    setQuickForm(prev => ({
      ...prev,
      first_name: prof.first_name || prev.first_name || '',
      last_name: prof.last_name || prev.last_name || '',
      license_number: detectedLic || prof.license_number || prev.license_number || '',
      date_of_birth: prof.date_of_birth || prev.date_of_birth || '1995-01-01',
      address: prof.address || prev.address || 'Bongabong, Oriental Mindoro',
    }));
  }

  async function verifyWithBackend(ocrText, manualLicense = '') {
    setBusy(true);
    setError('');
    setMlRisk(null);
    setStatusText('Identifying ID & checking Bongabong TMO registry…');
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
      if (data.driver?.id) {
        try {
          const mlRes = await client.get(`/api/mobile/ml/driver-risk/${data.driver.id}`);
          setMlRisk(mlRes.data?.data || null);
        } catch (_) {}
      }
      if (data.scan_status === 'not_found') {
        applyExtractedProfile(data, manualLicense);
        setShowQuickForm(true);
      } else {
        setShowQuickForm(false);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      setStatusText('');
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
      setError('Photo captured. Fill in the Quick Roadside Profile below to issue a ticket.');
      setShowQuickForm(true);
      return;
    }

    setScanning(true);
    setStatusText('Analyzing ID / license photo with AI OCR…');
    try {
      const extracted = await runCloudOcr(asset.base64, asset.mimeType || 'image/jpeg');
      setRawText(extracted);
      setStatusText('Matching with Bongabong TMO registry…');
      await verifyWithBackend(extracted, '');
    } catch (e) {
      setError('Could not auto-read text from the photo. You can fill in the Quick Roadside Profile below.');
      setShowQuickForm(true);
    } finally {
      setScanning(false);
      setStatusText('');
    }
  }

  async function handleCaptureCamera() {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera Permission', 'Please allow camera access so TrafficGuard can scan IDs and licenses.');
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
      setError('Capture an ID photo, enter a license number, or tap "No License / Unregistered Driver" below.');
      return;
    }
    verifyWithBackend(rawText.trim(), licenseInput.trim());
  }

  function openUnlicensedQuickMode() {
    setResult(null);
    setNoLicense(true);
    setShowQuickForm(true);
    setQuickError('');
  }

  async function handleQuickCreateAndTicket() {
    setQuickError('');
    if (!quickForm.first_name.trim() || !quickForm.last_name.trim()) {
      setQuickError('Please enter the driver’s first name and last name.');
      return;
    }
    if (!/^(09\d{9}|\+639\d{9})$/.test(quickForm.phone.trim())) {
      setQuickError('Enter a valid mobile number (e.g. 09171234567).');
      return;
    }
    if (!noLicense && !quickForm.license_number.trim()) {
      setQuickError('Enter a license/ID number or turn ON "Driver has No License".');
      return;
    }

    setQuickBusy(true);
    try {
      const res = await quickCreateRoadsideDriver({
        first_name: quickForm.first_name.trim(),
        last_name: quickForm.last_name.trim(),
        license_number: noLicense ? '' : quickForm.license_number.trim().toUpperCase(),
        no_license: noLicense,
        phone: quickForm.phone.trim(),
        date_of_birth: quickForm.date_of_birth.trim() || '1995-01-01',
        address: quickForm.address.trim() || 'Bongabong, Oriental Mindoro',
      });

      const createdDriver = res.data.data;
      const params = { driver_id: String(createdDriver.id) };
      if (noLicense) {
        params.preset_violation = 'No license';
      }
      router.push({ pathname: '/(tabs)/issue', params });
    } catch (e) {
      setQuickError(errorMessage(e));
    } finally {
      setQuickBusy(false);
    }
  }

  function reset() {
    setPhotoUri('');
    setLicenseInput('');
    setRawText('');
    setResult(null);
    setError('');
    setStatusText('');
    setShowQuickForm(false);
    setNoLicense(false);
    setQuickForm(emptyQuickForm);
    setQuickError('');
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
              <Text style={styles.aiBadgeText}>AI OCR AUTO-FILL · ROADSIDE TICKET</Text>
            </View>
            {(result || licenseInput || photoUri || showQuickForm) ? (
              <TouchableOpacity onPress={reset}>
                <Text style={styles.resetText}>Reset</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <Text style={styles.title}>AI License / ID Scanner</Text>
          <Text style={styles.sub}>
            Scan any LTO Driver’s License, valid ID, or vehicle plate. If the driver is unregistered or has no license, AI OCR auto-fills their Roadside Profile for instant ticketing.
          </Text>

          <View style={styles.btnStack}>
            <TouchableOpacity
              style={[styles.primaryBtn, (scanning || busy) && { opacity: 0.65 }]}
              onPress={handleCaptureCamera}
              disabled={scanning || busy}
            >
              <Text style={styles.primaryBtnText}>
                {scanning ? 'Scanning with AI…' : '📷 Capture License / ID / Plate'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryBtn, (scanning || busy) && { opacity: 0.65 }]}
              onPress={handlePickGallery}
              disabled={scanning || busy}
            >
              <Text style={styles.secondaryBtnText}>🖼️ Choose Photo from Gallery</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.amberBtn}
              onPress={openUnlicensedQuickMode}
              disabled={scanning || busy}
            >
              <Text style={styles.amberBtnText}>⚡ No License / Unregistered Driver (Quick Ticket)</Text>
            </TouchableOpacity>
          </View>

          {!!photoUri && (
            <Image source={{ uri: photoUri }} style={styles.preview} resizeMode="cover" />
          )}
        </View>

        {(scanning || busy) && (
          <IdScanSkeletonCard statusLabel={statusText || 'AI Identifying ID & Driver Record…'} />
        )}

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
              <Text style={styles.rawLabel}>Extracted AI OCR Text:</Text>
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
              <Text style={styles.primaryBtnText}>🔍 Check Registry / Auto-Fill</Text>
            )}
          </TouchableOpacity>
        </View>

        {!(scanning || busy) && driver && (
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
                  {mlRisk && (
                    <View
                      style={[
                        styles.statusBadge,
                        mlRisk.risk_level === 'High Risk'
                          ? styles.badgeRed
                          : mlRisk.risk_level === 'Medium Risk'
                          ? styles.badgeAmber
                          : styles.badgeGreen,
                      ]}
                    >
                      <Text style={styles.statusBadgeText}>
                        🧠 ML {mlRisk.risk_level} ({mlRisk.risk_score}%)
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </View>

            <Text style={styles.detailRow}>License: <Text style={styles.detailVal}>{driver.license_number}</Text></Text>
            <Text style={styles.detailRow}>Contact: <Text style={styles.detailVal}>{driver.phone}</Text></Text>
            <Text style={styles.detailRow}>Total Tickets: <Text style={styles.detailVal}>{driver.tickets_count}</Text></Text>

            {!driver.deleted_at && (
              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 14 }]}
                onPress={() => router.push({ pathname: '/(tabs)/issue', params: { driver_id: String(driver.id) } })}
              >
                <Text style={styles.primaryBtnText}>+ Issue Traffic Ticket →</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {showQuickForm && (
          <View style={[styles.card, styles.quickCard]}>
            <View style={styles.badgeRow}>
              <View style={[styles.aiBadge, { backgroundColor: '#FEF3C7' }]}>
                <Text style={[styles.aiBadgeText, { color: '#B45309' }]}>
                  ⚡ QUICK ROADSIDE PROFILE & TICKET
                </Text>
              </View>
            </View>

            <Text style={styles.title}>
              {result?.scan_status === 'not_found'
                ? 'Driver Not Registered — Quick Capture'
                : 'Unlicensed / Roadside Driver Capture'}
            </Text>
            <Text style={styles.sub}>
              Fields found on the scanned ID are auto-filled below. Complete the driver’s info to create their record and issue a ticket immediately.
            </Text>

            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.switchTitle}>🚫 Driver has NO License</Text>
                <Text style={styles.switchSub}>
                  Auto-generates tracking code (NOLC) and pre-selects "No license" violation (₱1,000)
                </Text>
              </View>
              <Switch
                value={noLicense}
                onValueChange={setNoLicense}
                trackColor={{ false: '#D1D5DB', true: '#93C5FD' }}
                thumbColor={noLicense ? '#1B4FD8' : '#F3F4F6'}
              />
            </View>

            <Text style={styles.label}>First Name *</Text>
            <TextInput
              style={styles.input}
              value={quickForm.first_name}
              onChangeText={(v) => setQuickForm({ ...quickForm, first_name: v })}
              placeholder="e.g. Juan"
              placeholderTextColor="#9CA3AF"
            />

            <Text style={styles.label}>Last Name *</Text>
            <TextInput
              style={styles.input}
              value={quickForm.last_name}
              onChangeText={(v) => setQuickForm({ ...quickForm, last_name: v })}
              placeholder="e.g. Dela Cruz"
              placeholderTextColor="#9CA3AF"
            />

            {!noLicense && (
              <>
                <Text style={styles.label}>License / Valid ID / Plate Number *</Text>
                <TextInput
                  style={styles.input}
                  value={quickForm.license_number}
                  onChangeText={(v) => setQuickForm({ ...quickForm, license_number: v.toUpperCase() })}
                  placeholder="e.g. D01-23-456789 or PLATE-ABC123"
                  autoCapitalize="characters"
                  placeholderTextColor="#9CA3AF"
                />
              </>
            )}

            <Text style={styles.label}>Mobile Number (for SMS citation notice) *</Text>
            <TextInput
              style={styles.input}
              value={quickForm.phone}
              onChangeText={(v) => setQuickForm({ ...quickForm, phone: v })}
              placeholder="09171234567"
              keyboardType="phone-pad"
              placeholderTextColor="#9CA3AF"
            />

            <Text style={styles.label}>Date of Birth (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={quickForm.date_of_birth}
              onChangeText={(v) => setQuickForm({ ...quickForm, date_of_birth: v })}
              placeholder="1995-01-01"
              placeholderTextColor="#9CA3AF"
            />

            <Text style={styles.label}>Address *</Text>
            <TextInput
              style={styles.input}
              value={quickForm.address}
              onChangeText={(v) => setQuickForm({ ...quickForm, address: v })}
              placeholder="Barangay, Bongabong, Oriental Mindoro"
              placeholderTextColor="#9CA3AF"
            />

            {!!quickError && <Text style={styles.errorText}>{quickError}</Text>}

            <TouchableOpacity
              style={[styles.primaryBtn, quickBusy && { opacity: 0.65 }]}
              onPress={handleQuickCreateAndTicket}
              disabled={quickBusy}
            >
              {quickBusy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryBtnText}>⚡ Save Profile & Issue Ticket Now →</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 42, maxWidth: 940, width: '100%', alignSelf: 'center' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: 'rgba(15,23,42,0.06)', shadowColor: '#0F172A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 12, elevation: 2 },
  quickCard: { borderColor: '#F59E0B', borderWidth: 1.5 },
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
  amberBtn: { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  amberBtnText: { color: '#B45309', fontWeight: '700', fontSize: 13 },
  switchRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A',
    borderRadius: 10, padding: 12, marginBottom: 14,
  },
  switchTitle: { fontSize: 14, fontWeight: '700', color: '#92400E' },
  switchSub: { fontSize: 12, color: '#B45309', marginTop: 2, lineHeight: 16 },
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
});
