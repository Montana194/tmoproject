import { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Modal, FlatList,
  KeyboardAvoidingView, Platform, Image,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { getDriver, searchDrivers } from '../../src/api/drivers';
import { issueTicket } from '../../src/api/tickets';
import client, { errorMessage } from '../../src/api/client';

// Official Bongabong Comprehensive Traffic and Road Safety Code (Series of 2025) — Annex B & Annex C
export const BONGABONG_VIOLATIONS = [
  { id: 'illegal_parking', label: 'Illegal Parking', fine: 300, note: '1–5 days · Subject to towing/impoundment' },
  { id: 'obstruction', label: 'Road / Sidewalk Obstruction', fine: 1000, note: '5–15 days · Blocking road/sidewalk' },
  { id: 'over_speeding', label: 'Over Speeding', fine: 1000, note: '30 kph Poblacion · 40 kph Brgy · 50 kph Hwy' },
  { id: 'disregarding_signs', label: 'Disregarding Traffic Signs', fine: 300, note: '1–5 days · Repeat offender escalation' },
  { id: 'reckless_driving', label: 'Reckless Driving', fine: 2000, note: '10–30 days · 2nd offense up to 2 months' },
  { id: 'no_license', label: 'Driving with Invalid / Delinquent / No Driver’s License', fine: 1000, note: 'Official Citation Ticket (Annex C)' },
  { id: 'overloading', label: 'Overloading', fine: 500, note: '3–10 days · Per excess passenger' },
  { id: 'no_franchise', label: 'No Franchise / Colorum Tricycle', fine: 2500, note: '15–30 days · Vehicle impounded until paid' },
  { id: 'unregistered_vehicle', label: 'Unregistered Motor Vehicle / No Plates', fine: 2000, note: 'Official Citation Ticket (Annex C)' },
  { id: 'defective_parts', label: 'No or Defective Headlight / Taillight / Signal Light / Side Mirror / Horn', fine: 300, note: '1–5 days · Per defective/missing part' },
  { id: 'discourtesy', label: 'Arrogance or Discourtesy / Disobedience to Enforcer', fine: 1000, note: '15–30 days · May face RPC Art. 151' },
  { id: 'prohibited_loading', label: 'Loading / Unloading in Prohibited Zone', fine: 500, note: 'Designated loading/unloading zone violation' },
  { id: 'out_of_line', label: 'Operating Out of Line', fine: 1000, note: 'Outside designated franchise route/zone' },
  { id: 'refuse_convey', label: 'Refuse to Convey Passenger', fine: 500, note: 'Public transport refusal' },
  { id: 'no_helmet', label: 'Non-wearing of Helmet (Driver or Rider)', fine: 500, note: '1–5 days · RA 10054 (Driver & Back Rider)' },
  { id: 'no_toda_matrix', label: 'No Trashcan / Fare Matrix / TODA ID', fine: 500, note: 'Article VII Sec. 3 & 4' },
  { id: 'illegal_sticker', label: 'Illegal Transfer / Use of Sticker Plate or Franchise', fine: 2500, note: 'Franchise tampering violation' },
  { id: 'anti_littering', label: 'Anti-Littering', fine: 500, note: 'Official Citation Ticket (Annex C)' },
  { id: 'anti_smoking', label: 'Anti-Smoking', fine: 500, note: 'Article VII Sec. 3c (Smoking while on duty)' },
  { id: 'improper_uniform', label: 'Non-wearing of Proper Uniform / Improper Attire', fine: 500, note: '1–5 days · TODA Vest, Pants, Shoes, Polo/Shirt' },
  { id: 'dui', label: 'Driving Under the Influence (RA 10586)', fine: 5000, note: '1–6 months · Possible franchise revocation' },
  { id: 'modified_muffler', label: 'Modified Muffler (>99 dB)', fine: 1000, note: '1–10 days + Confiscation of modified muffler' },
  { id: 'allowing_minors', label: 'Allowing Minors to Drive', fine: 2000, note: '1st: ₱2,000 · 2nd: ₱3,000 · 3rd+: ₱5,000' },
  { id: 'uncovered_trucks', label: 'Uncovered Truck Loads', fine: 2000, note: '1–10 days · Mandatory tarpaulin/canvas covering' },
  { id: 'abandoning_vehicle', label: 'Abandoning Vehicle', fine: 2000, note: '15–30 days · Towed at owner’s cost' },
  { id: 'commercial_obstruction', label: 'Obstruction by Commercial Stall / Operating Business on Roads', fine: 2000, note: '15–30 days · Removal required' },
  { id: 'tampering_signs', label: 'Tampering or Stealing Traffic Signs', fine: 3000, note: '1–6 months + Restitution of property' },
  { id: 'checkpoint_refusal', label: 'Refusal to Stop at Checkpoint', fine: 1500, note: '10–30 days · Coordination with PNP' },
  { id: 'jaywalking', label: 'Jaywalking / Pedestrian Violation', fine: 200, note: '1–3 days or Community Service' },
];

const VEHICLE_TYPES = ['Motorcycle', 'Tricycle', 'Car', 'Jeep', 'Truck', 'Others'];
const OFFENSE_LEVELS = [
  { level: 1, label: 'First' },
  { level: 2, label: 'Second' },
  { level: 3, label: 'Third' },
  { level: 4, label: 'Fourth' },
  { level: 5, label: 'Fifth' },
];

function generateUuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function computeViolationFine(item, offenseLevel) {
  if (item.id === 'allowing_minors') {
    if (offenseLevel === 1) return 2000;
    if (offenseLevel === 2) return 3000;
    return 5000;
  }
  // Article X Sec. 2: Second and subsequent offenses within 1 year result in a 50% increase in fines
  if (offenseLevel >= 2) {
    return Math.round(item.fine * 1.5);
  }
  return item.fine;
}

export default function IssueTicketScreen() {
  const { user } = useAuth();
  const { driver_id: preselectedDriverId, preset_violation: presetViolation } = useLocalSearchParams();

  const [selectedDriver, setSelectedDriver] = useState(null);
  const [selectedViolationIds, setSelectedViolationIds] = useState([]);
  const [otherChecked, setOtherChecked] = useState(false);
  const [otherViolationText, setOtherViolationText] = useState('');
  const [otherViolationFine, setOtherViolationFine] = useState('500');
  const [decibelReading, setDecibelReading] = useState('');
  const [offenseLevel, setOffenseLevel] = useState(1);

  // Annex C Vehicle & Citation details
  const [vehicleType, setVehicleType] = useState('Motorcycle');
  const [otherVehicleType, setOtherVehicleType] = useState('');
  const [plateNo, setPlateNo] = useState('');
  const [makeModel, setMakeModel] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [registrationNo, setRegistrationNo] = useState('');
  const [vehicleOwner, setVehicleOwner] = useState('');
  const [location, setLocation] = useState('');
  const [remarks, setRemarks] = useState('');

  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [issuedTicket, setIssuedTicket] = useState(null);

  // Driver search modal state
  const [driverSearch, setDriverSearch] = useState('');
  const [driverResults, setDriverResults] = useState([]);
  const [driverLoading, setDriverLoading] = useState(false);
  const [showDriverPicker, setShowDriverPicker] = useState(false);
  const [violationSearch, setViolationSearch] = useState('');

  const searchTimer = useRef(null);

  useEffect(() => {
    if (!preselectedDriverId) return;
    getDriver(preselectedDriverId)
      .then(res => {
        const d = res?.data?.data;
        if (d) {
          applyDriverSelection(d);
        }
      })
      .catch(() => {});
  }, [preselectedDriverId]);

  useEffect(() => {
    if (presetViolation) {
      const lower = String(presetViolation).toLowerCase();
      if (lower.includes('no license')) {
        setSelectedViolationIds(prev => (prev.includes('no_license') ? prev : [...prev, 'no_license']));
      }
    }
  }, [presetViolation]);

  useEffect(() => {
    if (!showDriverPicker) return;
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => {
      if (!driverSearch.trim()) {
        setDriverResults([]);
        return;
      }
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

  function applyDriverSelection(driver) {
    setSelectedDriver(driver);
    setVehicleOwner(`${driver.first_name} ${driver.last_name}`);
    const nextOffense = Math.min(5, (Number(driver.tickets_count) || 0) + 1);
    setOffenseLevel(nextOffense);
    setErrors(e => ({ ...e, driver_id: undefined }));
    setShowDriverPicker(false);
    setDriverSearch('');
    setDriverResults([]);
  }

  function toggleViolation(id) {
    setSelectedViolationIds(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      return next;
    });
    setErrors(e => ({ ...e, violations: undefined }));
  }

  // Compute total fine dynamically based on all checked violations + offense level escalation
  const selectedViolationObjects = BONGABONG_VIOLATIONS.filter(v => selectedViolationIds.includes(v.id));
  const computedItems = selectedViolationObjects.map(v => ({
    ...v,
    computedFine: computeViolationFine(v, offenseLevel),
  }));

  if (otherChecked && otherViolationText.trim()) {
    const baseOther = Math.max(0, Number(otherViolationFine) || 0);
    const escalatedOther = offenseLevel >= 2 ? Math.round(baseOther * 1.5) : baseOther;
    computedItems.push({
      id: 'other_custom',
      label: `Others: ${otherViolationText.trim()}`,
      fine: baseOther,
      computedFine: escalatedOther,
      note: 'Custom violation',
    });
  }

  const totalFine = computedItems.reduce((sum, item) => sum + item.computedFine, 0);

  async function handleSubmit() {
    const errs = {};
    if (!selectedDriver) errs.driver_id = 'Please select a driver.';
    if (computedItems.length === 0) {
      errs.violations = 'Select at least one traffic violation.';
    }
    if (selectedViolationIds.includes('modified_muffler') && !decibelReading.trim()) {
      errs.decibel = 'Enter the Decibel Meter Reading (must exceed 99 dB).';
    }
    if (!location.trim()) {
      errs.location = 'Enter the place/street of apprehension in Bongabong.';
    }
    setErrors(errs);
    setSubmitError('');
    if (Object.keys(errs).length > 0) return;

    const violationLabels = computedItems.map(item => {
      if (item.id === 'modified_muffler' && decibelReading.trim()) {
        return `${item.label} [${decibelReading.trim()} dB]`;
      }
      return item.label;
    });

    const offenseLabel = OFFENSE_LEVELS.find(o => o.level === offenseLevel)?.label || 'First';
    const finalVehicleType = vehicleType === 'Others' && otherVehicleType.trim()
      ? `Others (${otherVehicleType.trim()})`
      : vehicleType;

    const metaParts = [
      `Offense: ${offenseLabel} Offense${offenseLevel >= 2 ? ' (+50% Repeat Escalation)' : ''}`,
      `Vehicle Type: ${finalVehicleType}`,
      plateNo.trim() ? `Plate No: ${plateNo.trim().toUpperCase()}` : null,
      makeModel.trim() ? `Make/Model: ${makeModel.trim()}` : null,
      vehicleColor.trim() ? `Color: ${vehicleColor.trim()}` : null,
      registrationNo.trim() ? `Reg No: ${registrationNo.trim().toUpperCase()}` : null,
      vehicleOwner.trim() ? `Owner: ${vehicleOwner.trim()}` : null,
      selectedViolationIds.includes('modified_muffler') && decibelReading.trim()
        ? `Decibel Meter Reading: ${decibelReading.trim()} dB`
        : null,
      `Breakdown: ${computedItems.map(i => `${i.label} (₱${i.computedFine.toLocaleString('en-PH')})`).join('; ')}`,
      remarks.trim() ? `Notes: ${remarks.trim()}` : null,
    ].filter(Boolean);

    setBusy(true);
    try {
      const res = await issueTicket({
        driver_id: Number(selectedDriver.id),
        violation: violationLabels.join(' + '),
        violations: violationLabels,
        location: location.trim(),
        fine_amount: totalFine,
        remarks: metaParts.join(' | '),
        request_id: generateUuid(),
      });
      const created = res.data.data;
      const targetPhone = created?.driver?.phone || selectedDriver?.phone || '';
      const smsBody =
        created?.notification?.message ||
        `BONGABONG TMO REMINDER: Hi ${selectedDriver.first_name} ${selectedDriver.last_name}, your Traffic Citation Ticket ${created.ticket_number} for [${violationLabels.join(' + ')}] has an amount due of PHP ${Number(totalFine).toFixed(2)}. Please pay at the Bongabong Municipal Treasurer's / TMO Office within 5 working days.`;

      // Backend auto-sends SMS via SMS Gateway (just like the Web App — no redirect to phone SMS app!)
      let smsDelivered = Boolean(res.data?.sms_auto_sent || created?.notification?.status === 'sent');
      let smsProvider = res.data?.sms_provider || 'SMS Gateway';
      let smsStatusMsg = smsDelivered
        ? `Real SMS Payment Reminder automatically sent to ${targetPhone} via ${smsProvider}.`
        : '';

      if (!smsDelivered && created?.notification?.id && targetPhone) {
        try {
          const smsRes = await client.post(`/api/mobile/notifications/${created.notification.id}/send`, {
            recipient: targetPhone,
            message: smsBody,
          });
          if (smsRes.data?.delivered_via_gateway) {
            smsDelivered = true;
            smsProvider = smsRes.data?.provider || 'SMS Gateway';
            smsStatusMsg = smsRes.data?.message || `Real SMS sent to ${targetPhone}.`;
          }
        } catch (_) {}
      }

      setIssuedTicket({
        ...created,
        _smsDelivered: smsDelivered,
        _smsProvider: smsProvider,
        _smsStatusMsg: smsStatusMsg,
        _smsResending: false,
        _smsPhone: targetPhone,
        _smsBody: smsBody,
        _meta: {
          offenseLevel,
          offenseLabel,
          vehicleType: finalVehicleType,
          plateNo: plateNo.trim().toUpperCase() || 'N/A',
          makeModel: makeModel.trim() || 'N/A',
          vehicleColor: vehicleColor.trim() || 'N/A',
          registrationNo: registrationNo.trim().toUpperCase() || 'N/A',
          vehicleOwner: vehicleOwner.trim() || `${selectedDriver.first_name} ${selectedDriver.last_name}`,
          decibelReading: decibelReading.trim(),
          items: computedItems,
          notes: remarks.trim(),
        },
      });
    } catch (e) {
      setSubmitError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function resetForm() {
    setIssuedTicket(null);
    setSelectedDriver(null);
    setSelectedViolationIds([]);
    setOtherChecked(false);
    setOtherViolationText('');
    setOtherViolationFine('500');
    setDecibelReading('');
    setOffenseLevel(1);
    setPlateNo('');
    setMakeModel('');
    setVehicleColor('');
    setRegistrationNo('');
    setVehicleOwner('');
    setLocation('');
    setRemarks('');
    setErrors({});
    setSubmitError('');
  }

  // Filter violations by search query
  const filteredViolations = BONGABONG_VIOLATIONS.filter(v =>
    !violationSearch.trim() ||
    v.label.toLowerCase().includes(violationSearch.trim().toLowerCase()) ||
    v.note.toLowerCase().includes(violationSearch.trim().toLowerCase())
  );

  // ============================================================================
  // OFFICIAL ANNEX C — TRAFFIC CITATION TICKET VIEW (AFTER ISSUING)
  // ============================================================================
  if (issuedTicket) {
    const meta = issuedTicket._meta || {};
    const d = issuedTicket.driver || selectedDriver || {};
    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        <View style={styles.tctPaper}>
          {/* Header matching Annex C */}
          <View style={styles.tctHeader}>
            <Image source={require('../../assets/tmo-seal.png')} style={styles.tctLogo} resizeMode="contain" />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={styles.tctMuni}>MUNICIPALITY OF BONGABONG</Text>
              <Text style={styles.tctOffice}>Traffic Management Office</Text>
              <Text style={styles.tctTitle}>TRAFFIC CITATION TICKET</Text>
            </View>
          </View>

          <View style={styles.tctGridRow}>
            <View style={styles.tctCell}>
              <Text style={styles.tctCellLabel}>TCT No:</Text>
              <Text style={styles.tctCellVal}>{issuedTicket.ticket_number}</Text>
            </View>
            <View style={styles.tctCell}>
              <Text style={styles.tctCellLabel}>Date/Time:</Text>
              <Text style={styles.tctCellVal}>{new Date(issuedTicket.issued_at).toLocaleString('en-PH')}</Text>
            </View>
          </View>

          <View style={styles.tctFullRow}>
            <Text style={styles.tctCellLabel}>Name:</Text>
            <Text style={styles.tctCellVal}>{d.first_name} {d.last_name}</Text>
          </View>

          <View style={styles.tctFullRow}>
            <Text style={styles.tctCellLabel}>Address:</Text>
            <Text style={styles.tctCellVal}>{d.address || 'Bongabong, Oriental Mindoro'}</Text>
          </View>

          <View style={styles.tctGridRow}>
            <View style={styles.tctCell}>
              <Text style={styles.tctCellLabel}>Contact No.:</Text>
              <Text style={styles.tctCellVal}>{d.phone}</Text>
            </View>
            <View style={styles.tctCell}>
              <Text style={styles.tctCellLabel}>Birthdate:</Text>
              <Text style={styles.tctCellVal}>{d.date_of_birth || '—'}</Text>
            </View>
          </View>

          <View style={styles.tctGridRow}>
            <View style={styles.tctCell}>
              <Text style={styles.tctCellLabel}>Driver’s License No.:</Text>
              <Text style={styles.tctCellVal}>{d.license_number}</Text>
            </View>
            <View style={styles.tctCell}>
              <Text style={styles.tctCellLabel}>Place of Apprehension:</Text>
              <Text style={styles.tctCellVal}>{issuedTicket.location}</Text>
            </View>
          </View>

          <View style={styles.tctFullRow}>
            <Text style={styles.tctCellLabel}>Owner of Motor Vehicle:</Text>
            <Text style={styles.tctCellVal}>{meta.vehicleOwner}</Text>
          </View>

          <View style={styles.tctFullRow}>
            <Text style={styles.tctCellLabel}>Vehicle Type:</Text>
            <View style={styles.tctInlineChecks}>
              {VEHICLE_TYPES.map(vt => {
                const checked = meta.vehicleType?.startsWith(vt);
                return (
                  <Text key={vt} style={[styles.tctCheckItem, checked && styles.tctCheckActive]}>
                    {checked ? '☑' : '☐'} {vt}
                  </Text>
                );
              })}
            </View>
          </View>

          <View style={styles.tctGridRow}>
            <View style={styles.tctCell}>
              <Text style={styles.tctCellLabel}>Make/Model:</Text>
              <Text style={styles.tctCellVal}>{meta.makeModel}</Text>
            </View>
            <View style={styles.tctCell}>
              <Text style={styles.tctCellLabel}>Color:</Text>
              <Text style={styles.tctCellVal}>{meta.vehicleColor}</Text>
            </View>
          </View>

          <View style={styles.tctGridRow}>
            <View style={styles.tctCell}>
              <Text style={styles.tctCellLabel}>Registration No.:</Text>
              <Text style={styles.tctCellVal}>{meta.registrationNo}</Text>
            </View>
            <View style={styles.tctCell}>
              <Text style={styles.tctCellLabel}>Plate No.:</Text>
              <Text style={styles.tctCellVal}>{meta.plateNo}</Text>
            </View>
          </View>

          {/* VIOLATIONS SECTION */}
          <View style={styles.tctSectionBanner}>
            <Text style={styles.tctSectionBannerText}>VIOLATIONS COMMITTED ({meta.items?.length || 1})</Text>
          </View>

          <View style={{ padding: 12, gap: 6 }}>
            {(meta.items || []).map(item => (
              <View key={item.id} style={styles.tctViolationLine}>
                <Text style={styles.tctViolationName}>
                  ☑ {item.label}
                  {item.id === 'modified_muffler' && meta.decibelReading ? ` (${meta.decibelReading} dB)` : ''}
                </Text>
                <Text style={styles.tctViolationFine}>₱{item.computedFine.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</Text>
              </View>
            ))}

            {!!meta.notes && (
              <Text style={{ fontSize: 12, color: '#374151', marginTop: 6 }}>
                Remarks: {meta.notes}
              </Text>
            )}
          </View>

          {/* OFFENSE ROW (First / Second / Third / Fourth / Fifth) */}
          <View style={styles.tctOffenseBar}>
            <Text style={styles.tctOffenseLabel}>Offense:</Text>
            {OFFENSE_LEVELS.map(o => {
              const active = meta.offenseLevel === o.level;
              return (
                <View key={o.level} style={[styles.tctOffenseBox, active && styles.tctOffenseBoxActive]}>
                  <Text style={[styles.tctOffenseText, active && styles.tctOffenseTextActive]}>
                    {active ? '☑' : '☐'} {o.label}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* TOTAL FINE */}
          <View style={styles.tctTotalBar}>
            <Text style={styles.tctTotalLabel}>TOTAL FINE DUE:</Text>
            <Text style={styles.tctTotalVal}>
              ₱{Number(issuedTicket.fine_amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
            </Text>
          </View>

          {/* APPREHENDING ENFORCER & LEGAL NOTICE */}
          <View style={{ padding: 12, borderTopWidth: 1, borderColor: '#111827' }}>
            <Text style={styles.tctLegalSmall}>
              You are hereby directed to report to the Municipal Treasurer’s Office within 72 hours / 5 working days from date hereof for disposition and appropriate action.
            </Text>
            <Text style={styles.tctEnforcerLine}>
              Apprehending Enforcer: <Text style={{ fontWeight: '700' }}>{issuedTicket.officer?.name || user?.name || 'TMO Enforcer'}</Text>
            </Text>
            <Text style={[styles.tctLegalSmall, { marginTop: 8, fontWeight: '700' }]}>
              IMPORTANT NOTICE: Failure to settle this violation within the prescribed period shall subject the violator to additional penalties in accordance with the Comprehensive Traffic and Road Safety Code of Bongabong, Oriental Mindoro.
            </Text>
          </View>
        </View>

        {!!(issuedTicket._smsPhone || d.phone) && (
          <View
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 10,
              backgroundColor: issuedTicket._smsDelivered ? '#ECFDF5' : '#EFF6FF',
              borderWidth: 1,
              borderColor: issuedTicket._smsDelivered ? '#A7F3D0' : '#BFDBFE',
            }}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: '700',
                color: issuedTicket._smsDelivered ? '#065F46' : '#1E3A8A',
                marginBottom: 8,
              }}
            >
              {issuedTicket._smsDelivered
                ? `✓ Auto-Sent Real SMS to ${issuedTicket._smsPhone || d.phone} (${issuedTicket._smsProvider || 'SMS Gateway'})`
                : `📲 Driver Registered Mobile: ${issuedTicket._smsPhone || d.phone}`}
            </Text>
            {!!issuedTicket._smsStatusMsg && (
              <Text style={{ fontSize: 12, color: '#047857', marginBottom: 8 }}>
                {issuedTicket._smsStatusMsg}
              </Text>
            )}
            <TouchableOpacity
              disabled={issuedTicket._smsResending}
              style={{
                backgroundColor: '#059669',
                borderRadius: 8,
                paddingVertical: 10,
                paddingHorizontal: 14,
                alignItems: 'center',
                opacity: issuedTicket._smsResending ? 0.65 : 1,
              }}
              onPress={async () => {
                if (!issuedTicket.notification?.id) return;
                setIssuedTicket(prev => ({ ...prev, _smsResending: true }));
                try {
                  const smsRes = await client.post(
                    `/api/mobile/notifications/${issuedTicket.notification.id}/send`,
                    {
                      recipient: issuedTicket._smsPhone || d.phone,
                      message: issuedTicket._smsBody || issuedTicket.notification?.message,
                    }
                  );
                  setIssuedTicket(prev => ({
                    ...prev,
                    _smsResending: false,
                    _smsDelivered: Boolean(smsRes.data?.delivered_via_gateway),
                    _smsProvider: smsRes.data?.provider || prev._smsProvider,
                    _smsStatusMsg: smsRes.data?.message || `SMS sent to ${prev._smsPhone || d.phone}.`,
                  }));
                } catch (err) {
                  setIssuedTicket(prev => ({
                    ...prev,
                    _smsResending: false,
                    _smsStatusMsg: errorMessage(err),
                  }));
                }
              }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 }}>
                {issuedTicket._smsResending
                  ? 'Sending via SMS Gateway…'
                  : issuedTicket._smsDelivered
                  ? `↻ Resend Auto-SMS to ${issuedTicket._smsPhone || d.phone}`
                  : `✉ Auto-Send SMS to ${issuedTicket._smsPhone || d.phone}`}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity style={[styles.submitBtn, { marginTop: 14 }]} onPress={resetForm}>
          <Text style={styles.submitBtnText}>+ Issue Another Citation Ticket</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // ============================================================================
  // ISSUE TICKET FORM (MULTI-VIOLATION CHECKBOXES + ANNEX C FIELDS)
  // ============================================================================
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#F3F4F6' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled={true}
      >
        {/* Official Header */}
        <View style={styles.officialBanner}>
          <Image source={require('../../assets/tmo-seal.png')} style={{ width: 42, height: 34 }} resizeMode="contain" />
          <View style={{ flex: 1 }}>
            <Text style={styles.officialBannerTitle}>MUNICIPALITY OF BONGABONG · TMO</Text>
            <Text style={styles.officialBannerSub}>Official Traffic Citation Ticket (Annex B & C · 2025 Code)</Text>
          </View>
        </View>

        {!!submitError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorBoxText}>{submitError}</Text>
          </View>
        )}

        {/* 1. DRIVER SELECTION */}
        <View style={styles.card}>
          <Text style={styles.sectionHeader}>1. Violator / Driver Information *</Text>
          {selectedDriver ? (
            <View style={styles.selectedDriverBox}>
              <View style={{ flex: 1 }}>
                <Text style={styles.driverName}>{selectedDriver.first_name} {selectedDriver.last_name}</Text>
                <Text style={styles.driverMeta}>License: {selectedDriver.license_number}</Text>
                <Text style={styles.driverMeta}>Contact: {selectedDriver.phone} · Birthdate: {selectedDriver.date_of_birth || '—'}</Text>
                <Text style={styles.driverMeta}>Prior Tickets: {selectedDriver.tickets_count ?? 0}</Text>
              </View>
              <TouchableOpacity style={styles.changeBtn} onPress={() => setShowDriverPicker(true)}>
                <Text style={styles.changeBtnText}>Change</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.pickerTrigger} onPress={() => setShowDriverPicker(true)}>
              <Text style={styles.pickerTriggerText}>⌕ Tap to search & select driver…</Text>
            </TouchableOpacity>
          )}
          {!!errors.driver_id && <Text style={styles.fieldError}>{errors.driver_id}</Text>}
        </View>

        {/* 2. VEHICLE INFORMATION (ANNEX C) */}
        <View style={styles.card}>
          <Text style={styles.sectionHeader}>2. Vehicle Information (Annex C)</Text>

          <Text style={styles.label}>Vehicle Type</Text>
          <View style={styles.chipRow}>
            {VEHICLE_TYPES.map(vt => {
              const active = vehicleType === vt;
              return (
                <TouchableOpacity
                  key={vt}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setVehicleType(vt)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {active ? '☑ ' : '☐ '}{vt}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {vehicleType === 'Others' && (
            <TextInput
              style={styles.input}
              value={otherVehicleType}
              onChangeText={setOtherVehicleType}
              placeholder="Specify vehicle type (e.g. E-Bike, Kuliglig, Van)…"
              placeholderTextColor="#9CA3AF"
            />
          )}

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Plate No.</Text>
              <TextInput
                style={styles.input}
                value={plateNo}
                onChangeText={v => setPlateNo(v.toUpperCase())}
                placeholder="e.g. ABC 1234"
                autoCapitalize="characters"
                placeholderTextColor="#9CA3AF"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Registration No.</Text>
              <TextInput
                style={styles.input}
                value={registrationNo}
                onChangeText={v => setRegistrationNo(v.toUpperCase())}
                placeholder="OR/CR No."
                autoCapitalize="characters"
                placeholderTextColor="#9CA3AF"
              />
            </View>
          </View>

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Make / Model</Text>
              <TextInput
                style={styles.input}
                value={makeModel}
                onChangeText={setMakeModel}
                placeholder="e.g. Honda TMX 125"
                placeholderTextColor="#9CA3AF"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Color</Text>
              <TextInput
                style={styles.input}
                value={vehicleColor}
                onChangeText={setVehicleColor}
                placeholder="e.g. Black/Red"
                placeholderTextColor="#9CA3AF"
              />
            </View>
          </View>

          <Text style={styles.label}>Owner of Motor Vehicle</Text>
          <TextInput
            style={styles.input}
            value={vehicleOwner}
            onChangeText={setVehicleOwner}
            placeholder="Owner’s full name"
            placeholderTextColor="#9CA3AF"
          />
        </View>

        {/* 3. OFFENSE FREQUENCY (FIRST TO FIFTH) */}
        <View style={styles.card}>
          <Text style={styles.sectionHeader}>3. Offense Count (Article X Sec. 2 Escalation)</Text>
          <Text style={styles.helperSub}>
            2nd and subsequent offenses within 1 year automatically apply the +50% repeat offense penalty escalation.
          </Text>
          <View style={styles.chipRow}>
            {OFFENSE_LEVELS.map(o => {
              const active = offenseLevel === o.level;
              return (
                <TouchableOpacity
                  key={o.level}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setOffenseLevel(o.level)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {active ? '☑ ' : '☐ '}{o.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 4. MULTIPLE VIOLATIONS CHECKLIST (ANNEX B & C) */}
        <View style={styles.card}>
          {/* Header Row: Dedicated Flex Layout with No Overlap */}
          <View style={styles.violationHeaderRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.sectionHeaderNoMargin}>4. Violations Committed *</Text>
              <Text style={styles.violationSubtext}>Annex B & C Multi-Select Checklist</Text>
            </View>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{computedItems.length} selected</Text>
            </View>
          </View>
          <Text style={styles.helperSub}>
            Scroll inside the box below to check all violations committed by the driver. Fines sum up automatically.
          </Text>

          <TextInput
            style={[styles.input, { marginBottom: 10 }]}
            value={violationSearch}
            onChangeText={setViolationSearch}
            placeholder="⌕ Filter violations (e.g. helmet, license, uniform, muffler)…"
            placeholderTextColor="#9CA3AF"
          />

          {!!errors.violations && <Text style={styles.fieldError}>{errors.violations}</Text>}

          {/* Dedicated Scrollable Container for all Violations */}
          <View style={styles.violationScrollWrapper}>
            <View style={styles.scrollIndicatorBar}>
              <Text style={styles.scrollIndicatorText}>
                ↕ SCROLL TO VIEW ALL VIOLATIONS ({filteredViolations.length} available)
              </Text>
            </View>
            <ScrollView
              style={styles.violationScrollBox}
              contentContainerStyle={styles.violationList}
              nestedScrollEnabled={true}
              persistentScrollbar={true}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              {filteredViolations.map(item => {
              const checked = selectedViolationIds.includes(item.id);
              const displayFine = computeViolationFine(item, offenseLevel);
              return (
                <View key={item.id}>
                  <TouchableOpacity
                    style={[styles.violationItem, checked && styles.violationItemChecked]}
                    onPress={() => toggleViolation(item.id)}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                      {checked && <Text style={styles.checkboxTick}>✓</Text>}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.violationLabel, checked && styles.violationLabelChecked]}>
                        {item.label}
                      </Text>
                      <Text style={styles.violationNote}>{item.note}</Text>
                    </View>
                    <Text style={[styles.violationPrice, checked && styles.violationPriceChecked]}>
                      ₱{displayFine.toLocaleString('en-PH')}
                    </Text>
                  </TouchableOpacity>

                  {item.id === 'modified_muffler' && checked && (
                    <View style={styles.subFieldBox}>
                      <Text style={styles.label}>Decibel Meter Reading (dB) — Max allowable is 99 dB *</Text>
                      <TextInput
                        style={styles.input}
                        value={decibelReading}
                        onChangeText={setDecibelReading}
                        placeholder="e.g. 108 dB"
                        keyboardType="numeric"
                        placeholderTextColor="#9CA3AF"
                      />
                      {!!errors.decibel && <Text style={styles.fieldError}>{errors.decibel}</Text>}
                    </View>
                  )}
                </View>
              );
            })}

            {/* OTHERS (SPECIFY) CHECKBOX FROM ANNEX C */}
            <TouchableOpacity
              style={[styles.violationItem, otherChecked && styles.violationItemChecked]}
              onPress={() => setOtherChecked(prev => !prev)}
            >
              <View style={[styles.checkbox, otherChecked && styles.checkboxChecked]}>
                {otherChecked && <Text style={styles.checkboxTick}>✓</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.violationLabel, otherChecked && styles.violationLabelChecked]}>
                  Others (Specify)
                </Text>
                <Text style={styles.violationNote}>Specify other municipal ordinance violation</Text>
              </View>
            </TouchableOpacity>

            {otherChecked && (
              <View style={styles.subFieldBox}>
                <Text style={styles.label}>Specify Violation *</Text>
                <TextInput
                  style={styles.input}
                  value={otherViolationText}
                  onChangeText={setOtherViolationText}
                  placeholder="Enter custom violation…"
                  placeholderTextColor="#9CA3AF"
                />
                <Text style={styles.label}>Base Fine (₱)</Text>
                <TextInput
                  style={styles.input}
                  value={otherViolationFine}
                  onChangeText={setOtherViolationFine}
                  keyboardType="numeric"
                  placeholder="500"
                  placeholderTextColor="#9CA3AF"
                />
              </View>
            )}
          </ScrollView>
        </View>
      </View>

        {/* 5. LOCATION, REMARKS & SUMMARY */}
        <View style={styles.card}>
          <Text style={styles.sectionHeader}>5. Apprehension Location & Summary *</Text>

          <Text style={styles.label}>Place / Street of Apprehension *</Text>
          <TextInput
            style={styles.input}
            value={location}
            onChangeText={v => {
              setLocation(v);
              setErrors(e => ({ ...e, location: undefined }));
            }}
            placeholder="e.g. Plaridel St., Poblacion, Bongabong"
            placeholderTextColor="#9CA3AF"
          />
          {!!errors.location && <Text style={styles.fieldError}>{errors.location}</Text>}

          <Text style={styles.label}>Additional Enforcer Remarks (Optional)</Text>
          <TextInput
            style={[styles.input, { minHeight: 64, textAlignVertical: 'top' }]}
            value={remarks}
            onChangeText={setRemarks}
            multiline
            placeholder="Any additional notes or apprehension details…"
            placeholderTextColor="#9CA3AF"
          />

          {/* SELECTED VIOLATIONS BREAKDOWN BOX */}
          <View style={styles.summaryBox}>
            <Text style={styles.summaryTitle}>
              Selected Violations ({computedItems.length}) · {OFFENSE_LEVELS.find(o => o.level === offenseLevel)?.label} Offense
            </Text>
            {computedItems.length === 0 ? (
              <Text style={{ fontSize: 13, color: '#6B7280' }}>No violations checked yet.</Text>
            ) : (
              computedItems.map(item => (
                <View key={item.id} style={styles.summaryRow}>
                  <Text style={styles.summaryItemName}>• {item.label}</Text>
                  <Text style={styles.summaryItemFine}>₱{item.computedFine.toLocaleString('en-PH')}</Text>
                </View>
              ))
            )}
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}>
              <Text style={styles.summaryTotalLabel}>TOTAL FINE AMOUNT</Text>
              <Text style={styles.summaryTotalValue}>
                ₱{totalFine.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.submitBtn, busy && { opacity: 0.65 }]}
            onPress={handleSubmit}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitBtnText}>
                Issue Traffic Citation Ticket (₱{totalFine.toLocaleString('en-PH')}) →
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* DRIVER PICKER MODAL */}
      <Modal
        visible={showDriverPicker}
        animationType="slide"
        onRequestClose={() => setShowDriverPicker(false)}
      >
        <View style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Driver</Text>
            <TouchableOpacity onPress={() => setShowDriverPicker(false)}>
              <Text style={styles.modalClose}>Close</Text>
            </TouchableOpacity>
          </View>
          <View style={{ padding: 16 }}>
            <TextInput
              style={styles.input}
              value={driverSearch}
              onChangeText={setDriverSearch}
              placeholder="Search driver name or license number…"
              autoFocus
              placeholderTextColor="#9CA3AF"
            />
          </View>
          {driverLoading ? (
            <ActivityIndicator size="large" color="#1B4FD8" style={{ marginTop: 24 }} />
          ) : (
            <FlatList
              data={driverResults}
              keyExtractor={item => String(item.id)}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
              ListEmptyComponent={
                <Text style={{ textAlign: 'center', color: '#6B7280', marginTop: 24 }}>
                  {driverSearch.trim() ? 'No matching drivers found.' : 'Type a driver’s name or license number above.'}
                </Text>
              }
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.driverResultRow} onPress={() => applyDriverSelection(item)}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.driverName}>{item.first_name} {item.last_name}</Text>
                    <Text style={styles.driverMeta}>License: {item.license_number} · {item.phone}</Text>
                  </View>
                  <Text style={{ color: '#1B4FD8', fontWeight: '700' }}>Select →</Text>
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F2F2F7' },
  content: { padding: 20, gap: 16, paddingBottom: 44, maxWidth: 960, width: '100%', alignSelf: 'center' },
  officialBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#0F2540', padding: 18, borderRadius: 20,
    shadowColor: '#0F172A', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.14, shadowRadius: 14, elevation: 3,
  },
  officialBannerTitle: { color: '#fff', fontWeight: '800', fontSize: 14, letterSpacing: 0.3 },
  officialBannerSub: { color: '#93C5FD', fontSize: 11.5, marginTop: 3 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, borderWidth: 1, borderColor: 'rgba(15,23,42,0.06)', shadowColor: '#0F172A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 12, elevation: 2 },
  sectionHeader: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 8 },
  helperSub: { fontSize: 12, color: '#6B7280', marginBottom: 10, lineHeight: 17 },
  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 5 },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 10,
    fontSize: 14, color: '#111827', marginBottom: 10, backgroundColor: '#F9FAFB',
  },
  twoCol: { flexDirection: 'row', gap: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 7, backgroundColor: '#F9FAFB',
  },
  chipActive: { borderColor: '#1B4FD8', backgroundColor: '#DBEAFE' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  chipTextActive: { color: '#1E40AF', fontWeight: '700' },
  violationHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  sectionHeaderNoMargin: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  violationSubtext: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  countBadge: {
    backgroundColor: '#DBEAFE',
    borderWidth: 1,
    borderColor: '#93C5FD',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    flexShrink: 0,
    alignSelf: 'center',
  },
  countBadgeText: { color: '#1D4ED8', fontSize: 12, fontWeight: '800' },
  violationScrollWrapper: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    overflow: 'hidden',
    marginTop: 6,
    marginBottom: 6,
  },
  scrollIndicatorBar: {
    backgroundColor: '#E2E8F0',
    paddingVertical: 6,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#CBD5E1',
  },
  scrollIndicatorText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: 0.4,
  },
  violationScrollBox: {
    height: 350,
    padding: 8,
  },
  violationList: { gap: 8, paddingBottom: 6 },
  violationItem: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    padding: 11, borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB',
  },
  violationItemChecked: { borderColor: '#1B4FD8', backgroundColor: '#EFF6FF' },
  checkbox: {
    width: 22, height: 22, borderRadius: 5, borderWidth: 1.5, borderColor: '#9CA3AF',
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff',
  },
  checkboxChecked: { backgroundColor: '#1B4FD8', borderColor: '#1B4FD8' },
  checkboxTick: { color: '#fff', fontWeight: '800', fontSize: 13 },
  violationLabel: { fontSize: 13.5, fontWeight: '600', color: '#111827' },
  violationLabelChecked: { color: '#1E3A8A', fontWeight: '700' },
  violationNote: { fontSize: 11, color: '#6B7280', marginTop: 2 },
  violationPrice: { fontSize: 13.5, fontWeight: '700', color: '#374151' },
  violationPriceChecked: { color: '#1B4FD8', fontWeight: '800' },
  subFieldBox: {
    backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A',
    borderRadius: 8, padding: 10, marginTop: 6,
  },
  summaryBox: {
    backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1',
    borderRadius: 10, padding: 12, marginTop: 4, marginBottom: 14,
  },
  summaryTitle: { fontSize: 13, fontWeight: '700', color: '#1E293B', marginBottom: 8 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 3 },
  summaryItemName: { fontSize: 12.5, color: '#334155', flex: 1, paddingRight: 8 },
  summaryItemFine: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  summaryDivider: { height: 1, backgroundColor: '#CBD5E1', marginVertical: 8 },
  summaryTotalLabel: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  summaryTotalValue: { fontSize: 17, fontWeight: '800', color: '#1B4FD8' },
  submitBtn: { backgroundColor: '#1B4FD8', borderRadius: 10, paddingVertical: 15, alignItems: 'center' },
  submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  selectedDriverBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF',
    padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#BFDBFE',
  },
  driverName: { fontSize: 15, fontWeight: '700', color: '#111827' },
  driverMeta: { fontSize: 12, color: '#4B5563', marginTop: 2 },
  changeBtn: { backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#1B4FD8' },
  changeBtnText: { color: '#1B4FD8', fontWeight: '700', fontSize: 12 },
  pickerTrigger: {
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#93C5FD',
    borderRadius: 10, padding: 14, alignItems: 'center', backgroundColor: '#EFF6FF',
  },
  pickerTriggerText: { color: '#1D4ED8', fontWeight: '700', fontSize: 14 },
  fieldError: { color: '#DC2626', fontSize: 12, marginTop: 4, marginBottom: 6 },
  errorBox: { backgroundColor: '#FEE2E2', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#FCA5A5' },
  errorBoxText: { color: '#991B1B', fontSize: 13 },
  modalRoot: { flex: 1, backgroundColor: '#fff' },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  modalClose: { color: '#1B4FD8', fontWeight: '700', fontSize: 15 },
  driverResultRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },

  // OFFICIAL ANNEX C CITATION TICKET RECEIPT STYLES
  tctPaper: {
    backgroundColor: '#fff', borderWidth: 2, borderColor: '#111827', borderRadius: 6, overflow: 'hidden',
  },
  tctHeader: {
    flexDirection: 'row', alignItems: 'center', padding: 12,
    borderBottomWidth: 2, borderBottomColor: '#111827', backgroundColor: '#F8FAFC',
  },
  tctLogo: { width: 52, height: 42 },
  tctMuni: { fontSize: 13, fontWeight: '800', color: '#111827' },
  tctOffice: { fontSize: 12, fontWeight: '600', color: '#374151' },
  tctTitle: { fontSize: 14, fontWeight: '900', color: '#111827', marginTop: 3, letterSpacing: 0.5 },
  tctGridRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#111827' },
  tctCell: { flex: 1, padding: 8, borderRightWidth: 1, borderRightColor: '#111827' },
  tctFullRow: { padding: 8, borderBottomWidth: 1, borderBottomColor: '#111827' },
  tctCellLabel: { fontSize: 10.5, fontWeight: '700', color: '#4B5563' },
  tctCellVal: { fontSize: 13, fontWeight: '700', color: '#111827', marginTop: 1 },
  tctInlineChecks: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  tctCheckItem: { fontSize: 12, color: '#4B5563' },
  tctCheckActive: { color: '#111827', fontWeight: '800' },
  tctSectionBanner: {
    backgroundColor: '#111827', paddingVertical: 5, alignItems: 'center',
  },
  tctSectionBannerText: { color: '#fff', fontWeight: '800', fontSize: 12, letterSpacing: 0.6 },
  tctViolationLine: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 3, borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  tctViolationName: { fontSize: 12.5, fontWeight: '700', color: '#111827', flex: 1, paddingRight: 8 },
  tctViolationFine: { fontSize: 12.5, fontWeight: '800', color: '#1B4FD8' },
  tctOffenseBar: {
    flexDirection: 'row', alignItems: 'center', borderTopWidth: 1.5, borderBottomWidth: 1.5,
    borderColor: '#111827', backgroundColor: '#F9FAFB',
  },
  tctOffenseLabel: { paddingHorizontal: 10, fontWeight: '800', fontSize: 12, color: '#111827' },
  tctOffenseBox: { flex: 1, paddingVertical: 7, alignItems: 'center', borderLeftWidth: 1, borderLeftColor: '#111827' },
  tctOffenseBoxActive: { backgroundColor: '#DBEAFE' },
  tctOffenseText: { fontSize: 11, color: '#374151', fontWeight: '600' },
  tctOffenseTextActive: { color: '#1E3A8A', fontWeight: '800' },
  tctTotalBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 10, backgroundColor: '#EFF6FF',
  },
  tctTotalLabel: { fontSize: 13, fontWeight: '800', color: '#1E3A8A' },
  tctTotalVal: { fontSize: 16, fontWeight: '900', color: '#1B4FD8' },
  tctLegalSmall: { fontSize: 10.5, color: '#374151', lineHeight: 15, fontStyle: 'italic' },
  tctEnforcerLine: { fontSize: 12.5, color: '#111827', marginTop: 8 },
});
