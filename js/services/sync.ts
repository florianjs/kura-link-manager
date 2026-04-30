import {
  store,
  updateSettings,
  setLinks,
  setWorkspaces,
} from '../state/store.ts';
import { saveWorkspaces, saveSettings } from './storage.ts';

const GIST_FILENAME = 'kura-backup.json';
const GIST_DESCRIPTION = 'Kura Browser Extension Backup';
const BACKUP_FILENAME = 'kura-backup.json';
const AUTO_BACKUP_ALARM_NAME = 'kura-auto-backup';

export class SyncService {
  private static instance: SyncService;
  private isSyncing: boolean = false;
  private autoBackupInterval: ReturnType<typeof setInterval> | null = null;

  private constructor() {}

  static getInstance(): SyncService {
    if (!SyncService.instance) {
      SyncService.instance = new SyncService();
    }
    return SyncService.instance;
  }

  async init(): Promise<void> {
    // Check for auto-sync on startup (only for GitHub)
    const settings = store.settings.sync;
    if (settings?.autoSync && settings?.provider === 'github') {
      // Debounce slightly to allow app to settle
      setTimeout(() => this.syncPush(), 5000);
    }

    // Initialize auto-backup if enabled (Premium feature)
    if (
      store.settings.isPremium &&
      settings?.autoBackupEnabled &&
      settings?.autoBackupIntervalHours
    ) {
      this.startAutoBackup(settings.autoBackupIntervalHours);
    }
  }

  // ==================== Auto Backup ====================

  startAutoBackup(intervalHours: number): void {
    this.stopAutoBackup(); // Clear any existing interval

    if (!store.settings.isPremium) {
      console.log('Auto-backup is a Premium feature');
      return;
    }

    const intervalMs = intervalHours * 60 * 60 * 1000; // Convert hours to milliseconds

    // Check if we should backup immediately (if last backup was longer ago than interval)
    const lastBackup = store.settings.sync?.lastAutoBackup || 0;
    const timeSinceLastBackup = Date.now() - lastBackup;

    if (timeSinceLastBackup >= intervalMs) {
      // Backup now
      setTimeout(() => this.performAutoBackup(), 2000);
    }

    // Set up recurring interval
    this.autoBackupInterval = setInterval(() => {
      this.performAutoBackup();
    }, intervalMs);

    console.log(`Auto-backup enabled: every ${intervalHours} hour(s)`);
  }

  stopAutoBackup(): void {
    if (this.autoBackupInterval) {
      clearInterval(this.autoBackupInterval);
      this.autoBackupInterval = null;
      console.log('Auto-backup disabled');
    }
  }

  private async performAutoBackup(): Promise<void> {
    if (!store.settings.isPremium) {
      this.stopAutoBackup();
      return;
    }

    console.log('Performing auto-backup...');

    const data = this.getBackupData();
    const content = JSON.stringify(data, null, 2);
    const blob = new Blob([content], { type: 'application/json' });

    // Use the File System Access API to save to a previously chosen directory
    // For now, we'll use the downloads API which works in extensions
    const filename = `kura-auto-backup-${new Date()
      .toISOString()
      .replace(/[:.]/g, '-')}.json`;

    try {
      // Try to use browser.downloads API (works in extensions)
      const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
      if (browserAPI?.downloads) {
        const url = URL.createObjectURL(blob);
        await browserAPI.downloads.download({
          url: url,
          filename: `kura-backups/${filename}`,
          saveAs: false, // Silent download
        });
        URL.revokeObjectURL(url);
      } else {
        // Fallback: create downloadable link (requires user interaction)
        console.log('Downloads API not available, skipping auto-backup');
        return;
      }

      // Update last auto-backup time
      updateSettings({
        sync: {
          provider: store.settings.sync?.provider || 'none',
          ...store.settings.sync,
          lastAutoBackup: Date.now(),
        },
      });
      saveSettings();

      console.log('Auto-backup completed:', filename);
    } catch (error) {
      console.error('Auto-backup failed:', error);
    }
  }

  updateAutoBackupSettings(enabled: boolean, intervalHours?: number): void {
    if (enabled && intervalHours) {
      updateSettings({
        sync: {
          provider: store.settings.sync?.provider || 'none',
          ...store.settings.sync,
          autoBackupEnabled: true,
          autoBackupIntervalHours: intervalHours,
        },
      });
      saveSettings();
      this.startAutoBackup(intervalHours);
    } else {
      updateSettings({
        sync: {
          provider: store.settings.sync?.provider || 'none',
          ...store.settings.sync,
          autoBackupEnabled: false,
        },
      });
      saveSettings();
      this.stopAutoBackup();
    }
  }

  private getBackupData() {
    return {
      links: store.links,
      workspaces: store.workspaces,
      activeWorkspaceId: store.activeWorkspaceId,
      settings: { ...store.settings, sync: undefined }, // Don't sync sync settings (tokens)
      timestamp: Date.now(),
      version: 1,
    };
  }

  // ==================== Local File Save ====================

