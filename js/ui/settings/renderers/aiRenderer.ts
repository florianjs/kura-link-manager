import { store, updateSettings } from '../../../state/store.ts';
import { saveSettings } from '../../../services/storage.ts';
import { autoSortAllLinks } from '../../../services/aiSorter.ts';

export const DEFAULT_AI_MODEL = 'openrouter/free';

export function renderAiSettings(): void {
  const { settings } = store;

  const toggle = document.getElementById(
    'ai-classification-toggle',
  ) as HTMLInputElement | null;
  if (toggle) toggle.checked = settings.aiClassificationEnabled ?? false;

  const keyInput = document.getElementById(
    'openrouter-api-key',
  ) as HTMLInputElement | null;
  if (keyInput) keyInput.value = settings.openRouterApiKey ?? '';

  const modelInput = document.getElementById(
    'ai-model-input',
  ) as HTMLInputElement | null;
  if (modelInput) modelInput.value = settings.aiModel ?? DEFAULT_AI_MODEL;

  _syncAiSectionVisibility(settings.aiClassificationEnabled ?? false);
}

export function renderLatestAddedSettings(): void {
  const { settings } = store;

  const toggle = document.getElementById(
    'show-latest-added',
  ) as HTMLInputElement | null;
  if (toggle) toggle.checked = settings.showLatestAdded ?? false;

  const countInput = document.getElementById(
    'latest-added-count',
  ) as HTMLInputElement | null;
  if (countInput) countInput.value = String(settings.latestAddedCount ?? 5);

  _syncLatestAddedCountRow(settings.showLatestAdded ?? false);
}

export function initAiSettings(): void {
  const toggle = document.getElementById(
    'ai-classification-toggle',
  ) as HTMLInputElement | null;
  if (toggle) {
    toggle.onchange = () => {
      updateSettings({ aiClassificationEnabled: toggle.checked });
      saveSettings();
      _syncAiSectionVisibility(toggle.checked);
    };
  }

  const saveKeyBtn = document.getElementById('save-openrouter-key-btn');
  if (saveKeyBtn) {
    saveKeyBtn.onclick = () => {
      const keyInput = document.getElementById(
        'openrouter-api-key',
      ) as HTMLInputElement | null;
      const key = keyInput?.value.trim() ?? '';
      updateSettings({ openRouterApiKey: key || null });
      saveSettings();
      _showKeyStatus(key ? 'Key saved.' : 'Key cleared.');
    };
  }

  const toggleKeyVisibility = document.getElementById(
    'toggle-openrouter-key-visibility',
  );
  if (toggleKeyVisibility) {
    toggleKeyVisibility.onclick = () => {
      const keyInput = document.getElementById(
        'openrouter-api-key',
      ) as HTMLInputElement | null;
      if (!keyInput) return;
      keyInput.type = keyInput.type === 'password' ? 'text' : 'password';
      toggleKeyVisibility.textContent =
        keyInput.type === 'password' ? '👁' : '🙈';
    };
  }

  const modelInput = document.getElementById(
    'ai-model-input',
  ) as HTMLInputElement | null;
  if (modelInput) {
    modelInput.onchange = () => {
      const val = modelInput.value.trim() || DEFAULT_AI_MODEL;
      modelInput.value = val;
      updateSettings({ aiModel: val });
      saveSettings();
    };
  }

  // Auto-sort all links
  const sortBtn = document.getElementById(
    'ai-sort-all-btn',
  ) as HTMLButtonElement | null;
  if (sortBtn) {
    sortBtn.onclick = async () => {
      sortBtn.disabled = true;
      const progressEl = document.getElementById('ai-sort-progress');
      const progressBar = document.getElementById(
        'ai-sort-progress-bar',
      ) as HTMLElement | null;
      const progressMsg = document.getElementById('ai-sort-progress-msg');
      if (progressEl) progressEl.style.display = 'block';

      await autoSortAllLinks((p) => {
        if (progressMsg) progressMsg.textContent = p.message;
        if (progressBar) {
          const pct = p.total > 0 ? Math.round((p.done / p.total) * 100) : 0;
          progressBar.style.width = `${pct}%`;
          progressBar.className = `ai-sort-progress-bar${p.status === 'error' ? ' ai-sort-progress-bar--error' : p.status === 'done' ? ' ai-sort-progress-bar--done' : ''}`;
        }
        if (p.status === 'done' || p.status === 'error') {
          sortBtn.disabled = false;
          // Re-render after sort
          if (p.status === 'done') {
            document.dispatchEvent(new CustomEvent('render-required'));
          }
        }
      });
    };
  }
}

export function initLatestAddedSettings(): void {
  const toggle = document.getElementById(
    'show-latest-added',
  ) as HTMLInputElement | null;
  if (toggle) {
    toggle.onchange = () => {
      updateSettings({ showLatestAdded: toggle.checked });
      saveSettings();
      _syncLatestAddedCountRow(toggle.checked);
      document.dispatchEvent(new CustomEvent('render-required'));
    };
  }

  const countInput = document.getElementById(
    'latest-added-count',
  ) as HTMLInputElement | null;
  if (countInput) {
    countInput.onchange = () => {
      const val = Math.max(
        1,
        Math.min(20, parseInt(countInput.value, 10) || 5),
      );
      countInput.value = String(val);
      updateSettings({ latestAddedCount: val });
      saveSettings();
      document.dispatchEvent(new CustomEvent('render-required'));
    };
  }
}

function _syncAiSectionVisibility(enabled: boolean): void {
  const content = document.getElementById('ai-settings-content');
  if (content) content.style.display = enabled ? 'block' : 'none';
}

function _syncLatestAddedCountRow(visible: boolean): void {
  const row = document.getElementById('latest-added-count-row');
  if (row) row.style.display = visible ? 'flex' : 'none';
}

function _showKeyStatus(message: string): void {
  const status = document.getElementById('openrouter-key-status');
  if (!status) return;
  status.textContent = message;
  status.style.opacity = '1';
  setTimeout(() => {
    status.style.opacity = '0';
  }, 2500);
}
