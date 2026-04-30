import { store, setActiveWorkspace, addWorkspace } from '../state/store.ts';
import { saveWorkspaces } from '../services/storage.ts';
import { setLinks } from '../state/store.ts';
import { setHTML } from '../utils/domUtils.ts';

export function initWorkspaces(): void {
  const switcher = document.getElementById('workspace-switcher');
  const currentBtn = document.getElementById('current-workspace-btn');
  const dropdown = document.getElementById('workspace-dropdown');
  const addBtn = document.getElementById('add-workspace-btn');

  if (switcher && currentBtn && dropdown) {
    // Toggle Dropdown
    currentBtn.onclick = (e) => {
      e.stopPropagation();
      dropdown.classList.toggle('visible');
    };

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
      if (!switcher.contains(e.target as Node)) {
        dropdown.classList.remove('visible');
      }
    });

    // Render initial state
    renderWorkspaceSwitcher();

    // Listen for store updates (if we had a subscription system, but we'll manually re-render for now)
    // For now, we rely on actions calling render or reloading
  }

  if (addBtn) {
    addBtn.onclick = async () => {
      const name = prompt('Enter workspace name:');
      if (name) {
        addWorkspace(name, 'briefcase'); // Default icon
        saveWorkspaces();
        renderWorkspaceSwitcher();
        // Force reload to ensure everything syncs up cleanly for now
        window.location.reload();
      }
    };
  }
}

function renderWorkspaceSwitcher(): void {
  const currentNameEl = document.getElementById('current-workspace-name');
  const listContainer = document.getElementById('workspace-list');

  if (!currentNameEl || !listContainer) return;

  const activeWorkspace = store.workspaces.find(
    (w) => w.id === store.activeWorkspaceId
  );
  if (activeWorkspace) {
    currentNameEl.textContent = activeWorkspace.name;
  }

  setHTML(listContainer, store.workspaces
    .map(
      (w) => `
    <button class="dropdown-item ${
      w.id === store.activeWorkspaceId ? 'active' : ''
    }" data-id="${w.id}">
      <span>${w.id === 'default' ? '🏠' : '💼'}</span>
      ${w.name}
    </button>
  `
    )
    .join(''));

  // Add listeners to items
  listContainer.querySelectorAll('.dropdown-item').forEach((item) => {
    (item as HTMLElement).onclick = () => {
      const id = (item as HTMLElement).dataset.id!;
      if (id !== store.activeWorkspaceId) {
        setActiveWorkspace(id);
        saveWorkspaces();
        renderWorkspaceSwitcher();
        // Reload to refresh links view
        window.location.reload();
      }
    };
  });
}
