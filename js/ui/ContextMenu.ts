import {
  store,
  hideContextMenu,
  setContextMenu,
  scheduleRender,
  getParentId,
} from '../state/store.ts';
import {
  deleteItem,
  moveItemToFolder,
  moveItemToRoot,
  toggleFeatured,
  togglePrivate,
  openAllItems,
} from '../actions/linkActions.ts';
import { openModal } from './Modal.ts';
import { t } from '../i18n/i18n.ts';
import type { LinkItem, Folder } from '../types/index.ts';
import { setHTML } from '../utils/domUtils.ts';
import { classifyAndPlaceSingleLink } from '../services/aiSorter.ts';

const MENU_SVG = {
  edit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
  move: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><path d="M12 11v6"/><path d="M9 14l3-3 3 3"/></svg>',
  moveOut:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
  delete:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>',
  open: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
  openNewTab:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="3" x2="9" y2="21"/></svg>',
  copy: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  star: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  starFilled:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  lock: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  unlock:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>',
  magic:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4V2"/><path d="M15 16v-2"/><path d="M8 9h2"/><path d="M20 9h2"/><path d="M17.8 11.8 19 13"/><path d="M15 9h.01"/><path d="M17.8 6.2 19 5"/><path d="m3 21 9-9"/><path d="M12.2 6.2 11 5"/></svg>',
};

// Folder with depth for hierarchical submenu
interface FolderWithDepth {
  folder: Folder;
  depth: number;
}

// Get all folders with depth for hierarchical move submenu
function getAllFoldersWithDepth(
  items: LinkItem[] = store.links,
  excludeId?: number,
  depth: number = 0
): FolderWithDepth[] {
  const folders: FolderWithDepth[] = [];

  for (const item of items) {
    if (item.type === 'folder' && item.id !== excludeId) {
      folders.push({ folder: item, depth });
      folders.push(
        ...getAllFoldersWithDepth(item.children, excludeId, depth + 1)
      );
    }
  }

  return folders;
}

export function showContextMenu(e: MouseEvent, item: LinkItem): void {
  e.preventDefault();
  e.stopPropagation();

  setContextMenu({
    visible: true,
    x: e.clientX,
    y: e.clientY,
    item,
  });

  renderContextMenu();
}

