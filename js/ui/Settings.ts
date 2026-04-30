import { store, updateSettings } from '../state/store.ts';
import { saveSettings, exportData, importData } from '../services/storage.ts';
import { rotateUnsplashImage, getCachedCollectionImages } from '../services/background.ts';
import { PRESETS } from '../config/constants.ts';
import { t } from '../i18n/i18n.ts';
// Language selection disabled - English only for now
// import { getLanguage, setLanguage, resetLanguageCache } from '../i18n/i18n.ts';
import { addClock } from '../components/WorldClock';
import { getFeaturedItems } from '../actions/linkActions.ts';
import { renderGrid } from '../components/Grid.ts';
import { fetchCollectionImages } from '../services/unsplashScraper.ts';
// import type { Language } from '../types/index.ts'; // Not needed for now

// Import renderers
import {
  renderWeatherSettings,
  initWeatherSettings,
} from './settings/renderers/weatherRenderer.ts';
// import { renderLanguageSettings } from './settings/renderers/languageRenderer.ts'; // Disabled - English only
import { renderQuickSaveSettings } from './settings/renderers/quickSaveRenderer.ts';
import { renderClockSettings } from './settings/renderers/clockRenderer.ts';
import { renderPresets } from './settings/renderers/presetsRenderer.ts';
import { renderAiSettings, initAiSettings, renderLatestAddedSettings, initLatestAddedSettings } from './settings/renderers/aiRenderer.ts';

// Import initializers
import { initVideoBackgroundSettings } from './settings/initializers/videoBackgroundInitializer.ts';
import { initPrivatePasswordSettings } from './settings/initializers/privatePasswordInitializer.ts';
import { initAutoBackupSettings } from './settings/initializers/autoBackupInitializer.ts';
import { setHTML } from '../utils/domUtils.ts';

// Focus Mode Featured Links
function renderFocusFeatured(): void {
  const container = document.getElementById('focus-featured');
  if (!container) return;

  setHTML(container, '');
  const featuredItems = getFeaturedItems();

  if (featuredItems.length > 0) {
    renderGrid(featuredItems, container);
  }
}

function clearFocusFeatured(): void {
  const container = document.getElementById('focus-featured');
  if (container) {
    setHTML(container, '');
  }
}

