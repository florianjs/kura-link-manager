import { store } from '../../../state/store.ts';
import { t } from '../../../i18n/i18n.ts';
import type { LinkItem } from '../../../types/index.ts';
import { setHTML } from '../../../utils/domUtils.ts';

export function getAllFolders(
  items: LinkItem[],
  prefix: string = ''
): { id: number; name: string }[] {
  const folders: { id: number; name: string }[] = [];

  for (const item of items) {
    if (item.type === 'folder') {
      const displayName = prefix ? `${prefix} / ${item.title}` : item.title;
      folders.push({ id: item.id, name: displayName });
      // Recursively get nested folders
      folders.push(...getAllFolders(item.children || [], displayName));
    }
  }

  return folders;
}

export function renderQuickSaveSettings(): void {
  const select = document.getElementById(
    'quick-save-folder'
  ) as HTMLSelectElement | null;
  if (!select) return;

  const folders = getAllFolders(store.links);
  const currentFolderId = store.settings.quickSaveFolderId;

  // Build options HTML
  let optionsHtml = `<option value="">${
    t('rootDefault') || 'Root (default)'
  }</option>`;
  for (const folder of folders) {
    const selected = currentFolderId === folder.id ? 'selected' : '';
    optionsHtml += `<option value="${folder.id}" ${selected}>${folder.name}</option>`;
  }

  setHTML(select, optionsHtml);
}
