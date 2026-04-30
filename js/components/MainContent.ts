import { store, updateSettings, isPrivateUnlocked } from '../state/store.ts';
import {
  getCurrentFolderContent,
  getFeaturedItems,
} from '../actions/linkActions.ts';
import { renderGrid, renderLatestAdded } from './Grid.ts';
import { renderTreeView, renderTreeFeatured } from './TreeView.ts';
import { openModal } from '../ui/Modal.ts';
import { t } from '../i18n/i18n.ts';
import { saveSettings } from '../services/storage.ts';
import {
  isInEditMode,
  createResizeHandles,
  createSizeIndicator,
} from '../ui/EditMode.ts';
import type {
  Folder,
  Link,
  SectionConfig,
  SectionSpan,
  LinkItem,
} from '../types/index.ts';
import { setHTML } from '../utils/domUtils.ts';

// ── Section collapse state (persisted in localStorage) ───────────────────────
const COLLAPSED_KEY = 'kura_collapsed_sections';

function getCollapsedSections(): Set<number> {
  try {
    const raw = localStorage.getItem(COLLAPSED_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as number[]);
  } catch {
    return new Set();
  }
}

function saveCollapsedSections(collapsed: Set<number>): void {
  try {
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...collapsed]));
  } catch {
    // ignore storage errors
  }
}

const CHEVRON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;

function getAllLinks(items: LinkItem[]): Link[] {
  const result: Link[] = [];
  for (const item of items) {
    if (item.type === 'link') result.push(item);
    else if (item.type === 'folder') result.push(...getAllLinks(item.children));
  }
  return result;
}

let draggedSectionId: number | null = null;

function getSectionConfig(folderId: number): SectionConfig | undefined {
  return store.settings.sectionConfigs?.find((c) => c.folderId === folderId);
}

function getSectionOrder(folderId: number): number {
  const config = getSectionConfig(folderId);
  return config?.order ?? 999;
}

function getSectionColSpan(folderId: number): number {
  const config = getSectionConfig(folderId);
  // Use new colSpan if available, otherwise fall back to legacy span (multiply by 4 for 12-col grid)
  if (config?.colSpan) return config.colSpan;
  if (config?.span) return config.span * 4; // Convert legacy 1-3 span to 4-12
  return 12; // Default to 12 columns (full width)
}

function getSectionRowSpan(folderId: number): number | undefined {
  const config = getSectionConfig(folderId);
  return config?.rowSpan;
}

function reorderSections(draggedId: number, targetId: number): void {
  const configs = store.settings.sectionConfigs || [];

  // Get all section folders with their orders
  const sectionFolders = store.links
    .filter(
      (item): item is Folder =>
        item.type === 'folder' && item.showOnHomepage === true
    )
    .map((folder) => ({
      id: folder.id,
      order: getSectionOrder(folder.id),
      colSpan: getSectionColSpan(folder.id),
      rowSpan: getSectionRowSpan(folder.id),
    }))
    .sort((a, b) => a.order - b.order);

  // Find indices
  const draggedIndex = sectionFolders.findIndex((f) => f.id === draggedId);
  const targetIndex = sectionFolders.findIndex((f) => f.id === targetId);

  if (draggedIndex === -1 || targetIndex === -1) return;

  // Remove dragged item and insert at target position
  const [draggedItem] = sectionFolders.splice(draggedIndex, 1);
  sectionFolders.splice(targetIndex, 0, draggedItem);

  // Update orders based on new positions
  const newConfigs: SectionConfig[] = sectionFolders.map((folder, index) => ({
    folderId: folder.id,
    span: Math.ceil(folder.colSpan / 4) as SectionSpan, // Legacy compatibility
    order: index + 1,
    colSpan: folder.colSpan,
    rowSpan: folder.rowSpan,
  }));

  // Merge with existing configs (keep non-section folder configs)
  const otherConfigs = configs.filter(
    (c) => !sectionFolders.some((f) => f.id === c.folderId)
  );

  updateSettings({ sectionConfigs: [...newConfigs, ...otherConfigs] });
  saveSettings();

  // Re-render
  document.dispatchEvent(new CustomEvent('render-required'));
}

