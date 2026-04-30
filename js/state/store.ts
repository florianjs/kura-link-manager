import type { Store, Settings, LinkItem, Folder } from '../types/index.ts';

// Session-only encryption key (never persisted)
let sessionEncryptionKey: CryptoKey | null = null;

export function setSessionEncryptionKey(key: CryptoKey | null): void {
  sessionEncryptionKey = key;
}

export function getSessionEncryptionKey(): CryptoKey | null {
  return sessionEncryptionKey;
}

export const store: Store = {
  links: [],
  currentPath: [],
  isAddingFolder: false,
  draggedItemId: null,
  searchQuery: '',
  searchResults: [],
  privateUnlocked: false,
  contextMenu: {
    visible: false,
    x: 0,
    y: 0,
    item: null,
  },
  settings: {
    iconSize: 'medium',
    showTitles: false,
    bgType: 'preset',
    bgValue: 'bg-preset-1',
    bgBlur: 0,
    bgBrightness: 100,
    showQuotes: false,
    showTopSites: false,
    lastBgUpdate: 0,
    currentImageIndex: 0,
    weatherEnabled: false,
    ipWidgetEnabled: false,
    timezoneWidgetEnabled: false,
    weatherUnit: 'celsius',
    weatherLocation: null,
    sectionLayout: 'grid',
    cardStyle: 'none',
    uiStyle: 'compact',
    licenseKey: null,
    isPremium: false,
    fontFamily: 'Inter',
    accentColor: '#ffd700',
    videoBgUrl: null,
    videoBgLastChange: 0,
    focusMode: false,
    sectionConfigs: [],
    privatePassword: null, // @deprecated - kept for migration
    privateEncryptionSalt: null,
    privateEncryptionVerifier: null,
    customUnsplashCollectionUrl: undefined,
    customUnsplashImages: [],
  },
  workspaces: [],
  activeWorkspaceId: 'default',
};

// Index cache for O(1) lookups instead of O(n) recursive searches
const itemIndex = new Map<number, LinkItem>();
const parentIndex = new Map<number, number | null>(); // itemId -> parentFolderId

function buildIndex(items: LinkItem[], parentId: number | null = null): void {
  for (const item of items) {
    itemIndex.set(item.id, item);
    parentIndex.set(item.id, parentId);
    if (item.type === 'folder') {
      buildIndex(item.children, item.id);
    }
  }
}

function clearIndex(): void {
  itemIndex.clear();
  parentIndex.clear();
}

export function rebuildIndex(): void {
  clearIndex();
  buildIndex(store.links);
}

export function getItemById(id: number): LinkItem | undefined {
  return itemIndex.get(id);
}

export function getFolderByIdFast(id: number): Folder | null {
  const item = itemIndex.get(id);
  return item?.type === 'folder' ? item : null;
}

export function getParentId(itemId: number): number | null {
  return parentIndex.get(itemId) ?? null;
}

export function setLinks(newLinks: LinkItem[]): void {
  store.links = newLinks;

  // Sync with active workspace
  if (store.workspaces.length > 0) {
    store.workspaces = store.workspaces.map((w) =>
      w.id === store.activeWorkspaceId ? { ...w, links: newLinks } : w
    );
  }

  rebuildIndex();
}

export function setCurrentPath(newPath: number[]): void {
  store.currentPath = newPath;
}

export function setIsAddingFolder(value: boolean): void {
  store.isAddingFolder = value;
}

export function setDraggedItemId(id: number | null): void {
  store.draggedItemId = id;
}

export function updateSettings(newSettings: Partial<Settings>): void {
  store.settings = { ...store.settings, ...newSettings };
}

export function setSearchQuery(query: string): void {
  store.searchQuery = query;
}

export function setSearchResults(results: LinkItem[]): void {
  store.searchResults = results;
}

export function setContextMenu(menu: {
  visible: boolean;
  x: number;
  y: number;
  item: LinkItem | null;
}): void {
  store.contextMenu = menu;
}

export function hideContextMenu(): void {
  store.contextMenu = { visible: false, x: 0, y: 0, item: null };
}

export function setPrivateUnlocked(unlocked: boolean): void {
  store.privateUnlocked = unlocked;
}

export function isPrivateUnlocked(): boolean {
  return store.privateUnlocked;
}

// Debounced save mechanism
let saveTimeout: ReturnType<typeof setTimeout> | null = null;
let pendingSaveCallback: (() => Promise<void>) | null = null;

export function scheduleSave(saveCallback: () => Promise<void>): void {
  pendingSaveCallback = saveCallback;
  if (saveTimeout) {
    clearTimeout(saveTimeout);
  }
  saveTimeout = setTimeout(async () => {
    if (pendingSaveCallback) {
      await pendingSaveCallback();
      pendingSaveCallback = null;
    }
    saveTimeout = null;
  }, 100); // Debounce saves by 100ms
}

export function flushPendingSave(): Promise<void> {
  return new Promise((resolve) => {
    if (saveTimeout && pendingSaveCallback) {
      clearTimeout(saveTimeout);
      saveTimeout = null;
      pendingSaveCallback().then(() => {
        pendingSaveCallback = null;
        resolve();
      });
    } else {
      resolve();
    }
  });
}

// Batch render mechanism
let renderScheduled = false;

export function scheduleRender(): void {
  if (renderScheduled) return;
  renderScheduled = true;
  requestAnimationFrame(() => {
    renderScheduled = false;
    document.dispatchEvent(new CustomEvent('render-required'));
  });
}

// Update index when adding/removing items
export function addToIndex(item: LinkItem, parentId: number | null): void {
  itemIndex.set(item.id, item);
  parentIndex.set(item.id, parentId);
  if (item.type === 'folder') {
    buildIndex(item.children, item.id);
  }
}

export function removeFromIndex(itemId: number): void {
  const item = itemIndex.get(itemId);
  if (item?.type === 'folder') {
    for (const child of item.children) {
      removeFromIndex(child.id);
    }
  }
  itemIndex.delete(itemId);
  parentIndex.delete(itemId);
}

// Workspaces
export function setWorkspaces(
  workspaces: import('../types/index.ts').Workspace[]
): void {
  store.workspaces = workspaces;
}

export function setActiveWorkspace(id: string): void {
  store.activeWorkspaceId = id;
  const workspace = store.workspaces.find((w) => w.id === id);
  if (workspace) {
    setLinks(workspace.links);
  }
}

export function addWorkspace(name: string, icon: string): void {
  const newWorkspace: import('../types/index.ts').Workspace = {
    id: Date.now().toString(),
    name,
    icon,
    links: [],
  };
  store.workspaces = [...store.workspaces, newWorkspace];
  setActiveWorkspace(newWorkspace.id);
}

export function deleteWorkspace(id: string): void {
  if (store.workspaces.length <= 1) return; // Prevent deleting last workspace

  store.workspaces = store.workspaces.filter((w) => w.id !== id);

  if (store.activeWorkspaceId === id) {
    setActiveWorkspace(store.workspaces[0].id);
  }
}

export function updateWorkspaceLinks(
  links: import('../types/index.ts').LinkItem[]
): void {
  store.workspaces = store.workspaces.map((w) =>
    w.id === store.activeWorkspaceId ? { ...w, links } : w
  );
  // We don't call setLinks here to avoid infinite loop if setLinks calls this
  // But we need to ensure store.links is in sync
  store.links = links;
  rebuildIndex();
}
