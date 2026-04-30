import { setIsAddingFolder, store, getParentId } from '../state/store.ts';
import { t } from '../i18n/i18n.ts';
import type { Folder, Link, LinkItem, SectionSpan } from '../types/index.ts';
import {
  getFaviconProviders,
  EMOJI_PREFIX,
  isEmojiIcon,
  getEmojiFromIconUrl,
  PICKER_EMOJIS,
} from '../utils/helpers.ts';
import { setHTML } from '../utils/domUtils.ts';

// ── Tag chips management ──────────────────────────────────────────────────────

let _currentTags: string[] = [];

export function getCurrentTags(): string[] {
  return [..._currentTags];
}

export function setTagsFromAI(tags: string[]): void {
  _currentTags = tags.map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 10);
  renderTagChips();
}

export function setFolderPickerFromAI(folderId: number | null, label: string): void {
  _selectedFolderId = folderId;
  const input = document.getElementById('move-folder-input') as HTMLInputElement | null;
  if (input) input.value = label;
}

function renderTagChips(): void {
  const container = document.getElementById('tags-chips');
  if (!container) return;
  setHTML(container, '');
  _currentTags.forEach((tag) => {
    const chip = document.createElement('span');
    chip.className = 'tag-chip';
    chip.textContent = tag;
    chip.title = 'Click to remove';
    chip.addEventListener('click', () => {
      _currentTags = _currentTags.filter((t) => t !== tag);
      renderTagChips();
    });
    container.appendChild(chip);
  });
}

function addTag(raw: string): void {
  const tag = raw.trim().toLowerCase().replace(/,/g, '');
  if (tag && !_currentTags.includes(tag) && _currentTags.length < 10) {
    _currentTags.push(tag);
    renderTagChips();
  }
}

// ── Icon picker ───────────────────────────────────────────────────────────────

let _currentProviderIndex = 0;
let _currentLinkUrl = '';

function _updateIconPreview(iconUrl: string): void {
  const img = document.getElementById('icon-preview-img') as HTMLImageElement | null;
  const emojiSpan = document.getElementById('icon-preview-emoji');
  if (!img || !emojiSpan) return;

  if (isEmojiIcon(iconUrl)) {
    img.style.display = 'none';
    emojiSpan.style.display = 'flex';
    emojiSpan.textContent = getEmojiFromIconUrl(iconUrl);
  } else if (iconUrl) {
    img.style.display = 'block';
    emojiSpan.style.display = 'none';
    img.src = iconUrl;
    img.onerror = () => { img.style.opacity = '0.3'; };
    img.onload = () => { img.style.opacity = '1'; };
  } else {
    // No custom icon — show the auto-fetched favicon
    img.style.display = 'block';
    emojiSpan.style.display = 'none';
    if (_currentLinkUrl) {
      img.src = getFaviconProviders(_currentLinkUrl)[0];
      img.style.opacity = '0.5';
    } else {
      img.src = '';
      img.style.opacity = '1';
    }
  }
}

function _buildEmojiPicker(): void {
  const panel = document.getElementById('emoji-picker-panel');
  if (!panel || panel.childElementCount > 0) return; // Already built

  setHTML(panel, '');
  PICKER_EMOJIS.forEach((emoji) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'emoji-option';
    btn.textContent = emoji;
    btn.title = emoji;
    btn.addEventListener('click', () => {
      const value = EMOJI_PREFIX + emoji;
      const input = document.getElementById('link-icon-url') as HTMLInputElement | null;
      if (input) input.value = value;
      _updateIconPreview(value);
      panel.style.display = 'none';
    });
    panel.appendChild(btn);
  });
}

