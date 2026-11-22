import { Platform, PermissionsAndroid, Linking } from 'react-native';
import { sendDirectSms } from '../../modules/direct-sms';
import client from '../api/client';

let permissionChecked = false;
let permissionGranted = false;

export function normalizePhPhone(raw) {
  const digits = String(raw || '').replace(/\D+/g, '');
  if (digits.startsWith('09') && digits.length === 11) {
    return digits;
  }
  if (digits.startsWith('639') && digits.length === 12) {
    return '0' + digits.slice(2);
  }
  if (digits.startsWith('9') && digits.length === 10) {
    return '0' + digits;
  }
  return String(raw || '').trim();
}

export async function ensureSmsPermission() {
  if (Platform.OS !== 'android') {
    return false;
  }
  try {
    const hasPerm = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.SEND_SMS);
    if (hasPerm) {
      permissionChecked = true;
      permissionGranted = true;
      return true;
    }
    if (permissionChecked && !permissionGranted) {
      return false;
    }
    permissionChecked = true;
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.SEND_SMS,
      {
        title: 'TrafficGuard Automatic SMS Service',
        message:
          'Allow TrafficGuard to automatically send citation ticket payment reminders to drivers using your phone SIM card.',
        buttonPositive: 'Allow',
        buttonNegative: 'Cancel',
      }
    );
    permissionGranted = result === PermissionsAndroid.RESULTS.GRANTED;
    return permissionGranted;
  } catch (err) {
    return false;
  }
}

export async function sendRealSmsFromDevice(phoneNumber, message, notificationId = null, fallbackToComposer = false) {
  const cleanPhone = normalizePhPhone(phoneNumber);
  if (!cleanPhone || !message) {
    return { ok: false, error: 'Missing recipient phone number or message.' };
  }

  if (Platform.OS === 'android') {
    const allowed = await ensureSmsPermission();
    if (allowed) {
      try {
        await sendDirectSms(cleanPhone, message);
        if (notificationId) {
          try {
            await client.post(`/api/mobile/sms-relay/${notificationId}/confirm`);
          } catch (_) {}
        }
        return { ok: true, method: 'direct_sim', recipient: cleanPhone };
      } catch (err) {
        // Fall through to composer if requested
      }
    }
  }

  if (fallbackToComposer) {
    try {
      const sep = Platform.OS === 'ios' ? '&' : '?';
      await Linking.openURL(`sms:${encodeURIComponent(cleanPhone)}${sep}body=${encodeURIComponent(message)}`);
      if (notificationId) {
        try {
          await client.post(`/api/mobile/sms-relay/${notificationId}/confirm`);
        } catch (_) {}
      }
      return { ok: true, method: 'sms_composer', recipient: cleanPhone };
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not launch SMS app.' };
    }
  }

  return { ok: false, error: 'SMS permission not granted or native SIM transmitter unavailable.' };
}

let isPolling = false;
const processedInSession = new Set();

export async function pollAndRelayPendingSms() {
  if (Platform.OS !== 'android' || isPolling) {
    return;
  }
  isPolling = true;
  try {
    const allowed = await ensureSmsPermission();
    if (!allowed) {
      isPolling = false;
      return;
    }

    const res = await client.get('/api/mobile/sms-relay/pending');
    const items = res.data?.data || [];

    for (const item of items) {
      const dispatchKey = `${item.id}:${item.dispatch_token || item.updated_at || ''}`;
      if (processedInSession.has(dispatchKey)) {
        continue;
      }
      processedInSession.add(dispatchKey);

      const recipient = item.recipient || item.ticket?.driver?.phone;
      if (recipient && item.message) {
        await sendRealSmsFromDevice(recipient, item.message, item.id, false);
      }
    }
  } catch (_) {
    // Silent background poll error
  } finally {
    isPolling = false;
  }
}