export function renderMainContent(): void {
  const mainContent = document.getElementById('main-content');
  if (!mainContent) return;

  setHTML(mainContent, '');

  // Tree view mode — renders the full link tree as an indented list
  if (store.settings.viewMode === 'tree' && !store.searchQuery.trim()) {
    const treeContainer = document.createElement('div');
    treeContainer.className = 'tree-view-container';

    // ── Featured strip ──────────────────────────────────────────────────────
    if (!isPrivateUnlocked()) {
      const featuredItems = getFeaturedItems();
      if (featuredItems.length > 0) {
        const featuredSection = document.createElement('div');
        featuredSection.className = 'tree-header-section';

        const header = document.createElement('div');
        header.className = 'tree-section-label';
        setHTML(header, `
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="none" style="color:#fbbf24;">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
          </svg>
          Featured
        `);
        featuredSection.appendChild(header);

        const pillsRow = document.createElement('div');
        renderTreeFeatured(featuredItems, pillsRow);
        featuredSection.appendChild(pillsRow);
        treeContainer.appendChild(featuredSection);
      }
    }

    // ── Latest Added strip ──────────────────────────────────────────────────
    if (store.settings.showLatestAdded && !isPrivateUnlocked()) {
      const count = store.settings.latestAddedCount ?? 5;
      const recentLinks = getAllLinks(store.links)
        .sort((a, b) => (b.date ?? 0) - (a.date ?? 0))
        .slice(0, count);

      if (recentLinks.length > 0) {
        const latestSection = document.createElement('div');
        latestSection.className = 'tree-header-section';

        const header = document.createElement('div');
        header.className = 'tree-section-label';
        setHTML(header, `
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
          Latest Added
        `);
        latestSection.appendChild(header);

        const pillsRow = document.createElement('div');
        renderLatestAdded(recentLinks, pillsRow);
        latestSection.appendChild(pillsRow);
        treeContainer.appendChild(latestSection);
      }
    }

    // ── Divider before tree (only if something was rendered above) ───────────
    if (treeContainer.children.length > 0) {
      const divider = document.createElement('div');
      divider.className = 'tree-header-divider';
      treeContainer.appendChild(divider);
    }

    renderTreeView(store.links, treeContainer);
    mainContent.appendChild(treeContainer);
    return;
  }

  // If searching, show search results
  if (store.searchQuery.trim() && store.searchResults.length >= 0) {
    const section = document.createElement('section');

    const title = document.createElement('h3');
    title.className = 'section-title';
    setHTML(title, `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 0.5rem;"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg> ${t(
      'searchResults'
    )} (${store.searchResults.length})`);
    section.appendChild(title);

    const grid = document.createElement('div');
    grid.className = 'links-grid';

    if (store.searchResults.length > 0) {
      renderGrid(store.searchResults, grid);
    } else {
      const emptyState = document.createElement('div');
      emptyState.className = 'empty-search-state';
      setHTML(emptyState, `
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="opacity: 0.5; margin-bottom: 1rem;">
          <circle cx="11" cy="11" r="8"/>
          <path d="m21 21-4.35-4.35"/>
        </svg>
        <p>${t('noResults')}</p>
      `);
      grid.appendChild(emptyState);
    }

    section.appendChild(grid);
    mainContent.appendChild(section);
    return;
  }

  if (store.currentPath.length > 0) {
    const currentLinks = getCurrentFolderContent();
    const grid = document.createElement('div');
    grid.className = 'links-grid';
    renderGrid(currentLinks, grid);
    mainContent.appendChild(grid);
    return;
  }

  // When private folders are unlocked, skip featured items section
  if (!isPrivateUnlocked()) {
    // Featured section - always at the top when on homepage
    const featuredItems = getFeaturedItems();
    if (featuredItems.length > 0) {
      const featuredSection = document.createElement('section');
      featuredSection.className = 'featured-section';

      const sectionHeader = document.createElement('div');
      sectionHeader.className = 'section-header';

      const title = document.createElement('h3');
      title.className = 'section-title featured-title';
      setHTML(title, `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" style="margin-right: 0.5rem; color: #fbbf24;">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
        </svg>
        ${t('featured')}
      `);
      sectionHeader.appendChild(title);
      featuredSection.appendChild(sectionHeader);

      const grid = document.createElement('div');
      grid.className = 'links-grid featured-grid';
      renderGrid(featuredItems, grid);
      featuredSection.appendChild(grid);
      mainContent.appendChild(featuredSection);
    }
  }


  const generalItems: (
    | Folder
    | { id: number; title: string; url: string; type: 'link'; date: number }
  )[] = [];
  const sectionFolders: Folder[] = [];

  // Helper function to find all private folders (including nested ones)
  function findPrivateFolders(items: LinkItem[]): Folder[] {
    const privateFolders: Folder[] = [];
    for (const item of items) {
      if (item.type === 'folder') {
        if (item.isPrivate) {
          privateFolders.push(item);
        }
        // Also search in children
        if (item.children && item.children.length > 0) {
          privateFolders.push(...findPrivateFolders(item.children));
        }
      }
    }
    return privateFolders;
  }

  // If private folders are unlocked, only show private folders
  if (isPrivateUnlocked()) {
    const privateFolders = findPrivateFolders(store.links);
    privateFolders.forEach((folder) => {
      sectionFolders.push(folder);
    });
  } else {
    store.links.forEach((item) => {
      if (item.type === 'folder' && item.showOnHomepage) {
        sectionFolders.push(item);
      } else {
        generalItems.push(item as any);
      }
    });
  }

  // Sort section folders by order
  sectionFolders.sort((a, b) => getSectionOrder(a.id) - getSectionOrder(b.id));

  // Create sections container with 3-column grid
  const sectionsContainer = document.createElement('div');
  sectionsContainer.className = 'sections-grid';

  // Latest Added — first cell in the grid, same level as folder sections
  if (store.settings.showLatestAdded && !isPrivateUnlocked()) {
    const count = store.settings.latestAddedCount ?? 5;
    const recentLinks = getAllLinks(store.links)
      .sort((a, b) => (b.date ?? 0) - (a.date ?? 0))
      .slice(0, count);

    if (recentLinks.length > 0) {
      const latestSection = document.createElement('section');
      latestSection.className = 'homepage-section latest-added-section';
      latestSection.style.gridColumn = 'span 12';

      const sectionHeader = document.createElement('div');
      sectionHeader.className = 'section-header';

      const title = document.createElement('h3');
      title.className = 'section-title';
      setHTML(title, `
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 0.4rem; opacity:0.7;">
          <circle cx="12" cy="12" r="10"/>
          <polyline points="12 6 12 12 16 14"/>
        </svg>
        Latest Added
      `);
      sectionHeader.appendChild(title);
      latestSection.appendChild(sectionHeader);

      const row = document.createElement('div');
      renderLatestAdded(recentLinks, row);
      latestSection.appendChild(row);
      sectionsContainer.appendChild(latestSection);
    }
  }

  // Only show general items when private folders are NOT unlocked
  if (generalItems.length > 0 && !isPrivateUnlocked()) {
    const section = document.createElement('section');
    section.className = 'homepage-section';
    section.style.gridColumn = `span 12`; // Full width for general items

    if (sectionFolders.length > 0) {
      const title = document.createElement('h3');
      title.className = 'section-title';
      title.textContent = t('general');
      section.appendChild(title);
    }

    const grid = document.createElement('div');
    grid.className = 'links-grid';
    renderGrid(generalItems, grid);
    section.appendChild(grid);
    sectionsContainer.appendChild(section);
  }

  const collapsedSections = getCollapsedSections();

  sectionFolders.forEach((folder, index) => {
    const colSpan = getSectionColSpan(folder.id);
    const rowSpan = getSectionRowSpan(folder.id);
    const isCollapsed = collapsedSections.has(folder.id);

    const section = document.createElement('section');
    section.className = 'homepage-section';
    if (isCollapsed) section.classList.add('section-collapsed');
    section.style.gridColumn = `span ${colSpan}`;

    // Only apply height constraints if rowSpan is explicitly set AND greater than 1
    if (rowSpan !== undefined && rowSpan > 1 && !isCollapsed) {
      const rowHeight = 150;
      section.style.gridRow = `span ${rowSpan}`;
      section.style.maxHeight = `${rowSpan * rowHeight}px`;
    }

    section.dataset.folderId = String(folder.id);
    section.draggable = true;
    section.style.setProperty('--wobble-delay', String(index));

    const sizeIndicator = createSizeIndicator();
    sizeIndicator.textContent = `${colSpan} × ${rowSpan ?? 'auto'}`;
    section.appendChild(sizeIndicator);

    createResizeHandles(section, folder.id);

    // Drag & Drop for section reordering
    section.addEventListener('dragstart', (e) => {
      const target = e.target as HTMLElement;
      if (target.classList.contains('homepage-section')) {
        draggedSectionId = folder.id;
        section.classList.add('section-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', 'section');
        }
      }
    });

    section.addEventListener('dragend', () => {
      draggedSectionId = null;
      section.classList.remove('section-dragging');
      document.querySelectorAll('.homepage-section').forEach((s) => {
        s.classList.remove('section-drag-over');
      });
    });

    section.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (draggedSectionId && draggedSectionId !== folder.id) {
        section.classList.add('section-drag-over');
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      }
    });

    section.addEventListener('dragleave', (e) => {
      const relatedTarget = e.relatedTarget as HTMLElement;
      if (!section.contains(relatedTarget)) {
        section.classList.remove('section-drag-over');
      }
    });

    section.addEventListener('drop', (e) => {
      e.preventDefault();
      section.classList.remove('section-drag-over');
      if (draggedSectionId && draggedSectionId !== folder.id) {
        reorderSections(draggedSectionId, folder.id);
      }
    });

    // ── Section header ──────────────────────────────────────────────────
    const sectionHeader = document.createElement('div');
    sectionHeader.className = 'section-header';

    // Drag handle
    const dragHandle = document.createElement('div');
    dragHandle.className = 'section-drag-handle';
    setHTML(dragHandle, `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="9" cy="5" r="1" fill="currentColor"/>
        <circle cx="9" cy="12" r="1" fill="currentColor"/>
        <circle cx="9" cy="19" r="1" fill="currentColor"/>
        <circle cx="15" cy="5" r="1" fill="currentColor"/>
        <circle cx="15" cy="12" r="1" fill="currentColor"/>
        <circle cx="15" cy="19" r="1" fill="currentColor"/>
      </svg>
    `);
    dragHandle.title = 'Drag to reorder';
    sectionHeader.appendChild(dragHandle);

    // Collapse chevron
    const chevron = document.createElement('span');
    chevron.className = 'section-chevron';
    if (isCollapsed) chevron.classList.add('is-collapsed');
    setHTML(chevron, CHEVRON_SVG);
    sectionHeader.appendChild(chevron);

    // Title
    const title = document.createElement('h3');
    title.className = 'section-title';

    if (folder.color) {
      const colorDot = document.createElement('span');
      colorDot.className = 'section-color-dot';
      colorDot.style.backgroundColor = folder.color;
      title.appendChild(colorDot);
    }

    title.appendChild(document.createTextNode(folder.title));
    sectionHeader.appendChild(title);

    // Edit button
    const editBtn = document.createElement('button');
    editBtn.className = 'section-edit-btn';
    setHTML(editBtn, `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
      </svg>
    `);
    editBtn.title = t('editFolder');
    editBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openModal('folder', folder);
    });
    sectionHeader.appendChild(editBtn);

    // Toggle collapse on header click (not on edit btn or drag handle)
    sectionHeader.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.section-edit-btn, .section-drag-handle')) return;
      const collapsed = collapsedSections.has(folder.id);
      if (collapsed) {
        collapsedSections.delete(folder.id);
        section.classList.remove('section-collapsed');
        chevron.classList.remove('is-collapsed');
        grid.style.display = '';
      } else {
        collapsedSections.add(folder.id);
        section.classList.add('section-collapsed');
        chevron.classList.add('is-collapsed');
        grid.style.display = 'none';
      }
      saveCollapsedSections(collapsedSections);
    });

    section.appendChild(sectionHeader);

    const grid = document.createElement('div');
    grid.className = 'links-grid';
    if (isCollapsed) grid.style.display = 'none';
    renderGrid(folder.children, grid, true);
    section.appendChild(grid);
    sectionsContainer.appendChild(section);
  });

  // If no content at all, show empty state
  const hasContent = isPrivateUnlocked()
    ? sectionFolders.length > 0
    : generalItems.length > 0 || sectionFolders.length > 0;

  if (!hasContent) {
    const emptyState = document.createElement('div');
    emptyState.className = 'empty-state';

    if (isPrivateUnlocked()) {
      // Private mode empty state
      setHTML(emptyState, `
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="opacity: 0.4; margin-bottom: 1.5rem;">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </svg>
        <h3>${t('noPrivateFolders') || 'No private folders'}</h3>
        <p>${
          t('noPrivateFoldersMessage') ||
          "You don't have any private folders yet. Create a folder and mark it as private to see it here."
        }</p>
      `);
    } else {
      // Normal empty state
      setHTML(emptyState, `
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="opacity: 0.4; margin-bottom: 1.5rem;">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
        </svg>
        <h3>${t('welcomeTitle') || 'Welcome to Kura'}</h3>
        <p>${
          t('welcomeMessage') ||
          'Start by adding your first link or folder using the buttons above.'
        }</p>
      `);
    }
    mainContent.appendChild(emptyState);
    return;
  }

  mainContent.appendChild(sectionsContainer);
}
