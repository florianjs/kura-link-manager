import { store, updateSettings } from '../state/store.ts';
import { saveSettings } from '../services/storage.ts';
import type { Clock } from '../types/index.ts';
import { setHTML } from '../utils/domUtils.ts';

export function initWorldClock(): void {
  const container = document.getElementById('world-clock-container');
  if (!container) return;

  renderClocks();

  // Update every minute
  setInterval(renderClocks, 60000);
}

function isTimezoneWidgetEnabled(): boolean {
  return store.settings.timezoneWidgetEnabled !== false;
}

function renderClocks(): void {
  const container = document.getElementById('world-clock-container');
  if (!container) return;

  // Check if timezone widget is enabled
  if (!isTimezoneWidgetEnabled()) {
    setHTML(container, '');
    container.style.display = 'none';
    return;
  }

  const clocks: Clock[] = store.settings.clocks || [];
  if (clocks.length === 0) {
    setHTML(container, '');
    return;
  }

  container.style.display = 'flex';

  setHTML(container, clocks
    .map((clock) => {
      const time = new Date().toLocaleTimeString('en-US', {
        timeZone: clock.timezone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

      return `
      <div class="clock-item" style="
        display: flex;
        flex-direction: column;
        align-items: center;
        background: rgba(0, 0, 0, 0.25);
        border: 1px solid rgba(255, 255, 255, 0.08);
        padding: 0.5rem 0.875rem;
        border-radius: 16px;
        min-width: 75px;
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
      ">
        <span style="font-size: 0.7rem; color: rgba(255, 255, 255, 0.6); text-transform: uppercase; letter-spacing: 0.05em;">${clock.label}</span>
        <span style="font-size: 1rem; font-weight: 500; color: rgba(255, 255, 255, 0.95); text-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);">${time}</span>
      </div>
    `;
    })
    .join(''));
}

export function addClock(timezone: string, label: string): void {
  const clocks: Clock[] = store.settings.clocks || [];
  clocks.push({ timezone, label });
  updateSettings({ clocks });
  saveSettings();
  renderClocks();
}

export function removeClock(index: number): void {
  const clocks: Clock[] = store.settings.clocks || [];
  clocks.splice(index, 1);
  updateSettings({ clocks });
  saveSettings();
  renderClocks();
}