export function applySettings(): void {
  const root = document.documentElement;
  const { settings } = store;

  // Icon Size & Card Size - Updated for new design with XXS and XS
  let size = '40px';
  let folderSize = '48px';
  let cardMinSize = '100px';

  switch (settings.iconSize) {
    case 'xxs':
      size = '20px';
      folderSize = '24px';
      cardMinSize = '60px';
      break;
    case 'xs':
      size = '26px';
      folderSize = '32px';
      cardMinSize = '70px';
      break;
    case 'small':
      size = '32px';
      folderSize = '40px';
      cardMinSize = '85px';
      break;
    case 'medium':
      size = '40px';
      folderSize = '48px';
      cardMinSize = '100px';
      break;
    case 'large':
      size = '52px';
      folderSize = '60px';
      cardMinSize = '120px';
      break;
  }

  root.style.setProperty('--icon-size', size);
  root.style.setProperty('--folder-icon-size', folderSize);
  root.style.setProperty('--card-min-size', cardMinSize);

  // Show Titles
  root.style.setProperty(
    '--title-display',
    settings.showTitles ? 'block' : 'none'
  );

  // View Mode
  root.setAttribute('data-view-mode', settings.viewMode || 'grid');

  // Hide section-layout control in tree mode
  const sectionLayoutControl = document.getElementById('section-layout-control');
  if (sectionLayoutControl) {
    sectionLayoutControl.style.display = settings.viewMode === 'tree' ? 'none' : '';
  }

  // Section Layout
  root.setAttribute('data-section-layout', settings.sectionLayout || 'grid');

  // Card Opacity - set CSS variable
  const cardOpacity = settings.cardOpacity ?? 75;
  root.style.setProperty('--card-opacity', `${cardOpacity / 100}`);

  // Show/hide card opacity control based on card style
  const cardOpacityControl = document.getElementById('card-opacity-control');
  if (cardOpacityControl) {
    const showOpacity =
      settings.cardStyle === 'dark' ||
      settings.cardStyle === 'light' ||
      settings.cardStyle === 'auto';
    cardOpacityControl.style.display = showOpacity ? 'block' : 'none';
  }

  // Update opacity slider display
  const cardOpacityValue = document.getElementById('card-opacity-value');
  if (cardOpacityValue) cardOpacityValue.textContent = `${cardOpacity}%`;
  const cardOpacityInput = document.getElementById(
    'card-opacity'
  ) as HTMLInputElement | null;
  if (cardOpacityInput) cardOpacityInput.value = String(cardOpacity);

  // Card Style - handle auto mode
  if (settings.cardStyle === 'auto') {
    // For auto mode, we'll set the computed theme after background analysis
    // Initially set to 'dark' as default, then update asynchronously
    import('../services/backgroundBrightness.ts').then(({ getAutoTheme }) => {
      getAutoTheme().then((theme) => {
        root.setAttribute('data-card-style', theme);
      });
    });
  } else {
    root.setAttribute('data-card-style', settings.cardStyle || 'none');
  }

  // UI Style (default vs compact/pro)
  root.setAttribute('data-ui-style', settings.uiStyle || 'compact');

  // Widget Size (small, medium, large)
  root.setAttribute('data-widget-size', settings.widgetSize || 'medium');

  // Widget Location (left or header)
  root.setAttribute('data-widget-location', settings.widgetLocation || 'left');

  // Background
  root.style.setProperty('--bg-blur', `${settings.bgBlur}px`);
  root.style.setProperty('--bg-brightness', `${settings.bgBrightness ?? 100}%`);

  const backgroundGradient = document.querySelector(
    '.background-gradient'
  ) as HTMLElement | null;
  const photoCredit = document.getElementById(
    'photo-credit'
  ) as HTMLAnchorElement | null;
  const creditName = document.getElementById('credit-name');
  const unsplashOptionsContainer = document.getElementById('unsplash-options');
  const presetOptionsContainer = document.getElementById('preset-options');
  const videoOptionsContainer = document.getElementById('video-options');

  // Reset classes and styles
  if (backgroundGradient) {
    backgroundGradient.className = 'background-gradient';
    backgroundGradient.style.backgroundImage = '';
  }
  if (photoCredit) photoCredit.classList.add('hidden');

  // Hide all background option containers first
  if (unsplashOptionsContainer) unsplashOptionsContainer.style.display = 'none';
  if (presetOptionsContainer) presetOptionsContainer.style.display = 'none';
  if (videoOptionsContainer) videoOptionsContainer.style.display = 'none';

  // Background effects controls (blur/brightness) - show for unsplash and video
  const bgEffectsControls = document.getElementById('bg-effects-controls');
  if (bgEffectsControls) {
    if (settings.bgType === 'unsplash' || settings.bgType === 'video') {
      bgEffectsControls.classList.add('visible');
    } else {
      bgEffectsControls.classList.remove('visible');
    }
  }

  // Update slider value displays
  const bgBlurValue = document.getElementById('bg-blur-value');
  const bgBrightnessValue = document.getElementById('bg-brightness-value');
  if (bgBlurValue) bgBlurValue.textContent = `${settings.bgBlur}px`;
  if (bgBrightnessValue)
    bgBrightnessValue.textContent = `${settings.bgBrightness ?? 100}%`;

  if (settings.bgType === 'preset') {
    if (backgroundGradient) backgroundGradient.classList.add(settings.bgValue);
    if (presetOptionsContainer) presetOptionsContainer.style.display = 'grid';
  } else if (settings.bgType === 'video') {
    // Video background handled separately
    if (videoOptionsContainer) {
      videoOptionsContainer.style.display = 'block';
      import('./settings/initializers/videoBackgroundInitializer.ts').then(
        ({ updateVideoUIExternal }) => {
          updateVideoUIExternal();
        }
      );
    }
  } else {
    // Unsplash
    const images = getCachedCollectionImages();
    const image = images[settings.currentImageIndex] || images[0];

    if (backgroundGradient)
      backgroundGradient.style.backgroundImage = `url('${image.url}')`;

    // Show Credit
    if (photoCredit && creditName) {
      photoCredit.href = image.profile;
      creditName.textContent = `${image.author}`;
      photoCredit.classList.remove('hidden');
    }

    if (unsplashOptionsContainer)
      unsplashOptionsContainer.style.display = 'block';
  }

  // Quotes
  import('../services/quoteService.ts').then(({ updateQuoteDisplay }) => {
    updateQuoteDisplay();
  });

  // Top Sites
  import('../components/TopSites.ts').then(({ renderTopSites }) => {
    renderTopSites();
  });

  // Apply Customization Settings
  if (settings.fontFamily) {
    root.style.setProperty('--font-family', settings.fontFamily);
  }
  if (settings.accentColor) {
    root.style.setProperty('--primary-color', settings.accentColor);
  }

  // Video Background
  const videoElement = document.getElementById('bg-video') as HTMLVideoElement;
  if (videoElement) {
    if (settings.videoBgUrl) {
      if (videoElement.src !== settings.videoBgUrl) {
        videoElement.src = settings.videoBgUrl;
        videoElement.load();
      }
      videoElement.play().catch((e) => console.log('Video play failed', e));
      videoElement.classList.add('visible');

      // Show video credit
      if (photoCredit && creditName && settings.videoBgAuthor) {
        photoCredit.href = settings.videoBgAuthorUrl || 'https://pexels.com';
        creditName.textContent = settings.videoBgAuthor;
        photoCredit.classList.remove('hidden');
      }
    } else {
      videoElement.classList.remove('visible');
      videoElement.pause();
    }
  }

  // Focus Mode
  if (settings.focusMode) {
    document.body.classList.add('focus-mode');
    renderFocusFeatured();
  } else {
    document.body.classList.remove('focus-mode');
    clearFocusFeatured();
  }

  // Update UI controls
  const sizeInput = document.getElementById(
    `size-${settings.iconSize}`
  ) as HTMLInputElement | null;
  if (sizeInput) sizeInput.checked = true;

  // ... (rest of the function)

  // Ensure correct size is checked
  const allSizeInputs = document.querySelectorAll(
    'input[name="icon-size"]'
  ) as NodeListOf<HTMLInputElement>;
  allSizeInputs.forEach((input) => {
    input.checked = input.value === settings.iconSize;
  });

  const showTitlesInput = document.getElementById(
    'show-titles'
  ) as HTMLInputElement | null;
  if (showTitlesInput) showTitlesInput.checked = settings.showTitles;

  const viewModeInput = document.getElementById(
    `view-mode-${settings.viewMode || 'grid'}`
  ) as HTMLInputElement | null;
  if (viewModeInput) viewModeInput.checked = true;

  const layoutInput = document.getElementById(
    `layout-${settings.sectionLayout || 'grid'}`
  ) as HTMLInputElement | null;
  if (layoutInput) layoutInput.checked = true;

  // Edit Mode - synced via class
  // Lock logic removed as per user request

  // Card Style UI update
  const cardStyleInput = document.getElementById(
    `card-${settings.cardStyle || 'dark'}`
  ) as HTMLInputElement | null;
  if (cardStyleInput) cardStyleInput.checked = true;

  // UI Style UI update
  const uiStyleInput = document.getElementById(
    `ui-style-${settings.uiStyle || 'compact'}`
  ) as HTMLInputElement | null;
  if (uiStyleInput) uiStyleInput.checked = true;

  const bgInput = document.getElementById(
    settings.bgType === 'video' ? 'bg-video-type' : `bg-${settings.bgType}`
  ) as HTMLInputElement | null;
  if (bgInput) bgInput.checked = true;

  const bgBlurInput = document.getElementById(
    'bg-blur'
  ) as HTMLInputElement | null;
  if (bgBlurInput) bgBlurInput.value = String(settings.bgBlur);

  const bgBrightnessInput = document.getElementById(
    'bg-brightness'
  ) as HTMLInputElement | null;
  if (bgBrightnessInput)
    bgBrightnessInput.value = String(settings.bgBrightness ?? 100);

  // Sync video blur/brightness sliders
  const videoBlurInput = document.getElementById(
    'video-blur'
  ) as HTMLInputElement | null;
  if (videoBlurInput) videoBlurInput.value = String(settings.bgBlur);

  const videoBrightnessInput = document.getElementById(
    'video-brightness'
  ) as HTMLInputElement | null;
  if (videoBrightnessInput)
    videoBrightnessInput.value = String(settings.bgBrightness ?? 100);

  const showQuotesInput = document.getElementById(
    'show-quotes'
  ) as HTMLInputElement | null;
  if (showQuotesInput) showQuotesInput.checked = settings.showQuotes;

  const showTopSitesInput = document.getElementById(
    'show-top-sites'
  ) as HTMLInputElement | null;
  if (showTopSitesInput) showTopSitesInput.checked = settings.showTopSites;

  const ipWidgetInput = document.getElementById(
    'ip-widget-enabled'
  ) as HTMLInputElement | null;
  if (ipWidgetInput) ipWidgetInput.checked = settings.ipWidgetEnabled || false;

  const timezoneWidgetInput = document.getElementById(
    'timezone-widget-enabled'
  ) as HTMLInputElement | null;
  if (timezoneWidgetInput)
    timezoneWidgetInput.checked = settings.timezoneWidgetEnabled || false;

  // Widget size
  const widgetSize = settings.widgetSize || 'medium';
  document.documentElement.setAttribute('data-widget-size', widgetSize);
  const widgetSizeInput = document.querySelector(
    `input[name="widget-size"][value="${widgetSize}"]`
  ) as HTMLInputElement | null;
  if (widgetSizeInput) widgetSizeInput.checked = true;

  // Widget location
  const widgetLocation = settings.widgetLocation || 'left';
  document.documentElement.setAttribute('data-widget-location', widgetLocation);
  const widgetLocationInput = document.querySelector(
    `input[name="widget-location"][value="${widgetLocation}"]`
  ) as HTMLInputElement | null;
  if (widgetLocationInput) widgetLocationInput.checked = true;

  // Update active preset in UI
  document.querySelectorAll('.preset-option').forEach((opt) => {
    const element = opt as HTMLElement;
    element.classList.toggle(
      'active',
      element.dataset.value === settings.bgValue
    );
  });

  renderClockSettings();
  renderWeatherSettings();
  // renderLanguageSettings(); // Disabled - English only for now
  renderQuickSaveSettings();
  renderAiSettings();
  renderLatestAddedSettings();
}

