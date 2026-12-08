import AsyncStorage from '@react-native-async-storage/async-storage';

const CONSENT_KEY = 'focusflow:accessibility-consent';

export async function hasAccessibilityConsent(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(CONSENT_KEY)) === 'granted';
  } catch {
    return false;
  }
}

export async function grantAccessibilityConsent(): Promise<void> {
  await AsyncStorage.setItem(CONSENT_KEY, 'granted');
}
