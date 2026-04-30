/**
 * Header Widgets
 * Compact widget rendering for header mode
 */

import { store } from '../state/store.ts';
import { fetchWeather } from '../services/weatherService.ts';
import { fetchDailyQuote } from '../services/quoteService.ts';
import { fetchIpData } from '../services/ipService.ts';
import { makeWidgetDraggable, getWidgetOrder } from './WidgetDrag.ts';
import { setHTML } from '../utils/domUtils.ts';

// Icons for header widgets
const ICONS = {
  weather: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
  quote: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V21"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v4"/></svg>`,
  ip: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  timezone: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12,6 12,12 16,14"/></svg>`,
};

// Weather icon based on code
function getWeatherIcon(code: number): string {
  if (code === 0)
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
  if (code >= 1 && code <= 3)
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`;
  if (code >= 51 && code <= 67)
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 14v6M8 14v6M12 16v6"/></svg>`;
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`;
}

/**
 * Render inline weather next to date (for header mode)
 */
async function renderInlineWeather(): Promise<void> {
  // Check if weather is enabled and in header mode
  if (!store.settings.weatherEnabled) return;
  if (store.settings.widgetLocation !== 'header') return;

  // Check if widget is explicitly hidden
  const widgetState = store.settings.widgetStates?.weather;
  if (widgetState?.visible === false) return;

  const dateRow = document.querySelector('.date-weather-row');
  if (!dateRow) return;

  // Remove existing inline weather if present
  const existing = document.getElementById('inline-weather');
  if (existing) existing.remove();

  const location = store.settings.weatherLocation;
  const unit = store.settings.weatherUnit || 'celsius';

  // Create inline weather element
  const inlineWeather = document.createElement('span');
  inlineWeather.className = 'inline-weather';
  inlineWeather.id = 'inline-weather';

  // If no location configured, show setup prompt
  if (!location) {
    setHTML(inlineWeather, `
      <span class="inline-weather-separator">·</span>
      <span class="inline-weather-icon">${ICONS.weather}</span>
      <span class="inline-weather-temp">--°</span>
    `);
    inlineWeather.title = 'Configure weather location in settings';
    dateRow.appendChild(inlineWeather);
    return;
  }

  // Show loading state
  setHTML(inlineWeather, `
    <span class="inline-weather-separator">·</span>
    <span class="inline-weather-icon">${ICONS.weather}</span>
    <span class="inline-weather-temp">...</span>
  `);
  dateRow.appendChild(inlineWeather);

  try {
    const weather = await fetchWeather(location.lat, location.lon, unit);
    if (!weather) {
      inlineWeather.querySelector('.inline-weather-temp')!.textContent = '--°';
      return;
    }

    const tempDisplay = `${weather.temp}°`;

    setHTML(inlineWeather, `
      <span class="inline-weather-separator">·</span>
      <span class="inline-weather-icon">${getWeatherIcon(weather.code)}</span>
      <span class="inline-weather-temp">${tempDisplay}</span>
      <span class="inline-weather-location">${location.name}</span>
    `);
    inlineWeather.title = `${weather.temp}°${
      unit === 'celsius' ? 'C' : 'F'
    } in ${location.name}`;
  } catch (error) {
    console.error('Error rendering inline weather:', error);
    inlineWeather.querySelector('.inline-weather-temp')!.textContent = '--°';
  }
}

/**
 * Render quote widget for header
 */
async function renderHeaderQuote(container: HTMLElement): Promise<void> {
  if (!store.settings.showQuotes) return;

  // Check if widget is explicitly hidden
  const widgetState = store.settings.widgetStates?.quote;
  if (widgetState?.visible === false) return;

  const widget = document.createElement('div');
  widget.className = 'header-widget header-widget-quote';
  widget.id = 'header-quote-widget';

  try {
    const quote = await fetchDailyQuote();

    // Truncate long quotes for header display
    const truncatedContent =
      quote.content.length > 140
        ? quote.content.substring(0, 137) + '...'
        : quote.content;

    setHTML(widget, `
      
      <div class="header-widget-content">
      <div class="header-widget-icon">${ICONS.quote}</div>
        <span class="quote-text">“${truncatedContent}”</span>
        <span class="quote-author">— ${quote.author}</span>
      </div>
    `);
    widget.title = `"${quote.content}" — ${quote.author}`;
    container.appendChild(widget);
  } catch (error) {
    console.error('Error rendering header quote:', error);
  }
}

/**
 * Render IP widget for header
 */
/**
 * Render IP widget for header
 */
async function renderHeaderIp(container: HTMLElement): Promise<void> {
  if (!store.settings.ipWidgetEnabled) return;

  // Check if widget is explicitly hidden
  const widgetState = store.settings.widgetStates?.ip;
  if (widgetState?.visible === false) return;

  const widget = document.createElement('div');
  widget.className = 'header-widget header-widget-ip';
  widget.id = 'header-ip-widget';

  // Show loading state
  setHTML(widget, `
    <div class="header-widget-content">
      <div class="header-widget-icon">${ICONS.ip}</div>
      <span class="header-widget-value">...</span>
    </div>
  `);
  container.appendChild(widget);

  try {
    const ipInfo = await fetchIpData();
    if (!ipInfo) {
      widget.querySelector('.header-widget-value')!.textContent = '--';
      return;
    }

    const countryCode = ipInfo.countryCode?.toLowerCase() || '';
    const flagClass = countryCode ? `fi fi-${countryCode}` : '';
    const locationStr = [ipInfo.city, ipInfo.country].filter(Boolean).join(', ');

    setHTML(widget, `
      <div class="header-widget-content">
        <div class="header-widget-icon">${ICONS.ip}</div>
        <span class="header-widget-value">${ipInfo.ip}</span>
        <span class="header-widget-location">
          ${flagClass ? `<span class="ip-flag ${flagClass}"></span>` : ''}
          ${locationStr}
        </span>
      </div>
    `);
    
    // Title can be just the isp now since location is shown
    widget.title = ipInfo.isp || '';
    
  } catch (error) {
    console.error('Error rendering header IP:', error);
    widget.querySelector('.header-widget-value')!.textContent = '--';
  }
}

/**
 * Render timezone widget for header
 */
function renderHeaderTimezone(container: HTMLElement): void {
  if (!store.settings.timezoneWidgetEnabled) return;

  // Check if widget is explicitly hidden
  const widgetState = store.settings.widgetStates?.timezone;
  if (widgetState?.visible === false) return;

  const clocks = store.settings.clocks || [];
  if (clocks.length === 0) return;

  clocks.forEach((clock, index) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', {
      timeZone: clock.timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    const widget = document.createElement('div');
    widget.className = 'header-widget header-widget-timezone';
    widget.id = `header-timezone-widget-${index}`;
    setHTML(widget, `
      <div class="header-widget-icon">${ICONS.timezone}</div>
      <div class="header-widget-content">
        <span class="timezone-time">${timeStr}</span>
        <span class="timezone-label">${clock.label}</span>
      </div>
    `);
    widget.title = clock.timezone;
    container.appendChild(widget);
  });
}

/**
 * Initialize header widgets
 * Called when widget location is set to 'header'
 */
export async function initHeaderWidgets(): Promise<void> {
  const container = document.getElementById('header-widgets');
  if (!container) return;

  // Only render if in header mode
  if (store.settings.widgetLocation !== 'header') {
    setHTML(container, '');
    // Remove inline weather if present
    const inlineWeather = document.getElementById('inline-weather');
    if (inlineWeather) inlineWeather.remove();
    return;
  }

  setHTML(container, '');

  // Render inline weather next to date (special position)
  await renderInlineWeather();

  // Render other widgets based on saved order (excluding weather)
  const order = getWidgetOrder();

  for (const widgetId of order) {
    switch (widgetId) {
      // Weather is now inline, skip it here
      case 'weather-widget-floating':
        break;
      case 'quote-widget-floating':
        await renderHeaderQuote(container);
        break;
      case 'ip-widget':
        await renderHeaderIp(container);
        break;
      case 'timezone-widget-floating':
        renderHeaderTimezone(container);
        break;
    }
  }

  // Make header widgets draggable for reordering
  container.querySelectorAll('.header-widget').forEach((widget) => {
    const el = widget as HTMLElement;
    if (el.id) {
      makeHeaderWidgetDraggable(el);
    }
  });
}

/**
 * Make a header widget draggable for reordering
 */
function makeHeaderWidgetDraggable(widget: HTMLElement): void {
  widget.addEventListener('mousedown', (e) => {
    if ((e.target as HTMLElement).closest('button')) return;
    startHeaderDrag(e, widget);
  });

  widget.addEventListener(
    'touchstart',
    (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      startHeaderDragTouch(e, widget);
    },
    { passive: false }
  );
}

interface HeaderDragState {
  widget: HTMLElement;
  startX: number;
  placeholder: HTMLElement | null;
  container: HTMLElement | null;
}

let headerDragState: HeaderDragState | null = null;

function startHeaderDrag(e: MouseEvent, widget: HTMLElement): void {
  e.preventDefault();

  const container = widget.parentElement;
  if (!container) return;

  const rect = widget.getBoundingClientRect();

  const placeholder = document.createElement('div');
  placeholder.className = 'widget-drag-placeholder';
  placeholder.style.width = `${rect.width}px`;
  placeholder.style.height = `${rect.height}px`;

  headerDragState = {
    widget,
    startX: e.clientX,
    placeholder,
    container,
  };

  widget.style.position = 'fixed';
  widget.style.left = `${rect.left}px`;
  widget.style.top = `${rect.top}px`;
  widget.style.width = `${rect.width}px`;
  widget.style.zIndex = '1000';
  widget.classList.add('widget-dragging');
  document.body.classList.add('widget-drag-active');

  container.insertBefore(placeholder, widget.nextSibling);

  document.addEventListener('mousemove', handleHeaderDragMove);
  document.addEventListener('mouseup', handleHeaderDragEnd);
}

function startHeaderDragTouch(e: TouchEvent, widget: HTMLElement): void {
  e.preventDefault();

  const container = widget.parentElement;
  if (!container) return;

  const touch = e.touches[0];
  const rect = widget.getBoundingClientRect();

  const placeholder = document.createElement('div');
  placeholder.className = 'widget-drag-placeholder';
  placeholder.style.width = `${rect.width}px`;
  placeholder.style.height = `${rect.height}px`;

  headerDragState = {
    widget,
    startX: touch.clientX,
    placeholder,
    container,
  };

  widget.style.position = 'fixed';
  widget.style.left = `${rect.left}px`;
  widget.style.top = `${rect.top}px`;
  widget.style.width = `${rect.width}px`;
  widget.style.zIndex = '1000';
  widget.classList.add('widget-dragging');
  document.body.classList.add('widget-drag-active');

  container.insertBefore(placeholder, widget.nextSibling);

  document.addEventListener('touchmove', handleHeaderDragTouchMove, {
    passive: false,
  });
  document.addEventListener('touchend', handleHeaderDragEnd);
  document.addEventListener('touchcancel', handleHeaderDragEnd);
}

function handleHeaderDragMove(e: MouseEvent): void {
  if (!headerDragState) return;

  const deltaX = e.clientX - headerDragState.startX;
  updateHeaderDragPosition(deltaX, e.clientX);
  headerDragState.startX = e.clientX;
}

function handleHeaderDragTouchMove(e: TouchEvent): void {
  if (!headerDragState) return;
  e.preventDefault();

  const touch = e.touches[0];
  const deltaX = touch.clientX - headerDragState.startX;
  updateHeaderDragPosition(deltaX, touch.clientX);
  headerDragState.startX = touch.clientX;
}

function updateHeaderDragPosition(deltaX: number, clientX: number): void {
  if (
    !headerDragState ||
    !headerDragState.placeholder ||
    !headerDragState.container
  )
    return;

  const { widget, placeholder, container } = headerDragState;

  widget.style.left = `${parseFloat(widget.style.left) + deltaX}px`;

  const rect = widget.getBoundingClientRect();
  const siblings = Array.from(container.children).filter(
    (child) =>
      child !== widget &&
      child !== placeholder &&
      child.classList.contains('header-widget')
  ) as HTMLElement[];

  let insertBefore: HTMLElement | null = null;

  for (const sibling of siblings) {
    const siblingRect = sibling.getBoundingClientRect();
    const siblingCenter = siblingRect.left + siblingRect.width / 2;

    if (rect.left + rect.width / 2 < siblingCenter) {
      insertBefore = sibling;
      break;
    }
  }

  if (insertBefore) {
    container.insertBefore(placeholder, insertBefore);
  } else {
    container.appendChild(placeholder);
  }
}

function handleHeaderDragEnd(): void {
  if (!headerDragState) return;

  const { widget, placeholder, container } = headerDragState;

  widget.classList.remove('widget-dragging');
  document.body.classList.remove('widget-drag-active');

  widget.style.position = '';
  widget.style.left = '';
  widget.style.top = '';
  widget.style.width = '';
  widget.style.zIndex = '';

  if (placeholder && container) {
    container.insertBefore(widget, placeholder);
    placeholder.remove();

    // Save new order - map header widget IDs to floating widget IDs
    const newOrder: string[] = [];
    const idMapping: { [key: string]: string } = {
      'header-weather-widget': 'weather-widget-floating',
      'header-quote-widget': 'quote-widget-floating',
      'header-ip-widget': 'ip-widget',
    };

    container.querySelectorAll('.header-widget').forEach((child) => {
      const id = (child as HTMLElement).id;
      if (id.startsWith('header-timezone-widget')) {
        if (!newOrder.includes('timezone-widget-floating')) {
          newOrder.push('timezone-widget-floating');
        }
      } else if (idMapping[id]) {
        newOrder.push(idMapping[id]);
      }
    });

    if (newOrder.length > 0) {
      import('../state/store.ts').then(({ updateSettings }) => {
        import('../services/storage.ts').then(({ saveSettings }) => {
          updateSettings({ widgetOrder: newOrder });
          saveSettings();
        });
      });
    }
  }

  headerDragState = null;
  document.removeEventListener('mousemove', handleHeaderDragMove);
  document.removeEventListener('mouseup', handleHeaderDragEnd);
  document.removeEventListener('touchmove', handleHeaderDragTouchMove);
  document.removeEventListener('touchend', handleHeaderDragEnd);
  document.removeEventListener('touchcancel', handleHeaderDragEnd);
}

/**
 * Update header widgets (for real-time updates like timezone)
 */
export function updateHeaderWidgets(): void {
  if (store.settings.widgetLocation !== 'header') return;

  // Update timezone displays
  const clocks = store.settings.clocks || [];
  clocks.forEach((clock, index) => {
    const widget = document.getElementById(`header-timezone-widget-${index}`);
    if (widget) {
      const timeEl = widget.querySelector('.timezone-time');
      if (timeEl) {
        const now = new Date();
        timeEl.textContent = now.toLocaleTimeString('en-US', {
          timeZone: clock.timezone,
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        });
      }
    }
  });
}
