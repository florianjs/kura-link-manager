import { store, updateSettings } from '../../../state/store.ts';
import { saveSettings } from '../../../services/storage.ts';
import { applySettings } from '../../Settings.ts';
import { t } from '../../../i18n/i18n.ts';
import { setHTML } from '../../../utils/domUtils.ts';

export function renderLockedSetting(
  label: string,
  description: string
): HTMLElement {
  // Check if premium
  const isPremium = store.settings.isPremium;

  const div = document.createElement('div');
  div.className = `setting-item ${isPremium ? '' : 'locked'}`;

  // Render specific controls based on label (hacky but works for now)
  let controlHtml = '';
  if (label === 'Custom Fonts') {
    controlHtml = `
      <select class="input-select font-family-select" ${
        isPremium ? '' : 'disabled'
      }>
        <option value="Inter" ${
          store.settings.fontFamily === 'Inter' ? 'selected' : ''
        }>Inter</option>
        <option value="Roboto" ${
          store.settings.fontFamily === 'Roboto' ? 'selected' : ''
        }>Roboto</option>
        <option value="Lora" ${
          store.settings.fontFamily === 'Lora' ? 'selected' : ''
        }>Lora</option>
        <option value="Open Sans" ${
          store.settings.fontFamily === 'Open Sans' ? 'selected' : ''
        }>Open Sans</option>
      </select>
    `;
  } else if (label === 'Accent Color') {
    controlHtml = `
      <div style="display: flex; gap: 0.5rem; margin-top: 0.5rem;">
        <input type="color" 
          class="accent-color-input"
          value="${store.settings.accentColor || '#ffd700'}"
          ${isPremium ? '' : 'disabled'}
          style="height: 32px; width: 60px; padding: 0; border: none; border-radius: 4px; cursor: pointer;"
        />
        <button class="btn-secondary btn-sm reset-accent-color-btn">${
          t('reset') || 'Reset'
        }</button>
      </div>
    `;
  } else if (label === 'Video Backgrounds') {
    controlHtml = `
      <input type="text" 
        class="input-text video-bg-url-input" 
        placeholder="${
          t('videoUrlPlaceholder') || 'https://example.com/video.mp4'
        }" 
        value="${store.settings.videoBgUrl || ''}"
        ${isPremium ? '' : 'disabled'}
        style="width: 100%; margin-top: 0.5rem;"
      />
    `;
  }

  setHTML(div, `
    <div style="flex: 1">
      <label>
        ${
          !isPremium
            ? `
        <svg class="lock-icon" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 17a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm6-9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2h1V6a5 5 0 0 1 10 0v2h1zm-6-5a3 3 0 0 0-3 3v2h6V6a3 3 0 0 0-3-3z"/>
        </svg>`
            : ''
        }
        ${label}
      </label>
      <p style="font-size: 0.8rem; color: var(--text-secondary); margin: 0.2rem 0 0 ${
        !isPremium ? '1.4rem' : '0'
      }">${description}</p>
      ${isPremium ? controlHtml : ''}
    </div>
    ${
      !isPremium
        ? '<span class="badge badge-premium" style="font-size: 0.7rem">PRO</span>'
        : ''
    }
  `);

  // Attach event listeners after setting innerHTML
  if (isPremium) {
    if (label === 'Custom Fonts') {
      const select = div.querySelector(
        '.font-family-select'
      ) as HTMLSelectElement;
      if (select) {
        select.addEventListener('change', () => {
          updateSettings({ fontFamily: select.value });
          saveSettings();
          applySettings();
        });
      }
    } else if (label === 'Accent Color') {
      const colorInput = div.querySelector(
        '.accent-color-input'
      ) as HTMLInputElement;
      const resetBtn = div.querySelector(
        '.reset-accent-color-btn'
      ) as HTMLButtonElement;
      if (colorInput) {
        colorInput.addEventListener('change', () => {
          updateSettings({ accentColor: colorInput.value });
          saveSettings();
          applySettings();
        });
      }
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          updateSettings({ accentColor: '#ffd700' });
          saveSettings();
          applySettings();
        });
      }
    } else if (label === 'Video Backgrounds') {
      const input = div.querySelector(
        '.video-bg-url-input'
      ) as HTMLInputElement;
      if (input) {
        input.addEventListener('change', () => {
          updateSettings({ videoBgUrl: input.value });
          saveSettings();
          applySettings();
        });
      }
    }
  }

  return div;
}