function initIconPicker(currentIconUrl: string, linkUrl: string): void {
  _currentLinkUrl = linkUrl;
  _currentProviderIndex = 0;

  const input = document.getElementById('link-icon-url') as HTMLInputElement | null;
  const cycleBtn = document.getElementById('icon-cycle-btn');
  const emojiBtn = document.getElementById('icon-emoji-btn');
  const panel = document.getElementById('emoji-picker-panel');
  if (!input || !cycleBtn || !emojiBtn || !panel) return;

  input.value = currentIconUrl;
  _updateIconPreview(currentIconUrl);

  // Update preview as user types
  input.oninput = () => {
    _updateIconPreview(input.value.trim());
  };

  // Cycle through favicon providers
  cycleBtn.onclick = () => {
    if (!_currentLinkUrl) return;
    const providers = getFaviconProviders(_currentLinkUrl);
    _currentProviderIndex = (_currentProviderIndex + 1) % providers.length;
    const url = providers[_currentProviderIndex];
    input.value = url;
    _updateIconPreview(url);
  };

  // Toggle emoji picker
  emojiBtn.onclick = (e) => {
    e.stopPropagation();
    _buildEmojiPicker();
    panel.style.display = panel.style.display === 'none' ? 'grid' : 'none';
  };

  // Close emoji panel when clicking outside
  const outsideHandler = (e: MouseEvent) => {
    if (!panel.contains(e.target as Node) && e.target !== emojiBtn) {
      panel.style.display = 'none';
    }
  };
  document.removeEventListener('click', outsideHandler as EventListener);
  document.addEventListener('click', outsideHandler as EventListener);
}

// ── Folder picker (move-to) ───────────────────────────────────────────────────

// Map from display name → folder id (null = root)
const _folderNameToId = new Map<string, number | null>();
let _originalFolderId: number | null = null;  // folder when modal opened
let _selectedFolderId: number | null | undefined = undefined; // undefined = unchanged
let _folderPickerOpen = false;
let _folderPickerHighlightIndex = -1;

export function getTargetFolderId(): number | null | undefined {
  return _selectedFolderId;
}

export function getOriginalFolderId(): number | null {
  return _originalFolderId;
}

function _getFlatFolders(
  items: LinkItem[],
  depth = 0
): { id: number; name: string; label: string; depth: number }[] {
  const result: { id: number; name: string; label: string; depth: number }[] = [];
  for (const item of items) {
    if (item.type === 'folder') {
      const prefix = depth > 0 ? '  '.repeat(depth) : '';
      result.push({ id: item.id, name: item.title, label: prefix + item.title, depth });
      if (item.children) result.push(..._getFlatFolders(item.children, depth + 1));
    }
  }
  return result;
}

function _buildFolderDropdown(
  dropdown: HTMLElement,
  allFolders: { id: number; name: string; label: string; depth: number }[],
  filter: string,
  onSelect: (id: number | null, label: string) => void
): void {
  setHTML(dropdown, '');
  _folderPickerHighlightIndex = -1;

  const filterLower = filter.toLowerCase();
  const filtered = [
    { id: null as number | null, name: 'Root', label: 'Root', depth: 0 },
    ...allFolders,
  ].filter((f) => f.label.toLowerCase().includes(filterLower));

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'folder-picker-empty';
    empty.textContent = 'No folders found';
    dropdown.appendChild(empty);
    return;
  }

  filtered.forEach((folder, idx) => {
    const item = document.createElement('div');
    item.className = 'folder-picker-item';
    item.setAttribute('role', 'option');
    item.dataset.idx = String(idx);

    const indent = document.createElement('span');
    indent.className = 'folder-picker-indent';
    indent.style.width = `${folder.depth * 16}px`;

    const icon = document.createElement('span');
    icon.className = 'folder-picker-item-icon';
    setHTML(icon, '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>');

    const text = document.createElement('span');
    text.className = 'folder-picker-item-text';
    text.textContent = folder.name;

    item.appendChild(indent);
    item.appendChild(icon);
    item.appendChild(text);

    item.addEventListener('mousedown', (e) => {
      e.preventDefault(); // prevent input blur
      onSelect(folder.id, folder.name);
    });
    item.addEventListener('mouseenter', () => {
      _setHighlight(dropdown, idx);
    });

    dropdown.appendChild(item);
  });
}

function _setHighlight(dropdown: HTMLElement, idx: number): void {
  _folderPickerHighlightIndex = idx;
  dropdown.querySelectorAll('.folder-picker-item').forEach((el, i) => {
    el.classList.toggle('is-highlighted', i === idx);
    if (i === idx) (el as HTMLElement).scrollIntoView({ block: 'nearest' });
  });
}

