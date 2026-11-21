import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { scanLicense } from '../../src/api/drivers';
import { errorMessage } from '../../src/api/client';

export default function ScanLicenseScreen() {
  const [licenseInput, setLicenseInput] = useState('');
  const [rawText, setRawText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function handleVerify() {
    if (!licenseInput.trim() && !rawText.trim()) {
      setError('Enter or scan a license number / plate text first.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const res = await scanLicense({
        license_number: licenseInput.trim(),
        raw_text: rawText.trim(),
      });
      const data = res.data.data;
      setResult(data);
      if (data.detected_license && !licenseInput.trim()) {
        setLicenseInput(data.detected_license);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setLicenseInput('');
    setRawText('');
    setResult(null);
    setError('');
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
              <Text style={styles.aiBadgeText}>AI OCR · LICENSE SCANNER</Text>
            </View>
            {(result || licenseInput || rawText) ? (
              <TouchableOpacity onPress={reset}>
                <Text style={styles.resetText}>Reset</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <Text style={styles.title}>Scan & Verify Driver</Text>
          <Text style={styles.sub}>
            Enter or paste scanned LTO Driver’s License / Plate text to verify the driver’s Bongabong TMO profile and offense history.
          </Text>

          <Text style={styles.label}>License or Plate Number</Text>
          <TextInput
            style={styles.input}
            value={licenseInput}
            onChangeText={(v) => setLicenseInput(v.toUpperCase())}
            placeholder="e.g. D01-23-456789"
            autoCapitalize="characters"
            placeholderTextColor="#9CA3AF"
          />

          <Text style={styles.label}>Raw OCR / License Card Text (Optional)</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            value={rawText}
            onChangeText={setRawText}
            placeholder="Paste full scanned license text for automatic LTO pattern extraction…"
            multiline
            numberOfLines={3}
            placeholderTextColor="#9CA3AF"
          />

          {!!error && <Text style={styles.errorText}>{error}</Text>}

          <TouchableOpacity
            style={[styles.primaryBtn, busy && { opacity: 0.65 }]}
            onPress={handleVerify}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>🔍 Scan & Verify Driver</Text>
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
              No registered driver matched "{result.detected_license || licenseInput}". Drivers must create an account on the TrafficGuard portal and be confirmed by the Administrator.
            </Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  badgeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  aiBadge: { backgroundColor: '#DBEAFE', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  aiBadgeText: { color: '#1D4ED8', fontSize: 11, fontWeight: '700' },
  resetText: { color: '#1B4FD8', fontWeight: '600', fontSize: 13 },
  title: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 4 },
  sub: { fontSize: 13, color: '#6B7280', marginBottom: 14, lineHeight: 19 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 12,
    fontSize: 15, color: '#111827', marginBottom: 12, backgroundColor: '#F9FAFB',
  },
  multiline: { minHeight: 74, textAlignVertical: 'top' },
  primaryBtn: { backgroundColor: '#1B4FD8', borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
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
