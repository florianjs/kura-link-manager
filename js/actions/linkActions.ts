import {
  store,
  setLinks,
  getFolderByIdFast,
  getItemById,
  addToIndex,
  rebuildIndex,
  removeFromIndex,
  scheduleSave,
  scheduleRender,
  getParentId,
  getSessionEncryptionKey,
} from '../state/store.ts';
import { saveLinks } from '../services/storage.ts';
import { encryptFolderContent } from '../services/crypto.ts';
import { t } from '../i18n/i18n.ts';
import type { LinkItem, Folder, Link } from '../types/index.ts';

// Use fast indexed lookup, fallback to recursive for edge cases
function getFolderById(
  id: number,
  list: LinkItem[] = store.links
): Folder | null {
  // Try fast lookup first
  const fast = getFolderByIdFast(id);
  if (fast) return fast;

  // Fallback to recursive (shouldn't happen if index is in sync)
  for (const item of list) {
    if (item.id === id && item.type === 'folder') return item;
    if (item.type === 'folder') {
      const found = getFolderById(id, item.children);
      if (found) return found;
    }
  }
  return null;
}

function getCurrentFolderContent(): LinkItem[] {
  let current: LinkItem[] = store.links;
  for (const folderId of store.currentPath) {
    const folder = current.find(
      (item): item is Folder => item.id === folderId && item.type === 'folder'
    );
    if (folder) {
      current = folder.children;
    } else {
      // Path invalid, return root
      return store.links;
    }
  }
  return current;
}

export async function moveItemToFolder(
  itemId: number,
  targetFolderId: number
): Promise<void> {
  // Use indexed lookup for the item
  const itemToMove = getItemById(itemId);
  if (!itemToMove) return;

  const targetFolder = getFolderByIdFast(targetFolderId);
  if (!targetFolder) return;

  // Prevent moving a folder into itself or its children
  if (itemToMove.type === 'folder') {
    const isChild = (folder: Folder, targetId: number): boolean => {
      if (folder.id === targetId) return true;
      for (const child of folder.children) {
        if (child.type === 'folder' && isChild(child, targetId)) return true;
      }
      return false;
    };
    if (isChild(itemToMove, targetFolderId)) return;
  }

  // Find and remove from current location
  const currentParentId = getParentId(itemId);
  let sourceList: LinkItem[];

  if (currentParentId === null) {
    sourceList = store.links;
  } else {
    const parentFolder = getFolderByIdFast(currentParentId);
    if (!parentFolder) return;
    sourceList = parentFolder.children;
  }

  const index = sourceList.findIndex((i) => i.id === itemId);
  if (index !== -1) {
    sourceList.splice(index, 1);
  }

  // Add to target folder
  targetFolder.children.push(itemToMove);

  // Update index
  removeFromIndex(itemId);
  addToIndex(itemToMove, targetFolderId);

  // Use debounced save and batched render
  scheduleSave(saveLinks);
  scheduleRender();
}

export async function moveItemToRoot(itemId: number): Promise<void> {
  const itemToMove = getItemById(itemId);
  if (!itemToMove) return;

  const currentParentId = getParentId(itemId);
  if (currentParentId === null) return; // Already at root

  const parentFolder = getFolderByIdFast(currentParentId);
  if (!parentFolder) return;

  // Remove from current location
  const index = parentFolder.children.findIndex((i) => i.id === itemId);
  if (index !== -1) {
    parentFolder.children.splice(index, 1);
  }

  // Add to root
  store.links.push(itemToMove);

  // Update index
  removeFromIndex(itemId);
  addToIndex(itemToMove, null);

  scheduleSave(saveLinks);
  scheduleRender();
}

