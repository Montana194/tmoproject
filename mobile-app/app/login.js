import { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, KeyboardAvoidingView,
  Platform, ScrollView, StatusBar, Image, Modal,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { errorMessage, getActiveServerUrl, setCustomServerUrl } from '../src/api/client';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Server URL configuration state
  const [serverUrl, setServerUrl] = useState('');
  const [serverModalVisible, setServerModalVisible] = useState(false);
  const [tempUrl, setTempUrl] = useState('');

  useEffect(() => {
    getActiveServerUrl().then(url => {
      setServerUrl(url);
      setTempUrl(url);
    });
  }, []);

  async function submit() {
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await signIn({ email: email.trim().toLowerCase(), password });
      router.replace('/(tabs)');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function saveServerUrl() {
    if (tempUrl.trim()) {
      const updated = await setCustomServerUrl(tempUrl.trim());
      setServerUrl(updated);
      setServerModalVisible(false);
      setError('');
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="light-content" backgroundColor="#1B4FD8" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Image
            source={require('../assets/tmo-seal.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.brandName}>TrafficGuard</Text>
          <Text style={styles.tagline}>Bongabong Municipal Traffic Management Office</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Officer Sign In</Text>
          <Text style={styles.cardSub}>Enter your TMO officer credentials to continue.</Text>

          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
              {error.includes('Cannot connect') && (
                <TouchableOpacity
                  style={styles.errorServerBtn}
                  onPress={() => setServerModalVisible(true)}
                >
                  <Text style={styles.errorServerBtnText}>⚙ Change Server IP ({serverUrl})</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <Text style={styles.label}>Email address</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            editable={!busy}
            placeholder="officer@bongabong.gov.ph"
            placeholderTextColor="#9CA3AF"
          />

          <Text style={styles.label}>Password</Text>
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoComplete="password"
              textContentType="password"
              editable={!busy}
              placeholder="••••••••"
              placeholderTextColor="#9CA3AF"
              onSubmitEditing={submit}
              returnKeyType="done"
            />
            <TouchableOpacity
              style={styles.eyeBtn}
              onPress={() => setShowPassword(!showPassword)}
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            >
              <Text style={styles.eyeText}>{showPassword ? '🙈' : '👁️'}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.button, busy && styles.buttonDisabled]}
            onPress={submit}
            disabled={busy}
            accessibilityRole="button"
          >
            {busy
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.buttonText}>Sign in →</Text>}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.serverSettingsLink}
            onPress={() => setServerModalVisible(true)}
          >
            <Text style={styles.serverSettingsText}>Server: {serverUrl}</Text>
          </TouchableOpacity>

          <Text style={styles.hint}>Administrator accounts must use the web portal.</Text>
        </View>
      </ScrollView>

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
              Set the backend API address (e.g. http://192.168.1.10:8000). Both your phone and laptop must be on the same Wi-Fi.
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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1B4FD8' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  hero: { alignItems: 'center', marginBottom: 28 },
  logo: {
    width: 140, height: 92,
    marginBottom: 12,
  },
  brandName: { color: '#fff', fontSize: 26, fontWeight: '700', letterSpacing: 0.5 },
  tagline: { color: 'rgba(255,255,255,0.7)', fontSize: 13, marginTop: 4, textAlign: 'center' },
  card: {
    backgroundColor: '#fff', borderRadius: 20, padding: 24,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12,
    elevation: 8,
  },
  cardTitle: { fontSize: 20, fontWeight: '700', color: '#111827', marginBottom: 4 },
  cardSub: { fontSize: 13, color: '#6B7280', marginBottom: 20 },
  errorBox: { backgroundColor: '#FEE2E2', borderRadius: 10, padding: 12, marginBottom: 16 },
  errorText: { color: '#991B1B', fontSize: 13, lineHeight: 18 },
  errorServerBtn: { marginTop: 8, alignSelf: 'flex-start' },
  errorServerBtnText: { color: '#1B4FD8', fontSize: 12, fontWeight: '600', textDecorationLine: 'underline' },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10,
    padding: 13, fontSize: 15, color: '#111827',
    backgroundColor: '#F9FAFB', marginBottom: 16,
  },
  passwordContainer: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10,
    backgroundColor: '#F9FAFB', marginBottom: 16,
  },
  passwordInput: {
    flex: 1, padding: 13, fontSize: 15, color: '#111827',
  },
  eyeBtn: {
    paddingHorizontal: 12, paddingVertical: 10,
  },
  eyeText: {
    fontSize: 18,
  },
  button: {
    backgroundColor: '#1B4FD8', borderRadius: 10,
    paddingVertical: 15, alignItems: 'center', marginTop: 4,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  serverSettingsLink: { marginTop: 14, alignItems: 'center' },
  serverSettingsText: { fontSize: 12, color: '#6B7280', textDecorationLine: 'underline' },
  hint: { marginTop: 12, fontSize: 12, color: '#9CA3AF', textAlign: 'center' },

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
