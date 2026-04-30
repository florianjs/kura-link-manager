import { store, setDraggedItemId, isPrivateUnlocked } from '../state/store.ts';
import {
  moveItemToFolder,
  deleteItem,
  createFolderFromItems,
  reorderItems,
  openAllItems,
} from '../actions/linkActions.ts';
import {
  getFaviconUrl,
  getFaviconUrlDuckDuckGo,
  getDirectFaviconUrl,
  isEmojiIcon,
  getEmojiFromIconUrl,
} from '../utils/helpers.ts';
import { openModal } from '../ui/Modal.ts';
import { showContextMenu } from '../ui/ContextMenu.ts';
import { clearSearch } from '../ui/SearchBar.ts';
import { isInEditMode } from '../ui/EditMode.ts';
import { t } from '../i18n/i18n.ts';
import type { LinkItem, Folder, Link } from '../types/index.ts';
import { setHTML } from '../utils/domUtils.ts';

// SVG constants to avoid recreating strings - Updated for new design
const FOLDER_SVG =
  '<svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>';
const DELETE_SVG =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6L18 18"/></svg>';
const EDIT_SVG =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';

function createCard(item: LinkItem, cardIndex: number = 0): HTMLElement {
  const card = document.createElement('a');
  card.className = 'link-card';
  card.draggable = true;
  card.dataset.itemId = String(item.id);
  // Add wobble delay variation for edit mode
  card.style.setProperty('--wobble-delay', String(cardIndex));

  // Context menu (right-click)
  card.addEventListener('contextmenu', (e) => {
    showContextMenu(e, item);
  });

  card.addEventListener('dragstart', (e) => {
    setDraggedItemId(item.id);
    card.classList.add('dragging');

    // In edit mode, add special styling
    if (isInEditMode()) {
      card.classList.add('dragging-edit');
    }

    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
    }
  });

  card.addEventListener('dragend', () => {
    setDraggedItemId(null);
    card.classList.remove('dragging', 'dragging-edit');
    document
      .querySelectorAll('.link-card')
      .forEach((c) =>
        c.classList.remove(
          'drag-over',
          'drag-over-left',
          'drag-over-right',
          'drop-target-left',
          'drop-target-right'
        )
      );
  });

  // Common drag over handler for reordering
  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    if (!store.draggedItemId || store.draggedItemId === item.id) return;

    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const width = rect.width;

    // In edit mode, use simpler left/right zones
    if (isInEditMode()) {
      card.classList.remove('drop-target-left', 'drop-target-right');
      if (x < width / 2) {
        card.classList.add('drop-target-left');
      } else {
        card.classList.add('drop-target-right');
      }
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      return;
    }

    // Define zones: 20% left, 60% center, 20% right
    const leftZone = width * 0.25;
    const rightZone = width * 0.75;

    // Reset classes
    card.classList.remove('drag-over', 'drag-over-left', 'drag-over-right');

    if (x < leftZone) {
      // Reorder before
      card.classList.add('drag-over-left');
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    } else if (x > rightZone) {
      // Reorder after
      card.classList.add('drag-over-right');
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    } else {
      // Center - Grouping or Moving into folder
      card.classList.add('drag-over');
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    }
  };

  const handleDrop = async (e: DragEvent) => {
    e.preventDefault();
    card.classList.remove(
      'drag-over',
      'drag-over-left',
      'drag-over-right',
      'drop-target-left',
      'drop-target-right'
    );

    if (!store.draggedItemId || store.draggedItemId === item.id) return;

    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const width = rect.width;

    // In edit mode, just reorder (no grouping)
    if (isInEditMode()) {
      if (x < width / 2) {
        await reorderItems(store.draggedItemId, item.id, 'before');
      } else {
        await reorderItems(store.draggedItemId, item.id, 'after');
      }
      return;
    }

    const leftZone = width * 0.25;
    const rightZone = width * 0.75;

    if (x < leftZone) {
      await reorderItems(store.draggedItemId, item.id, 'before');
    } else if (x > rightZone) {
      await reorderItems(store.draggedItemId, item.id, 'after');
    } else {
      // Center drop - existing logic
      if (item.type === 'folder') {
        await moveItemToFolder(store.draggedItemId, item.id);
      } else {
        await createFolderFromItems(store.draggedItemId, item.id);
      }
    }
  };

  if (item.type === 'folder') {
    const folder = item as Folder;
    card.href = '#';
    card.onclick = (e) => {
      e.preventDefault();
      clearSearch(); // Clear search when entering a folder
      store.currentPath.push(item.id);
      document.dispatchEvent(new CustomEvent('render-required'));
    };

    card.addEventListener('auxclick', (e) => {
      if (e.button === 1) {
        e.preventDefault();
        openAllItems(item.id);
      }
    });

    card.addEventListener('dragover', handleDragOver);
    card.addEventListener('dragleave', () => {
      card.classList.remove(
        'drag-over',
        'drag-over-left',
        'drag-over-right',
        'drop-target-left',
        'drop-target-right'
      );
    });
    card.addEventListener('drop', handleDrop);

    const icon = document.createElement('div');
    icon.className = 'folder-icon';
    setHTML(icon, FOLDER_SVG);
    // Apply folder color directly to the icon
    if (item.color) {
      icon.style.color = item.color;
    }
    card.appendChild(icon);
  } else {
    card.href = item.url;

    card.addEventListener('dragover', handleDragOver);
    card.addEventListener('dragleave', () => {
      card.classList.remove(
        'drag-over',
        'drag-over-left',
        'drag-over-right',
        'drop-target-left',
        'drop-target-right'
      );
    });
    card.addEventListener('drop', handleDrop);

    if (item.iconUrl && isEmojiIcon(item.iconUrl)) {
      // Render emoji as a text element instead of an image
      const emojiEl = document.createElement('span');
      emojiEl.className = 'link-emoji-icon';
      emojiEl.textContent = getEmojiFromIconUrl(item.iconUrl);
      card.appendChild(emojiEl);
    } else {
      const favicon = document.createElement('img');
      favicon.src = item.iconUrl || getFaviconUrl(item.url);
      favicon.alt = item.title;
      favicon.className = 'link-favicon';
      favicon.loading = 'lazy';
      favicon.onerror = () => {
        const currentSrc = favicon.src;
        if (item.iconUrl && currentSrc === item.iconUrl) {
          favicon.src = getFaviconUrl(item.url);
        } else if (currentSrc.includes('google.com/s2/favicons')) {
          favicon.src = getFaviconUrlDuckDuckGo(item.url);
        } else if (currentSrc.includes('duckduckgo.com')) {
          favicon.src = getDirectFaviconUrl(item.url);
        } else {
          favicon.src = 'https://www.google.com/s2/favicons?domain=example.com&sz=128';
          favicon.onerror = null;
        }
      };
      card.appendChild(favicon);
    }
  }

  const titleWrapper = document.createElement('div');
  titleWrapper.className = 'link-title-wrapper';

  const title = document.createElement('span');
  title.className = 'link-title';
  title.textContent = item.title;
  titleWrapper.appendChild(title);

  // Description tooltip
  if (item.type === 'link' && item.description) {
    card.title = item.description;
  }

  // Tags chips (links only)
  if (item.type === 'link' && item.tags && item.tags.length > 0) {
    const tagsRow = document.createElement('div');
    tagsRow.className = 'card-tags';
    item.tags.slice(0, 3).forEach((tag) => {
      const chip = document.createElement('span');
      chip.className = 'card-tag-chip';
      chip.textContent = tag;
      tagsRow.appendChild(chip);
    });
    titleWrapper.appendChild(tagsRow);
  }

  card.appendChild(titleWrapper);

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'delete-btn';
  setHTML(deleteBtn, DELETE_SVG);
  deleteBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    deleteItem(item.id);
  });
  card.appendChild(deleteBtn);

  // Edit button for both folders and links
  const editBtn = document.createElement('button');
  editBtn.className = 'edit-btn';
  setHTML(editBtn, EDIT_SVG);
  editBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    openModal(item.type, item);
  });
  card.appendChild(editBtn);

  return card;
}

