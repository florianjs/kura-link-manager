import {
  store,
  setPrivateUnlocked,
  isPrivateUnlocked,
  scheduleRender,
  setSessionEncryptionKey,
  getSessionEncryptionKey,
} from '../state/store.ts';
import { t } from '../i18n/i18n.ts';
import { verifyPassword, decryptFolderContent } from '../services/crypto.ts';
import type { LinkItem, Folder } from '../types/index.ts';

// Check if there are any private folders in the entire structure
function hasPrivateFolders(items: LinkItem[] = store.links): boolean {
  for (const item of items) {
    if (item.type === 'folder') {
      if (item.isPrivate) return true;
      if (item.children && hasPrivateFolders(item.children)) return true;
    }
  }
  return false;
}

// Decrypt all encrypted private folders using the session key
async function decryptPrivateFolders(
  items: LinkItem[],
  key: CryptoKey
): Promise<void> {
  for (const item of items) {
    if (item.type === 'folder') {
      const folder = item as Folder;

      // If this folder is private and has encrypted content, decrypt it
      if (folder.isPrivate && folder.encryptedChildren) {
        try {
          folder.children = await decryptFolderContent(
            folder.encryptedChildren,
            key
          );
          // Keep encryptedChildren as backup in case we need to re-lock
        } catch (error) {
          console.error('Failed to decrypt folder:', folder.title, error);
          folder.children = []; // Empty on failure
        }
      }

      // Recurse into children (if any)
      if (folder.children && folder.children.length > 0) {
        await decryptPrivateFolders(folder.children, key);
      }
    }
  }
}

// Re-encrypt private folders when locking
async function lockPrivateFolders(items: LinkItem[]): Promise<void> {
  for (const item of items) {
    if (item.type === 'folder') {
      const folder = item as Folder;

      // If this folder is private and was decrypted, clear the decrypted content
      if (folder.isPrivate && folder.encryptedChildren) {
        // The encryptedChildren still has the encrypted data
        // Just clear the decrypted children
        folder.children = [];
      }

      // Recurse into children
      if (folder.children && folder.children.length > 0) {
        await lockPrivateFolders(folder.children);
      }
    }
  }
}

export function initPrivateUnlock(): void {
  const unlockBtn = document.getElementById('private-unlock-btn');
  const modal = document.getElementById('private-password-modal');
  const closeBtn = document.getElementById('close-private-modal');
  const passwordInput = document.getElementById(
    'private-password-input'
  ) as HTMLInputElement;
  const submitBtn = document.getElementById('private-unlock-submit');
  const errorText = document.getElementById('private-password-error');
  const modalTitle = document.getElementById('private-modal-title');
  const passwordLabel = document.getElementById('private-password-label');

  if (
    !unlockBtn ||
    !modal ||
    !closeBtn ||
    !passwordInput ||
    !submitBtn ||
    !errorText
  )
    return;

  // Update button visibility based on whether private folders exist
  function updateButtonVisibility() {
    if (!unlockBtn) throw new Error('Unlock button not found');
    if (hasPrivateFolders()) {
      unlockBtn.style.display = 'flex';
    } else {
      unlockBtn.style.display = 'none';
    }

    // Update button state
    if (isPrivateUnlocked()) {
      unlockBtn.classList.add('unlocked');
      unlockBtn.title = t('lockPrivate') || 'Lock Private';
    } else {
      unlockBtn.classList.remove('unlocked');
      unlockBtn.title = t('unlockPrivate') || 'Unlock Private';
    }
  }

  // Initial visibility check
  updateButtonVisibility();

  // Listen for render events to update visibility
  document.addEventListener('render-required', updateButtonVisibility);

  // Open modal on click
  unlockBtn.addEventListener('click', async () => {
    // If already unlocked, lock it
    if (isPrivateUnlocked()) {
      // Lock all private folders (clear decrypted children)
      await lockPrivateFolders(store.links);
      setSessionEncryptionKey(null); // Clear the session key
      setPrivateUnlocked(false);
      updateButtonVisibility();
      scheduleRender();
      return;
    }

    // Check if encryption is set up (new zero-knowledge system)
    const hasNewEncryption =
      store.settings.privateEncryptionSalt &&
      store.settings.privateEncryptionVerifier;

    // Check for legacy password
    const hasLegacyPassword = store.settings.privatePassword;

    if (!hasNewEncryption && !hasLegacyPassword) {
      // No password set, show message
      alert(
        t('noPasswordSet') || 'Please set a private password in Settings first.'
      );
      return;
    }

    // Show modal
    modal.classList.remove('hidden');
    passwordInput.value = '';
    errorText.style.display = 'none';
    passwordInput.focus();

    // Update modal text
    if (modalTitle)
      modalTitle.textContent = t('unlockPrivate') || 'Unlock Private Folders';
    if (passwordLabel)
      passwordLabel.textContent = t('enterPassword') || 'Enter password';
  });

  // Close modal
  closeBtn.addEventListener('click', () => {
    modal.classList.add('hidden');
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.add('hidden');
    }
  });

  // Submit password
  const handleSubmit = async () => {
    const password = passwordInput.value;

    // Check if using new zero-knowledge encryption
    if (
      store.settings.privateEncryptionSalt &&
      store.settings.privateEncryptionVerifier
    ) {
      // Verify password using zero-knowledge encryption
      const result = await verifyPassword(
        password,
        store.settings.privateEncryptionSalt,
        store.settings.privateEncryptionVerifier
      );

      if (result.valid && result.key) {
        // Correct password - store key in session and decrypt folders
        setSessionEncryptionKey(result.key);

        // Decrypt all private folders
        await decryptPrivateFolders(store.links, result.key);

        setPrivateUnlocked(true);
        modal.classList.add('hidden');
        updateButtonVisibility();
        scheduleRender();
      } else {
        // Wrong password
        errorText.style.display = 'block';
        passwordInput.value = '';
        passwordInput.focus();
      }
    } else if (store.settings.privatePassword) {
      // Legacy password system (for backwards compatibility during migration)
      if (password === store.settings.privatePassword) {
        // Correct password
        setPrivateUnlocked(true);
        modal.classList.add('hidden');
        updateButtonVisibility();
        scheduleRender();
      } else {
        // Wrong password
        errorText.style.display = 'block';
        passwordInput.value = '';
        passwordInput.focus();
      }
    }
  };

  submitBtn.addEventListener('click', handleSubmit);

  passwordInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      handleSubmit();
    }
  });

  // Clear error when typing
  passwordInput.addEventListener('input', () => {
    errorText.style.display = 'none';
  });
}
