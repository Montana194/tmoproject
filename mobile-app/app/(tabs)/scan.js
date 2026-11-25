import { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Modal, useWindowDimensions,
  ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, Image, Alert, Switch, Animated, Vibration,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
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
  const attempts = [
    { engine: '2', delayMs: 0 },
    { engine: '2', delayMs: 1800 },
    { engine: '1', delayMs: 2500 },
  ];

  let lastErr = null;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise(r => setTimeout(r, attempt.delayMs));
    }
    try {
      const form = new FormData();
      form.append('base64Image', `data:${mimeType};base64,${base64Data}`);
      form.append('language', 'eng');
      form.append('isOverlayRequired', 'false');
      form.append('OCREngine', attempt.engine);

      const response = await fetch('https://api.ocr.space/parse/image', {
        method: 'POST',
        headers: {
          apikey: 'helloworld',
        },
        body: form,
      });

      if (response.status === 429) {
        lastErr = new Error('OCR rate limit reached, retrying…');
        continue;
      }
      if (!response.ok) {
        lastErr = new Error('OCR service unavailable.');
        continue;
      }

      const json = await response.json();
      const rawParsed = json?.ParsedResults?.[0]?.ParsedText || '';
      const cleaned = rawParsed.replace(/\[Note:.*?\]/gis, '').trim();
      if (cleaned) {
        return cleaned;
      }
    } catch (e) {
      lastErr = e;
    }
  }

  throw lastErr || new Error('OCR service unavailable.');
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
  const { width: screenW, height: screenH } = useWindowDimensions();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [isFocused, setIsFocused] = useState(false);
  const [idType, setIdType] = useState('license');
  const [isPortraitId, setIsPortraitId] = useState(false);
  const idBoxWidth = isPortraitId ? Math.round(screenW * 0.70) : Math.round(screenW * 0.88);
  const idBoxHeight = isPortraitId ? Math.round(idBoxWidth * 1.46) : Math.round(idBoxWidth / 1.586);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanSide, setScanSide] = useState('front'); // 'front' | 'back'
  const [transitionBanner, setTransitionBanner] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [autoScanEnabled, setAutoScanEnabled] = useState(false);
  const [autoCountdown, setAutoCountdown] = useState(null);
  const cameraRef = useRef(null);
  const laserAnim = useRef(new Animated.Value(0)).current;

  const [frontAsset, setFrontAsset] = useState(null);
  const [backAsset, setBackAsset] = useState(null);
  const [photoUri, setPhotoUri] = useState('');
  const [backPhotoUri, setBackPhotoUri] = useState('');
  const [licenseInput, setLicenseInput] = useState('');
  const [rawText, setRawText] = useState('');
  const [scanning, setScanning] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [scanStep, setScanStep] = useState(0); // 1=Reading Front, 2=Reading Back, 3=Checking Registry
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

  // Track tab focus so Android CameraView only mounts when AI Scan tab is active (prevents black camera)
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => {
        setIsFocused(false);
        setCameraReady(false);
        setTorchOn(false);
        setAutoCountdown(null);
      };
    }, [])
  );

  // Animate scanner laser beam while live in-app scanner modal is open
  useEffect(() => {
    if (!scannerOpen || !isFocused) {
      laserAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(laserAnim, { toValue: 1, duration: 1300, useNativeDriver: true }),
        Animated.timing(laserAnim, { toValue: 0, duration: 1300, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [scannerOpen, isFocused, laserAnim]);

  function handleSelectIdType(nextType) {
    setIdType(nextType);
    if (nextType === 'school_id') {
      setNoLicense(true);
      setIsPortraitId(true);
    } else if (nextType === 'license') {
      setNoLicense(false);
      setIsPortraitId(false);
    } else {
      setIsPortraitId(false);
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
      phone: prof.phone || prev.phone || '',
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
    setScanStep(3);
    setStatusText(`Matching ${activeMode.badge} with Bongabong TMO registry & AI ML Risk…`);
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
      setScanStep(0);
    }
  }

  const processFrontAndBackAssets = useCallback(async (front, back = null) => {
    if (!front) return;
    // Immediately display the scanned Front & Back ID photos so it is NEVER blank
    setPhotoUri(front.uri || '');
    setBackPhotoUri(back?.uri || '');
    setResult(null);
    setError('');
    setRawText('');
    setLicenseInput('');

    if (!front.base64) {
      setError('ID photos captured. Complete the Quick Roadside Profile below to issue a citation ticket.');
      setShowQuickForm(true);
      return;
    }

    setScanning(true);
    setScanStep(1);
    setStatusText(`Step 1/3 · AI OCR reading FRONT of ${activeMode.badge}…`);
    try {
      let frontText = '';
      let backText = '';
      try {
        frontText = await runCloudOcr(front.base64, front.mimeType || 'image/jpeg');
      } catch (_) {}

      if (back?.base64) {
        setScanStep(2);
        setStatusText(`Step 2/3 · AI OCR reading BACK of ${activeMode.badge}…`);
        if (frontText) {
          await new Promise(r => setTimeout(r, 1500));
        }
        try {
          backText = await runCloudOcr(back.base64, back.mimeType || 'image/jpeg');
        } catch (_) {}
      }

      const combinedText = `${frontText}\n${backText}`.trim();
      if (!combinedText) {
        throw new Error('Empty OCR result');
      }

      setRawText(combinedText);
      setScanStep(3);
      setStatusText('Step 3/3 · Verifying with Bongabong TMO registry…');
      await verifyWithBackend(combinedText, '');
    } catch (e) {
      setError('Could not auto-read text clearly from the ID. Your scanned ID photos are saved below — fill in the Quick Roadside Profile to issue a ticket.');
      setShowQuickForm(true);
    } finally {
      setScanning(false);
      setStatusText('');
      setScanStep(0);
    }
  }, [activeMode.badge, idType]);

  const cropPhotoToIdWindow = useCallback(async (photo) => {
    if (!photo?.uri || !photo?.width || !photo?.height) return photo;
    try {
      const photoAspect = photo.width / photo.height;
      const screenAspect = screenW / Math.max(1, screenH);
      let visibleW = photo.width;
      let visibleH = photo.height;
      let offsetX = 0;
      let offsetY = 0;

      if (photoAspect > screenAspect) {
        visibleH = photo.height;
        visibleW = photo.height * screenAspect;
        offsetX = (photo.width - visibleW) / 2;
      } else {
        visibleW = photo.width;
        visibleH = photo.width / screenAspect;
        offsetY = (photo.height - visibleH) / 2;
      }

      const cropW = Math.min(photo.width, Math.max(100, Math.round(visibleW * (idBoxWidth / Math.max(1, screenW)))));
      const cropH = Math.min(photo.height, Math.max(60, Math.round(visibleH * (idBoxHeight / Math.max(1, screenH)))));
      const originX = Math.max(0, Math.min(photo.width - cropW, Math.round(offsetX + (visibleW - cropW) / 2)));
      const originY = Math.max(0, Math.min(photo.height - cropH, Math.round(offsetY + (visibleH - cropH) / 2)));

      const manipulated = await ImageManipulator.manipulateAsync(
        photo.uri,
        [
          { crop: { originX, originY, width: cropW, height: cropH } },
          { resize: { width: 1000 } },
        ],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );
      return {
        uri: manipulated.uri,
        width: manipulated.width,
        height: manipulated.height,
        base64: manipulated.base64,
        mimeType: 'image/jpeg',
      };
    } catch (_) {
      return photo;
    }
  }, [screenW, screenH, idBoxWidth, idBoxHeight]);

  const performInAppScan = useCallback(async () => {
    if (!cameraRef.current || !cameraReady || scanning || busy || transitionBanner) return;
    setError('');
    setAutoCountdown(null);
    try {
      if (Platform.OS !== 'web') {
        try {
          Vibration.vibrate([0, 80, 50, 80]);
        } catch (_) {}
      }
      const rawFrame = await cameraRef.current.takePictureAsync({
        quality: 0.82,
        base64: false,
        skipProcessing: false,
      });

      if (!rawFrame) return;
      const scannedFrame = await cropPhotoToIdWindow(rawFrame);

      if (scanSide === 'front') {
        setFrontAsset(scannedFrame);
        setPhotoUri(scannedFrame.uri || '');
        setTransitionBanner('✓ FRONT CAPTURED! Flip ID to scan BACK side…');
        setTimeout(() => {
          setTransitionBanner('');
          setScanSide('back');
        }, 1200);
      } else {
        setBackAsset(scannedFrame);
        setBackPhotoUri(scannedFrame.uri || '');
        setTorchOn(false);
        setScannerOpen(false);
        setCameraReady(false);
        await processFrontAndBackAssets(frontAsset, scannedFrame);
      }
    } catch (e) {
      setError('Could not capture ID frame cleanly. Hold steady and try again.');
    }
  }, [cameraReady, scanning, busy, transitionBanner, scanSide, frontAsset, cropPhotoToIdWindow, processFrontAndBackAssets]);

  function handleSkipBackSide() {
    if (!frontAsset) return;
    setTorchOn(false);
    setScannerOpen(false);
    setCameraReady(false);
    setAutoCountdown(null);
    processFrontAndBackAssets(frontAsset, null);
  }

  // GCash-style Auto-Scan: automatically triggers scan after 2s steady aim
  useEffect(() => {
    if (!scannerOpen || !isFocused || !cameraReady || !autoScanEnabled || scanning || busy || transitionBanner) {
      setAutoCountdown(null);
      return;
    }
    let remaining = 2;
    setAutoCountdown(remaining);
    const interval = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(interval);
        setAutoCountdown(null);
        performInAppScan();
      } else {
        setAutoCountdown(remaining);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [scannerOpen, isFocused, cameraReady, autoScanEnabled, scanning, busy, transitionBanner, scanSide, performInAppScan]);

  async function handleOpenLiveScanner() {
    setError('');
    try {
      let granted = cameraPermission?.granted;
      if (!granted) {
        const perm = await requestCameraPermission();
        granted = perm?.granted;
      }
      if (!granted) {
        Alert.alert(
          'Scanner Permission Required',
          'Allow TrafficGuard to access the built-in scanner to scan Front & Back of Driver’s Licenses, Valid IDs, and School IDs.'
        );
        return;
      }
      setFrontAsset(null);
      setBackAsset(null);
      setPhotoUri('');
      setBackPhotoUri('');
      setResult(null);
      setTransitionBanner('');
      setScanSide('front');
      setCameraReady(false);
      setScannerOpen(true);
    } catch (e) {
      setError('Unable to initialize the built-in ID scanner on this device.');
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
        quality: 0.7,
        base64: true,
      });
      if (!picked.canceled && picked.assets?.[0]) {
        setFrontAsset(picked.assets[0]);
        setBackAsset(null);
        await processFrontAndBackAssets(picked.assets[0], null);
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
    setFrontAsset(null);
    setBackAsset(null);
    setPhotoUri('');
    setBackPhotoUri('');
    setScanSide('front');
    setTransitionBanner('');
    setLicenseInput('');
    setRawText('');
    setResult(null);
    setMlRisk(null);
    setError('');
    setStatusText('');
    setScanStep(0);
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
              onPress={handleOpenLiveScanner}
              disabled={scanning || busy}
            >
              <Text style={styles.primaryBtnText}>
                {scanning
                  ? `Scanning ${activeMode.badge}…`
                  : `📡 Scan ${activeMode.label.replace(/^[^\s]+\s/, '')} (Front & Back)`}
              </Text>
            </TouchableOpacity>

            <View style={styles.scannerSubActionRow}>
              <TouchableOpacity
                style={styles.actionPill}
                onPress={handleScanGallery}
                disabled={scanning || busy}
              >
                <Text style={styles.actionPillText}>🖼️ Photo Library</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.amberBtnPill}
                onPress={openUnlicensedQuickMode}
                disabled={scanning || busy}
              >
                <Text style={styles.amberBtnText} numberOfLines={1}>
                  ⚡ No License
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* VISIBLE FRONT & BACK SCANNED ID PREVIEWS + LIVE SCANNING PROCESS */}
          {(!!photoUri || !!backPhotoUri) && (
            <View style={styles.scannedIdsSection}>
              <View style={styles.scannedHeaderRow}>
                <Text style={styles.scannedHeaderTitle}>
                  {scanning || busy ? '🔄 Scanning ID Details…' : `✓ Scanned ${activeMode.badge}`}
                </Text>
                {!!scanStep && (
                  <View style={styles.stepPill}>
                    <Text style={styles.stepPillText}>Step {scanStep}/3</Text>
                  </View>
                )}
              </View>

              <View style={styles.idPreviewGrid}>
                {!!photoUri && (
                  <View style={styles.idPreviewCard}>
                    <Image
                      source={{ uri: photoUri }}
                      style={[styles.idPreviewImg, isPortraitId && { aspectRatio: 0.68 }]}
                      resizeMode="cover"
                    />
                    <View style={styles.idSideBadge}>
                      <Text style={styles.idSideBadgeText}>✓ FRONT ID</Text>
                    </View>
                  </View>
                )}

                {!!backPhotoUri && (
                  <View style={styles.idPreviewCard}>
                    <Image
                      source={{ uri: backPhotoUri }}
                      style={[styles.idPreviewImg, isPortraitId && { aspectRatio: 0.68 }]}
                      resizeMode="cover"
                    />
                    <View style={styles.idSideBadge}>
                      <Text style={styles.idSideBadgeText}>✓ BACK ID</Text>
                    </View>
                  </View>
                )}
              </View>

              {(scanning || busy) && (
                <View style={styles.scanProgressBox}>
                  <ActivityIndicator size="small" color="#2563EB" />
                  <Text style={styles.scanProgressText}>
                    {statusText || 'AI OCR reading ID text & checking Bongabong TMO registry…'}
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* GCASH-STYLE FULL-SCREEN FRONT & BACK ID VERIFICATION MODAL (NO BLACK CAMERA) */}
        <Modal
          visible={scannerOpen && isFocused}
          animationType="slide"
          presentationStyle="fullScreen"
          statusBarTranslucent
          onRequestClose={() => {
            setTorchOn(false);
            setScannerOpen(false);
            setCameraReady(false);
          }}
        >
          <View style={styles.modalScannerRoot}>
            {cameraPermission?.granted ? (
              <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="back"
                enableTorch={torchOn}
                autofocus="on"
                onCameraReady={() => setCameraReady(true)}
                onMountError={() => {
                  setError('Built-in ID scanner preview failed to start.');
                  setScannerOpen(false);
                }}
              />
            ) : (
              <View style={styles.modalPermFallback}>
                <Text style={styles.permTitle}>📷 Camera Permission Needed</Text>
                <Text style={styles.permSub}>Allow camera access to scan Front & Back of the ID.</Text>
                <TouchableOpacity style={styles.primaryBtn} onPress={requestCameraPermission}>
                  <Text style={styles.primaryBtnText}>Allow Camera</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Dark Cutout Overlay around Transparent ID Frame (no overflow clipping on CameraView) */}
            <View style={styles.modalMaskWrap} pointerEvents="box-none">
              {/* Top Header Overlay */}
              <View style={styles.modalTopMask}>
                <View style={styles.modalTopBar}>
                  <TouchableOpacity
                    style={styles.modalCloseBtn}
                    onPress={() => {
                      setTorchOn(false);
                      setScannerOpen(false);
                      setCameraReady(false);
                    }}
                  >
                    <Text style={styles.modalCloseText}>✕ Close</Text>
                  </TouchableOpacity>

                  <View style={styles.stepIndicatorPill}>
                    <Text style={styles.stepIndicatorText}>
                      {scanSide === 'front' ? 'STEP 1 OF 2 · FRONT' : 'STEP 2 OF 2 · BACK'}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity
                      style={styles.modalFlashBtn}
                      onPress={() => setIsPortraitId(prev => !prev)}
                    >
                      <Text style={styles.modalFlashText}>{isPortraitId ? '▯ Vertical' : '▭ Horiz'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.modalFlashBtn, torchOn && styles.modalFlashBtnActive]}
                      onPress={() => setTorchOn(prev => !prev)}
                    >
                      <Text style={styles.modalFlashText}>{torchOn ? '🔦 ON' : '🔦'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View>
                  <Text style={styles.modalGuideTitle}>
                    {scanSide === 'front'
                      ? `Scan FRONT of ${activeMode.badge}`
                      : `Flip & Scan BACK of ${activeMode.badge}`}
                  </Text>
                  <Text style={styles.modalGuideSub}>
                    {transitionBanner
                      ? transitionBanner
                      : autoCountdown !== null
                      ? `⚡ Auto-scanning in ${autoCountdown}s… Hold steady inside the frame`
                      : 'Align the ID inside the center box, then tap Scan (or enable Auto-Scan)'}
                  </Text>
                </View>
              </View>

              {/* Middle Row: Left Mask | Transparent ID Window | Right Mask */}
              <View style={[styles.modalMiddleRow, { height: idBoxHeight }]} pointerEvents="none">
                <View style={styles.modalSideMask} />
                <View style={[styles.modalIdWindow, { width: idBoxWidth, height: idBoxHeight }]}>
                  <View style={[styles.corner, styles.cornerTL]} />
                  <View style={[styles.corner, styles.cornerTR]} />
                  <View style={[styles.corner, styles.cornerBL]} />
                  <View style={[styles.corner, styles.cornerBR]} />

                  <Animated.View
                    style={[
                      styles.laserLine,
                      {
                        transform: [
                          {
                            translateY: laserAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [10, Math.max(40, idBoxHeight - 14)],
                            }),
                          },
                        ],
                      },
                    ]}
                  />

                  {!!transitionBanner && (
                    <View style={styles.transitionToast}>
                      <Text style={styles.transitionToastText}>{transitionBanner}</Text>
                    </View>
                  )}
                </View>
                <View style={styles.modalSideMask} />
              </View>

              {/* Bottom Controls Overlay */}
              <View style={styles.modalBottomMask}>
                {scanSide === 'back' && !!photoUri && (
                  <View style={styles.frontThumbRow}>
                    <Image source={{ uri: photoUri }} style={styles.frontThumbImg} resizeMode="cover" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.frontThumbTitle}>✓ Front ID Captured</Text>
                      <Text style={styles.frontThumbSub}>Now align the BACK side of the ID inside the frame above.</Text>
                    </View>
                  </View>
                )}

                <View style={styles.modalBottomActions}>
                  <TouchableOpacity
                    style={[styles.scannerMiniBtn, autoScanEnabled && styles.scannerMiniBtnActive]}
                    onPress={() => setAutoScanEnabled(prev => !prev)}
                  >
                    <Text style={[styles.scannerMiniText, autoScanEnabled && styles.scannerMiniTextActive]}>
                      {autoScanEnabled ? '⚡ Auto: ON' : '⚡ Auto: OFF'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.scannerTriggerBtn, (!cameraReady || !!transitionBanner) && { opacity: 0.6 }]}
                    onPress={performInAppScan}
                    disabled={!cameraReady || !!transitionBanner}
                  >
                    <Text style={styles.scannerTriggerText}>
                      {scanSide === 'front' ? '📡 Scan Front Now' : '📡 Scan Back Now'}
                    </Text>
                  </TouchableOpacity>

                  {scanSide === 'back' && (
                    <TouchableOpacity style={styles.skipBackBtn} onPress={handleSkipBackSide}>
                      <Text style={styles.skipBackText}>Skip →</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          </View>
        </Modal>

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
  amberBtn: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amberBtnText: {
    color: '#B45309',
    fontWeight: '700',
    fontSize: 13.5,
    textAlign: 'center',
  },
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
  liveScannerContainer: {
    marginTop: 14,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    borderWidth: 2,
    borderColor: '#3B82F6',
  },
  liveCameraBox: {
    width: '100%',
    height: 250,
    position: 'relative',
    backgroundColor: '#000',
  },
  scannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scannerTopBanner: {
    position: 'absolute',
    top: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  scannerBannerText: {
    color: '#60A5FA',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  idGuideFrame: {
    width: '84%',
    height: 160,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    position: 'relative',
    overflow: 'hidden',
  },
  corner: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderColor: '#38BDF8',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 10,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 10,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 10,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 10,
  },
  laserLine: {
    width: '100%',
    height: 2,
    backgroundColor: '#38BDF8',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 4,
  },
  scannerControlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    backgroundColor: '#1E293B',
    gap: 8,
  },
  scannerMiniBtn: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scannerMiniBtnActive: {
    backgroundColor: '#10B981',
  },
  scannerMiniText: {
    color: '#E2E8F0',
    fontSize: 12.5,
    fontWeight: '700',
  },
  scannerMiniTextActive: {
    color: '#FFFFFF',
  },
  scannerTriggerBtn: {
    flex: 1,
    backgroundColor: '#2563EB',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scannerTriggerText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  permRequestBox: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#1E293B',
  },
  permTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
  },
  permSub: {
    color: '#94A3B8',
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 14,
  },
  scannerSubActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    marginBottom: 6,
  },
  actionPill: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillText: {
    color: '#1D4ED8',
    fontSize: 12,
    fontWeight: '700',
  },
  amberBtnPill: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannedIdsSection: {
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  scannedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  scannedHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  stepPill: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  stepPillText: {
    color: '#1D4ED8',
    fontSize: 11,
    fontWeight: '800',
  },
  idPreviewGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  idPreviewCard: {
    flex: 1,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#2563EB',
    backgroundColor: '#0F172A',
    position: 'relative',
  },
  idPreviewImg: {
    width: '100%',
    aspectRatio: 1.586,
  },
  idSideBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  idSideBadgeText: {
    color: '#34D399',
    fontSize: 10,
    fontWeight: '800',
  },
  scanProgressBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  scanProgressText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#1E3A8A',
  },
  modalScannerRoot: {
    flex: 1,
    backgroundColor: '#000',
  },
  modalPermFallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#0F172A',
  },
  modalMaskWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    elevation: 10,
  },
  modalTopMask: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    paddingTop: 48,
    paddingBottom: 16,
    paddingHorizontal: 18,
    justifyContent: 'space-between',
  },
  modalTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalCloseBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  modalCloseText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  stepIndicatorPill: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  stepIndicatorText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  modalFlashBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  modalFlashBtnActive: {
    backgroundColor: '#F59E0B',
  },
  modalFlashText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  modalGuideTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 4,
  },
  modalGuideSub: {
    color: '#93C5FD',
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  modalMiddleRow: {
    flexDirection: 'row',
    height: 220,
  },
  modalSideMask: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
  },
  modalIdWindow: {
    width: '88%',
    height: 220,
    position: 'relative',
    backgroundColor: 'transparent',
  },
  transitionToast: {
    position: 'absolute',
    bottom: 14,
    left: 14,
    right: 14,
    backgroundColor: 'rgba(16, 185, 129, 0.94)',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  transitionToastText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12.5,
    textAlign: 'center',
  },
  modalBottomMask: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    justifyContent: 'flex-end',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 38,
    gap: 12,
  },
  frontThumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
  },
  frontThumbImg: {
    width: 68,
    height: 44,
    borderRadius: 6,
  },
  frontThumbTitle: {
    color: '#34D399',
    fontSize: 12,
    fontWeight: '800',
  },
  frontThumbSub: {
    color: '#CBD5E1',
    fontSize: 11,
    marginTop: 2,
  },
  modalBottomActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  skipBackBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  skipBackText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12.5,
  },
});