export async function createFolderFromItems(
  draggedItemId: number,
  targetItemId: number
): Promise<void> {
  const draggedItem = getItemById(draggedItemId);
  const targetItem = getItemById(targetItemId);

  if (!draggedItem || !targetItem) return;

  // Don't create folder if either item is already a folder
  if (draggedItem.type === 'folder' || targetItem.type === 'folder') return;

  // Find the parent of the target item to know where to create the new folder
  const targetParentId = getParentId(targetItemId);
  const draggedParentId = getParentId(draggedItemId);

  // Get the source lists
  let targetSourceList: LinkItem[];
  let draggedSourceList: LinkItem[];

  if (targetParentId === null) {
    targetSourceList = store.links;
  } else {
    const parentFolder = getFolderByIdFast(targetParentId);
    if (!parentFolder) return;
    targetSourceList = parentFolder.children;
  }

  if (draggedParentId === null) {
    draggedSourceList = store.links;
  } else {
    const parentFolder = getFolderByIdFast(draggedParentId);
    if (!parentFolder) return;
    draggedSourceList = parentFolder.children;
  }

  // Remove both items from their current locations
  const targetIndex = targetSourceList.findIndex((i) => i.id === targetItemId);
  const draggedIndex = draggedSourceList.findIndex(
    (i) => i.id === draggedItemId
  );

  if (targetIndex === -1 || draggedIndex === -1) return;

  // Create new folder with both items
  const newFolder: Folder = {
    id: Date.now(),
    title: t('newFolder'),
    type: 'folder',
    children: [],
    showOnHomepage: false,
    color: '#3b82f6',
    date: Date.now(),
  };

  // Remove items (handle the case where both are in the same list)
  if (targetSourceList === draggedSourceList) {
    // Remove the higher index first to avoid shifting issues
    const [firstIdx, secondIdx] =
      targetIndex > draggedIndex
        ? [targetIndex, draggedIndex]
        : [draggedIndex, targetIndex];
    const firstItem = targetSourceList.splice(firstIdx, 1)[0];
    const secondItem = targetSourceList.splice(secondIdx, 1)[0];
    newFolder.children.push(secondItem, firstItem);
  } else {
    targetSourceList.splice(targetIndex, 1);
    draggedSourceList.splice(draggedIndex, 1);
    newFolder.children.push(targetItem, draggedItem);
  }

  // Add the new folder where the target item was
  targetSourceList.splice(
    targetIndex > targetSourceList.length
      ? targetSourceList.length
      : targetIndex,
    0,
    newFolder
  );

  // Update indexes
  removeFromIndex(draggedItemId);
  removeFromIndex(targetItemId);
  addToIndex(newFolder, targetParentId);
  addToIndex(draggedItem, newFolder.id);
  addToIndex(targetItem, newFolder.id);

  scheduleSave(saveLinks);
  scheduleRender();
}

export async function addFolder(
  title: string,
  parentId: number | null = null,
  color: string = '#3b82f6'
): Promise<number> {
  let targetList: LinkItem[];
  if (parentId === null) {
    targetList = store.links;
  } else {
    const parent = getFolderByIdFast(parentId);
    if (!parent) throw new Error('Parent folder not found');
    targetList = parent.children;
  }

  const newId = Date.now();
  const newFolder: Folder = {
    id: newId,
    title,
    type: 'folder',
    children: [],
    showOnHomepage: false,
    color,
    date: Date.now(),
  };

  targetList.push(newFolder);
  addToIndex(newFolder, parentId);

  scheduleSave(saveLinks);
  scheduleRender();

  return newId;
}

