import { fetchIpData } from '../services/ipService.ts';
import { runSpeedtest } from '../services/speedtestService.ts';
import { store, updateSettings } from '../state/store.ts';
import { saveSettings } from '../services/storage.ts';
import { makeWidgetDraggable, applyWidgetPosition } from './WidgetDrag.ts';
import { setHTML } from '../utils/domUtils.ts';

// Control icons
const MINIMIZE_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg>`;
const EXPAND_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>`;
const HIDE_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>`;

// Network icon
const NETWORK_ICON = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="12" cy="12" r="10"/>
  <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/>
  <path d="M2 12h20"/>
</svg>`;

function getWidgetState() {
  return store.settings.widgetStates?.ip ?? { visible: true, minimized: false };
}

function setWidgetState(state: { visible: boolean; minimized: boolean }) {
  const widgetStates = store.settings.widgetStates ?? {};
  updateSettings({ widgetStates: { ...widgetStates, ip: state } });
  saveSettings();
}

export async function initIpWidget(): Promise<void> {
  const container = document.getElementById('ip-widget');
  if (!container) return;

  if (!store.settings.ipWidgetEnabled) {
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

  const data = await fetchIpData();
  if (data) {
    renderIpWidget(container, data, state.minimized);
    makeWidgetDraggable(container, 'ip-widget');
  }
}

interface IpData {
  ip: string;
  isp: string;
  city?: string;
  country?: string;
  countryCode?: string;
}

function renderIpWidget(
  container: HTMLElement,
  data: IpData,
  minimized: boolean
) {
  container.className = `widget-floating ip-widget-floating${
    minimized ? ' widget-minimized' : ''
  }`;

  const flagClass = data.countryCode ? `fi fi-${data.countryCode}` : '';
  const locationText = [data.city, data.country].filter(Boolean).join(', ');

  if (minimized) {
    setHTML(container, `
      <div class="widget-header">
        <div class="widget-icon">
          <span class="${flagClass}" style="border-radius: 4px; font-size: 1.5em;"></span>
        </div>
        <span class="ip-location-mini">${locationText}</span>
        <div class="widget-controls">
          <button class="widget-btn widget-expand" title="Expand">${EXPAND_ICON}</button>
          <button class="widget-btn widget-hide" title="Hide">${HIDE_ICON}</button>
        </div>
      </div>
    `);
  } else {
    setHTML(container, `
      <div class="widget-header">
        <div class="widget-icon">${NETWORK_ICON}</div>
        <div class="widget-controls">
          <button class="widget-btn widget-minimize" title="Minimize">${MINIMIZE_ICON}</button>
          <button class="widget-btn widget-hide" title="Hide">${HIDE_ICON}</button>
        </div>
      </div>
      <div class="widget-content">
        <div class="ip-main-row">
          <span class="${flagClass}" style="border-radius: 4px; font-size: 1.2em;"></span>
          <span class="ip-location">${locationText}</span>
        </div>
        <span class="ip-isp">${data.isp}</span>
        <span class="ip-address">${data.ip}</span>
        <div class="ip-speedtest">
          <button id="btn-speedtest" class="btn-speedtest">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4"/><path d="m19 5.07-2.83 2.83"/><path d="M22 12h-4"/><path d="m16.17 16.17 2.83 2.83"/><path d="M12 22v-4"/><path d="m5.07 19 2.83-2.83"/><path d="M2 12h4"/><path d="m7.83 7.83-2.83-2.83"/><circle cx="12" cy="12" r="2"/></svg>
            <span>Run Speedtest</span>
          </button>
          <span id="speedtest-result" class="speedtest-result"></span>
        </div>
      </div>
    `);
  }

  container.style.display = 'flex';
  setupIpEventListeners(container, data);
}

function setupIpEventListeners(container: HTMLElement, data: IpData) {
  const minimizeBtn = container.querySelector('.widget-minimize');
  const expandBtn = container.querySelector('.widget-expand');
  const hideBtn = container.querySelector('.widget-hide');
  const speedtestBtn = document.getElementById('btn-speedtest');

  if (minimizeBtn) {
    minimizeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: true, minimized: true });
      renderIpWidget(container, data, true);
    });
  }

  if (expandBtn) {
    expandBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: true, minimized: false });
      renderIpWidget(container, data, false);
    });
  }

  if (hideBtn) {
    hideBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: false, minimized: false });
      container.style.display = 'none';
    });
  }

  if (speedtestBtn) {
    speedtestBtn.onclick = async () => {
      speedtestBtn.setAttribute('disabled', 'true');
      const originalText = speedtestBtn.innerHTML;
      setHTML(speedtestBtn, `<span class="spinner"></span> Testing...`);

      const speed = await runSpeedtest();

      const resultEl = document.getElementById('speedtest-result');
      if (resultEl) {
        resultEl.textContent = `${speed} Mbps`;
      }

      speedtestBtn.removeAttribute('disabled');
      setHTML(speedtestBtn, originalText);
    };
  }
}