export function renderLatestAdded(items: Link[], container: HTMLElement): void {
  container.className = 'latest-added-row';
  const fragment = document.createDocumentFragment();

  items.forEach((item) => {
    const pill = document.createElement('a');
    pill.className = 'latest-item';
    pill.href = item.url;
    pill.title = item.description ?? item.title;

    pill.addEventListener('contextmenu', (e) => {
      showContextMenu(e, item);
    });

    // Icon
    if (item.iconUrl && isEmojiIcon(item.iconUrl)) {
      const emojiEl = document.createElement('span');
      emojiEl.className = 'latest-item-emoji';
      emojiEl.textContent = getEmojiFromIconUrl(item.iconUrl);
      pill.appendChild(emojiEl);
    } else {
      const img = document.createElement('img');
      img.className = 'latest-item-icon';
      img.src = item.iconUrl || getFaviconUrl(item.url);
      img.alt = '';
      img.loading = 'lazy';
      img.onerror = () => {
        const cur = img.src;
        if (item.iconUrl && cur === item.iconUrl) {
          img.src = getFaviconUrl(item.url);
        } else if (cur.includes('google.com/s2/favicons')) {
          img.src = getFaviconUrlDuckDuckGo(item.url);
        } else if (cur.includes('duckduckgo.com')) {
          img.src = getDirectFaviconUrl(item.url);
        } else {
          img.src = 'https://www.google.com/s2/favicons?domain=example.com&sz=32';
          img.onerror = null;
        }
      };
      pill.appendChild(img);
    }

    const label = document.createElement('span');
    label.className = 'latest-item-label';
    const MAX_CHARS = 28;
    label.textContent = item.title.length > MAX_CHARS
      ? item.title.slice(0, MAX_CHARS).trimEnd() + '…'
      : item.title;
    pill.appendChild(label);

    fragment.appendChild(pill);
  });

  container.appendChild(fragment);
}

export function renderGrid(
  items: LinkItem[],
  container: HTMLElement,
  isSectionView: boolean = false
): void {
  // Removed automatic sorting to respect user order
  // Filter out private folders if not unlocked
  const linksToRender = items.filter((item) => {
    if (
      item.type === 'folder' &&
      (item as Folder).isPrivate &&
      !isPrivateUnlocked()
    ) {
      return false;
    }
    return true;
  });

  // Use DocumentFragment for batch DOM operations
  const fragment = document.createDocumentFragment();

  linksToRender.forEach((item, index) => {
    // Always recreate cards to ensure fresh state (search results, updates, etc.)
    const card = createCard(item, index);
    fragment.appendChild(card);
  });

  // Single DOM update
  container.appendChild(fragment);

  if (linksToRender.length === 0) {
    const emptyState = document.createElement('div');
    emptyState.style.gridColumn = '1 / -1';
    emptyState.style.textAlign = 'center';
    emptyState.style.color = 'var(--text-secondary)';
    emptyState.style.padding = '2rem';
    emptyState.textContent = t('empty');
    container.appendChild(emptyState);
  }
}