export async function addItem(
  title: string,
  url: string,
  showOnHomepage: boolean,
  color: string,
  iconUrl?: string,
  parentId?: number | null,
  tags?: string[],
  description?: string
): Promise<number> {
  // If parentId is provided (including null = root), use it. Otherwise use current path.
  let targetList: LinkItem[];
  let finalParentId: number | null;

  if (parentId !== undefined) {
    finalParentId = parentId;
    if (parentId === null) {
      targetList = store.links;
    } else {
      const parent = getFolderByIdFast(parentId);
      if (!parent) throw new Error('Parent folder not found');
      targetList = parent.children;
    }
  } else {
    // No explicit parent: use current navigation path
    targetList = getCurrentFolderContent();
    finalParentId =
      store.currentPath.length > 0
        ? store.currentPath[store.currentPath.length - 1]
        : null;
  }

  let newId: number;

  if (store.isAddingFolder) {
    // This branch is for the UI "Add Folder" modal which calls addItem
    // We delegate to addFolder but we need to handle the UI specific logic (close modal etc)
    // However, to avoid code duplication, we can just call addFolder
    // But addFolder doesn't handle showOnHomepage logic for section config...
    // Actually, the UI calls addItem for both.
    // Let's keep the UI logic here for now but use the new logic for links.

    // ... Original Folder Logic for UI ...
    newId = Date.now();
    const newFolder: Folder = {
      id: newId,
      title,
      type: 'folder',
      children: [],
      showOnHomepage,
      color,
      date: Date.now(),
    };
    targetList.push(newFolder);
    addToIndex(newFolder, finalParentId);
  } else {
    let finalUrl = url;
    if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
      finalUrl = 'https://' + finalUrl;
    }
    newId = Date.now();
    const newLink: Link = {
      id: newId,
      title,
      url: finalUrl,
      type: 'link',
      date: Date.now(),
      ...(iconUrl && { iconUrl }),
      ...(tags && tags.length > 0 && { tags }),
      ...(description && { description }),
    };
    targetList.push(newLink);
    addToIndex(newLink, finalParentId);
  }

  scheduleSave(saveLinks);
  scheduleRender();
  document.dispatchEvent(new CustomEvent('close-modal-required'));

  return newId;
}

export async function updateItem(
  id: number,
  data: Partial<LinkItem>
): Promise<void> {
  const item = getItemById(id);
  if (!item) return;

  // Update in place
  Object.assign(item, data);

  // Update index if needed (item reference stays the same)
  scheduleSave(saveLinks);
  scheduleRender();
  document.dispatchEvent(new CustomEvent('close-modal-required'));
}

export async function deleteItem(id: number): Promise<void> {
  if (confirm(t('deleteConfirm'))) {
    const item = getItemById(id);
    if (!item) {
      // Fallback: If not found in index, search in root store.links (e.g. index broken)
      const rootIndex = store.links.findIndex((i) => i.id === id);
      if (rootIndex !== -1) {
        store.links.splice(rootIndex, 1);
        rebuildIndex();
        scheduleSave(saveLinks);
        scheduleRender();
      }
      return;
    }

    // Find parent to remove from
    const parentId = getParentId(id);
    let sourceList: LinkItem[] | undefined;

    if (parentId === null) {
      sourceList = store.links;
    } else {
      const parentFolder = getFolderByIdFast(parentId);
      if (parentFolder) {
        sourceList = parentFolder.children;
      }
    }

    if (sourceList) {
      const index = sourceList.findIndex((i) => i.id === id);
      if (index !== -1) {
        sourceList.splice(index, 1);
        removeFromIndex(id);
        scheduleSave(saveLinks);
        scheduleRender();
        return;
      }
    }

    // Fallback: If not found in expected source list, check root
    const rootIndex = store.links.findIndex((i) => i.id === id);
    if (rootIndex !== -1) {
      store.links.splice(rootIndex, 1);
      // Index was likely wrong about parentId, so just removing from index might not be enough
      // to fix consistency, but we want to delete.
      // Rebuilding index is safer.
      rebuildIndex();
      scheduleSave(saveLinks);
      scheduleRender();
    }
  }
}

export async function toggleFeatured(id: number): Promise<void> {
  const item = getItemById(id);
  if (!item) return;

  item.featured = !item.featured;

  scheduleSave(saveLinks);
  scheduleRender();
}