export function initSettingsUI(): void {
  // Populate timezone datalist
  const datalist = document.getElementById('timezones');
  if (datalist && Intl.supportedValuesOf) {
    const timezones = Intl.supportedValuesOf('timeZone');
    setHTML(datalist, timezones
      .map((tz) => `<option value="${tz}">`)
      .join(''));
  }

  // Populate About section version from manifest
  const versionEl = document.getElementById('about-version');
  if (versionEl) {
    try {
      const manifest = (browser as any)?.runtime?.getManifest?.()
        ?? (chrome as any)?.runtime?.getManifest?.();
      if (manifest?.version) versionEl.textContent = `v${manifest.version}`;
    } catch {
      /* keep static fallback */
    }
  }

  const addClockBtn = document.getElementById('add-clock-btn');
  if (addClockBtn) {
    addClockBtn.onclick = () => {
      const input = document.getElementById(
        'timezone-input'
      ) as HTMLInputElement | null;
      const timezone = input?.value;
      if (timezone && Intl.supportedValuesOf('timeZone').includes(timezone)) {
        const label = timezone.split('/').pop()?.replace(/_/g, ' ') || timezone;
        addClock(timezone, label);
        if (input) input.value = '';
        applySettings();
        // Reinitialize the Timezone Widget
        import('./TimezoneWidget.ts').then(({ initTimezoneWidget }) => {
          initTimezoneWidget();
        });
      } else {
        alert(t('invalidTimezone'));
      }
    };
  }

  // Private Password Settings
  initPrivatePasswordSettings();

  // AI Classification Settings
  initAiSettings();
  initLatestAddedSettings();

  // IP Widget Listener
  const ipWidgetInput = document.getElementById(
    'ip-widget-enabled'
  ) as HTMLInputElement | null;
  if (ipWidgetInput) {
    ipWidgetInput.onchange = (e) => {
      const target = e.target as HTMLInputElement;
      updateSettings({ ipWidgetEnabled: target.checked });
      // Reset widget visibility state when enabling
      if (target.checked) {
        const widgetStates = store.settings.widgetStates ?? {};
        updateSettings({
          widgetStates: {
            ...widgetStates,
            ip: { visible: true, minimized: false },
          },
        });
      }
      saveSettings();

      if (store.settings.widgetLocation === 'header') {
        import('./HeaderWidgets.ts').then(({ initHeaderWidgets }) => {
          initHeaderWidgets();
        });
      } else {
        import('./IpWidget.ts').then(({ initIpWidget }) => {
          initIpWidget();
        });
      }
    };
  }

  // Quote Widget Listener
  const showQuotesInput = document.getElementById(
    'show-quotes'
  ) as HTMLInputElement | null;
  if (showQuotesInput) {
    showQuotesInput.onchange = (e) => {
      const target = e.target as HTMLInputElement;
      updateSettings({ showQuotes: target.checked });
      // Reset widget visibility state when enabling
      if (target.checked) {
        const widgetStates = store.settings.widgetStates ?? {};
        updateSettings({
          widgetStates: {
            ...widgetStates,
            quote: { visible: true, minimized: false },
          },
        });
      }
      saveSettings();

      if (store.settings.widgetLocation === 'header') {
        import('./HeaderWidgets.ts').then(({ initHeaderWidgets }) => {
          initHeaderWidgets();
        });
      } else {
        import('./QuoteWidget.ts').then(({ initQuoteWidget }) => {
          initQuoteWidget();
        });
      }
    };
  }

  // Timezone Widget Listener
  const timezoneWidgetInput = document.getElementById(
    'timezone-widget-enabled'
  ) as HTMLInputElement | null;
  if (timezoneWidgetInput) {
    timezoneWidgetInput.onchange = (e) => {
      const target = e.target as HTMLInputElement;
      updateSettings({ timezoneWidgetEnabled: target.checked });
      // Reset widget visibility state when enabling
      if (target.checked) {
        const widgetStates = store.settings.widgetStates ?? {};
        updateSettings({
          widgetStates: {
            ...widgetStates,
            timezone: { visible: true, minimized: false },
          },
        });
      }
      saveSettings();

      if (store.settings.widgetLocation === 'header') {
        import('./HeaderWidgets.ts').then(({ initHeaderWidgets }) => {
          initHeaderWidgets();
        });
      } else {
        import('./TimezoneWidget.ts').then(({ initTimezoneWidget }) => {
          initTimezoneWidget();
        });
      }
    };
  }

  // Widget Size Listener
  document.querySelectorAll('input[name="widget-size"]').forEach((input) => {
    (input as HTMLInputElement).onchange = (e) => {
      const target = e.target as HTMLInputElement;
      const size = target.value as 'small' | 'medium' | 'large';
      updateSettings({ widgetSize: size });
      document.documentElement.setAttribute('data-widget-size', size);
      saveSettings();
    };
  });

  // Widget Location Listener
  document
    .querySelectorAll('input[name="widget-location"]')
    .forEach((input) => {
      (input as HTMLInputElement).onchange = (e) => {
        const target = e.target as HTMLInputElement;
        const location = target.value as 'left' | 'header';
        updateSettings({ widgetLocation: location });
        document.documentElement.setAttribute('data-widget-location', location);
        saveSettings();

        // Re-initialize widgets based on new location
        import('./HeaderWidgets.ts').then(({ initHeaderWidgets }) => {
          initHeaderWidgets();
        });
        import('./WidgetDrag.ts').then(({ applyWidgetOrder }) => {
          applyWidgetOrder();
        });
      };
    });

  // Quick Save Folder Selection
  const quickSaveSelect = document.getElementById(
    'quick-save-folder'
  ) as HTMLSelectElement | null;
  if (quickSaveSelect) {
    quickSaveSelect.onchange = () => {
      const value = quickSaveSelect.value;
      updateSettings({
        quickSaveFolderId: value ? parseInt(value) : null,
      });
      saveSettings();
    };
  }

  // Language Selection - Disabled, English only for now
  /*
  const langInputs = document.querySelectorAll(
    'input[name="language"]'
  ) as NodeListOf<HTMLInputElement>;
  langInputs.forEach((input) => {
    input.onchange = async (e) => {
      const target = e.target as HTMLInputElement;
      if (target.checked) {
        await setLanguage(target.value as Language);
        // Reload the page to apply language changes everywhere
        location.reload();
      }
    };
  });
  */

  // Data / Backup
  const exportBtn = document.getElementById('export-data-btn');
  if (exportBtn) {
    exportBtn.onclick = () => exportData();
  }

  const importBtn = document.getElementById('import-data-btn');
  const importInput = document.getElementById(
    'import-data-input'
  ) as HTMLInputElement | null;

  if (importBtn && importInput) {
    importBtn.onclick = () => importInput.click();

    importInput.onchange = async (e) => {
      const target = e.target as HTMLInputElement;
      const file = target.files?.[0];
      if (!file) return;

      if (
        confirm(
          t('confirmImport') ||
            'This will overwrite your current links. Are you sure?'
        )
      ) {
        try {
          await importData(file);
          alert(t('importSuccess'));
          location.reload();
        } catch {
          alert(t('importError'));
        }
      }
      importInput.value = '';
    };
  }

  const importBookmarksBtn = document.getElementById('import-bookmarks-btn');
  if (importBookmarksBtn) {
    importBookmarksBtn.onclick = async () => {
      if (
        confirm(
          t('confirmImportBookmarks') ||
            'Import bookmarks from browser? This will create a new folder with your bookmarks.'
        )
      ) {
        try {
          const { importBookmarks } = await import(
            '../services/bookmarkImporter.ts'
          );
          await importBookmarks();
          alert(
            t('bookmarksImportSuccess') || 'Bookmarks imported successfully!'
          );
          location.reload();
        } catch (e) {
          console.error(e);
          alert(
            t('bookmarksImportError') ||
              'Failed to import bookmarks. Make sure the extension has permission.'
          );
        }
      }
    };
  }

  // Focus Mode Toggle
  const focusBtn = document.getElementById('focus-mode-btn');
  if (focusBtn) {
    focusBtn.onclick = async () => {
      const newFocusMode = !store.settings.focusMode;
      updateSettings({ focusMode: newFocusMode });
      saveSettings();
      applySettings();
    };
  }

  // Sync Settings - Simplified
  const localSaveBtn = document.getElementById('local-save-btn');
  const localRestoreBtn = document.getElementById('local-restore-btn');
  const localRestoreInput = document.getElementById(
    'local-restore-input'
  ) as HTMLInputElement;
  const enableGithubBtn = document.getElementById('enable-github-btn');
  const githubToggleContainer = document.getElementById(
    'github-toggle-container'
  );
  const githubSettings = document.getElementById('github-settings');
  const githubTokenInput = document.getElementById(
    'github-token'
  ) as HTMLInputElement;
  const syncBtn = document.getElementById('sync-now-btn');
  const restoreBtn = document.getElementById('restore-btn');
  const autoSyncToggle = document.getElementById(
    'auto-sync-toggle'
  ) as HTMLInputElement;
  const syncStatus = document.getElementById('sync-status');

  // Local File Backup
  if (localSaveBtn) {
    localSaveBtn.addEventListener('click', async () => {
      const { SyncService } = await import('../services/sync.ts');
      SyncService.getInstance().saveToLocalFile();
    });
  }

  if (localRestoreBtn && localRestoreInput) {
    localRestoreBtn.addEventListener('click', () => {
      localRestoreInput.click();
    });

    localRestoreInput.addEventListener('change', async (e) => {
      const target = e.target as HTMLInputElement;
      const file = target.files?.[0];
      if (!file) return;

      if (
        !confirm(
          t('confirmRestore') ||
            'This will overwrite your current data. Are you sure?'
        )
      ) {
        localRestoreInput.value = '';
        return;
      }

      const { SyncService } = await import('../services/sync.ts');
      const result = await SyncService.getInstance().restoreFromLocalFile(file);

      if (result.success) {
        alert(t('restoreSuccess') || 'Restore successful! Reloading...');
      } else {
        alert(`${t('restoreFailed') || 'Restore failed'}: ${result.message}`);
      }
      localRestoreInput.value = '';
    });
  }

  // Auto-Backup Settings (Premium)
  initAutoBackupSettings();

  // GitHub Sync Toggle
  const syncSettings: import('../types/index.ts').SyncSettings = store.settings
    .sync || { provider: 'none' };
  const isGithubEnabled = syncSettings.provider === 'github';

  if (githubSettings && githubToggleContainer) {
    githubSettings.style.display = isGithubEnabled ? 'block' : 'none';
    githubToggleContainer.style.display = isGithubEnabled ? 'none' : 'block';
  }

  if (enableGithubBtn && githubSettings && githubToggleContainer) {
    enableGithubBtn.addEventListener('click', async () => {
      const { getLicenseStatus } = await import('../services/license.ts');
      if (!getLicenseStatus()) {
        const premiumModal = document.getElementById('premium-modal-overlay');
        if (premiumModal) premiumModal.classList.remove('hidden');
        return;
      }

      githubSettings.style.display = 'block';
      githubToggleContainer.style.display = 'none';
      updateSettings({
        sync: {
          ...store.settings.sync,
          provider: 'github',
        },
      });
      saveSettings();
    });
  }

  // GitHub Token & Settings
  if (githubTokenInput) {
    githubTokenInput.value = syncSettings.githubToken || '';

    githubTokenInput.addEventListener('change', () => {
      updateSettings({
        sync: {
          provider: 'github',
          ...store.settings.sync,
          githubToken: githubTokenInput.value,
        },
      });
      saveSettings();
    });
  }

  if (autoSyncToggle) {
    autoSyncToggle.checked = !!syncSettings.autoSync;

    autoSyncToggle.addEventListener('change', () => {
      updateSettings({
        sync: {
          provider: store.settings.sync?.provider || 'none',
          ...store.settings.sync,
          autoSync: autoSyncToggle.checked,
        },
      });
      saveSettings();
    });
  }

  if (syncSettings.lastSync && syncStatus) {
    syncStatus.textContent = `Last synced: ${new Date(
      syncSettings.lastSync
    ).toLocaleString()}`;
  }

  if (syncBtn) {
    syncBtn.addEventListener('click', async () => {
      const { SyncService } = await import('../services/sync.ts');
      syncBtn.textContent = t('syncing') || 'Syncing...';
      const result = await SyncService.getInstance().syncPush();
      syncBtn.textContent = t('panels.settings.syncNow') || 'Sync Now';

      if (result.success) {
        if (syncStatus)
          syncStatus.textContent = `${
            t('panels.settings.lastSynced') || 'Last synced:'
          } ${new Date().toLocaleString()}`;
        alert(t('syncSuccess') || 'Sync successful!');
      } else {
        alert(`${t('syncFailed') || 'Sync failed'}: ${result.message}`);
      }
    });
  }

  if (restoreBtn) {
    restoreBtn.addEventListener('click', async () => {
      if (
        !confirm(
          t('confirmRestore') ||
            'This will overwrite your current data. Are you sure?'
        )
      )
        return;

      const { SyncService } = await import('../services/sync.ts');
      restoreBtn.textContent = t('restoring') || 'Restoring...';
      const result = await SyncService.getInstance().syncPull();
      restoreBtn.textContent = t('restoreFromGist') || 'Restore from Gist';

      if (result.success) {
        alert(t('restoreSuccess') || 'Restore successful! Reloading...');
      } else {
        alert(`${t('restoreFailed') || 'Restore failed'}: ${result.message}`);
      }
    });
  }

  initWeatherSettings();
  initVideoBackgroundSettings();
  initNewUnsplashButton();
}

