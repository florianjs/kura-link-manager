import { store, updateSettings, scheduleRender } from '../state/store.ts';
import { saveSettings } from '../services/storage.ts';
import type { SectionConfig } from '../types/index.ts';

import { t } from '../i18n/i18n.ts';
import { setHTML } from '../utils/domUtils.ts';

// SVG Icons
const EDIT_MODE_ICON = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <rect x="3" y="3" width="7" height="7"/>
  <rect x="14" y="3" width="7" height="7"/>
  <rect x="14" y="14" width="7" height="7"/>
  <rect x="3" y="14" width="7" height="7"/>
</svg>`;

const CHECK_ICON = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <polyline points="20 6 9 17 4 12"/>
</svg>`;

let isEditMode = false;
let resizeState: {
  sectionId: number | null;
  startX: number;
  startY: number;
  startColSpan: number;
  startRowSpan: number;
  direction: 'se' | 'e' | 's';
} | null = null;

export function isInEditMode(): boolean {
  return isEditMode;
}

export function forceExitEditMode(): void {
  if (isEditMode) {
    toggleEditMode(true);
  }
}

export function toggleEditMode(e?: Event | boolean): void {

  isEditMode = !isEditMode;
  updateSettings({ editMode: isEditMode });

  // Update body class for global CSS targeting
  document.body.classList.toggle('edit-mode', isEditMode);

  // Update button state
  updateEditModeButton();

  // Re-render to show/hide resize handles
  scheduleRender();

  // Save state (but don't persist edit mode itself)
  if (!isEditMode) {
    // When exiting edit mode, save all section configs
    saveSettings();
  }
}

export function initEditMode(): void {
  // Restore edit mode state from settings
  isEditMode = store.settings.editMode || false;
  document.body.classList.toggle('edit-mode', isEditMode);

  // Initialize resize listeners
  initResizeListeners();

  // Create and inject the edit mode button
  createEditModeButton();
}

function createEditModeButton(): void {
  const floatingActions = document.querySelector('.floating-actions');
  if (!floatingActions) return;

  // Check if button already exists
  if (document.getElementById('edit-mode-btn')) return;

  const editBtn = document.createElement('button');
  editBtn.id = 'edit-mode-btn';
  editBtn.className = 'floating-btn';
  editBtn.title = 'Edit Layout';
  setHTML(editBtn, EDIT_MODE_ICON);

  editBtn.addEventListener('click', toggleEditMode);

  // Insert before settings button
  const settingsBtn = floatingActions.querySelector('.settings-btn');
  if (settingsBtn) {
    floatingActions.insertBefore(editBtn, settingsBtn);
  } else {
    floatingActions.appendChild(editBtn);
  }

  updateEditModeButton();
}

function updateEditModeButton(): void {
  const editBtn = document.getElementById('edit-mode-btn');
  if (!editBtn) return;

  if (isEditMode) {
    setHTML(editBtn, CHECK_ICON);
    editBtn.classList.add('active');
    editBtn.title = 'Done Editing';
  } else {
    setHTML(editBtn, EDIT_MODE_ICON);
    editBtn.classList.remove('active');
    editBtn.title = 'Edit Layout';
  }
}

function initResizeListeners(): void {
  // Global mouse move handler for resizing
  document.addEventListener('mousemove', handleResizeMove);
  document.addEventListener('mouseup', handleResizeEnd);

  // Touch support
  document.addEventListener('touchmove', handleResizeTouchMove, {
    passive: false,
  });
  document.addEventListener('touchend', handleResizeEnd);
}

