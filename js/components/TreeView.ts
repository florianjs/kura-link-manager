import { store, isPrivateUnlocked } from '../state/store.ts';
import { deleteItem } from '../actions/linkActions.ts';
import { openModal } from '../ui/Modal.ts';
import { showContextMenu } from '../ui/ContextMenu.ts';
import { clearSearch } from '../ui/SearchBar.ts';
import {
  getFaviconUrl,
  getFaviconUrlDuckDuckGo,
  getDirectFaviconUrl,
  isEmojiIcon,
  getEmojiFromIconUrl,
} from '../utils/helpers.ts';
import { t } from '../i18n/i18n.ts';
import type { LinkItem, Folder, Link } from '../types/index.ts';
import { setHTML } from '../utils/domUtils.ts';

// ── Collapse state ────────────────────────────────────────────────────────────
const TREE_COLLAPSED_KEY = 'kura_tree_collapsed';

function getCollapsed(): Set<number> {
  try {
    const raw = localStorage.getItem(TREE_COLLAPSED_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as number[]);
  } catch {
    return new Set();
  }
}

function saveCollapsed(collapsed: Set<number>): void {
  try {
    localStorage.setItem(TREE_COLLAPSED_KEY, JSON.stringify([...collapsed]));
  } catch { /* ignore */ }
}

const collapsed = getCollapsed();

// ── SVG helpers ───────────────────────────────────────────────────────────────
const CHEVRON = `<svg class="tree-chevron-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`;

const FOLDER_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`;

const EDIT_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`;

const DELETE_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6L18 18"/></svg>`;

// ── Favicon loader ────────────────────────────────────────────────────────────
function loadFavicon(img: HTMLImageElement, item: Link): void {
  img.src = item.iconUrl || getFaviconUrl(item.url);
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
}

// ── Build tree row for a Link ─────────────────────────────────────────────────
function createLinkRow(item: Link, depth: number): HTMLElement {
  const row = document.createElement('div');
  row.className = 'tree-row tree-link-row';
  row.style.setProperty('--tree-depth', String(depth));
  row.dataset.itemId = String(item.id);

  row.addEventListener('contextmenu', (e) => showContextMenu(e, item));

  // Indent spacer
  const indent = document.createElement('span');
  indent.className = 'tree-indent';
  row.appendChild(indent);

  // Leaf indicator
  const leaf = document.createElement('span');
  leaf.className = 'tree-leaf';
  row.appendChild(leaf);

  // Favicon / emoji
  const iconWrap = document.createElement('span');
  iconWrap.className = 'tree-icon';

  if (item.iconUrl && isEmojiIcon(item.iconUrl)) {
    const emoji = document.createElement('span');
    emoji.className = 'tree-emoji';
    emoji.textContent = getEmojiFromIconUrl(item.iconUrl);
    iconWrap.appendChild(emoji);
  } else {
    const img = document.createElement('img');
    img.className = 'tree-favicon';
    img.alt = '';
    img.loading = 'lazy';
    loadFavicon(img, item);
    iconWrap.appendChild(img);
  }
  row.appendChild(iconWrap);

  // Title + domain
  const label = document.createElement('a');
  label.className = 'tree-label tree-link-label';
  label.href = item.url;
  if (item.description) label.title = item.description;

  const name = document.createElement('span');
  name.className = 'tree-name';
  name.textContent = item.title;
  label.appendChild(name);

  try {
    const domain = new URL(item.url).hostname.replace('www.', '');
    const domainEl = document.createElement('span');
    domainEl.className = 'tree-domain';
    domainEl.textContent = domain;
    label.appendChild(domainEl);
  } catch { /* invalid URL */ }

  row.appendChild(label);

  // Tags
  if (item.tags && item.tags.length > 0) {
    const tagsWrap = document.createElement('span');
    tagsWrap.className = 'tree-tags';
    item.tags.slice(0, 2).forEach((tag) => {
      const chip = document.createElement('span');
      chip.className = 'tree-tag-chip';
      chip.textContent = tag;
      tagsWrap.appendChild(chip);
    });
    row.appendChild(tagsWrap);
  }

  // Actions (appear on hover)
  const actions = document.createElement('span');
  actions.className = 'tree-actions';

  const editBtn = document.createElement('button');
  editBtn.className = 'tree-action-btn';
  setHTML(editBtn, EDIT_SVG);
  editBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    openModal('link', item);
  });

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'tree-action-btn tree-action-delete';
  setHTML(deleteBtn, DELETE_SVG);
  deleteBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    deleteItem(item.id);
  });

  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);
  row.appendChild(actions);

  return row;
}