function renderContextMenu(): void {
  // Remove existing menu
  const existingMenu = document.getElementById('context-menu');
  if (existingMenu) {
    existingMenu.remove();
  }

  if (!store.contextMenu.visible || !store.contextMenu.item) {
    return;
  }

  const { x, y, item } = store.contextMenu;
  const menu = document.createElement('div');
  menu.id = 'context-menu';
  menu.className = 'context-menu';

  const menuItems: {
    icon: string;
    label: string;
    action: () => void;
    danger?: boolean;
    magic?: boolean;
    submenu?: { label: string; action: () => void; depth?: number }[];
  }[] = [];

  if (item.type === 'link') {
    menuItems.push({
      icon: MENU_SVG.open,
      label: t('openLink'),
      action: () => {
        window.location.href = item.url;
        closeContextMenu();
      },
    });

    menuItems.push({
      icon: MENU_SVG.openNewTab,
      label: t('openInNewTab'),
      action: () => {
        window.open(item.url, '_blank');
        closeContextMenu();
      },
    });

    menuItems.push({
      icon: MENU_SVG.copy,
      label: t('copyUrl'),
      action: () => {
        navigator.clipboard.writeText(item.url);
        closeContextMenu();
      },
    });
  }

  menuItems.push({
    icon: MENU_SVG.edit,
    label: item.type === 'folder' ? t('editFolder') : t('editLink'),
    action: () => {
      openModal(item.type, item);
      closeContextMenu();
    },
  });

  // Auto-categorize (links only, AI must be enabled + key set)
  if (
    item.type === 'link' &&
    store.settings.aiClassificationEnabled &&
    store.settings.openRouterApiKey
  ) {
    menuItems.push({
      icon: MENU_SVG.magic,
      label: t('autoCategorize'),
      magic: true,
      action: async () => {
        // Find the menu item element to show inline progress
        const menuEl = document.getElementById('context-menu');
        const magicItem = menuEl?.querySelector('.context-menu-item.magic') as HTMLElement | null;
        const labelEl = magicItem?.querySelector('span');
        const originalLabel = labelEl?.textContent ?? '';
        if (magicItem) {
          magicItem.classList.add('loading');
          magicItem.style.pointerEvents = 'none';
        }
        if (labelEl) labelEl.textContent = t('autoCategorizing');

        try {
          await classifyAndPlaceSingleLink(item.id, item.title, item.url);
        } catch (err) {
          console.error('[Kura] auto-categorize error:', err);
          alert(t('autoCategorizeError'));
        } finally {
          if (labelEl) labelEl.textContent = originalLabel;
          closeContextMenu();
        }
      },
    });
  }

  // Open All option for folders
  if (item.type === 'folder') {
    menuItems.push({
      icon: MENU_SVG.openNewTab,
      label: 'Open All',
      action: () => {
        openAllItems(item.id);
        closeContextMenu();
      },
    });
  }

  // Toggle Featured option
  menuItems.push({
    icon: item.featured ? MENU_SVG.starFilled : MENU_SVG.star,
    label: item.featured ? t('removeFromFeatured') : t('addToFeatured'),
    action: () => {
      toggleFeatured(item.id);
      closeContextMenu();
    },
  });

  // Toggle Private option (folders only) - Premium feature
  if (item.type === 'folder') {
    const folder = item as Folder;
    menuItems.push({
      icon: folder.isPrivate ? MENU_SVG.unlock : MENU_SVG.lock,
      label: folder.isPrivate
        ? t('makePublic') || 'Make Public'
        : t('makePrivate') || 'Make Private',
      action: async () => {
        const { getLicenseStatus } = await import('../services/license.ts');
        if (!getLicenseStatus()) {
          const premiumModal = document.getElementById('premium-modal-overlay');
          if (premiumModal) premiumModal.classList.remove('hidden');
          closeContextMenu();
          return;
        }
        togglePrivate(item.id);
        closeContextMenu();
      },
    });
  }

  // Move to folder submenu
  const foldersWithDepth = getAllFoldersWithDepth(store.links, item.id);
  if (foldersWithDepth.length > 0) {
    menuItems.push({
      icon: MENU_SVG.move,
      label: t('moveToFolder'),
      action: () => {},
      submenu: foldersWithDepth.map(({ folder, depth }) => ({
        label: folder.title,
        depth,
        action: () => {
          moveItemToFolder(item.id, folder.id);
          closeContextMenu();
        },
      })),
    });
  }

  // Move to root option (if item is inside a folder)
  const parentId = getParentId(item.id);
  if (parentId !== null) {
    menuItems.push({
      icon: MENU_SVG.moveOut,
      label: t('moveToRoot'),
      action: () => {
        moveItemToRoot(item.id);
        closeContextMenu();
      },
    });
  }

  menuItems.push({
    icon: MENU_SVG.delete,
    label: t('delete'),
    action: () => {
      deleteItem(item.id);
      closeContextMenu();
    },
    danger: true,
  });

  // Build menu HTML
  menuItems.forEach((menuItem) => {
    const menuItemEl = document.createElement('div');
    menuItemEl.className = `context-menu-item${
      menuItem.danger ? ' danger' : ''
    }${menuItem.magic ? ' magic' : ''}`;

    if (menuItem.submenu) {
      menuItemEl.classList.add('has-submenu');
      setHTML(menuItemEl, `
        ${menuItem.icon}
        <span>${menuItem.label}</span>
        <svg class="submenu-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
      `);

      const submenu = document.createElement('div');
      submenu.className = 'context-submenu';

      menuItem.submenu.forEach((subItem) => {
        const subItemEl = document.createElement('div');
        subItemEl.className = 'context-menu-item';
        const indent = subItem.depth ? '─'.repeat(subItem.depth) + ' ' : '';
        const paddingLeft = subItem.depth ? subItem.depth * 12 : 0;
        setHTML(subItemEl, `<span style="padding-left: ${paddingLeft}px">${indent}${subItem.label}</span>`);
        subItemEl.addEventListener('click', (e) => {
          e.stopPropagation();
          subItem.action();
        });
        submenu.appendChild(subItemEl);
      });

      menuItemEl.appendChild(submenu);

      // Show submenu on hover with mouseenter/mouseleave for better UX
      menuItemEl.addEventListener('mouseenter', () => {
        submenu.style.display = 'block';
      });
      menuItemEl.addEventListener('mouseleave', () => {
        submenu.style.display = 'none';
      });
    } else {
      setHTML(menuItemEl, `
        ${menuItem.icon}
        <span>${menuItem.label}</span>
      `);
      menuItemEl.addEventListener('click', menuItem.action);
    }

    menu.appendChild(menuItemEl);
  });

  // Position menu
  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;

  document.body.appendChild(menu);

  // Adjust position if menu goes off screen
  const rect = menu.getBoundingClientRect();
  if (rect.right > window.innerWidth) {
    menu.style.left = `${window.innerWidth - rect.width - 10}px`;
  }
  if (rect.bottom > window.innerHeight) {
    menu.style.top = `${window.innerHeight - rect.height - 10}px`;
  }
}

export function closeContextMenu(): void {
  hideContextMenu();
  const menu = document.getElementById('context-menu');
  if (menu) {
    menu.remove();
  }
}

export function initContextMenu(): void {
  // Close menu on click outside
  document.addEventListener('click', (e) => {
    const menu = document.getElementById('context-menu');
    if (menu && !menu.contains(e.target as Node)) {
      closeContextMenu();
    }
  });

  // Close menu on scroll (but not when scrolling inside the context menu or submenu)
  document.addEventListener(
    'scroll',
    (e) => {
      const menu = document.getElementById('context-menu');
      if (menu && menu.contains(e.target as Node)) {
        // Don't close if scrolling inside the context menu or submenu
        return;
      }
      closeContextMenu();
    },
    true
  );

  // Close menu on escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeContextMenu();
    }
  });
}