export function createResizeHandles(
  sectionElement: HTMLElement,
  folderId: number
): void {
  if (!isEditMode) return;

  // Create resize handle container
  const resizeContainer = document.createElement('div');
  resizeContainer.className = 'section-resize-handles';

  // Corner resize handle (SE)
  const cornerHandle = document.createElement('div');
  cornerHandle.className = 'resize-handle resize-handle-se';
  cornerHandle.addEventListener('mousedown', (e) =>
    startResize(e, folderId, 'se')
  );
  cornerHandle.addEventListener(
    'touchstart',
    (e) => startResizeTouch(e, folderId, 'se'),
    { passive: false }
  );

  // Right edge resize handle (E)
  const rightHandle = document.createElement('div');
  rightHandle.className = 'resize-handle resize-handle-e';
  rightHandle.addEventListener('mousedown', (e) =>
    startResize(e, folderId, 'e')
  );
  rightHandle.addEventListener(
    'touchstart',
    (e) => startResizeTouch(e, folderId, 'e'),
    { passive: false }
  );

  // Bottom edge resize handle (S)
  const bottomHandle = document.createElement('div');
  bottomHandle.className = 'resize-handle resize-handle-s';
  bottomHandle.addEventListener('mousedown', (e) =>
    startResize(e, folderId, 's')
  );
  bottomHandle.addEventListener(
    'touchstart',
    (e) => startResizeTouch(e, folderId, 's'),
    { passive: false }
  );

  resizeContainer.appendChild(cornerHandle);
  resizeContainer.appendChild(rightHandle);
  resizeContainer.appendChild(bottomHandle);

  sectionElement.appendChild(resizeContainer);
}

function startResize(
  e: MouseEvent,
  folderId: number,
  direction: 'se' | 'e' | 's'
): void {
  e.preventDefault();
  e.stopPropagation();

  const config = getSectionConfig(folderId);

  resizeState = {
    sectionId: folderId,
    startX: e.clientX,
    startY: e.clientY,
    startColSpan: config?.colSpan || 12,
    startRowSpan: config?.rowSpan || 1,
    direction,
  };

  document.body.classList.add('resizing');
}

function startResizeTouch(
  e: TouchEvent,
  folderId: number,
  direction: 'se' | 'e' | 's'
): void {
  e.preventDefault();
  e.stopPropagation();

  const touch = e.touches[0];
  const config = getSectionConfig(folderId);

  resizeState = {
    sectionId: folderId,
    startX: touch.clientX,
    startY: touch.clientY,
    startColSpan: config?.colSpan || 12,
    startRowSpan: config?.rowSpan || 1,
    direction,
  };

  document.body.classList.add('resizing');
}

function handleResizeMove(e: MouseEvent): void {
  if (!resizeState) return;

  const deltaX = e.clientX - resizeState.startX;
  const deltaY = e.clientY - resizeState.startY;

  calculateNewSize(deltaX, deltaY);
}

function handleResizeTouchMove(e: TouchEvent): void {
  if (!resizeState) return;

  e.preventDefault();
  const touch = e.touches[0];

  const deltaX = touch.clientX - resizeState.startX;
  const deltaY = touch.clientY - resizeState.startY;

  calculateNewSize(deltaX, deltaY);
}

function calculateNewSize(deltaX: number, deltaY: number): void {
  if (!resizeState || !resizeState.sectionId) return;

  // Calculate grid cell size (approximate)
  const sectionsGrid = document.querySelector('.sections-grid') as HTMLElement;
  if (!sectionsGrid) return;

  const gridWidth = sectionsGrid.offsetWidth;
  const cellWidth = gridWidth / 12;
  const cellHeight = 100; // Approximate row height

  let newColSpan = resizeState.startColSpan;
  let newRowSpan = resizeState.startRowSpan;

  if (resizeState.direction === 'e' || resizeState.direction === 'se') {
    const colDelta = Math.round(deltaX / cellWidth);
    // Minimum 4 columns, maximum 12
    newColSpan = Math.max(4, Math.min(12, resizeState.startColSpan + colDelta));
  }

  if (resizeState.direction === 's' || resizeState.direction === 'se') {
    const rowDelta = Math.round(deltaY / cellHeight);
    newRowSpan = Math.max(1, Math.min(6, resizeState.startRowSpan + rowDelta));
  }

  // Update section visually
  updateSectionSize(resizeState.sectionId, newColSpan, newRowSpan);
}

function updateSectionSize(
  folderId: number,
  colSpan: number,
  rowSpan: number
): void {
  const section = document.querySelector(
    `[data-folder-id="${folderId}"]`
  ) as HTMLElement;
  if (!section) return;

  section.style.gridColumn = `span ${colSpan}`;

  // Always apply row span for height control
  section.style.gridRow = `span ${rowSpan}`;

  // If row span is set, apply a fixed height for scrollable content
  if (rowSpan >= 1) {
    const rowHeight = 150; // pixels per row
    section.style.maxHeight = `${rowSpan * rowHeight}px`;
    section.style.overflowY = 'auto';
  }

  // Update size indicator
  const indicator = section.querySelector('.size-indicator');
  if (indicator) {
    indicator.textContent = `${colSpan} × ${rowSpan}`;
  }
}

