import { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, Image, Alert, Switch, Animated,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { quickCreateRoadsideDriver, scanLicense } from '../../src/api/drivers';
import client, { errorMessage } from '../../src/api/client';

const ID_SCAN_MODES = [
  { key: 'license', label: '🪪 Driver’s License', badge: 'LTO LICENSE ID', buttonLabel: '📡 Scan Driver’s License ID' },
  { key: 'valid_id', label: '🪪 Other Valid ID', badge: 'GOVERNMENT / VALID ID', buttonLabel: '📡 Scan Other Valid ID' },
  { key: 'school_id', label: '🎓 School ID', badge: 'STUDENT / SCHOOL ID (NO LICENSE)', buttonLabel: '📡 Scan School / Student ID' },
];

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
        <Text style={skeletonStyles.label}>{statusLabel || 'AI Scanning ID & Driver Record…'}</Text>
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
    borderRadius: 20,
    padding: 18,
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
  const [idType, setIdType] = useState('license');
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

  const activeMode = ID_SCAN_MODES.find(m => m.key === idType) || ID_SCAN_MODES[0];

  function handleSelectIdType(nextType) {
    setIdType(nextType);
    if (nextType === 'school_id') {
      setNoLicense(true);
    } else if (nextType === 'license') {
      setNoLicense(false);
    }
  }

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
    if (idType === 'school_id') {
      setNoLicense(true);
    }
  }

  async function verifyWithBackend(ocrText, manualLicense = '') {
    setBusy(true);
    setError('');
    setMlRisk(null);
    setStatusText(`Scanning ${activeMode.badge} & checking Bongabong TMO registry…`);
    try {
      const res = await scanLicense({
        license_number: manualLicense,
        raw_text: ocrText,
        id_type: idType,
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

  async function processScannedIdAsset(asset) {
    if (!asset) return;
    setPhotoUri(asset.uri);
    setResult(null);
    setError('');
    setRawText('');
    setLicenseInput('');

    if (!asset.base64) {
      setError('ID scanned. Complete the Quick Roadside Profile below to issue a citation ticket.');
      setShowQuickForm(true);
      return;
    }

    setScanning(true);
    setStatusText(`Scanning ${activeMode.badge} with AI OCR…`);
    try {
      const extracted = await runCloudOcr(asset.base64, asset.mimeType || 'image/jpeg');
      setRawText(extracted);
      setStatusText('Matching scanned ID with Bongabong TMO registry…');
      await verifyWithBackend(extracted, '');
    } catch (e) {
      setError('Could not auto-read text from the scanned ID. You can fill in the Quick Roadside Profile below.');
      setShowQuickForm(true);
    } finally {
      setScanning(false);
      setStatusText('');
    }
  }

  async function handleScanCamera() {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Scanner Permission', 'Please allow camera access so TrafficGuard can scan Driver’s Licenses, Valid IDs, and School IDs.');
        return;
      }
      const picked = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.65,
        base64: true,
      });
      if (!picked.canceled && picked.assets?.[0]) {
        await processScannedIdAsset(picked.assets[0]);
      }
    } catch (e) {
      setError('Unable to open ID scanner on this device.');
    }
  }

  async function handleScanGallery() {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Photo Permission', 'Please allow photo library access to scan an ID image.');
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.65,
        base64: true,
      });
      if (!picked.canceled && picked.assets?.[0]) {
        await processScannedIdAsset(picked.assets[0]);
      }
    } catch (e) {
      setError('Unable to open photo library for scanning.');
    }
  }

  function handleManualVerify() {
    if (!licenseInput.trim() && !rawText.trim()) {
      setError('Scan a Driver’s License, Valid ID, or School ID, enter an ID number, or tap "No License / Unregistered Driver" below.');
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
      setQuickError('Enter a scanned License / Valid ID / School ID number or turn ON "Driver has No License".');
      return;
    }

    setQuickBusy(true);
    try {
      const res = await quickCreateRoadsideDriver({
        first_name: quickForm.first_name.trim(),
        last_name: quickForm.last_name.trim(),
        license_number: quickForm.license_number.trim().toUpperCase(),
        no_license: noLicense || idType === 'school_id',
        phone: quickForm.phone.trim(),
        date_of_birth: quickForm.date_of_birth.trim() || '1995-01-01',
        address: quickForm.address.trim() || 'Bongabong, Oriental Mindoro',
      });

      const createdDriver = res.data.data;
      const params = { driver_id: String(createdDriver.id) };
      if (noLicense || idType === 'school_id') {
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
    setMlRisk(null);
    setError('');
    setStatusText('');
    setShowQuickForm(false);
    setNoLicense(idType === 'school_id');
    setQuickForm(emptyQuickForm);
    setQuickError('');
  }

  const driver = result?.driver;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#F2F2F7' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.badgeRow}>
            <View style={styles.aiBadge}>
              <Text style={styles.aiBadgeText}>AI ID SCANNER · {activeMode.badge}</Text>
            </View>
            {(result || licenseInput || photoUri || showQuickForm) ? (
              <TouchableOpacity onPress={reset}>
                <Text style={styles.resetText}>Reset</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <Text style={styles.title}>Scan Driver’s License, Valid ID, or School ID</Text>
          <Text style={styles.sub}>
            Select the ID type below to scan the motorist’s LTO Driver’s License. If the driver has no license, scan any Valid Government ID or Student / School ID to auto-fill their Roadside Profile.
          </Text>

          {/* Segmented ID Type Selector (License ID / Valid ID / School ID) */}
          <View style={styles.modeSelectorRow}>
            {ID_SCAN_MODES.map(mode => {
              const active = idType === mode.key;
              return (
                <TouchableOpacity
                  key={mode.key}
                  style={[styles.modeTab, active && styles.modeTabActive]}
                  onPress={() => handleSelectIdType(mode.key)}
                  disabled={scanning || busy}
                >
                  <Text style={[styles.modeTabText, active && styles.modeTabTextActive]}>
                    {mode.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.btnStack}>
            <TouchableOpacity
              style={[styles.primaryBtn, (scanning || busy) && { opacity: 0.65 }]}
              onPress={handleScanCamera}
              disabled={scanning || busy}
            >
              <Text style={styles.primaryBtnText}>
                {scanning ? `Scanning ${activeMode.badge}…` : activeMode.buttonLabel}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryBtn, (scanning || busy) && { opacity: 0.65 }]}
              onPress={handleScanGallery}
              disabled={scanning || busy}
            >
              <Text style={styles.secondaryBtnText}>🖼️ Scan ID from Photo Library</Text>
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
            <View style={styles.scannerFrameWrap}>
              <Image source={{ uri: photoUri }} style={styles.preview} resizeMode="cover" />
              <View style={styles.scanTagPill}>
                <Text style={styles.scanTagText}>✓ SCANNED: {activeMode.badge}</Text>
              </View>
            </View>
          )}
        </View>

        {(scanning || busy) && (
          <IdScanSkeletonCard statusLabel={statusText || `AI Scanning ${activeMode.badge}…`} />
        )}

        <View style={styles.card}>
          <Text style={styles.label}>
            {idType === 'school_id'
              ? 'Scanned School / Student ID Number'
              : idType === 'valid_id'
              ? 'Scanned Valid Government ID Number'
              : 'Scanned Driver’s License / ID Number'}
          </Text>
          <TextInput
            style={styles.input}
            value={licenseInput}
            onChangeText={(v) => setLicenseInput(v.toUpperCase())}
            placeholder={
              idType === 'school_id'
                ? 'e.g. SCH-2023-00123'
                : idType === 'valid_id'
                ? 'e.g. NID-12345678'
                : 'e.g. D01-23-456789'
            }
            autoCapitalize="characters"
            placeholderTextColor="#9CA3AF"
          />

          {!!rawText && (
            <View style={styles.rawBox}>
              <Text style={styles.rawLabel}>Extracted AI ID Scanner Text:</Text>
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
              <Text style={styles.primaryBtnText}>🔍 Verify Scanned ID / Auto-Fill</Text>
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

            <Text style={styles.detailRow}>ID / License No.: <Text style={styles.detailVal}>{driver.license_number}</Text></Text>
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

        {result && result.scan_status === 'multiple_matches' && !driver && (
          <View style={styles.card}>
            <Text style={styles.title}>Select Matching Driver</Text>
            {result.matches.map((m) => (
              <TouchableOpacity
                key={m.id}
                style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' }}
                onPress={() => setResult({ ...result, driver: m, repeat_offender: m.tickets_count >= 2 })}
              >
                <Text style={{ fontWeight: '700', color: '#111827' }}>{m.first_name} {m.last_name}</Text>
                <Text style={{ fontSize: 12, color: '#6B7280' }}>{m.license_number} · {m.tickets_count} ticket(s)</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* QUICK ROADSIDE PROFILE & TICKET (UNREGISTERED / VALID ID / SCHOOL ID / NO LICENSE DRIVER) */}
        {(showQuickForm || (result && result.scan_status === 'not_found' && !driver)) && (
          <View style={[styles.card, styles.quickCard]}>
            <View style={styles.badgeRow}>
              <View style={[styles.aiBadge, { backgroundColor: '#FEF3C7' }]}>
                <Text style={[styles.aiBadgeText, { color: '#92400E' }]}>
                  ⚡ QUICK ROADSIDE PROFILE ({activeMode.badge})
                </Text>
              </View>
            </View>

            <Text style={styles.title}>Unregistered / No-License Driver</Text>
            <Text style={styles.sub}>
              {rawText
                ? `AI Scanned text from the ${activeMode.badge} has been auto-filled below. Verify the driver’s mobile number to create their record and issue a ticket immediately.`
                : 'Scan a Valid ID or School ID above, or enter the driver’s details below to create a Roadside Profile and proceed directly to ticketing.'}
            </Text>

            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.switchTitle}>Driver has No Driver’s License</Text>
                <Text style={styles.switchSub}>
                  {idType === 'school_id'
                    ? 'Identified via School / Student ID — automatically flags "No Driver’s License" violation.'
                    : 'Auto-generates an official temporary ID (NOLC-YYMMDD-XXXX) and presets "No license" violation.'}
                </Text>
              </View>
              <Switch
                value={noLicense}
                onValueChange={setNoLicense}
                trackColor={{ false: '#D1D5DB', true: '#F59E0B' }}
                thumbColor={noLicense ? '#B45309' : '#F3F4F6'}
              />
            </View>

            {(!noLicense || !!quickForm.license_number) && (
              <>
                <Text style={styles.label}>
                  {idType === 'school_id'
                    ? 'Scanned School / Student ID No.'
                    : idType === 'valid_id'
                    ? 'Scanned Valid Government ID No.'
                    : 'Scanned License / ID No. *'}
                </Text>
                <TextInput
                  style={styles.input}
                  value={quickForm.license_number}
                  onChangeText={(v) => setQuickForm({ ...quickForm, license_number: v.toUpperCase() })}
                  placeholder={idType === 'school_id' ? 'e.g. SCH-2023-00123' : 'e.g. D01-23-456789'}
                  autoCapitalize="characters"
                  placeholderTextColor="#9CA3AF"
                />
              </>
            )}

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>First Name *</Text>
                <TextInput
                  style={styles.input}
                  value={quickForm.first_name}
                  onChangeText={(v) => setQuickForm({ ...quickForm, first_name: v })}
                  placeholder="Juan"
                  placeholderTextColor="#9CA3AF"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Last Name *</Text>
                <TextInput
                  style={styles.input}
                  value={quickForm.last_name}
                  onChangeText={(v) => setQuickForm({ ...quickForm, last_name: v })}
                  placeholder="Dela Cruz"
                  placeholderTextColor="#9CA3AF"
                />
              </View>
            </View>

            <Text style={styles.label}>Mobile Number (for Auto-SMS Ticket Alert) *</Text>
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
                <Text style={styles.primaryBtnText}>⚡ Save Scanned Profile & Issue Ticket →</Text>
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.06)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  quickCard: { borderColor: '#F59E0B', borderWidth: 1.5 },
  badgeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  aiBadge: { backgroundColor: '#DBEAFE', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  aiBadgeText: { color: '#1D4ED8', fontSize: 11, fontWeight: '700' },
  resetText: { color: '#1B4FD8', fontWeight: '600', fontSize: 13 },
  title: { fontSize: 18.5, fontWeight: '800', color: '#0F172A', marginBottom: 4, letterSpacing: -0.3 },
  sub: { fontSize: 13, color: '#64748B', marginBottom: 14, lineHeight: 19 },
  modeSelectorRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
    gap: 4,
    marginBottom: 14,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  modeTabText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
  },
  modeTabTextActive: {
    color: '#1D4ED8',
    fontWeight: '800',
  },
  btnStack: { gap: 10 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, padding: 12,
    fontSize: 15, color: '#111827', marginBottom: 12, backgroundColor: '#F9FAFB',
  },
  primaryBtn: { backgroundColor: '#2563EB', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  secondaryBtn: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  secondaryBtnText: { color: '#1D4ED8', fontWeight: '700', fontSize: 14 },
  amberBtn: { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  amberBtnText: { color: '#B45309', fontWeight: '700', fontSize: 13 },
  switchRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A',
    borderRadius: 12, padding: 12, marginBottom: 14,
  },
  switchTitle: { fontSize: 14, fontWeight: '700', color: '#92400E' },
  switchSub: { fontSize: 12, color: '#B45309', marginTop: 2, lineHeight: 16 },
  scannerFrameWrap: {
    marginTop: 14,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#2563EB',
    position: 'relative',
  },
  preview: { width: '100%', height: 195 },
  scanTagPill: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  scanTagText: { color: '#A7F3D0', fontSize: 11, fontWeight: '700' },
  rawBox: { backgroundColor: '#F9FAFB', borderRadius: 10, padding: 10, marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  rawLabel: { fontSize: 11, fontWeight: '700', color: '#6B7280', marginBottom: 4 },
  rawContent: { fontSize: 12, color: '#374151' },
  errorText: { color: '#DC2626', fontSize: 13, marginBottom: 10 },
  driverHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' },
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
