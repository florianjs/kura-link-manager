import { store } from '../../../state/store.ts';
import { removeClock } from '../../../components/WorldClock';
import { setHTML } from '../../../utils/domUtils.ts';

// Import applySettings dynamically to avoid circular dependency
let applySettings: () => void;

export function renderClockSettings(): void {
  const clockList = document.getElementById('clock-list');
  if (!clockList) return;

  const clocks = store.settings.clocks || [];
  setHTML(clockList, clocks
    .map(
      (clock, index) => `
    <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.05); padding: 0.5rem; border-radius: 4px;">
      <span>${clock.label} (${clock.timezone})</span>
      <button class="delete-clock-btn" data-index="${index}" style="background: none; border: none; color: #ef4444; cursor: pointer;">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6L18 18"/></svg>
      </button>
    </div>
  `
    )
    .join(''));

  // Add event listeners to delete buttons
  document.querySelectorAll('.delete-clock-btn').forEach((btn) => {
    const button = btn as HTMLButtonElement;
    button.onclick = () => {
      const index = parseInt(button.dataset.index || '0');
      removeClock(index);
      if (!applySettings) {
        import('../../Settings.ts').then(({ applySettings: as }) => {
          applySettings = as;
          applySettings();
        });
      } else {
        applySettings();
      }
    };
  });
}
