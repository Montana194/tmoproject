import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ActivityIndicator, ScrollView, Alert, Platform, Modal, TextInput,
} from 'react-native';
import { useAuth } from '../../src/context/AuthContext';
import { router } from 'expo-router';
import { getActiveServerUrl, setCustomServerUrl } from '../../src/api/client';

export default function AccountScreen() {
  const { user, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [serverUrl, setServerUrl] = useState('');
  const [serverModalVisible, setServerModalVisible] = useState(false);
  const [tempUrl, setTempUrl] = useState('');

  useEffect(() => {
    getActiveServerUrl().then(url => {
      setServerUrl(url);
      setTempUrl(url);
    });
  }, []);

  async function performSignOut() {
    if (busy) return;
    setBusy(true);
    try {
      await signOut();
      router.replace('/login');
    } catch (e) {
      console.error('Sign out error:', e);
    } finally {
      setBusy(false);
    }
  }

  function handleSignOut() {
    if (Platform.OS === 'web') {
      const confirmed = typeof window !== 'undefined' && window.confirm
        ? window.confirm('Are you sure you want to sign out?')
        : true;
      if (confirmed) {
        performSignOut();
      }
    } else {
      Alert.alert(
        'Sign Out',
        'Are you sure you want to sign out?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Sign Out',
            style: 'destructive',
            onPress: performSignOut,
          },
        ]
      );
    }
  }

  async function saveServerUrl() {
    if (tempUrl.trim()) {
      const updated = await setCustomServerUrl(tempUrl.trim());
      setServerUrl(updated);
      setServerModalVisible(false);
    }
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{user?.name?.charAt(0)?.toUpperCase() || '?'}</Text>
      </View>

      <Text style={styles.name}>{user?.name}</Text>
      <Text style={styles.email}>{user?.email}</Text>
      <View style={styles.roleBadge}>
        <Text style={styles.roleText}>TMO Field Officer</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Account Information</Text>
        {[
          ['Office', 'Bongabong Municipal Traffic Management Office'],
          ['Access level', 'Mobile app only'],
          ['Account type', 'Enforcement officer'],
        ].map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={styles.rowLabel}>{label}</Text>
            <Text style={styles.rowValue}>{value}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Connection & Server</Text>
        <TouchableOpacity style={styles.row} onPress={() => setServerModalVisible(true)}>
          <Text style={styles.rowLabel}>API Server URL (Tap to edit)</Text>
          <Text style={[styles.rowValue, { color: '#1B4FD8' }]}>{serverUrl || 'http://192.168.1.10:8000'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>About TrafficGuard</Text>
        <Text style={styles.about}>
          TrafficGuard is the traffic enforcement platform of the Bongabong Municipal
          Traffic Management Office, Oriental Mindoro. Use this app to issue tickets,
          register drivers, and monitor enforcement activity.
        </Text>
        <Text style={styles.version}>Version 1.0.0</Text>
      </View>

      <TouchableOpacity
        style={[styles.signOutBtn, busy && styles.signOutBtnDisabled]}
        onPress={handleSignOut}
        disabled={busy}
      >
        {busy
          ? <ActivityIndicator color="#DC2626" />
          : <Text style={styles.signOutText}>Sign Out</Text>}
      </TouchableOpacity>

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
              Enter your Laravel API address (e.g. http://192.168.1.10:8000). Both your phone and laptop must be on the same Wi-Fi.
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
                <Text style={styles.modalSaveText}>Save URL</Text>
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
  content: { padding: 24, alignItems: 'center', paddingBottom: 48 },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: '#1B4FD8', alignItems: 'center', justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: { color: '#fff', fontSize: 32, fontWeight: '800' },
  name: { fontSize: 22, fontWeight: '800', color: '#111827' },
  email: { fontSize: 14, color: '#6B7280', marginTop: 4 },
  roleBadge: {
    backgroundColor: '#EEF2FF', borderRadius: 12, paddingHorizontal: 14,
    paddingVertical: 5, marginTop: 10, marginBottom: 24,
  },
  roleText: { color: '#3730A3', fontWeight: '600', fontSize: 13 },
  card: {
    backgroundColor: '#fff', borderRadius: 16, padding: 18, width: '100%',
    marginBottom: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 1,
  },
  cardTitle: { fontSize: 12, fontWeight: '700', color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 },
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  rowLabel: { fontSize: 12, color: '#9CA3AF', marginBottom: 2 },
  rowValue: { fontSize: 14, color: '#111827', fontWeight: '500' },
  about: { fontSize: 14, color: '#374151', lineHeight: 20, marginBottom: 8 },
  version: { fontSize: 12, color: '#9CA3AF' },
  signOutBtn: {
    borderWidth: 1.5, borderColor: '#DC2626', borderRadius: 12,
    paddingVertical: 14, paddingHorizontal: 48, marginTop: 8,
  },
  signOutBtnDisabled: { opacity: 0.5 },
  signOutText: { color: '#DC2626', fontWeight: '700', fontSize: 16 },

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
