import { store, addToIndex, scheduleRender } from '../state/store.ts';
import { saveLinks } from '../services/storage.ts';
import { t } from '../i18n/i18n.ts';
import type { LinkItem, Folder, Link } from '../types/index.ts';

function processNodeRecursive(
  node: chrome.bookmarks.BookmarkTreeNode,
  parentId: number
): LinkItem | null {
  // Use a unique ID generator that won't collide during tight loop
  // We use Date.now() + a random offset, but since we are in a loop
  // we might want to ensure they are strictly increasing or unique.
  // Using a random buffer reduces collision chance to near zero for this batch.
  const newId = Date.now() + Math.floor(Math.random() * 1000000000);

  if (node.url) {
    // It's a link
    let finalUrl = node.url;
    if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
      finalUrl = 'https://' + finalUrl;
    }

    const link: Link = {
      id: newId,
      title: node.title,
      url: finalUrl,
      type: 'link',
      date: Date.now(),
      // parentId can be set if needed for object completeness,
      // though map index is the source of truth for lookups.
    };
    return link;
  } else if (node.children) {
    // It's a folder
    const folder: Folder = {
      id: newId,
      title: node.title,
      type: 'folder',
      children: [],
      showOnHomepage: false,
      color: '#3b82f6',
      date: Date.now(),
      parentId: parentId,
    };

    for (const child of node.children) {
      const processedChild = processNodeRecursive(child, newId);
      if (processedChild) {
        folder.children!.push(processedChild);
      }
    }
    return folder;
  }
  return null;
}

export async function importBookmarks(): Promise<void> {
  if (!chrome.bookmarks) {
    throw new Error(
      t('bookmarksPermissionMissing') || 'Bookmarks permission missing'
    );
  }

  const tree = await chrome.bookmarks.getTree();
  const date = new Date().toLocaleDateString();
  const rootFolderName = `Imported Bookmarks ${date}`;
  const rootFolderId = Date.now();

  // Create root folder for import
  const rootFolder: Folder = {
    id: rootFolderId,
    title: rootFolderName,
    type: 'folder',
    children: [],
    showOnHomepage: false,
    color: '#3b82f6',
    date: Date.now(),
    parentId: null,
  };

  // Process the tree
  // Root node is "0", its children are "Bookmarks Bar", "Other Bookmarks" etc.
  for (const node of tree) {
    if (node.children) {
      for (const child of node.children) {
        const processed = processNodeRecursive(child, rootFolderId);
        if (processed) {
          rootFolder.children!.push(processed);
        }
      }
    }
  }

  // 1. Add to store (in memory)
  store.links.push(rootFolder);

  // 2. Rebuild index to ensure perfect sync
  // Using rebuildIndex() is safer than addToIndex() for large imports
  // as it ensures the index exactly matches the store.links structure.
  // This prevents issues where delete operations might fail due to index/store mismatch.
  const { rebuildIndex } = await import('../state/store.ts');
  rebuildIndex();

  // 3. Persist to storage (awaiting ensures it writes before we reload/return)
  await saveLinks();

  // 4. Update UI
  scheduleRender();
}