function handleResizeEnd(): void {
  if (!resizeState || !resizeState.sectionId) {
    resizeState = null;
    return;
  }

  document.body.classList.remove('resizing');

  // Get the final size from the element
  const section = document.querySelector(
    `[data-folder-id="${resizeState.sectionId}"]`
  ) as HTMLElement;
  if (!section) {
    resizeState = null;
    return;
  }

  const colSpanMatch = section.style.gridColumn.match(/span\s+(\d+)/);
  const rowSpanMatch = section.style.gridRow.match(/span\s+(\d+)/);

  const finalColSpan = colSpanMatch ? parseInt(colSpanMatch[1]) : 4;
  const finalRowSpan = rowSpanMatch ? parseInt(rowSpanMatch[1]) : 1;

  // Save the new configuration
  saveSectionConfig(resizeState.sectionId, {
    colSpan: finalColSpan,
    rowSpan: finalRowSpan,
  });

  resizeState = null;
}

function getSectionConfig(folderId: number): SectionConfig | undefined {
  return store.settings.sectionConfigs?.find((c) => c.folderId === folderId);
}

export function saveSectionConfig(
  folderId: number,
  updates: Partial<SectionConfig>
): void {
  const configs = store.settings.sectionConfigs || [];
  const existingIndex = configs.findIndex((c) => c.folderId === folderId);

  if (existingIndex >= 0) {
    configs[existingIndex] = { ...configs[existingIndex], ...updates };
  } else {
    configs.push({
      folderId,
      span: (updates.colSpan || 12) as any, // Backward compatibility
      order: 999,
      colSpan: updates.colSpan || 12,
      rowSpan: updates.rowSpan || 1,
      ...updates,
    });
  }

  updateSettings({ sectionConfigs: configs });
  saveSettings();
}

export function createSizeIndicator(): HTMLElement {
  const indicator = document.createElement('div');
  indicator.className = 'size-indicator';
  return indicator;
}

// Drag and drop for items in edit mode
let draggedItem: HTMLElement | null = null;
let draggedItemId: number | null = null;
let dropTarget: HTMLElement | null = null;

export function initEditModeItemDrag(card: HTMLElement, itemId: number): void {
  card.addEventListener('mousedown', (e) => {
    if (!isEditMode) return;
    if ((e.target as HTMLElement).closest('.resize-handle')) return;

    startItemDrag(e, card, itemId);
  });
}

function startItemDrag(e: MouseEvent, card: HTMLElement, itemId: number): void {
  e.preventDefault();

  draggedItem = card;
  draggedItemId = itemId;

  card.classList.add('dragging-edit');
  document.body.classList.add('dragging-item');

  document.addEventListener('mousemove', handleItemDragMove);
  document.addEventListener('mouseup', handleItemDragEnd);
}

function handleItemDragMove(e: MouseEvent): void {
  if (!draggedItem) return;

  // Find potential drop target
  const elements = document.elementsFromPoint(e.clientX, e.clientY);
  const targetCard = elements.find(
    (el) => el.classList.contains('link-card') && el !== draggedItem
  ) as HTMLElement | undefined;

  // Clear previous drop target
  if (dropTarget && dropTarget !== targetCard) {
    dropTarget.classList.remove('drop-target-left', 'drop-target-right');
  }

  if (targetCard) {
    const rect = targetCard.getBoundingClientRect();
    const isLeft = e.clientX < rect.left + rect.width / 2;

    targetCard.classList.remove('drop-target-left', 'drop-target-right');
    targetCard.classList.add(isLeft ? 'drop-target-left' : 'drop-target-right');
    dropTarget = targetCard;
  }
}

function handleItemDragEnd(): void {
  document.removeEventListener('mousemove', handleItemDragMove);
  document.removeEventListener('mouseup', handleItemDragEnd);

  if (draggedItem) {
    draggedItem.classList.remove('dragging-edit');
  }

  if (dropTarget) {
    dropTarget.classList.remove('drop-target-left', 'drop-target-right');
    // TODO: Implement actual reordering
  }

  document.body.classList.remove('dragging-item');
  draggedItem = null;
  draggedItemId = null;
  dropTarget = null;
}