/**
 * Initialize Unsplash settings and buttons
 */
function initNewUnsplashButton(): void {
  const newUnsplashBtn = document.getElementById('new-unsplash-btn');
  if (newUnsplashBtn) {
    newUnsplashBtn.addEventListener('click', () => {
      void rotateUnsplashImage();
    });
  }

  // Import Collection Logic
  const importBtn = document.getElementById('import-collection-btn');
  const input = document.getElementById(
    'unsplash-collection-input'
  ) as HTMLInputElement;
  const resetBtn = document.getElementById('reset-collection-btn');
  const status = document.getElementById('collection-status');

  // Initial State
  if (store.settings.customUnsplashCollectionUrl) {
    if (status)
      status.textContent = `Using collection: ${store.settings.customUnsplashCollectionUrl}`;
    if (resetBtn) resetBtn.style.display = 'block';
  }

  if (importBtn && input) {
    importBtn.onclick = async () => {
      const url = input.value.trim();
      if (!url) return;

      const originalText = importBtn.textContent;
      importBtn.textContent = 'Importing...';
      try {
        const images = await fetchCollectionImages(url);
        updateSettings({
          customUnsplashCollectionUrl: url,
          customUnsplashImages: images,
          currentImageIndex: 0,
          bgType: 'unsplash', // Force switch to Unsplash type
          lastBgUpdate: Date.now(),
        });
        saveSettings();
        applySettings();
        alert(`Successfully imported ${images.length} images!`);
        input.value = '';
        if (status) status.textContent = `Using collection: ${url}`;
        if (resetBtn) resetBtn.style.display = 'block';
      } catch (e) {
        alert(
          'Failed to import collection. Please check the URL and your internet connection.'
        );
        console.error(e);
      } finally {
        importBtn.textContent = originalText;
      }
    };
  }

  if (resetBtn) {
    resetBtn.onclick = () => {
      updateSettings({
        customUnsplashCollectionUrl: undefined,
        customUnsplashImages: [],
        currentImageIndex: 0,
      });
      saveSettings();
      applySettings(); // Will revert to default images
      resetBtn.style.display = 'none';
      if (status)
        status.textContent =
          'Enter a collection URL (e.g. unsplash.com/collections/...)';
    };
  }
}

// Re-export renderPresets for backward compatibility
export { renderPresets };
