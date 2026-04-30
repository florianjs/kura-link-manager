import { updateSettings } from '../../../state/store.ts';
import { saveSettings } from '../../../services/storage.ts';
import { PRESETS } from '../../../config/constants.ts';
import { setHTML } from '../../../utils/domUtils.ts';

// Import applySettings dynamically
let applySettings: () => void;

export function renderPresets(): void {
  const presetOptionsContainer = document.getElementById('preset-options');
  if (!presetOptionsContainer) return;

  setHTML(presetOptionsContainer, '');
  PRESETS.forEach((preset) => {
    const div = document.createElement('div');
    div.className = `preset-option ${preset}`;
    div.dataset.value = preset;
    div.onclick = () => {
      updateSettings({ bgValue: preset });
      saveSettings();
      if (!applySettings) {
        import('../../Settings.ts').then(({ applySettings: as }) => {
          applySettings = as;
          applySettings();
        });
      } else {
        applySettings();
      }
    };
    presetOptionsContainer.appendChild(div);
  });
}