function initFolderPicker(initialParentId: number | null): void {
  const input = document.getElementById('move-folder-input') as HTMLInputElement | null;
  const dropdown = document.getElementById('folder-picker-dropdown') as HTMLElement | null;
  const chevron = document.getElementById('folder-picker-chevron') as HTMLButtonElement | null;
  if (!input || !dropdown) return;

  _folderNameToId.clear();
  _selectedFolderId = undefined;
  _originalFolderId = initialParentId;

  const allFolders = _getFlatFolders(store.links);

  // Build name→id map (flat names for validation)
  _folderNameToId.set('root', null);
  allFolders.forEach(({ id, name }) => {
    _folderNameToId.set(name.toLowerCase(), id);
  });

  // Pre-fill with current parent folder name
  if (_originalFolderId === null) {
    input.value = 'Root';
  } else {
    const current = allFolders.find((f) => f.id === _originalFolderId);
    input.value = current?.name ?? 'Root';
  }
  _selectedFolderId = _originalFolderId;

  const openDropdown = () => {
    if (_folderPickerOpen) return;
    _folderPickerOpen = true;
    input.setAttribute('aria-expanded', 'true');
    chevron?.classList.add('is-open');
    dropdown.style.display = 'block';
    _buildFolderDropdown(dropdown, allFolders, '', onSelect);
  };

  const closeDropdown = () => {
    if (!_folderPickerOpen) return;
    _folderPickerOpen = false;
    input.setAttribute('aria-expanded', 'false');
    chevron?.classList.remove('is-open');
    dropdown.style.display = 'none';
    _folderPickerHighlightIndex = -1;
  };

  const onSelect = (id: number | null, label: string) => {
    _selectedFolderId = id;
    input.value = label;
    closeDropdown();
  };

  input.onfocus = () => openDropdown();

  input.oninput = () => {
    const filter = input.value.trim();
    if (!_folderPickerOpen) {
      _folderPickerOpen = true;
      input.setAttribute('aria-expanded', 'true');
      chevron?.classList.add('is-open');
      dropdown.style.display = 'block';
    }
    _buildFolderDropdown(dropdown, allFolders, filter, onSelect);
    // reset selection until user picks
    _selectedFolderId = undefined;
  };

  input.onkeydown = (e) => {
    if (!_folderPickerOpen) return;
    const items = dropdown.querySelectorAll('.folder-picker-item');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      _setHighlight(dropdown, Math.min(_folderPickerHighlightIndex + 1, items.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      _setHighlight(dropdown, Math.max(_folderPickerHighlightIndex - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (_folderPickerHighlightIndex >= 0 && items[_folderPickerHighlightIndex]) {
        (items[_folderPickerHighlightIndex] as HTMLElement).dispatchEvent(new MouseEvent('mousedown'));
      }
    } else if (e.key === 'Escape') {
      closeDropdown();
    }
  };

  input.onblur = () => {
    // Delay so mousedown on item fires first
    setTimeout(() => {
      // If input value doesn't match a known folder, revert to original
      const val = input.value.trim().toLowerCase();
      if (_selectedFolderId === undefined) {
        if (val === '' || val === 'root') {
          _selectedFolderId = null;
          input.value = 'Root';
        } else {
          const found = _folderNameToId.get(val);
          if (found !== undefined) {
            _selectedFolderId = found;
          } else {
            // Revert to original
            _selectedFolderId = _originalFolderId;
            input.value = _originalFolderId === null
              ? 'Root'
              : (allFolders.find((f) => f.id === _originalFolderId)?.name ?? 'Root');
          }
        }
      }
      closeDropdown();
    }, 150);
  };

  if (chevron) {
    chevron.onclick = () => {
      if (_folderPickerOpen) {
        closeDropdown();
        input.blur();
      } else {
        input.focus();
      }
    };
  }

  // Close on outside click
  const outsideHandler = (e: MouseEvent) => {
    const wrap = document.getElementById('move-folder-group');
    if (wrap && !wrap.contains(e.target as Node)) {
      closeDropdown();
    }
  };
  document.removeEventListener('click', outsideHandler as EventListener);
  document.addEventListener('click', outsideHandler as EventListener);
}

function initTagInput(): void {
  const input = document.getElementById('link-tags-input') as HTMLInputElement | null;
  if (!input) return;
  input.value = '';
  input.oninput = null;
  input.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag(input.value);
      input.value = '';
    } else if (e.key === 'Backspace' && input.value === '' && _currentTags.length > 0) {
      _currentTags.pop();
      renderTagChips();
    }
  };
  // Also handle comma typed in the input via input event (some keyboards)
  input.addEventListener('input', () => {
    if (input.value.includes(',')) {
      input.value.split(',').forEach((part) => addTag(part));
      input.value = '';
    }
  });
}

function getSectionConfig(folderId: number) {
  return store.settings.sectionConfigs?.find((c) => c.folderId === folderId);
}

export function openModal(
  mode: 'folder' | 'link',
  item: Folder | Link | null = null
): void {
  const isAddingFolder = mode === 'folder';
  setIsAddingFolder(isAddingFolder);

  const modalTitle = document.getElementById('modal-title');
  const urlGroup = document.getElementById('url-group');
  const iconUrlGroup = document.getElementById('icon-url-group');
  const folderOptions = document.getElementById('folder-options');
  const linkUrlInput = document.getElementById(
    'link-url'
  ) as HTMLInputElement | null;
  const linkIconUrlInput = document.getElementById(
    'link-icon-url'
  ) as HTMLInputElement | null;
  const modalOverlay = document.getElementById('modal-overlay');
  const addLinkForm = document.getElementById(
    'add-link-form'
  ) as HTMLFormElement | null;
  const titleInput = document.getElementById(
    'link-title'
  ) as HTMLInputElement | null;
  const showOnHomepageInput = document.getElementById(
    'show-on-homepage'
  ) as HTMLInputElement | null;
  const sectionWidthOptions = document.getElementById('section-width-options');

  // Reset form first
  if (addLinkForm) {
    addLinkForm.reset();
    delete addLinkForm.dataset.editingId;
  }

  // Reset tags state
  _currentTags = [];
  renderTagChips();
  initTagInput();

  // Reset description
  const descInput = document.getElementById('link-description') as HTMLTextAreaElement | null;
  if (descInput) descInput.value = '';

  // Close emoji panel on reset
  const emojiPanel = document.getElementById('emoji-picker-panel');
  if (emojiPanel) emojiPanel.style.display = 'none';

  // Reset section width to default (12 columns = full width)
  const width12Radio = document.getElementById(
    'width-12'
  ) as HTMLInputElement | null;
  if (width12Radio) width12Radio.checked = true;

  let titleText = isAddingFolder ? t('addFolder') : t('addLink');
  if (item) {
    titleText = isAddingFolder ? t('editFolder') : t('editLink');
    if (addLinkForm) addLinkForm.dataset.editingId = String(item.id);

    if (titleInput) titleInput.value = item.title;
    if (linkUrlInput && !isAddingFolder && item.type === 'link') {
      linkUrlInput.value = item.url;
    }
    if (!isAddingFolder && item.type === 'link') {
      if (descInput) descInput.value = item.description || '';
      _currentTags = [...(item.tags ?? [])];
      renderTagChips();
      initIconPicker(item.iconUrl || '', item.url);
      initFolderPicker(getParentId(item.id));
    }
    if (showOnHomepageInput && item.type === 'folder') {
      showOnHomepageInput.checked = item.showOnHomepage !== false;
    }

    if (isAddingFolder && item.type === 'folder' && item.color) {
      const colorInput = document.querySelector(
        `input[name="folder-color"][value="${item.color}"]`
      ) as HTMLInputElement | null;
      if (colorInput) colorInput.checked = true;
    }

    // Load section config if editing a folder with showOnHomepage
    if (isAddingFolder && item.type === 'folder') {
      const config = getSectionConfig(item.id);
      if (config) {
        // Use new colSpan or convert legacy span
        const colSpan = config.colSpan || config.span * 4;
        const widthRadio = document.getElementById(
          `width-${colSpan}`
        ) as HTMLInputElement | null;
        if (widthRadio) widthRadio.checked = true;
      }
    }
  }

  if (modalTitle) modalTitle.textContent = titleText;

  // Toggle section options visibility based on showOnHomepage
  const updateSectionOptionsVisibility = () => {
    const isChecked = showOnHomepageInput?.checked ?? false;
    if (sectionWidthOptions)
      sectionWidthOptions.style.display = isChecked ? 'block' : 'none';
  };

  const descGroup = document.getElementById('link-description-group');
  const tagsGroup = document.getElementById('link-tags-group');
  const moveFolderGroup = document.getElementById('move-folder-group');

  if (isAddingFolder) {
    if (urlGroup) urlGroup.style.display = 'none';
    if (iconUrlGroup) iconUrlGroup.style.display = 'none';
    if (folderOptions) folderOptions.style.display = 'flex';
    if (descGroup) descGroup.style.display = 'none';
    if (tagsGroup) tagsGroup.style.display = 'none';
    if (linkUrlInput) linkUrlInput.removeAttribute('required');

    // Show folder picker for new folder creation (so user can choose parent)
    if (moveFolderGroup) {
      moveFolderGroup.style.display = item ? 'none' : 'block';
      const label = moveFolderGroup.querySelector('label');
      if (label) label.textContent = t('modals.addLink.parentFolder');
    }
    if (!item) {
      // Default to current navigation context
      const currentParentId = store.currentPath.length > 0
        ? store.currentPath[store.currentPath.length - 1]
        : null;
      initFolderPicker(currentParentId);
    }

    // Add listener for showOnHomepage checkbox
    if (showOnHomepageInput) {
      showOnHomepageInput.onchange = updateSectionOptionsVisibility;
      updateSectionOptionsVisibility();
    }
  } else {
    if (urlGroup) urlGroup.style.display = 'block';
    if (iconUrlGroup) iconUrlGroup.style.display = 'block';
    if (folderOptions) folderOptions.style.display = 'none';
    if (descGroup) descGroup.style.display = 'block';
    if (tagsGroup) tagsGroup.style.display = 'block';
    // Show "Move to folder" only in edit mode (item already exists)
    if (moveFolderGroup) {
      moveFolderGroup.style.display = item ? 'block' : 'none';
      const label = moveFolderGroup.querySelector('label');
      if (label) label.textContent = t('modals.addLink.folder');
    }

    // Show "Fill with AI" only in edit mode
    const aiFillGroup = document.getElementById('ai-fill-group');
    if (aiFillGroup) aiFillGroup.style.display = item ? 'block' : 'none';
    if (linkUrlInput) linkUrlInput.setAttribute('required', '');
    if (sectionWidthOptions) sectionWidthOptions.style.display = 'none';

    // New link: init icon picker with empty icon, update preview as URL is typed
    if (!item) {
      initIconPicker('', '');
      linkUrlInput?.addEventListener('input', () => {
        const url = linkUrlInput.value.trim();
        _currentLinkUrl = url;
        const iconInput = document.getElementById('link-icon-url') as HTMLInputElement | null;
        // Only auto-preview if no custom icon has been set
        if (!iconInput?.value) _updateIconPreview('');
      }, { once: false });
    }
  }

  if (modalOverlay) modalOverlay.classList.remove('hidden');
  if (titleInput) titleInput.focus();
}

export function closeModal(): void {
  const modalOverlay = document.getElementById('modal-overlay');
  const addLinkForm = document.getElementById(
    'add-link-form'
  ) as HTMLFormElement | null;
  const showOnHomepageInput = document.getElementById(
    'show-on-homepage'
  ) as HTMLInputElement | null;
  const linkIconUrlInput = document.getElementById(
    'link-icon-url'
  ) as HTMLInputElement | null;

  if (modalOverlay) modalOverlay.classList.add('hidden');
  if (addLinkForm) {
    addLinkForm.reset();
    delete addLinkForm.dataset.editingId;
  }
  if (showOnHomepageInput) showOnHomepageInput.checked = true;
  if (linkIconUrlInput) linkIconUrlInput.value = '';
  _currentTags = [];
  const chipsContainer = document.getElementById('tags-chips');
  if (chipsContainer) setHTML(chipsContainer, '');
  const descTextarea = document.getElementById('link-description') as HTMLTextAreaElement | null;
  if (descTextarea) descTextarea.value = '';
  _selectedFolderId = undefined;
  _originalFolderId = null;
}
