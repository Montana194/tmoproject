import { requireOptionalNativeModule } from 'expo-modules-core';

const DirectSms = requireOptionalNativeModule('DirectSms');

export async function sendDirectSms(phoneNumber, message) {
  if (!DirectSms || typeof DirectSms.sendSms !== 'function') {
    throw new Error('DirectSms native module is not available on this platform.');
  }
  return await DirectSms.sendSms(String(phoneNumber), String(message));
}

export default DirectSms;
