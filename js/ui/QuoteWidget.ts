import { store, updateSettings } from '../state/store.ts';
import { saveSettings } from '../services/storage.ts';
import { fetchDailyQuote } from '../services/quoteService.ts';
import { makeWidgetDraggable } from './WidgetDrag.ts';
import { setHTML } from '../utils/domUtils.ts';

// Quote icon SVG
const QUOTE_ICON = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V21"/>
  <path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v4"/>
</svg>`;

// Control icons
const MINIMIZE_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg>`;
const EXPAND_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>`;
const HIDE_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>`;

function getWidgetState() {
  return (
    store.settings.widgetStates?.quote ?? { visible: true, minimized: false }
  );
}

function setWidgetState(state: { visible: boolean; minimized: boolean }) {
  const widgetStates = store.settings.widgetStates ?? {};
  updateSettings({ widgetStates: { ...widgetStates, quote: state } });
  saveSettings();
}

export async function initQuoteWidget(): Promise<void> {
  const container = document.getElementById('quote-widget-floating');
  if (!container) return;

  // Check if quotes are enabled in settings
  if (!store.settings.showQuotes) {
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

  const quote = await fetchDailyQuote();
  renderQuoteWidget(container, quote, state.minimized);
}

function renderQuoteWidget(
  container: HTMLElement,
  quote: { content: string; author: string },
  minimized: boolean
) {
  container.className = `widget-floating quote-widget-floating${
    minimized ? ' widget-minimized' : ''
  }`;

  if (minimized) {
    setHTML(container, `
      <div class="widget-header">
        <div class="widget-icon">${QUOTE_ICON}</div>
        <div class="widget-controls">
          <button class="widget-btn widget-expand" title="Expand">${EXPAND_ICON}</button>
          <button class="widget-btn widget-hide" title="Hide">${HIDE_ICON}</button>
        </div>
      </div>
    `);
  } else {
    setHTML(container, `
      <div class="widget-header">
        <div class="widget-icon">${QUOTE_ICON}</div>
        <div class="widget-controls">
          <button class="widget-btn widget-minimize" title="Minimize">${MINIMIZE_ICON}</button>
          <button class="widget-btn widget-hide" title="Hide">${HIDE_ICON}</button>
        </div>
      </div>
      <div class="widget-content">
        <p class="quote-text">"${quote.content}"</p>
        <span class="quote-author">— ${quote.author}</span>
      </div>
    `);
  }

  container.style.display = 'flex';
  setupQuoteEventListeners(container, quote);
  makeWidgetDraggable(container, 'quote-widget-floating');
}

function setupQuoteEventListeners(
  container: HTMLElement,
  quote: { content: string; author: string }
) {
  const minimizeBtn = container.querySelector('.widget-minimize');
  const expandBtn = container.querySelector('.widget-expand');
  const hideBtn = container.querySelector('.widget-hide');

  if (minimizeBtn) {
    minimizeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: true, minimized: true });
      renderQuoteWidget(container, quote, true);
    });
  }

  if (expandBtn) {
    expandBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: true, minimized: false });
      renderQuoteWidget(container, quote, false);
    });
  }

  if (hideBtn) {
    hideBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: false, minimized: false });
      container.style.display = 'none';
    });
  }
}