// ── Build tree row for a Folder (recursive) ───────────────────────────────────
function createFolderRows(folder: Folder, depth: number, fragment: DocumentFragment | HTMLElement): void {
  const isCollapsed = collapsed.has(folder.id);

  // Folder header row
  const row = document.createElement('div');
  row.className = 'tree-row tree-folder-row';
  if (isCollapsed) row.classList.add('is-collapsed');
  row.style.setProperty('--tree-depth', String(depth));
  row.dataset.folderId = String(folder.id);

  row.addEventListener('contextmenu', (e) => showContextMenu(e, folder));

  // Indent
  const indent = document.createElement('span');
  indent.className = 'tree-indent';
  row.appendChild(indent);

  // Chevron toggle
  const chevron = document.createElement('button');
  chevron.className = 'tree-chevron';
  if (isCollapsed) chevron.classList.add('is-collapsed');
  setHTML(chevron, CHEVRON);
  row.appendChild(chevron);

  // Folder color dot + icon
  const iconWrap = document.createElement('span');
  iconWrap.className = 'tree-icon tree-folder-icon';
  if (folder.color) iconWrap.style.color = folder.color;
  setHTML(iconWrap, FOLDER_ICON);
  row.appendChild(iconWrap);

  // Title
  const label = document.createElement('span');
  label.className = 'tree-label tree-folder-label';

  const name = document.createElement('span');
  name.className = 'tree-name';
  name.textContent = folder.title;
  label.appendChild(name);

  const count = document.createElement('span');
  count.className = 'tree-count';
  count.textContent = String(folder.children.filter(c =>
    !(c.type === 'folder' && (c as Folder).isPrivate && !isPrivateUnlocked())
  ).length);
  label.appendChild(count);

  row.appendChild(label);

  // Actions
  const actions = document.createElement('span');
  actions.className = 'tree-actions';

  const editBtn = document.createElement('button');
  editBtn.className = 'tree-action-btn';
  setHTML(editBtn, EDIT_SVG);
  editBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    openModal('folder', folder);
  });

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'tree-action-btn tree-action-delete';
  setHTML(deleteBtn, DELETE_SVG);
  deleteBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    deleteItem(folder.id);
  });

  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);
  row.appendChild(actions);

  fragment.appendChild(row);

  // Children container (collapsible)
  const childContainer = document.createElement('div');
  childContainer.className = 'tree-children';
  if (isCollapsed) childContainer.classList.add('is-collapsed');

  // Toggle logic
  const toggle = () => {
    const nowCollapsed = collapsed.has(folder.id);
    if (nowCollapsed) {
      collapsed.delete(folder.id);
      row.classList.remove('is-collapsed');
      chevron.classList.remove('is-collapsed');
      childContainer.classList.remove('is-collapsed');
    } else {
      collapsed.add(folder.id);
      row.classList.add('is-collapsed');
      chevron.classList.add('is-collapsed');
      childContainer.classList.add('is-collapsed');
    }
    saveCollapsed(collapsed);
  };

  row.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('.tree-actions, .tree-link-label')) return;
    toggle();
  });

  // Render children
  const visible = folder.children.filter((child) => {
    if (child.type === 'folder' && (child as Folder).isPrivate && !isPrivateUnlocked()) return false;
    return true;
  });

  visible.forEach((child) => {
    if (child.type === 'folder') {
      createFolderRows(child as Folder, depth + 1, childContainer);
    } else {
      childContainer.appendChild(createLinkRow(child as Link, depth + 1));
    }
  });

  if (visible.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'tree-empty';
    empty.style.setProperty('--tree-depth', String(depth + 1));
    empty.textContent = t('empty');
    childContainer.appendChild(empty);
  }

  fragment.appendChild(childContainer);
}

