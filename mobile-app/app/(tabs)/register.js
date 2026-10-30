import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { registerDriver } from '../../src/api/drivers';
import { errorMessage } from '../../src/api/client';

const emptyForm = {
  first_name: '', last_name: '', license_number: '',
  phone: '', date_of_birth: '', address: '',
};

function validate(v) {
  const e = {};
  if (!v.first_name.trim()) e.first_name = 'Required.';
  if (!v.last_name.trim()) e.last_name = 'Required.';
  if (!v.license_number.trim()) e.license_number = 'Required.';
  else if (!/^[A-Za-z0-9-]+$/.test(v.license_number)) e.license_number = 'Letters, numbers, and hyphens only.';
  if (!v.phone.trim()) e.phone = 'Required.';
  else if (!/^(09\d{9}|\+639\d{9})$/.test(v.phone)) e.phone = 'Use 09XXXXXXXXX or +639XXXXXXXXX.';
  if (!v.date_of_birth.trim()) e.date_of_birth = 'Required (YYYY-MM-DD).';
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date_of_birth) || v.date_of_birth >= new Date().toISOString().slice(0, 10))
    e.date_of_birth = 'Enter a past date in YYYY-MM-DD format.';
  if (!v.address.trim()) e.address = 'Required.';
  return e;
}

function Field({ label, required, children, error }) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}{required && <Text style={styles.req}> *</Text>}</Text>
      {children}
      {!!error && <Text style={styles.fieldError}>{[].concat(error).join(' ')}</Text>}
    </View>
  );
}

export default function RegisterDriverScreen() {
  const [values, setValues] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [success, setSuccess] = useState(null);

  function set(key, val) {
    setValues(v => ({ ...v, [key]: val }));
    setErrors(e => ({ ...e, [key]: undefined }));
  }

  async function submit() {
    const clean = Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, k === 'license_number' ? v.trim().toUpperCase() : v.trim()])
    );
    const errs = validate(clean);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setSubmitError('');
    try {
      const res = await registerDriver(clean);
      setSuccess(res.data.data);
      setValues(emptyForm);
    } catch (e) {
      setSubmitError(errorMessage(e));
      setErrors(e.response?.data?.errors || {});
    } finally {
      setBusy(false);
    }
  }

  if (success) {
    return (
      <View style={styles.successScreen}>
        <Text style={styles.successIcon}>◎</Text>
        <Text style={styles.successTitle}>Driver Registered</Text>
        <Text style={styles.successName}>{success.first_name} {success.last_name}</Text>
        <Text style={styles.successDetail}>{success.license_number}</Text>
        <Text style={styles.successDetail}>{success.phone}</Text>
        <TouchableOpacity style={styles.successBtn} onPress={() => setSuccess(null)}>
          <Text style={styles.successBtnText}>Register Another Driver</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const inp = (key, extra = {}) => (
    <TextInput
      style={[styles.input, errors[key] && styles.inputError]}
      value={values[key]}
      onChangeText={v => set(key, v)}
      editable={!busy}
      placeholderTextColor="#9CA3AF"
      {...extra}
    />
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Register New Driver</Text>
        <Text style={styles.subheading}>Enter the information shown on the driver's documents.</Text>

        {!!submitError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{submitError}</Text>
          </View>
        )}

        <Field label="First name" required error={errors.first_name}>
          {inp('first_name', { placeholder: 'Juan', autoCapitalize: 'words', autoComplete: 'given-name' })}
        </Field>
        <Field label="Last name" required error={errors.last_name}>
          {inp('last_name', { placeholder: 'Dela Cruz', autoCapitalize: 'words', autoComplete: 'family-name' })}
        </Field>
        <Field label="License number" required error={errors.license_number}>
          {inp('license_number', { placeholder: 'N01-12-345678', autoCapitalize: 'characters' })}
        </Field>
        <Field label="Mobile number" required error={errors.phone}>
          {inp('phone', { placeholder: '09XXXXXXXXX', keyboardType: 'phone-pad', autoComplete: 'tel' })}
        </Field>
        <Field label="Date of birth" required error={errors.date_of_birth}>
          {inp('date_of_birth', { placeholder: 'YYYY-MM-DD', keyboardType: 'numeric' })}
        </Field>
        <Field label="Complete address" required error={errors.address}>
          <TextInput
            style={[styles.input, styles.textarea, errors.address && styles.inputError]}
            value={values.address}
            onChangeText={v => set('address', v)}
            placeholder="Barangay, Municipality, Province"
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={3}
            editable={!busy}
          />
        </Field>

        <TouchableOpacity
          style={[styles.submitBtn, busy && styles.submitBtnDisabled]}
          onPress={submit}
          disabled={busy}
        >
          {busy
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.submitText}>Register Driver</Text>}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F0F4FF' },
  content: { padding: 20, paddingBottom: 40 },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 4 },
  subheading: { fontSize: 13, color: '#6B7280', marginBottom: 24 },
  fieldWrap: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  req: { color: '#DC2626' },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10,
    padding: 13, fontSize: 15, color: '#111827', backgroundColor: '#fff',
  },
  textarea: { height: 80, textAlignVertical: 'top' },
  inputError: { borderColor: '#DC2626' },
  fieldError: { color: '#DC2626', fontSize: 12, marginTop: 4 },
  errorBox: { backgroundColor: '#FEE2E2', borderRadius: 10, padding: 12, marginBottom: 16 },
  errorText: { color: '#991B1B', fontSize: 13, lineHeight: 18 },
  submitBtn: {
    backgroundColor: '#1B4FD8', borderRadius: 12, padding: 16,
    alignItems: 'center', marginTop: 8,
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  successScreen: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#F0F4FF', padding: 32,
  },
  successIcon: { fontSize: 64, marginBottom: 12 },
  successTitle: { fontSize: 24, fontWeight: '800', color: '#111827', marginBottom: 8 },
  successName: { fontSize: 18, fontWeight: '700', color: '#1B4FD8', marginBottom: 4 },
  successDetail: { fontSize: 14, color: '#374151', marginBottom: 2 },
  successBtn: { backgroundColor: '#1B4FD8', borderRadius: 12, paddingHorizontal: 32, paddingVertical: 14, marginTop: 28 },
  successBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