  saveToLocalFile(): void {
    const data = this.getBackupData();
    const content = JSON.stringify(data, null, 2);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `kura-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    // Update last sync time
    updateSettings({
      sync: {
        ...store.settings.sync,
        provider: 'localfile',
        lastSync: Date.now(),
      },
    });
    saveSettings();
  }

  async restoreFromLocalFile(
    file: File
  ): Promise<{ success: boolean; message?: string }> {
    try {
      const content = await file.text();
      const data = JSON.parse(content);

      // Validate backup data
      if (!data.workspaces && !data.links) {
        return { success: false, message: 'Invalid backup file format' };
      }

      await this.restoreData(data);
      return { success: true };
    } catch (error) {
      console.error('Restore from local file error:', error);
      return { success: false, message: (error as Error).message };
    }
  }

  async syncPush(): Promise<{ success: boolean; message?: string }> {
    if (this.isSyncing) return { success: false, message: 'Sync in progress' };

    const settings = store.settings.sync;
    if (!settings || settings.provider === 'none') {
      return { success: false, message: 'No sync provider configured' };
    }

    // Local file doesn't use push - it's manual download
    if (settings.provider === 'localfile') {
      this.saveToLocalFile();
      return { success: true };
    }

    this.isSyncing = true;

    try {
      let result: { success: boolean; message?: string };

      switch (settings.provider) {
        case 'github':
          result = await this.pushToGitHub();
          break;
        default:
          result = { success: false, message: 'Unknown provider' };
      }

      if (result.success) {
        updateSettings({
          sync: {
            ...settings,
            lastSync: Date.now(),
          },
        });
        saveSettings();
      }

      return result;
    } catch (error) {
      console.error('Sync Push Error:', error);
      return { success: false, message: (error as Error).message };
    } finally {
      this.isSyncing = false;
    }
  }

  async syncPull(): Promise<{ success: boolean; message?: string }> {
    if (this.isSyncing) return { success: false, message: 'Sync in progress' };

    const settings = store.settings.sync;
    if (!settings || settings.provider === 'none') {
      return { success: false, message: 'No sync provider configured' };
    }

    // Local file restore is handled separately via file input
    if (settings.provider === 'localfile') {
      return {
        success: false,
        message: 'Use the file picker to restore from a local backup',
      };
    }

    this.isSyncing = true;

    try {
      let result: { success: boolean; message?: string; data?: any };

      switch (settings.provider) {
        case 'github':
          result = await this.pullFromGitHub();
          break;
        default:
          result = { success: false, message: 'Unknown provider' };
      }

      if (result.success && result.data) {
        await this.restoreData(result.data);
      }

      return { success: result.success, message: result.message };
    } catch (error) {
      console.error('Sync Pull Error:', error);
      return { success: false, message: (error as Error).message };
    } finally {
      this.isSyncing = false;
    }
  }

  private async restoreData(data: any): Promise<void> {
    // Restore workspaces
    if (data.workspaces) {
      setWorkspaces(data.workspaces);
      saveWorkspaces();
    }

    // We don't overwrite settings completely to avoid losing the token we just used
    // But we restore other settings
    if (data.settings) {
      const currentSync = store.settings.sync;
      updateSettings({
        ...data.settings,
        sync: currentSync, // Keep current sync settings
      });
      saveSettings();
    }

    // Reload to apply changes
    window.location.reload();
  }

  // ==================== GitHub Gist ====================

  private async pushToGitHub(): Promise<{
    success: boolean;
    message?: string;
  }> {
    const settings = store.settings.sync;
    if (!settings?.githubToken) {
      return { success: false, message: 'GitHub token not configured' };
    }

    const content = JSON.stringify(this.getBackupData(), null, 2);
    let gistId = settings.gistId;

    if (!gistId) {
      // Create new Gist
      const response = await fetch('https://api.github.com/gists', {
        method: 'POST',
        headers: {
          Authorization: `token ${settings.githubToken}`,
          Accept: 'application/vnd.github.v3+json',
        },
        body: JSON.stringify({
          description: GIST_DESCRIPTION,
          public: false,
          files: {
            [GIST_FILENAME]: { content },
          },
        }),
      });

      if (!response.ok) throw new Error('Failed to create Gist');
      const json = await response.json();
      gistId = json.id;

      // Save gist ID
      updateSettings({ sync: { ...settings, gistId } });
      saveSettings();
    } else {
      // Update existing Gist
      const response = await fetch(`https://api.github.com/gists/${gistId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `token ${settings.githubToken}`,
          Accept: 'application/vnd.github.v3+json',
        },
        body: JSON.stringify({
          files: {
            [GIST_FILENAME]: { content },
          },
        }),
      });

      if (!response.ok) {
        if (response.status === 404) {
          updateSettings({ sync: { ...settings, gistId: undefined } });
          saveSettings();
          throw new Error('Gist not found, will create new one next time');
        }
        throw new Error('Failed to update Gist');
      }
    }

    return { success: true };
  }

  private async pullFromGitHub(): Promise<{
    success: boolean;
    message?: string;
    data?: any;
  }> {
    const settings = store.settings.sync;
    if (!settings?.githubToken) {
      return { success: false, message: 'GitHub token not configured' };
    }

    let gistId = settings.gistId;

    if (!gistId) {
      // Search for our gist
      const response = await fetch('https://api.github.com/gists', {
        headers: {
          Authorization: `token ${settings.githubToken}`,
          Accept: 'application/vnd.github.v3+json',
        },
      });

      if (!response.ok) throw new Error('Failed to fetch Gists');
      const gists = await response.json();
      const myGist = gists.find(
        (g: any) => g.description === GIST_DESCRIPTION && g.files[GIST_FILENAME]
      );

      if (myGist) {
        gistId = myGist.id;
        updateSettings({ sync: { ...settings, gistId } });
        saveSettings();
      } else {
        return { success: false, message: 'No backup found' };
      }
    }

    const response = await fetch(`https://api.github.com/gists/${gistId}`, {
      headers: {
        Authorization: `token ${settings.githubToken}`,
        Accept: 'application/vnd.github.v3+json',
      },
    });

    if (!response.ok) throw new Error('Failed to fetch Gist');
    const gist = await response.json();
    const file = gist.files[GIST_FILENAME];

    if (!file || !file.content) throw new Error('Invalid backup file');

    return { success: true, data: JSON.parse(file.content) };
  }
}