// ── Featured pills (links + folders) ─────────────────────────────────────────
const FOLDER_PILL_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`;

export function renderTreeFeatured(items: LinkItem[], container: HTMLElement): void {
  container.className = 'latest-added-row tree-featured-row';
  const fragment = document.createDocumentFragment();

  items.forEach((item) => {
    const pill = document.createElement(item.type === 'link' ? 'a' : 'button');
    pill.className = 'latest-item tree-featured-pill';

    if (item.type === 'link') {
      (pill as HTMLAnchorElement).href = item.url;
      pill.title = (item as Link).description ?? item.title;
      pill.addEventListener('contextmenu', (e) => showContextMenu(e as MouseEvent, item));

      // Icon
      if ((item as Link).iconUrl && isEmojiIcon((item as Link).iconUrl!)) {
        const emojiEl = document.createElement('span');
        emojiEl.className = 'latest-item-emoji';
        emojiEl.textContent = getEmojiFromIconUrl((item as Link).iconUrl!);
        pill.appendChild(emojiEl);
      } else {
        const img = document.createElement('img');
        img.className = 'latest-item-icon';
        img.src = (item as Link).iconUrl || getFaviconUrl((item as Link).url);
        img.alt = '';
        img.loading = 'lazy';
        img.onerror = () => {
          const cur = img.src;
          if ((item as Link).iconUrl && cur === (item as Link).iconUrl) {
            img.src = getFaviconUrl((item as Link).url);
          } else if (cur.includes('google.com/s2/favicons')) {
            img.src = getFaviconUrlDuckDuckGo((item as Link).url);
          } else {
            img.src = 'https://www.google.com/s2/favicons?domain=example.com&sz=32';
            img.onerror = null;
          }
        };
        pill.appendChild(img);
      }
    } else {
      // Folder pill — opens inline by navigating into it
      pill.addEventListener('contextmenu', (e) => showContextMenu(e as MouseEvent, item));
      pill.addEventListener('click', () => {
        store.currentPath.push(item.id);
        document.dispatchEvent(new CustomEvent('render-required'));
      });

      const folderIcon = document.createElement('span');
      folderIcon.className = 'latest-item-emoji';
      folderIcon.style.color = (item as Folder).color || 'var(--accent-color)';
      setHTML(folderIcon, FOLDER_PILL_SVG);
      pill.appendChild(folderIcon);
    }

    const label = document.createElement('span');
    label.className = 'latest-item-label';
    const MAX_CHARS = 24;
    label.textContent = item.title.length > MAX_CHARS
      ? item.title.slice(0, MAX_CHARS).trimEnd() + '…'
      : item.title;
    pill.appendChild(label);

    // Star badge
    const star = document.createElement('span');
    star.className = 'tree-featured-star';
    setHTML(star, `<svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`);
    pill.appendChild(star);

    fragment.appendChild(pill);
  });

  container.appendChild(fragment);
}

// ── Public render function ────────────────────────────────────────────────────
export function renderTreeView(items: LinkItem[], container: HTMLElement): void {
  const filtered = items.filter((item) => {
    if (item.type === 'folder' && (item as Folder).isPrivate && !isPrivateUnlocked()) return false;
    return true;
  });

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'tree-global-empty';
    empty.textContent = t('empty');
    container.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();

  filtered.forEach((item) => {
    if (item.type === 'folder') {
      createFolderRows(item as Folder, 0, fragment);
    } else {
      fragment.appendChild(createLinkRow(item as Link, 0));
    }
  });

  container.appendChild(fragment);
}
