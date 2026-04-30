import { store, updateSettings } from '../state/store.ts';
import { saveSettings } from '../services/storage.ts';
import { makeWidgetDraggable } from './WidgetDrag.ts';
import type { Clock } from '../types/index.ts';
import { setHTML } from '../utils/domUtils.ts';

// Control icons
const MINIMIZE_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg>`;
const EXPAND_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>`;
const HIDE_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>`;

// Clock icon
const CLOCK_ICON = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="12" cy="12" r="10"/>
  <polyline points="12 6 12 12 16 14"/>
</svg>`;

// Delete icon for removing clocks
const DELETE_ICON = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>`;

function getWidgetState() {
  return (
    store.settings.widgetStates?.timezone ?? { visible: true, minimized: false }
  );
}

function setWidgetState(state: { visible: boolean; minimized: boolean }) {
  const widgetStates = store.settings.widgetStates ?? {};
  updateSettings({ widgetStates: { ...widgetStates, timezone: state } });
  saveSettings();
}

export function initTimezoneWidget(): void {
  const container = document.getElementById('timezone-widget-floating');
  if (!container) return;

  // Check if timezone widget is enabled
  if (!store.settings.timezoneWidgetEnabled) {
    setHTML(container, '');
    container.style.display = 'none';
    return;
  }

  // Check if widgets are in header mode (handled by HeaderWidgets.ts)
  if (store.settings.widgetLocation === 'header') {
    setHTML(container, '');
    container.style.display = 'none';
    return;
  }

  const state = getWidgetState();
  if (!state.visible) {
    setHTML(container, '');
    container.style.display = 'none';
    return;
  }

  renderTimezoneWidget(container, state.minimized);

  // Update every minute
  if ((window as any).timezoneWidgetInterval) {
    clearInterval((window as any).timezoneWidgetInterval);
  }
  (window as any).timezoneWidgetInterval = setInterval(() => {
    const currentState = getWidgetState();
    if (currentState.visible && store.settings.timezoneWidgetEnabled) {
      renderTimezoneWidget(container, currentState.minimized);
    }
  }, 60000);
}

function getClockTime(timezone: string): string {
  try {
    return new Date().toLocaleTimeString('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return '--:--';
  }
}

function getTimezoneOffset(timezone: string): string {
  try {
    const now = new Date();
    const localOffset = now.getTimezoneOffset();
    const targetDate = new Date(
      now.toLocaleString('en-US', { timeZone: timezone })
    );
    const targetOffset =
      (now.getTime() - targetDate.getTime()) / 60000 + localOffset;
    const hours = Math.floor(Math.abs(targetOffset) / 60);
    const sign = targetOffset <= 0 ? '+' : '-';
    return `UTC${sign}${hours}`;
  } catch {
    return '';
  }
}

function renderTimezoneWidget(container: HTMLElement, minimized: boolean) {
  const clocks: Clock[] = store.settings.clocks || [];

  container.className = `widget-floating timezone-widget-floating${
    minimized ? ' widget-minimized' : ''
  }`;

  if (minimized) {
    const clockCount = clocks.length;
    setHTML(container, `
      <div class="widget-header">
        <div class="widget-icon">${CLOCK_ICON}</div>
        <span class="timezone-count-mini">${clockCount} timezone${
      clockCount !== 1 ? 's' : ''
    }</span>
        <div class="widget-controls">
          <button class="widget-btn widget-expand" title="Expand">${EXPAND_ICON}</button>
          <button class="widget-btn widget-hide" title="Hide">${HIDE_ICON}</button>
        </div>
      </div>
    `);
  } else {
    const clocksHtml =
      clocks.length > 0
        ? clocks
            .map(
              (clock, index) => `
        <div class="timezone-clock-item" data-index="${index}">
          <div class="timezone-clock-info">
            <span class="timezone-clock-label">${clock.label}</span>
            <span class="timezone-clock-offset">${getTimezoneOffset(
              clock.timezone
            )}</span>
          </div>
          <div class="timezone-clock-time">${getClockTime(clock.timezone)}</div>
          <button class="timezone-clock-delete" data-index="${index}" title="Remove">${DELETE_ICON}</button>
        </div>
      `
            )
            .join('')
        : '<p class="timezone-empty">No timezones added. Add one in Settings → Widgets → World Clocks.</p>';

    setHTML(container, `
      <div class="widget-header">
        <div class="widget-icon">${CLOCK_ICON}</div>
        <span class="widget-title">World Clocks</span>
        <div class="widget-controls">
          <button class="widget-btn widget-minimize" title="Minimize">${MINIMIZE_ICON}</button>
          <button class="widget-btn widget-hide" title="Hide">${HIDE_ICON}</button>
        </div>
      </div>
      <div class="widget-content timezone-clocks-list">
        ${clocksHtml}
      </div>
    `);
  }

  container.style.display = 'flex';
  setupTimezoneEventListeners(container);
  makeWidgetDraggable(container, 'timezone-widget-floating');
}

function setupTimezoneEventListeners(container: HTMLElement) {
  const minimizeBtn = container.querySelector('.widget-minimize');
  const expandBtn = container.querySelector('.widget-expand');
  const hideBtn = container.querySelector('.widget-hide');
  const deleteButtons = container.querySelectorAll('.timezone-clock-delete');

  if (minimizeBtn) {
    minimizeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: true, minimized: true });
      renderTimezoneWidget(container, true);
    });
  }

  if (expandBtn) {
    expandBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: true, minimized: false });
      renderTimezoneWidget(container, false);
    });
  }

  if (hideBtn) {
    hideBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: false, minimized: false });
      container.style.display = 'none';
    });
  }

  deleteButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const index = parseInt((btn as HTMLElement).dataset.index || '0');
      removeClock(index);
      renderTimezoneWidget(container, false);
    });
  });
}

function removeClock(index: number): void {
  const clocks: Clock[] = [...(store.settings.clocks || [])];
  clocks.splice(index, 1);
  updateSettings({ clocks });
  saveSettings();
}
