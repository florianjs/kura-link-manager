import { store } from '../../../state/store.ts';
import { t } from '../../../i18n/i18n.ts';
import type { SyncSettings } from '../../../types/index.ts';

// Auto-Backup Settings (now free for all users)
export async function initAutoBackupSettings(): Promise<void> {
  const autoBackupSection = document.getElementById('auto-backup-section');
  const autoBackupSettings = document.getElementById('auto-backup-settings');
  const autoBackupPremiumGate = document.getElementById(
    'auto-backup-premium-gate'
  );
  const autoBackupToggle = document.getElementById(
    'auto-backup-toggle'
  ) as HTMLInputElement | null;
  const autoBackupIntervalContainer = document.getElementById(
    'auto-backup-interval-container'
  );
  const lastAutoBackupStatus = document.getElementById(
    'last-auto-backup-status'
  );

  if (!autoBackupSection || !autoBackupSettings) return;

  const syncSettings: SyncSettings = store.settings.sync || {
    provider: 'none',
  };

  // Show settings, hide premium gate (all features are now free)
  autoBackupSettings.style.display = 'block';
  if (autoBackupPremiumGate) autoBackupPremiumGate.style.display = 'none';

  // Initialize toggle state
  if (autoBackupToggle) {
    autoBackupToggle.checked = !!syncSettings.autoBackupEnabled;

    // Show/hide interval selector based on toggle
    if (autoBackupIntervalContainer) {
      autoBackupIntervalContainer.style.display = syncSettings.autoBackupEnabled
        ? 'block'
        : 'none';
    }

    // Set the correct interval radio
    const interval = syncSettings.autoBackupIntervalHours || 24;
    const intervalRadio = document.getElementById(
      `backup-${interval}h`
    ) as HTMLInputElement | null;
    if (intervalRadio) intervalRadio.checked = true;

    // Toggle listener
    autoBackupToggle.addEventListener('change', async () => {
      const enabled = autoBackupToggle.checked;

      if (autoBackupIntervalContainer) {
        autoBackupIntervalContainer.style.display = enabled ? 'block' : 'none';
      }

      const { SyncService } = await import('../../../services/sync.ts');
      const intervalHours = getSelectedBackupInterval();
      SyncService.getInstance().updateAutoBackupSettings(
        enabled,
        intervalHours
      );
    });
  }

  // Interval radio listeners
  const intervalRadios = document.querySelectorAll(
    'input[name="auto-backup-interval"]'
  ) as NodeListOf<HTMLInputElement>;
  intervalRadios.forEach((radio) => {
    radio.addEventListener('change', async () => {
      if (radio.checked && autoBackupToggle?.checked) {
        const { SyncService } = await import('../../../services/sync.ts');
        const intervalHours = parseInt(radio.value);
        SyncService.getInstance().updateAutoBackupSettings(true, intervalHours);
      }
    });
  });

  // Update last backup status
  if (lastAutoBackupStatus && syncSettings.lastAutoBackup) {
    lastAutoBackupStatus.textContent = `${
      t('lastAutoBackup') || 'Last auto-backup:'
    } ${new Date(syncSettings.lastAutoBackup).toLocaleString()}`;
  }
}

export function getSelectedBackupInterval(): number {
  const selected = document.querySelector(
    'input[name="auto-backup-interval"]:checked'
  ) as HTMLInputElement | null;
  return selected ? parseInt(selected.value) : 24;
}
