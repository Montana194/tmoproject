import { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Modal, FlatList,
  KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { getDriver, searchDrivers } from '../../src/api/drivers';
import { issueTicket } from '../../src/api/tickets';
import { errorMessage } from '../../src/api/client';

const VIOLATIONS = [
  'Reckless driving',
  'Beating the red light',
  'Illegal parking',
  'No helmet',
  'No license',
  'Driving under the influence',
  'Overloading',
  'Obstruction',
  'Disregarding traffic signs',
  'Unregistered vehicle',
  'Expired registration',
  'No seatbelt',
];

const FINES = {
  'Reckless driving': '1000',
  'Beating the red light': '500',
  'Illegal parking': '300',
  'No helmet': '500',
  'No license': '1000',
  'Driving under the influence': '5000',
  'Overloading': '1000',
  'Obstruction': '500',
  'Disregarding traffic signs': '500',
  'Unregistered vehicle': '1000',
  'Expired registration': '500',
  'No seatbelt': '500',
};

const empty = { driver_id: '', violation: '', location: '', fine_amount: '', remarks: '' };

export default function IssueTicketScreen() {
  const { driver_id: preselectedDriverId, preset_violation: presetViolation } = useLocalSearchParams();
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [success, setSuccess] = useState(null); // holds the created ticket

  // Driver search state
  const [driverSearch, setDriverSearch] = useState('');
  const [driverResults, setDriverResults] = useState([]);
  const [driverLoading, setDriverLoading] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [showDriverPicker, setShowDriverPicker] = useState(false);

  // Violation picker
  const [showViolationPicker, setShowViolationPicker] = useState(false);

  const searchTimer = useRef(null);

  useEffect(() => {
    if (!preselectedDriverId) return;
    getDriver(preselectedDriverId).then(res => {
      const d = res?.data?.data;
      if (d) {
        setSelectedDriver(d);
        setValues(v => ({ ...v, driver_id: String(d.id) }));
        setErrors(e => ({ ...e, driver_id: undefined }));
      }
    }).catch(() => {});
    if (presetViolation && FINES[presetViolation]) {
      setValues(v => ({ ...v, violation: presetViolation, fine_amount: FINES[presetViolation] }));
      setErrors(e => ({ ...e, violation: undefined, fine_amount: undefined }));
    }
  }, [preselectedDriverId, presetViolation]);

  useEffect(() => {
    if (!showDriverPicker) return;
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => {
      if (!driverSearch.trim()) { setDriverResults([]); return; }
      setDriverLoading(true);
      try {
        const res = await searchDrivers(driverSearch.trim());
        setDriverResults(res.data.data || []);
      } catch {
        setDriverResults([]);
      } finally {
        setDriverLoading(false);
      }
    }, 350);
    return () => clearTimeout(searchTimer.current);
  }, [driverSearch, showDriverPicker]);

  function selectDriver(driver) {
    setSelectedDriver(driver);
    setValues(v => ({ ...v, driver_id: String(driver.id) }));
    setErrors(e => ({ ...e, driver_id: undefined }));
    setShowDriverPicker(false);
    setDriverSearch('');
    setDriverResults([]);
  }

  function selectViolation(v) {
    setValues(vals => ({
      ...vals,
      violation: v,
      fine_amount: FINES[v] || vals.fine_amount,
    }));
    setErrors(e => ({ ...e, violation: undefined }));
    setShowViolationPicker(false);
  }

  function validate(vals) {
    const errs = {};
    if (!vals.driver_id) errs.driver_id = 'Select a driver.';
    if (!vals.violation.trim()) errs.violation = 'Select or enter a violation.';
    if (!vals.location.trim()) errs.location = 'Enter the location.';
    if (!vals.fine_amount || isNaN(Number(vals.fine_amount)) || Number(vals.fine_amount) < 0)
      errs.fine_amount = 'Enter a valid fine amount.';
    return errs;
  }

  async function submit() {
    const clean = {
      driver_id: Number(values.driver_id),
      violation: values.violation.trim(),
      location: values.location.trim(),
      fine_amount: values.fine_amount,
      remarks: values.remarks.trim(),
    };
    const errs = validate(clean);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setSubmitError('');
    try {
      const res = await issueTicket(clean);
      setSuccess(res.data.data);
      setValues(empty);
      setSelectedDriver(null);
    } catch (e) {
      setSubmitError(errorMessage(e));
      const apiErrs = e.response?.data?.errors || {};
      setErrors(prev => ({ ...prev, ...apiErrs }));
    } finally {
      setBusy(false);
    }
  }

  if (success) {
    return (
      <View style={styles.successScreen}>
        <Text style={styles.successIcon}>✓</Text>
        <Text style={styles.successTitle}>Ticket Issued</Text>
        <Text style={styles.successNumber}>{success.ticket_number}</Text>
        <Text style={styles.successDetail}>{success.violation}</Text>
        <Text style={styles.successDetail}>
          {success.driver ? `${success.driver.first_name} ${success.driver.last_name}` : ''}
        </Text>
        <Text style={styles.successFine}>
          Fine: ₱{Number(success.fine_amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
        </Text>
        {success.notification && (
          <Text style={styles.successSms}>SMS notice queued for {success.notification.recipient}</Text>
        )}
        <TouchableOpacity style={styles.successBtn} onPress={() => setSuccess(null)}>
          <Text style={styles.successBtnText}>Issue Another Ticket</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>New Traffic Ticket</Text>
        <Text style={styles.subheading}>Fill in the violation details carefully.</Text>

        {!!submitError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{submitError}</Text>
          </View>
        )}

        {/* Driver Selector */}
        <Text style={styles.label}>Driver <Text style={styles.required}>*</Text></Text>
        <TouchableOpacity
          style={[styles.selector, errors.driver_id && styles.inputError]}
          onPress={() => setShowDriverPicker(true)}
        >
          {selectedDriver ? (
            <View>
              <Text style={styles.selectorValue}>
                {selectedDriver.first_name} {selectedDriver.last_name}
              </Text>
              <Text style={styles.selectorSub}>{selectedDriver.license_number}</Text>
            </View>
          ) : (
            <Text style={styles.placeholder}>Search driver by name or license…</Text>
          )}
          <Text style={styles.chevron}>▾</Text>
        </TouchableOpacity>
        {errors.driver_id && <Text style={styles.fieldError}>{errors.driver_id}</Text>}

        {/* Violation Selector */}
        <Text style={styles.label}>Violation <Text style={styles.required}>*</Text></Text>
        <TouchableOpacity
          style={[styles.selector, errors.violation && styles.inputError]}
          onPress={() => setShowViolationPicker(true)}
        >
          <Text style={values.violation ? styles.selectorValue : styles.placeholder}>
            {values.violation || 'Select a violation…'}
          </Text>
          <Text style={styles.chevron}>▾</Text>
        </TouchableOpacity>
        {errors.violation && <Text style={styles.fieldError}>{errors.violation}</Text>}

        {/* Location */}
        <Text style={styles.label}>Location <Text style={styles.required}>*</Text></Text>
        <TextInput
          style={[styles.input, errors.location && styles.inputError]}
          value={values.location}
          onChangeText={v => { setValues(x => ({ ...x, location: v })); setErrors(e => ({ ...e, location: undefined })); }}
          placeholder="e.g. Bongabong Rotunda"
          placeholderTextColor="#9CA3AF"
          editable={!busy}
        />
        {errors.location && <Text style={styles.fieldError}>{errors.location}</Text>}

        {/* Fine Amount */}
        <Text style={styles.label}>Fine Amount (₱) <Text style={styles.required}>*</Text></Text>
        <TextInput
          style={[styles.input, errors.fine_amount && styles.inputError]}
          value={values.fine_amount}
          onChangeText={v => { setValues(x => ({ ...x, fine_amount: v })); setErrors(e => ({ ...e, fine_amount: undefined })); }}
          keyboardType="decimal-pad"
          placeholder="e.g. 500"
          placeholderTextColor="#9CA3AF"
          editable={!busy}
        />
        {errors.fine_amount && <Text style={styles.fieldError}>{errors.fine_amount}</Text>}

        {/* Remarks */}
        <Text style={styles.label}>Remarks <Text style={styles.optional}>(optional)</Text></Text>
        <TextInput
          style={[styles.input, styles.textarea]}
          value={values.remarks}
          onChangeText={v => setValues(x => ({ ...x, remarks: v }))}
          placeholder="Additional notes…"
          placeholderTextColor="#9CA3AF"
          multiline
          numberOfLines={3}
          editable={!busy}
        />

        <TouchableOpacity
          style={[styles.submitBtn, busy && styles.submitBtnDisabled]}
          onPress={submit}
          disabled={busy}
        >
          {busy
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.submitText}>Issue Ticket</Text>}
        </TouchableOpacity>
      </ScrollView>

      {/* Driver Search Modal */}
      <Modal visible={showDriverPicker} animationType="slide" onRequestClose={() => setShowDriverPicker(false)}>
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Search Driver</Text>
            <TouchableOpacity onPress={() => setShowDriverPicker(false)}>
              <Text style={styles.modalClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.modalSearch}
            value={driverSearch}
            onChangeText={setDriverSearch}
            placeholder="Name or license number…"
            placeholderTextColor="#9CA3AF"
            autoFocus
          />
          {driverLoading && <ActivityIndicator color="#1B4FD8" style={{ marginTop: 16 }} />}
          {!driverLoading && driverSearch && driverResults.length === 0 && (
            <Text style={styles.modalEmpty}>No drivers found. Try a different search.</Text>
          )}
          <FlatList
            data={driverResults}
            keyExtractor={d => String(d.id)}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.driverItem} onPress={() => selectDriver(item)}>
                <Text style={styles.driverName}>{item.first_name} {item.last_name}</Text>
                <Text style={styles.driverSub}>{item.license_number} · {item.phone}</Text>
                {item.tickets_count >= 2 && (
                  <Text style={styles.repeatBadge}>⚠ Repeat offender ({item.tickets_count} tickets)</Text>
                )}
              </TouchableOpacity>
            )}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            keyboardShouldPersistTaps="handled"
          />
        </View>
      </Modal>

      {/* Violation Picker Modal */}
      <Modal visible={showViolationPicker} animationType="slide" onRequestClose={() => setShowViolationPicker(false)}>
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Violation</Text>
            <TouchableOpacity onPress={() => setShowViolationPicker(false)}>
              <Text style={styles.modalClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={VIOLATIONS}
            keyExtractor={v => v}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.violationItem} onPress={() => selectViolation(item)}>
                <Text style={styles.violationText}>{item}</Text>
                <Text style={styles.violationFine}>₱{FINES[item]}</Text>
              </TouchableOpacity>
            )}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
          />
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F0F4FF' },
  content: { padding: 20, paddingBottom: 40 },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 4 },
  subheading: { fontSize: 13, color: '#6B7280', marginBottom: 24 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  required: { color: '#DC2626' },
  optional: { color: '#9CA3AF', fontWeight: '400' },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10,
    padding: 13, fontSize: 15, color: '#111827',
    backgroundColor: '#fff', marginBottom: 16,
  },
  textarea: { height: 80, textAlignVertical: 'top' },
  inputError: { borderColor: '#DC2626' },
  selector: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10,
    padding: 13, backgroundColor: '#fff', marginBottom: 16,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  selectorValue: { fontSize: 15, color: '#111827', fontWeight: '500' },
  selectorSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  placeholder: { fontSize: 15, color: '#9CA3AF' },
  chevron: { fontSize: 16, color: '#6B7280' },
  fieldError: { color: '#DC2626', fontSize: 12, marginTop: -12, marginBottom: 12 },
  errorBox: { backgroundColor: '#FEE2E2', borderRadius: 10, padding: 12, marginBottom: 16 },
  errorText: { color: '#991B1B', fontSize: 13 },
  submitBtn: {
    backgroundColor: '#1B4FD8', borderRadius: 12, padding: 16,
    alignItems: 'center', marginTop: 8,
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  // Success screen
  successScreen: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#F0F4FF', padding: 32,
  },
  successIcon: { fontSize: 64, marginBottom: 12 },
  successTitle: { fontSize: 24, fontWeight: '800', color: '#111827', marginBottom: 8 },
  successNumber: { fontSize: 18, fontWeight: '700', color: '#1B4FD8', marginBottom: 4, fontFamily: 'monospace' },
  successDetail: { fontSize: 14, color: '#374151', marginBottom: 2 },
  successFine: { fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 8 },
  successSms: { fontSize: 13, color: '#059669', marginTop: 8, textAlign: 'center' },
  successBtn: { backgroundColor: '#1B4FD8', borderRadius: 12, paddingHorizontal: 32, paddingVertical: 14, marginTop: 28 },
  successBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  // Modals
  modal: { flex: 1, backgroundColor: '#fff' },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  modalClose: { fontSize: 20, color: '#6B7280', padding: 4 },
  modalSearch: {
    margin: 12, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10,
    padding: 12, fontSize: 15, color: '#111827',
  },
  modalEmpty: { textAlign: 'center', color: '#6B7280', margin: 24 },
  driverItem: { padding: 16 },
  driverName: { fontSize: 15, fontWeight: '600', color: '#111827' },
  driverSub: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  repeatBadge: { fontSize: 12, color: '#B45309', marginTop: 4 },
  violationItem: {
    padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  violationText: { fontSize: 15, color: '#111827', flex: 1 },
  violationFine: { fontSize: 13, fontWeight: '700', color: '#1B4FD8' },
  separator: { height: 1, backgroundColor: '#F3F4F6' },
});
