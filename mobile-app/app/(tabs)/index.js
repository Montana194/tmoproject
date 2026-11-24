import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl,
  ActivityIndicator, TouchableOpacity, Modal, TextInput, useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { getMobileDashboard } from '../../src/api/dashboard';
import { errorMessage, getActiveServerUrl, setCustomServerUrl } from '../../src/api/client';

function StatCard({ label, value, note, accent }) {
  return (
    <View style={[styles.statCard, accent && styles.statCardAccent]}>
      <Text style={[styles.statLabel, accent && styles.statLabelAccent]}>{label}</Text>
      <Text style={[styles.statValue, accent && styles.statValueAccent]}>{value ?? '—'}</Text>
      {!!note && <Text style={[styles.statNote, accent && styles.statNoteAccent]}>{note}</Text>}
    </View>
  );
}

const DEFAULT_DATA = {
  tickets_today: 0,
  drivers_today: 0,
  recent_tickets: [],
};

export default function DashboardScreen() {
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const isIpadPro = width >= 720;

  const [data, setData] = useState(DEFAULT_DATA);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Server config modal state
  const [serverUrl, setServerUrl] = useState('');
  const [serverModalVisible, setServerModalVisible] = useState(false);
  const [tempUrl, setTempUrl] = useState('');

  useEffect(() => {
    getActiveServerUrl().then(url => {
      setServerUrl(url);
      setTempUrl(url);
    });
  }, []);

  const load = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError('');
    try {
      const res = await getMobileDashboard();
      if (res?.data?.data) {
        setData(res.data.data);
      }
    } catch (e) {
      setError(errorMessage(e));
      setData(prev => prev || DEFAULT_DATA);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(true); };

  async function saveServerUrl() {
    if (tempUrl.trim()) {
      const updated = await setCustomServerUrl(tempUrl.trim());
      setServerUrl(updated);
      setServerModalVisible(false);
      setError('');
      load();
    }
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scrollOuter}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563EB" />}
    >
      <View style={[styles.canvas, isIpadPro && styles.canvasIpad]}>
        {/* iPadOS Hero Banner */}
        <View style={[styles.welcomeBanner, isIpadPro && styles.welcomeBannerIpad]}>
          <View style={{ flex: 1 }}>
            <View style={styles.pillRow}>
              <View style={styles.liveDot} />
              <Text style={styles.pillText}>BONGABONG TMO · FIELD ENFORCEMENT SUITE</Text>
            </View>
            <Text style={[styles.welcomeText, isIpadPro && { fontSize: 28 }]}>
              Good day, {user?.name?.split(' ')[0] || 'Officer'}!
            </Text>
            <Text style={styles.welcomeSub}>
              2025 Bongabong Traffic Code (Annex B & C) · AI OCR & Auto-SMS Active
            </Text>
          </View>
          <TouchableOpacity
            style={styles.heroCtaBtn}
            onPress={() => router.push('/(tabs)/issue')}
          >
            <Text style={styles.heroCtaText}>+ Issue Citation</Text>
          </TouchableOpacity>
        </View>

        {!!error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <View style={styles.errorActions}>
              <TouchableOpacity style={styles.retryBtn} onPress={() => load()}>
                <Text style={styles.retryText}>Try again</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.changeServerBtn} onPress={() => setServerModalVisible(true)}>
                <Text style={styles.changeServerText}>⚙ Server ({serverUrl || 'Set URL'})</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Adaptive iPad Pro 13" 2-Column Split Grid / Phone Stack */}
        <View style={[styles.mainGrid, isIpadPro && styles.mainGridIpad]}>
          {/* Left / Primary Column */}
          <View style={[styles.colPrimary, isIpadPro && { flex: 1.15 }]}>
            <Text style={styles.sectionTitle}>Today’s Shift Summary</Text>
            <View style={styles.statsRow}>
              <StatCard
                label="Tickets Issued Today"
                value={data?.tickets_today ?? 0}
                note="Synced with TMO Cloud"
                accent
              />
              <StatCard
                label="Drivers Cited Today"
                value={data?.drivers_today ?? 0}
                note="2025 Traffic Ordinance"
              />
            </View>

            <Text style={styles.sectionTitle}>Quick Field Actions</Text>
            <View style={[styles.actionsGrid, isIpadPro && styles.actionsGridIpad]}>
              <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/scan')}>
                <View style={[styles.actionIconBox, { backgroundColor: '#EFF6FF' }]}>
                  <Text style={styles.actionIcon}>📷</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionTitle}>AI License & ID Scanner</Text>
                  <Text style={styles.actionSub}>OCR auto-fill, ML risk check & unlicensed driver profile</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/issue')}>
                <View style={[styles.actionIconBox, { backgroundColor: '#ECFDF5' }]}>
                  <Text style={styles.actionIcon}>▤</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionTitle}>Issue Citation Ticket (Annex C)</Text>
                  <Text style={styles.actionSub}>Multi-violation checkboxes + automatic SMS reminder</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/tickets')}>
                <View style={[styles.actionIconBox, { backgroundColor: '#FEF3C7' }]}>
                  <Text style={styles.actionIcon}>≡</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionTitle}>My Issued Citations</Text>
                  <Text style={styles.actionSub}>Search and review tickets recorded on your device</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Right / Secondary Column on iPad Pro 13" */}
          <View style={[styles.colSecondary, isIpadPro && { flex: 1 }]}>
            <Text style={styles.sectionTitle}>Recent Citations Issued</Text>
            {loading && !data ? (
              <ActivityIndicator size="large" color="#2563EB" style={{ marginTop: 28 }} />
            ) : data?.recent_tickets?.length > 0 ? (
              data.recent_tickets.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={styles.ticketRow}
                  onPress={() => router.push('/(tabs)/tickets')}
                  activeOpacity={0.85}
                >
                  <View style={styles.ticketRowLeft}>
                    <Text style={styles.ticketNumber}>{t.ticket_number}</Text>
                    <Text style={styles.ticketViolation} numberOfLines={2}>{t.violation}</Text>
                    <Text style={styles.ticketMeta}>
                      {t.driver ? `${t.driver.first_name} ${t.driver.last_name}` : 'Motorist'}
                    </Text>
                  </View>
                  <View style={styles.ticketRowRight}>
                    <View style={[styles.badge, t.status === 'paid' ? styles.badgeGreen : styles.badgeAmber]}>
                      <Text style={[styles.badgeText, t.status === 'paid' ? styles.badgeTextGreen : styles.badgeTextAmber]}>
                        {t.status === 'paid' ? '✓ Paid' : 'Unpaid'}
                      </Text>
                    </View>
                    <Text style={styles.ticketFine}>
                      ₱{Number(t.fine_amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyCardTitle}>No citations recorded yet today</Text>
                <Text style={styles.emptyCardSub}>
                  Tap “AI License & ID Scanner” or “Issue Citation Ticket” to record a roadside apprehension.
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Server URL Modal */}
      <Modal
        visible={serverModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setServerModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>API Server URL</Text>
            <Text style={styles.modalSub}>
              Connected to the live Bongabong TMO Cloud (https://tmotrafficguard.online) by default.
            </Text>

            <TextInput
              style={styles.modalInput}
              value={tempUrl}
              onChangeText={setTempUrl}
              placeholder="https://tmotrafficguard.online"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setServerModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={saveServerUrl}
              >
                <Text style={styles.modalSaveText}>Save & Reconnect</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F2F2F7' },
  scrollOuter: { paddingBottom: 40 },
  canvas: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    padding: 18,
  },
  canvasIpad: {
    padding: 28,
  },
  welcomeBanner: {
    backgroundColor: '#0F2540',
    borderRadius: 22,
    padding: 22,
    marginBottom: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 5,
  },
  welcomeBannerIpad: {
    padding: 28,
    borderRadius: 24,
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  pillText: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  welcomeText: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  welcomeSub: {
    color: 'rgba(255,255,255,0.76)',
    fontSize: 13,
    marginTop: 4,
  },
  heroCtaBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  heroCtaText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  mainGrid: {
    flexDirection: 'column',
    gap: 18,
  },
  mainGridIpad: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 24,
  },
  colPrimary: { width: '100%' },
  colSecondary: { width: '100%' },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 10,
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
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
  statCardAccent: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  statLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  statLabelAccent: {
    color: 'rgba(255,255,255,0.85)',
  },
  statValue: {
    fontSize: 34,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 6,
    letterSpacing: -0.8,
  },
  statValueAccent: {
    color: '#FFFFFF',
  },
  statNote: {
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 4,
  },
  statNoteAccent: {
    color: 'rgba(255,255,255,0.72)',
  },
  actionsGrid: {
    gap: 10,
    marginBottom: 12,
  },
  actionsGridIpad: {
    gap: 12,
  },
  actionBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.06)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
  },
  actionIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIcon: {
    fontSize: 22,
  },
  actionTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  actionSub: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
  },
  chevron: {
    fontSize: 22,
    color: '#94A3B8',
    fontWeight: '600',
  },
  ticketRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.06)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  ticketRowLeft: { flex: 1, marginRight: 12 },
  ticketNumber: { fontSize: 12.5, fontWeight: '800', color: '#2563EB', fontFamily: 'monospace' },
  ticketViolation: { fontSize: 14.5, fontWeight: '600', color: '#0F172A', marginTop: 3 },
  ticketMeta: { fontSize: 12.5, color: '#64748B', marginTop: 3 },
  ticketRowRight: { alignItems: 'flex-end' },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 6 },
  badgeAmber: { backgroundColor: '#FEF3C7' },
  badgeGreen: { backgroundColor: '#D1FAE5' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  badgeTextAmber: { color: '#92400E' },
  badgeTextGreen: { color: '#065F46' },
  ticketFine: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.06)',
    alignItems: 'center',
  },
  emptyCardTitle: { fontSize: 15, fontWeight: '700', color: '#334155', marginBottom: 4 },
  emptyCardSub: { fontSize: 12.5, color: '#64748B', textAlign: 'center', lineHeight: 18 },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 16,
    alignItems: 'center',
    padding: 16,
    marginBottom: 16,
  },
  errorText: { color: '#991B1B', textAlign: 'center', marginBottom: 12 },
  errorActions: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  retryBtn: { backgroundColor: '#2563EB', borderRadius: 10, paddingHorizontal: 18, paddingVertical: 9 },
  retryText: { color: '#fff', fontWeight: '600' },
  changeServerBtn: { borderWidth: 1, borderColor: '#2563EB', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  changeServerText: { color: '#2563EB', fontWeight: '600', fontSize: 12.5 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 420,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 6 },
  modalSub: { fontSize: 13, color: '#64748B', lineHeight: 18, marginBottom: 16 },
  modalInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    marginBottom: 18,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalCancelBtn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 10 },
  modalCancelText: { color: '#64748B', fontWeight: '600' },
  modalSaveBtn: { backgroundColor: '#2563EB', paddingVertical: 10, paddingHorizontal: 18, borderRadius: 10 },
  modalSaveText: { color: '#FFFFFF', fontWeight: '700' },
});
