import { store, updateSettings } from '../state/store.ts';
import { t } from '../i18n/i18n.ts';
import { openModal, closeModal, getCurrentTags, getTargetFolderId, getOriginalFolderId, setTagsFromAI, setFolderPickerFromAI } from './Modal.ts';
import { addItem, updateItem, moveItemToFolder, moveItemToRoot } from '../actions/linkActions.ts';
import { fetchAIFill } from '../services/aiSorter.ts';
import { saveSettings, saveLinks } from '../services/storage.ts';
import { applySettings } from './Settings.ts';
import { rotateUnsplashImage } from '../services/background.ts';
import { initSearchBar } from './SearchBar.ts';
import { initContextMenu } from './ContextMenu.ts';
import { toggleEditMode, isInEditMode } from './EditMode.ts';
import {
  showSaveIndicator,
  scrollSettingsToTop,
  highlightSettingChange,
  initSettingsQuickNav,
} from './SettingsUX.ts';
import type { SectionConfig, SectionSpan, UIStyle, ViewMode } from '../types/index.ts';

function updateSectionConfig(
  folderId: number,
  colSpan: number,
  order?: number
): void {
  const configs = store.settings.sectionConfigs || [];
  const existingIndex = configs.findIndex((c) => c.folderId === folderId);

  // If no order specified, use a high number (will be at the end)
  const finalOrder =
    order ?? (existingIndex !== -1 ? configs[existingIndex].order : 999);

  // Get existing rowSpan if any
  const existingRowSpan =
    existingIndex !== -1 ? configs[existingIndex].rowSpan : 1;

  const newConfig: SectionConfig = {
    folderId,
    span: Math.ceil(colSpan / 4) as SectionSpan, // Legacy compatibility
    order: finalOrder,
    colSpan: colSpan,
    rowSpan: existingRowSpan || 1,
  };

  if (existingIndex !== -1) {
    configs[existingIndex] = newConfig;
  } else {
    configs.push(newConfig);
  }

  updateSettings({ sectionConfigs: configs });
  saveSettings();
}

function removeSectionConfig(folderId: number): void {
  const configs = store.settings.sectionConfigs || [];
  const filteredConfigs = configs.filter((c) => c.folderId !== folderId);
  updateSettings({ sectionConfigs: filteredConfigs });
  saveSettings();
}

