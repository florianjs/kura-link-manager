import {
  store,
  updateSettings,
  setLinks,
  rebuildIndex,
} from '../state/store.ts';
import type { LinkItem, Settings, ExportData } from '../types/index.ts';
import { t } from '../i18n/i18n.ts';
import { showSaveIndicator } from '../ui/SettingsUX.ts';
import { getDevResourcesFolder } from '../data/links/devResources.ts';
import { getProjectsFolder } from '../data/links/projects.ts';
import { getEntertainmentFolder } from '../data/links/entertainment.ts';
import { getSocialMediaFolder } from '../data/links/socialMedia.ts';
import { getWorkToolsFolder } from '../data/links/workTools.ts';
import { getAiToolsFolder } from '../data/links/aiTools.ts';
import { getReadingListFolder } from '../data/links/readingList.ts';
import { getFinanceFolder } from '../data/links/finance.ts';
import { getEmptyFolder } from '../data/links/emptyFolder.ts';
import { getSingleItemFolder } from '../data/links/singleItem.ts';
import { getVeryLongFolder } from '../data/links/veryLongFolderName.ts';
import { getDeepNestingTestFolder } from '../data/links/deepNestingTest.ts';
import { getShoppingFolder } from '../data/links/shopping.ts';
import { getLearningFolder } from '../data/links/learning.ts';
import { getCloudHostingFolder } from '../data/links/cloudHosting.ts';
import { getStandaloneLinks } from '../data/links/standaloneLinks.ts';

const storageAPI =
  typeof browser !== 'undefined'
    ? browser
    : typeof chrome !== 'undefined'
    ? chrome
    : null;

export async function loadSettings(): Promise<void> {
  let extensionSettings: Partial<Settings> = {};
  let localSettings: Partial<Settings> = {};

  // 1. Try to load from extension storage
  try {
    if (storageAPI?.storage?.local) {
      let result: { settings?: Settings };
      if (typeof browser !== 'undefined') {
        result = await browser.storage.local.get('settings');
      } else {
        result = await new Promise((resolve) => {
          storageAPI.storage.local.get('settings', (res) => {
            resolve(chrome.runtime.lastError ? {} : res);
          });
        });
      }
      if (result?.settings) {
        extensionSettings = result.settings;
      }
    }
  } catch (error) {
    console.error('Error loading settings from extension storage:', error);
  }

  // 2. Try to load from localStorage
  try {
    const stored = localStorage.getItem('settings');
    if (stored) {
      localSettings = JSON.parse(stored);
    }
  } catch (e) {
    console.error(t('parseError'), e);
  }

  // 3. Merge settings: defaults -> localStorage -> extensionStorage
  const mergedSettings = {
    ...store.settings,
    ...localSettings,
    ...extensionSettings,
  };

  console.log(
    'Settings loaded. Local:',
    localSettings,
    'Extension:',
    extensionSettings,
    'Merged:',
    mergedSettings
  );

  updateSettings(mergedSettings);

  // Ensure valid defaults if still missing
  if (!store.settings.bgType) updateSettings({ bgType: 'preset' });
  if (!store.settings.bgValue) updateSettings({ bgValue: 'bg-preset-1' });
}

export async function saveSettings(): Promise<void> {
  try {
    // Always save to localStorage as backup/sync
    localStorage.setItem('settings', JSON.stringify(store.settings));

    if (storageAPI?.storage?.local) {
      if (typeof browser !== 'undefined') {
        await browser.storage.local.set({ settings: store.settings });
      } else {
        await new Promise<void>((resolve) =>
          storageAPI.storage.local.set({ settings: store.settings }, resolve)
        );
      }
    }

    // Show save indicator if settings panel is open
    const settingsPanel = document.querySelector('.settings-panel');
    if (settingsPanel?.classList.contains('open')) {
      showSaveIndicator();
    }
  } catch (error) {
    console.error('Error saving settings:', error);
  }
}

