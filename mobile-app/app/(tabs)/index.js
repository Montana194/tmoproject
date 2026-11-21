import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl,
  ActivityIndicator, TouchableOpacity, Modal, TextInput,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { getMobileDashboard } from '../../src/api/dashboard';
import { errorMessage, getActiveServerUrl, setCustomServerUrl } from '../../src/api/client';

function StatCard({ label, value, note, accent }) {
  return (
    <View style={[styles.statCard, accent && styles.statCardAccent]}>
      <Text style={[styles.statValue, accent && styles.statValueAccent]}>{value ?? '—'}</Text>
      <Text style={[styles.statLabel, accent && styles.statLabelAccent]}>{label}</Text>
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
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4FD8" />}
    >
      <View style={styles.welcomeBanner}>
        <Text style={styles.welcomeText}>Good day, {user?.name?.split(' ')[0] || 'Officer'}!</Text>
        <Text style={styles.welcomeSub}>Bongabong TMO · Field Officer</Text>
      </View>

      {!!error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <View style={styles.errorActions}>
            <TouchableOpacity style={styles.retryBtn} onPress={() => load()}>
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.changeServerBtn} onPress={() => setServerModalVisible(true)}>
              <Text style={styles.changeServerText}>⚙ Server IP ({serverUrl || 'Set URL'})</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {loading && !data ? (
        <ActivityIndicator size="large" color="#1B4FD8" style={{ marginTop: 40 }} />
      ) : data ? (
        <>
          <Text style={styles.sectionTitle}>Today's Activity</Text>
          <View style={styles.statsRow}>
            <StatCard label="Tickets Today" value={data.tickets_today} accent />
            <StatCard label="Drivers Cited" value={data.drivers_today} />
          </View>

          {data.recent_tickets?.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>Recent Tickets</Text>
              {data.recent_tickets.map((t) => (
                <View key={t.id} style={styles.ticketRow}>
                  <View style={styles.ticketRowLeft}>
                    <Text style={styles.ticketNumber}>{t.ticket_number}</Text>
                    <Text style={styles.ticketViolation}>{t.violation}</Text>
                    <Text style={styles.ticketMeta}>
                      {t.driver ? `${t.driver.first_name} ${t.driver.last_name}` : '—'}
                    </Text>
                  </View>
                  <View style={styles.ticketRowRight}>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{t.status}</Text>
                    </View>
                    <Text style={styles.ticketFine}>₱{Number(t.fine_amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</Text>
                  </View>
                </View>
              ))}
            </>
          )}
        </>
      ) : null}

      <View style={styles.quickActions}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/scan')}>
          <Text style={styles.actionIcon}>??</Text>
          <View>
            <Text style={styles.actionTitle}>AI License Scanner</Text>
            <Text style={styles.actionSub}>Scan LTO license or plate with OCR</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/issue')}>
          <Text style={styles.actionIcon}>▤</Text>
          <View>
            <Text style={styles.actionTitle}>Issue a Ticket</Text>
            <Text style={styles.actionSub}>Record a traffic violation</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/tickets')}>
          <Text style={styles.actionIcon}>≡</Text>
          <View>
            <Text style={styles.actionTitle}>My Tickets</Text>
            <Text style={styles.actionSub}>View tickets you have issued</Text>
          </View>
        </TouchableOpacity>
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
              Set the backend API address (e.g. http://192.168.1.10:8000). Both your phone and laptop must be connected to the same Wi-Fi.
            </Text>

            <TextInput
              style={styles.modalInput}
              value={tempUrl}
              onChangeText={setTempUrl}
              placeholder="http://192.168.1.10:8000"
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
  root: { flex: 1, backgroundColor: '#F0F4FF' },
  content: { padding: 20, paddingBottom: 40 },
  welcomeBanner: {
    backgroundColor: '#1B4FD8', borderRadius: 16, padding: 20, marginBottom: 20,
    shadowColor: '#1B4FD8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  welcomeText: { color: '#fff', fontSize: 22, fontWeight: '800' },
  welcomeSub: { color: 'rgba(255,255,255,0.75)', fontSize: 13, marginTop: 4 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12, marginTop: 8 },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  statCard: {
    flex: 1, backgroundColor: '#fff', borderRadius: 14, padding: 18,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 1,
  },
  statCardAccent: { backgroundColor: '#1B4FD8' },
  statValue: { fontSize: 32, fontWeight: '800', color: '#111827' },
  statValueAccent: { color: '#fff' },
  statLabel: { fontSize: 13, color: '#6B7280', marginTop: 4 },
  statLabelAccent: { color: 'rgba(255,255,255,0.8)' },
  statNote: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },
  statNoteAccent: { color: 'rgba(255,255,255,0.6)' },
  ticketRow: {
    backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 8,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 1,
  },
  ticketRowLeft: { flex: 1, marginRight: 12 },
  ticketNumber: { fontSize: 13, fontWeight: '700', color: '#1B4FD8', fontFamily: 'monospace' },
  ticketViolation: { fontSize: 14, color: '#111827', marginTop: 2 },
  ticketMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  ticketRowRight: { alignItems: 'flex-end' },
  badge: { backgroundColor: '#EEF2FF', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 4 },
  badgeText: { fontSize: 11, fontWeight: '600', color: '#3730A3', textTransform: 'capitalize' },
  ticketFine: { fontSize: 13, fontWeight: '700', color: '#111827' },
  quickActions: { marginTop: 8 },
  actionBtn: {
    backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 10,
    flexDirection: 'row', alignItems: 'center', gap: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 1,
  },
  actionIcon: { fontSize: 26, width: 36, textAlign: 'center' },
  actionTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  actionSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  errorBox: { alignItems: 'center', padding: 20 },
  errorText: { color: '#991B1B', textAlign: 'center', marginBottom: 12 },
  errorActions: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  retryBtn: { backgroundColor: '#1B4FD8', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 10 },
  retryText: { color: '#fff', fontWeight: '600' },
  changeServerBtn: { borderWidth: 1, borderColor: '#1B4FD8', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10 },
  changeServerText: { color: '#1B4FD8', fontWeight: '600', fontSize: 13 },

  // Modal styles
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff', borderRadius: 16, padding: 22, width: '100%', maxWidth: 400,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 6 },
  modalSub: { fontSize: 13, color: '#6B7280', lineHeight: 18, marginBottom: 16 },
  modalInput: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8,
    padding: 12, fontSize: 15, color: '#111827', backgroundColor: '#F9FAFB', marginBottom: 18,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalCancelBtn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 },
  modalCancelText: { color: '#6B7280', fontWeight: '600' },
  modalSaveBtn: { backgroundColor: '#1B4FD8', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 },
  modalSaveText: { color: '#fff', fontWeight: '700' },
});
