import {
  store,
  updateSettings,
  setSessionEncryptionKey,
} from '../../../state/store.ts';
import { saveSettings } from '../../../services/storage.ts';
import { t } from '../../../i18n/i18n.ts';
import type { LinkItem } from '../../../types/index.ts';
import { setHTML } from '../../../utils/domUtils.ts';

export function initPrivatePasswordSettings(): void {
  const passwordInput = document.getElementById(
    'private-password-setting'
  ) as HTMLInputElement | null;
  const saveBtn = document.getElementById('save-private-password');
  const toggleBtn = document.getElementById('toggle-password-visibility');
  const statusText = document.getElementById('private-password-status');
  const settingsSection = document.getElementById('private-folders-settings');

  if (!passwordInput || !saveBtn || !statusText) return;

  // Show current status - check for new encryption system first
  if (
    store.settings.privateEncryptionSalt &&
    store.settings.privateEncryptionVerifier
  ) {
    statusText.textContent =
      t('passwordSet') || '✓ Password is set (Zero-Knowledge Encrypted)';
    statusText.style.display = 'block';
    statusText.style.color = 'var(--success-color)';
    passwordInput.placeholder = '••••••••';
    passwordInput.disabled = true; // Cannot change password once set
  } else if (store.settings.privatePassword) {
    // Legacy: old password system - prompt migration
    statusText.textContent =
      t('legacyPasswordMigration') ||
      '⚠️ Legacy password detected. Please set a new password for encryption.';
    statusText.style.display = 'block';
    statusText.style.color = 'var(--warning-color, orange)';
    passwordInput.placeholder = 'Set new encrypted password';
  }

  // Toggle password visibility
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        setHTML(toggleBtn, `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
            <line x1="1" y1="1" x2="23" y2="23"/>
          </svg>
        `);
      } else {
        passwordInput.type = 'password';
        setHTML(toggleBtn, `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
        `);
      }
    });
  }

  // Save password - Zero Knowledge Encryption
  saveBtn.addEventListener('click', async () => {
    const { getLicenseStatus } = await import('../../../services/license.ts');
    if (!getLicenseStatus()) {
      const premiumModal = document.getElementById('premium-modal-overlay');
      if (premiumModal) premiumModal.classList.remove('hidden');
      return;
    }

    const newPassword = passwordInput.value.trim();

    if (!newPassword) {
      // Cannot clear password if there are encrypted folders
      // Check for encrypted private folders
      const hasEncryptedFolders = checkForEncryptedFolders(store.links);
      if (hasEncryptedFolders) {
        statusText.textContent =
          t('cannotClearWithEncrypted') ||
          'Cannot clear password while encrypted folders exist. Make them public first.';
        statusText.style.display = 'block';
        statusText.style.color = 'var(--danger-color)';
        return;
      }

      // Clear encryption settings
      updateSettings({
        privatePassword: null,
        privateEncryptionSalt: null,
        privateEncryptionVerifier: null,
      });
      saveSettings();
      statusText.textContent = t('passwordCleared') || 'Password cleared';
      statusText.style.display = 'block';
      statusText.style.color = 'var(--text-secondary)';
      passwordInput.placeholder = 'Set password';
      return;
    }

    if (newPassword.length < 4) {
      statusText.textContent =
        t('passwordTooShort') || 'Password must be at least 4 characters';
      statusText.style.display = 'block';
      statusText.style.color = 'var(--danger-color)';
      return;
    }

    // Check if already has encryption set up
    if (store.settings.privateEncryptionSalt) {
      statusText.textContent =
        t('passwordAlreadySet') ||
        'Password already set. Clear all private folders first to change it.';
      statusText.style.display = 'block';
      statusText.style.color = 'var(--danger-color)';
      return;
    }

    // Show warning before setting password
    const confirmMessage =
      t('zeroKnowledgeWarning') ||
      '⚠️ IMPORTANT: Your password will NOT be stored.\n\nIf you lose your password, you will lose access to all encrypted data forever.\n\nAre you sure you want to continue?';

    if (!confirm(confirmMessage)) {
      return;
    }

    try {
      // Import crypto functions
      const { generateSalt, deriveKey, createVerificationToken } = await import(
        '../../../services/crypto.ts'
      );

      // Generate salt and derive key
      const salt = generateSalt();
      const key = await deriveKey(newPassword, salt);

      // Create verification token
      const verifier = await createVerificationToken(key);

      // Store salt and verifier (NOT the password)
      updateSettings({
        privateEncryptionSalt: salt,
        privateEncryptionVerifier: verifier,
        privatePassword: null, // Ensure old password field is cleared
      });
      saveSettings();

      // Store key in session for immediate use
      setSessionEncryptionKey(key);

      statusText.textContent =
        t('passwordSaved') || '✓ Password saved successfully';
      statusText.style.display = 'block';
      statusText.style.color = 'var(--success-color)';
      passwordInput.value = '';
      passwordInput.placeholder = '••••••••';
    } catch (error) {
      console.error('Failed to set up encryption:', error);
      statusText.textContent =
        t('encryptionSetupError') || 'Failed to set up encryption';
      statusText.style.display = 'block';
      statusText.style.color = 'var(--danger-color)';
    }
  });
}

// Helper function to check if there are any encrypted private folders
function checkForEncryptedFolders(items: LinkItem[]): boolean {
  for (const item of items) {
    if (item.type === 'folder') {
      if (item.isPrivate && item.encryptedChildren) {
        return true;
      }
      if (item.children && checkForEncryptedFolders(item.children)) {
        return true;
      }
    }
  }
  return false;
}