export async function loadLinks(): Promise<void> {
  let loadedFromStorage = false;
  try {
    if (storageAPI?.storage?.local) {
      let result: { links?: LinkItem[] };
      if (typeof browser !== 'undefined') {
        result = await browser.storage.local.get('links');
      } else {
        result = await new Promise<{ links?: LinkItem[] }>((resolve) =>
          storageAPI.storage.local.get(['links'], (res) =>
            resolve(res as { links?: LinkItem[] })
          )
        );
      }

      if (result?.links) {
        setLinks(result.links);
        loadedFromStorage = true;
      }
    }
  } catch (error) {
    console.error('Error loading links from extension storage:', error);
  }

  if (!loadedFromStorage) {
    const stored = localStorage.getItem('links');
    const storedWorkspaces = localStorage.getItem('workspaces');
    const storedActiveWorkspaceId = localStorage.getItem('activeWorkspaceId');

    if (storedWorkspaces) {
      try {
        const workspaces = JSON.parse(storedWorkspaces);
        const activeId =
          storedActiveWorkspaceId ||
          (workspaces.length > 0 ? workspaces[0].id : 'default');

        store.workspaces = workspaces;
        store.activeWorkspaceId = activeId;

        const activeWorkspace = workspaces.find((w: any) => w.id === activeId);
        if (activeWorkspace) {
          setLinks(activeWorkspace.links);
        }
      } catch (e) {
        console.error('Error parsing localStorage workspaces:', e);
      }
    } else if (stored) {
      // Migration: No workspaces yet, but we have links
      try {
        const links = JSON.parse(stored);
        const defaultWorkspace = {
          id: 'default',
          name: 'Main',
          icon: 'home',
          links: links,
        };

        store.workspaces = [defaultWorkspace];
        store.activeWorkspaceId = 'default';
        setLinks(links);

        // Save the migration immediately
        saveWorkspaces();
      } catch (e) {
        console.error('Error parsing localStorage links:', e);
      }
    }
  }
}

export async function saveWorkspaces(): Promise<void> {
  try {
    localStorage.setItem('workspaces', JSON.stringify(store.workspaces));
    localStorage.setItem('activeWorkspaceId', store.activeWorkspaceId);
    // Also save current links for backward compatibility
    localStorage.setItem('links', JSON.stringify(store.links));
  } catch (error) {
    console.error('Error saving workspaces:', error);
  }
}

export async function populateLinks(): Promise<void> {
  console.time('populateLinks');
  const now = Date.now();
  const initialLinks: LinkItem[] = [
    getDevResourcesFolder(now),
    getProjectsFolder(now),
    getEntertainmentFolder(now),
    getSocialMediaFolder(now),
    getWorkToolsFolder(now),
    getAiToolsFolder(now),
    getReadingListFolder(now),
    getFinanceFolder(now),
    getEmptyFolder(now),
    getSingleItemFolder(now),
    getVeryLongFolder(now),
    getDeepNestingTestFolder(now),
    getShoppingFolder(now),
    getLearningFolder(now),
    getCloudHostingFolder(now),
    ...getStandaloneLinks(now),
  ];
  console.timeLog('populateLinks', 'Data generated');
  setLinks(initialLinks);
  console.timeLog('populateLinks', 'Index built');
  await saveLinks();
  console.timeEnd('populateLinks');
}

export async function saveLinks(): Promise<void> {
  try {
    if (typeof browser !== 'undefined') {
      await browser.storage.local.set({ links: store.links });
    } else if (storageAPI?.storage?.local) {
      await new Promise<void>((resolve) =>
        storageAPI.storage.local.set({ links: store.links }, resolve)
      );
    }
  } catch (error) {
    console.error('Error saving links:', error);
    localStorage.setItem('links', JSON.stringify(store.links));
  }
}

export async function exportData(): Promise<void> {
  try {
    const data: ExportData = {
      links: store.links,
      exportDate: new Date().toISOString(),
      version: 1,
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `kura-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error exporting data:', error);
    alert(t('exportError'));
  }
}

export async function importData(file: File): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = async (e) => {
      try {
        const result = e.target?.result;
        if (typeof result !== 'string') {
          throw new Error('Invalid file content');
        }
        const data: ExportData = JSON.parse(result);

        if (!data.links || !Array.isArray(data.links)) {
          throw new Error('Invalid backup file format');
        }

        setLinks(data.links);
        await saveLinks();
        resolve(true);
      } catch (error) {
        console.error('Error importing data:', error);
        reject(error);
      }
    };

    reader.onerror = () => reject(new Error('Error reading file'));
    reader.readAsText(file);
  });
}
