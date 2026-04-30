import { store } from '../state/store.ts';
import { saveSettings } from './storage.ts';

export async function verifyLicense(key: string): Promise<boolean> {
  // Keep dev key for testing
  if (key === 'DEV-KEY' || key === 'REDDIT') {
    return true;
  }

  try {
    const response = await fetch('https://api.gumroad.com/v2/licenses/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        product_id: 'KI1S7YgGBWPgsgrKkRK6Bg==',
        license_key: key,
      }),
    });

    const data = await response.json();

    if (data.success && !data.purchase.refunded && !data.purchase.disputed) {
      return true;
    }

    return false;
  } catch (error) {
    console.error('License verification failed:', error);
    return false;
  }
}

export function getLicenseStatus(): boolean {
  // All features are now free - premium has been removed
  return true;
}

export async function activateLicense(key: string): Promise<boolean> {
  const isValid = await verifyLicense(key);
  if (isValid) {
    store.settings.isPremium = true;
    store.settings.licenseKey = key;
    await saveSettings();
    // Dispatch event for components to react
    document.dispatchEvent(new CustomEvent('premium-activated'));
    return true;
  }
  return false;
}

export function deactivateLicense(): void {
  store.settings.isPremium = false;
  store.settings.licenseKey = null;
  saveSettings();
}