export function setupEventListeners(): void {
  // Initialize search bar and context menu
  initSearchBar();
  initContextMenu();

  const addLinkBtn = document.getElementById('add-link-btn');
  const addFolderBtn = document.getElementById('add-folder-btn');
  const closeModalBtn = document.getElementById('close-modal-btn');
  const cancelBtn = document.getElementById('cancel-btn');
  const modalOverlay = document.getElementById('modal-overlay');
  const addLinkForm = document.getElementById(
    'add-link-form'
  ) as HTMLFormElement | null;
  const showOnHomepageInput = document.getElementById(
    'show-on-homepage'
  ) as HTMLInputElement | null;

  // Settings Elements
  const settingsBtn = document.getElementById('settings-btn');
  const settingsPanel = document.getElementById('settings-panel');
  const closeSettingsBtn = document.getElementById('close-settings-btn');
  const iconSizeInputs = document.getElementsByName(
    'icon-size'
  ) as NodeListOf<HTMLInputElement>;
  const showTitlesInput = document.getElementById(
    'show-titles'
  ) as HTMLInputElement | null;
  const bgTypeInputs = document.getElementsByName(
    'bg-type'
  ) as NodeListOf<HTMLInputElement>;
  const bgBlurInput = document.getElementById(
    'bg-blur'
  ) as HTMLInputElement | null;
  const showQuotesInput = document.getElementById(
    'show-quotes'
  ) as HTMLInputElement | null;

  if (addLinkBtn) addLinkBtn.addEventListener('click', () => openModal('link'));
  if (addFolderBtn)
    addFolderBtn.addEventListener('click', () => openModal('folder'));
  if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);
  if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

  // AI Fill button
  const aiFillBtn = document.getElementById('ai-fill-btn') as HTMLButtonElement | null;
  const aiFillBtnText = document.getElementById('ai-fill-btn-text');
  if (aiFillBtn) {
    aiFillBtn.addEventListener('click', async () => {
      const titleInput = document.getElementById('link-title') as HTMLInputElement | null;
      const urlInput = document.getElementById('link-url') as HTMLInputElement | null;
      const descTextarea = document.getElementById('link-description') as HTMLTextAreaElement | null;

      const title = titleInput?.value.trim() ?? '';
      const url = urlInput?.value.trim() ?? '';

      if (!store.settings.aiClassificationEnabled || !store.settings.openRouterApiKey) {
        alert(t('modals.addLink.aiNotConfigured'));
        return;
      }

      aiFillBtn.disabled = true;
      if (aiFillBtnText) aiFillBtnText.textContent = t('modals.addLink.fillingWithAI');

      try {
        const result = await fetchAIFill(title, url);
        if (!result) {
          alert(t('modals.addLink.aiFillError'));
          return;
        }

        if (result.description && descTextarea) {
          descTextarea.value = result.description;
        }
        if (result.tags?.length > 0) {
          setTagsFromAI(result.tags);
        }
        if (result.resolvedFolderId !== undefined) {
          setFolderPickerFromAI(result.resolvedFolderId, result.folder);
        }
      } catch {
        alert(t('modals.addLink.aiFillError'));
      } finally {
        aiFillBtn.disabled = false;
        if (aiFillBtnText) aiFillBtnText.textContent = t('modals.addLink.fillWithAI');
      }
    });
  }

  // Help modal close button
  const closeHelpModalBtn = document.getElementById('close-help-modal-btn');
  const helpModalElement = document.getElementById('help-modal');
  if (closeHelpModalBtn && helpModalElement) {
    closeHelpModalBtn.addEventListener('click', () => {
      helpModalElement.classList.add('hidden');
    });
  }

  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeModal();
    });
  }

  if (addLinkForm) {
    addLinkForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const titleInput = document.getElementById(
        'link-title'
      ) as HTMLInputElement | null;
      const urlInput = document.getElementById(
        'link-url'
      ) as HTMLInputElement | null;
      const iconUrlInput = document.getElementById(
        'link-icon-url'
      ) as HTMLInputElement | null;
      const title = titleInput?.value || '';
      const url = urlInput?.value || '';
      const iconUrl = iconUrlInput?.value?.trim() || undefined;
      const showOnHomepage = showOnHomepageInput
        ? showOnHomepageInput.checked
        : true;
      const colorInput = document.querySelector(
        'input[name="folder-color"]:checked'
      ) as HTMLInputElement | null;
      const color = colorInput?.value || '#3b82f6';

      // Get section width (now in columns, 4-12)
      const sectionWidthInput = document.querySelector(
        'input[name="section-width"]:checked'
      ) as HTMLInputElement | null;
      const sectionWidth = parseInt(sectionWidthInput?.value || '12');

      const tags = getCurrentTags();
      const descInput = document.getElementById('link-description') as HTMLTextAreaElement | null;
      const description = descInput?.value.trim() || undefined;

      const editingId = addLinkForm.dataset.editingId;

      if (editingId) {
        const id = parseInt(editingId);

        // Read folder picker state BEFORE updateItem (which fires close-modal-required
        // synchronously, resetting _selectedFolderId to undefined via closeModal).
        const targetFolderId = !store.isAddingFolder ? getTargetFolderId() : undefined;
        const originalFolderId = !store.isAddingFolder ? getOriginalFolderId() : null;

        updateItem(id, {
          title,
          url,
          iconUrl,
          showOnHomepage,
          color,
          ...(store.isAddingFolder ? {} : { tags, description }),
        } as any);

        // Handle folder move (links only)
        if (!store.isAddingFolder) {
          // undefined = unchanged, null = root, number = specific folder
          if (targetFolderId !== undefined && targetFolderId !== originalFolderId) {
            if (targetFolderId === null) {
              moveItemToRoot(id);
            } else {
              moveItemToFolder(id, targetFolderId);
            }
          }
        }

        // Update section config if it's a folder with showOnHomepage
        if (store.isAddingFolder && showOnHomepage) {
          updateSectionConfig(id, sectionWidth);
        } else if (store.isAddingFolder && !showOnHomepage) {
          removeSectionConfig(id);
        }
      } else {
        const isLink = !store.isAddingFolder;
        // For new folders, read the selected parent before addItem fires close-modal-required.
        // getTargetFolderId: undefined = use current path, null = root, number = specific folder.
        const newFolderParentId = store.isAddingFolder ? getTargetFolderId() : undefined;
        addItem(title, url, showOnHomepage, color, iconUrl, newFolderParentId, tags, description).then((newId) => {
          // For new folders with showOnHomepage, save the section config
          if (store.isAddingFolder && showOnHomepage) {
            updateSectionConfig(newId, sectionWidth);
          }
          // Auto-classify new links with AI if enabled
          if (isLink && store.settings.aiClassificationEnabled && store.settings.openRouterApiKey) {
            import('../services/aiSorter.ts').then(({ classifyAndPlaceSingleLink }) => {
              void classifyAndPlaceSingleLink(newId, title, url);
            });
          }
        });
        return; // addItem already closes the modal
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    // Ignore if typing in an input
    if (
      document.activeElement?.tagName === 'INPUT' ||
      document.activeElement?.tagName === 'TEXTAREA'
    ) {
      if (e.key === 'Escape') {
        (document.activeElement as HTMLElement).blur();
      }
      return;
    }

    // Shortcuts
    if (e.key === 'A' && e.shiftKey) {
      e.preventDefault();
      openModal('link');
    } else if (e.key === 'F' && e.shiftKey) {
      e.preventDefault();
      openModal('folder');
    } else if (e.key === 'S' && e.shiftKey) {
      e.preventDefault();
      if (settingsPanel) {
        settingsPanel.classList.toggle('open');
      }
    } else if (e.key === 'E' && e.shiftKey) {
      e.preventDefault();
      toggleEditMode();
    } else if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
      e.preventDefault();
      const helpModal = document.getElementById('help-modal');
      if (helpModal) helpModal.classList.remove('hidden');
    } else if (e.key === 'Escape') {
      if (modalOverlay && !modalOverlay.classList.contains('hidden')) {
        closeModal();
      }
      if (settingsPanel && settingsPanel.classList.contains('open')) {
        settingsPanel.classList.remove('open');
      }
      const helpModal = document.getElementById('help-modal');
      if (helpModal && !helpModal.classList.contains('hidden')) {
        helpModal.classList.add('hidden');
      }
    } else if (/^[1-9]$/.test(e.key)) {
      // Folder navigation
      const index = parseInt(e.key) - 1;
      import('../actions/linkActions.ts').then(
        ({ getCurrentFolderContent }) => {
          const items = getCurrentFolderContent();
          const folders = items.filter((item) => item.type === 'folder');
          if (folders[index]) {
            store.currentPath.push(folders[index].id);
            document.dispatchEvent(new CustomEvent('render-required'));
          }
        }
      );
    }
  });

  // Close modal event from actions
  document.addEventListener('close-modal-required', closeModal);

  if (settingsBtn) {
    settingsBtn.addEventListener('click', () => {
      if (settingsPanel) {
        settingsPanel.classList.add('open');
        scrollSettingsToTop();
      }
    });
  }

  if (closeSettingsBtn) {
    closeSettingsBtn.addEventListener('click', () => {
      if (settingsPanel) settingsPanel.classList.remove('open');
    });
  }

  document.addEventListener('click', (e) => {
    const target = e.target as Node;
    if (
      settingsPanel &&
      settingsBtn &&
      !settingsPanel.contains(target) &&
      !settingsBtn.contains(target) &&
      settingsPanel.classList.contains('open')
    ) {
      settingsPanel.classList.remove('open');
    }
  });

  if (iconSizeInputs) {
    iconSizeInputs.forEach((input) => {
      input.addEventListener('change', (e) => {
        const target = e.target as HTMLInputElement;
        updateSettings({
          iconSize: target.value as 'xxs' | 'xs' | 'small' | 'medium' | 'large',
        });
        saveSettings();
        applySettings();
      });
    });
  }

  if (showTitlesInput) {
    showTitlesInput.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      updateSettings({ showTitles: target.checked });
      saveSettings();
      applySettings();
    });
  }

  const lockEditModeInput = document.getElementById(
    'lock-edit-mode'
  ) as HTMLInputElement | null;
  if (lockEditModeInput) {
    lockEditModeInput.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      updateSettings({ editModeLocked: target.checked });
      saveSettings();
      applySettings();
    });
  }

  if (bgTypeInputs) {
    bgTypeInputs.forEach((input) => {
      input.addEventListener('change', (e) => {
        const target = e.target as HTMLInputElement;
        const newType = target.value as 'preset' | 'unsplash';
        updateSettings({ bgType: newType });

        // If switching to Unsplash for the first time or no index set, rotate
        if (newType === 'unsplash' && store.settings.lastBgUpdate === 0) {
          void rotateUnsplashImage();
        } else {
          saveSettings();
          applySettings();
        }
      });
    });
  }

  if (bgBlurInput) {
    bgBlurInput.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      updateSettings({ bgBlur: parseInt(target.value) });
      saveSettings();
      applySettings();
    });
  }

  const bgBrightnessInput = document.getElementById(
    'bg-brightness'
  ) as HTMLInputElement | null;
  if (bgBrightnessInput) {
    bgBrightnessInput.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      updateSettings({ bgBrightness: parseInt(target.value) });
      saveSettings();
      applySettings();
    });
  }

  if (showQuotesInput) {
    showQuotesInput.addEventListener('change', (e) => {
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
      applySettings();
      // Reinitialize the Quote Widget
      import('./QuoteWidget.ts').then(({ initQuoteWidget }) => {
        initQuoteWidget();
      });
    });
  }

  // Card Style
  const cardStyleInputs = document.getElementsByName(
    'card-style'
  ) as NodeListOf<HTMLInputElement>;
  if (cardStyleInputs) {
    cardStyleInputs.forEach((input) => {
      input.addEventListener('change', (e) => {
        const target = e.target as HTMLInputElement;
        updateSettings({ cardStyle: target.value as any });
        saveSettings();
        applySettings();
        showSaveIndicator();
        highlightSettingChange(target);
      });
    });
  }

  // Card Opacity
  const cardOpacityInput = document.getElementById(
    'card-opacity'
  ) as HTMLInputElement | null;
  if (cardOpacityInput) {
    cardOpacityInput.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      updateSettings({ cardOpacity: parseInt(target.value) });
      saveSettings();
      applySettings();
    });
  }

  // View Mode (grid vs tree)
  const viewModeInputs = document.getElementsByName(
    'view-mode'
  ) as NodeListOf<HTMLInputElement>;
  if (viewModeInputs) {
    viewModeInputs.forEach((input) => {
      input.addEventListener('change', (e) => {
        const target = e.target as HTMLInputElement;
        updateSettings({ viewMode: target.value as ViewMode });
        saveSettings();
        applySettings();
        document.dispatchEvent(new CustomEvent('render-required'));
        showSaveIndicator();
        highlightSettingChange(target);
      });
    });
  }

  // UI Style (default vs compact/pro)
  const uiStyleInputs = document.getElementsByName(
    'ui-style'
  ) as NodeListOf<HTMLInputElement>;
  if (uiStyleInputs) {
    uiStyleInputs.forEach((input) => {
      input.addEventListener('change', (e) => {
        const target = e.target as HTMLInputElement;
        updateSettings({ uiStyle: target.value as UIStyle });
        saveSettings();
        applySettings();
        showSaveIndicator();
        highlightSettingChange(target);
      });
    });
  }

  // Initialize settings quick navigation
  initSettingsQuickNav();
}