export async function togglePrivate(id: number): Promise<void> {
  const item = getItemById(id);
  if (!item || item.type !== 'folder') return;

  const folder = item as Folder;
  const key = getSessionEncryptionKey();

  // Check if encryption is set up
  if (
    !store.settings.privateEncryptionSalt ||
    !store.settings.privateEncryptionVerifier
  ) {
    alert(
      t('noPasswordSet') || 'Please set a private password in Settings first.'
    );
    return;
  }

  if (!folder.isPrivate) {
    // Making folder private - encrypt the children
    if (!key) {
      alert(
        t('unlockToEncrypt') ||
          'Please unlock private folders first to encrypt this folder.'
      );
      return;
    }

    if (folder.children && folder.children.length > 0) {
      try {
        // Encrypt children
        folder.encryptedChildren = await encryptFolderContent(
          folder.children,
          key
        );
        // Clear the plain children - they are now encrypted
        folder.children = [];
      } catch (error) {
        console.error('Failed to encrypt folder:', error);
        alert(t('encryptionError') || 'Failed to encrypt folder.');
        return;
      }
    }
    folder.isPrivate = true;
  } else {
    // Making folder public - it should already be decrypted if unlocked
    // Just mark as not private
    folder.isPrivate = false;
    // The encryptedChildren can remain (as backup) or be cleared
    // For true zero-knowledge, we clear it when making public
    folder.encryptedChildren = undefined;
  }

  scheduleSave(saveLinks);
  scheduleRender();
}

export function getFeaturedItems(): LinkItem[] {
  const featured: LinkItem[] = [];

  function findFeatured(items: LinkItem[]): void {
    for (const item of items) {
      if (item.featured) {
        featured.push(item);
      }
      if (item.type === 'folder') {
        findFeatured(item.children);
      }
    }
  }

  findFeatured(store.links);
  return featured;
}

export async function reorderItems(
  draggedId: number,
  targetId: number,
  position: 'before' | 'after'
): Promise<void> {
  const draggedItem = getItemById(draggedId);
  const targetItem = getItemById(targetId);

  if (!draggedItem || !targetItem) return;

  // Find parent lists
  const draggedParentId = getParentId(draggedId);
  const targetParentId = getParentId(targetId);

  // Must be in the same list for simple reordering (for now)
  // If we want to support cross-folder reordering, we'd need to handle that like moveItemToFolder
  // But for the grid view, we usually reorder within the current view
  if (draggedParentId !== targetParentId) return;

  let sourceList: LinkItem[];
  if (draggedParentId === null) {
    sourceList = store.links;
  } else {
    const parentFolder = getFolderByIdFast(draggedParentId);
    if (!parentFolder) return;
    sourceList = parentFolder.children;
  }

  // Remove dragged item
  const draggedIndex = sourceList.findIndex((i) => i.id === draggedId);
  if (draggedIndex === -1) return;
  sourceList.splice(draggedIndex, 1);

  // Find target index (after removal, indices might have shifted if target was after dragged)
  let targetIndex = sourceList.findIndex((i) => i.id === targetId);
  if (targetIndex === -1) {
    // Should not happen if they are in the same list, but safety check
    // If target is gone, just push to end
    sourceList.push(draggedItem);
  } else {
    // Insert at new position
    if (position === 'after') {
      targetIndex++;
    }
    sourceList.splice(targetIndex, 0, draggedItem);
  }

  scheduleSave(saveLinks);
  scheduleRender();
}

export function openAllItems(folderId: number): void {
  const folder = getFolderById(folderId);
  if (!folder || folder.type !== 'folder') return;

  if (folder.children && folder.children.length > 0) {
    const urlsToOpen: string[] = [];
    folder.children.forEach((item) => {
      if (item.type === 'link') {
        urlsToOpen.push(item.url);
      }
    });

    // Reverse the array so links open in the same order as displayed
    // (browsers typically focus the last opened tab, so we open in reverse)
    urlsToOpen.reverse().forEach((url) => {
      window.open(url, '_blank');
    });
  }
}

export { getFolderById, getCurrentFolderContent };
