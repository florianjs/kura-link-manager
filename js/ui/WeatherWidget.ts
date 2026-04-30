import { fetchWeather, searchCity } from '../services/weatherService.ts';
import { store, updateSettings } from '../state/store.ts';
import { saveSettings } from '../services/storage.ts';
import { makeWidgetDraggable } from './WidgetDrag.ts';
import type { GeocodingResult } from '../types/index.ts';
import { setHTML } from '../utils/domUtils.ts';

// Control icons
const MINIMIZE_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg>`;
const EXPAND_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>`;
const HIDE_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>`;

// Weather icons using Lucide/IconJS style
const WEATHER_ICONS = {
  sun: `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="4"/>
    <path d="M12 2v2"/>
    <path d="M12 20v2"/>
    <path d="m4.93 4.93 1.41 1.41"/>
    <path d="m17.66 17.66 1.41 1.41"/>
    <path d="M2 12h2"/>
    <path d="M20 12h2"/>
    <path d="m6.34 17.66-1.41 1.41"/>
    <path d="m19.07 4.93-1.41 1.41"/>
  </svg>`,
  cloudSun: `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 2v2"/>
    <path d="m4.93 4.93 1.41 1.41"/>
    <path d="M20 12h2"/>
    <path d="m19.07 4.93-1.41 1.41"/>
    <path d="M15.947 12.65a4 4 0 0 0-5.925-4.128"/>
    <path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/>
  </svg>`,
  cloud: `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>
  </svg>`,
  cloudFog: `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/>
    <path d="M16 17H7"/>
    <path d="M17 21H9"/>
  </svg>`,
  cloudRain: `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/>
    <path d="M16 14v6"/>
    <path d="M8 14v6"/>
    <path d="M12 16v6"/>
  </svg>`,
  cloudDrizzle: `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/>
    <path d="M8 15v2"/>
    <path d="M8 21v2"/>
    <path d="M12 13v2"/>
    <path d="M12 19v2"/>
    <path d="M16 15v2"/>
    <path d="M16 21v2"/>
  </svg>`,
  cloudSnow: `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/>
    <path d="M8 15h.01"/>
    <path d="M8 19h.01"/>
    <path d="M12 17h.01"/>
    <path d="M12 21h.01"/>
    <path d="M16 15h.01"/>
    <path d="M16 19h.01"/>
  </svg>`,
  cloudLightning: `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973"/>
    <path d="m13 12-3 5h4l-3 5"/>
  </svg>`,
  thermometer: `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>
  </svg>`,
};

function getWeatherIconForWidget(code: number): string {
  if (code === 0) return WEATHER_ICONS.sun;
  if (code === 1) return WEATHER_ICONS.cloudSun;
  if (code >= 2 && code <= 3) return WEATHER_ICONS.cloud;
  if (code >= 45 && code <= 48) return WEATHER_ICONS.cloudFog;
  if (code >= 51 && code <= 55) return WEATHER_ICONS.cloudDrizzle;
  if (code >= 56 && code <= 67) return WEATHER_ICONS.cloudRain;
  if (code >= 71 && code <= 77) return WEATHER_ICONS.cloudSnow;
  if (code >= 95) return WEATHER_ICONS.cloudLightning;
  return WEATHER_ICONS.thermometer;
}

function getWeatherDescription(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code === 1) return 'Mainly clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code >= 45 && code <= 48) return 'Foggy';
  if (code >= 51 && code <= 55) return 'Drizzle';
  if (code >= 56 && code <= 57) return 'Freezing drizzle';
  if (code >= 61 && code <= 65) return 'Rain';
  if (code >= 66 && code <= 67) return 'Freezing rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code >= 85 && code <= 86) return 'Snow showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Unknown';
}

function getWidgetState() {
  return (
    store.settings.widgetStates?.weather ?? { visible: true, minimized: false }
  );
}

function setWidgetState(state: { visible: boolean; minimized: boolean }) {
  const widgetStates = store.settings.widgetStates ?? {};
  updateSettings({ widgetStates: { ...widgetStates, weather: state } });
  saveSettings();
}

export async function initWeatherWidget(): Promise<void> {
  const container = document.getElementById('weather-widget-floating');
  if (!container) return;

  if (!store.settings.weatherEnabled) {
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

  const location = store.settings.weatherLocation;
  if (!location) {
    // Show location setup UI
    renderLocationSetupUI(container, state.minimized);
    return;
  }

  await updateWeatherWidgetDisplay(location.lat, location.lon, state.minimized);

  // Update every 30 minutes
  if (window.weatherInterval) clearInterval(window.weatherInterval);
  window.weatherInterval = setInterval(() => {
    const currentState = getWidgetState();
    if (currentState.visible) {
      updateWeatherWidgetDisplay(
        location.lat,
        location.lon,
        currentState.minimized
      );
    }
  }, 30 * 60 * 1000);
}

async function updateWeatherWidgetDisplay(
  lat: number,
  lon: number,
  minimized: boolean
): Promise<void> {
  const container = document.getElementById('weather-widget-floating');
  if (!container) return;

  const weather = await fetchWeather(lat, lon, store.settings.weatherUnit);
  if (weather) {
    const icon = getWeatherIconForWidget(weather.code);
    const description = getWeatherDescription(weather.code);
    const locationName = store.settings.weatherLocation?.name || '';

    container.className = `widget-floating weather-widget-floating${
      minimized ? ' widget-minimized' : ''
    }`;

    if (minimized) {
      setHTML(container, `
        <div class="widget-header">
          <div class="widget-icon weather-icon-mini">${icon}</div>
          <span class="weather-temp-mini">${weather.temp}${weather.unit}</span>
          <div class="widget-controls">
            <button class="widget-btn widget-expand" title="Expand">${EXPAND_ICON}</button>
            <button class="widget-btn widget-hide" title="Hide">${HIDE_ICON}</button>
          </div>
        </div>
      `);
    } else {
      setHTML(container, `
        <div class="widget-header">
          <div class="widget-icon">${icon}</div>
          <div class="widget-controls">
            <button class="widget-btn widget-minimize" title="Minimize">${MINIMIZE_ICON}</button>
            <button class="widget-btn widget-hide" title="Hide">${HIDE_ICON}</button>
          </div>
        </div>
        <div class="widget-content">
          <div class="weather-temp">${weather.temp}${weather.unit}</div>
          <div class="weather-description">${description}</div>
          <div class="weather-location">${locationName}</div>
        </div>
      `);
    }

    container.style.display = 'flex';
    setupWeatherEventListeners(container, lat, lon);
    makeWidgetDraggable(container, 'weather-widget-floating');
  }
}

function setupWeatherEventListeners(
  container: HTMLElement,
  lat: number,
  lon: number
) {
  const minimizeBtn = container.querySelector('.widget-minimize');
  const expandBtn = container.querySelector('.widget-expand');
  const hideBtn = container.querySelector('.widget-hide');

  if (minimizeBtn) {
    minimizeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: true, minimized: true });
      updateWeatherWidgetDisplay(lat, lon, true);
    });
  }

  if (expandBtn) {
    expandBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: true, minimized: false });
      updateWeatherWidgetDisplay(lat, lon, false);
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

// Location icons
const LOCATION_ICON = `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
  <circle cx="12" cy="10" r="3"/>
</svg>`;

const SEARCH_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>`;

const LOADING_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="widget-spinner"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>`;

function renderLocationSetupUI(
  container: HTMLElement,
  minimized: boolean
): void {
  container.className = `widget-floating weather-widget-floating${
    minimized ? ' widget-minimized' : ''
  }`;

  if (minimized) {
    setHTML(container, `
      <div class="widget-header">
        <div class="widget-icon weather-icon-mini">${LOCATION_ICON}</div>
        <span class="weather-temp-mini" style="font-size: 0.7rem;">Set location</span>
        <div class="widget-controls">
          <button class="widget-btn widget-expand" title="Expand">${EXPAND_ICON}</button>
          <button class="widget-btn widget-hide" title="Hide">${HIDE_ICON}</button>
        </div>
      </div>
    `);
  } else {
    setHTML(container, `
      <div class="widget-header">
        <div class="widget-icon">${LOCATION_ICON}</div>
        <div class="widget-controls">
          <button class="widget-btn widget-minimize" title="Minimize">${MINIMIZE_ICON}</button>
          <button class="widget-btn widget-hide" title="Hide">${HIDE_ICON}</button>
        </div>
      </div>
      <div class="widget-content">
        <div class="weather-location-setup">
          <div class="weather-setup-title">Set your location</div>
          <div class="weather-search-row">
            <input type="text" class="weather-location-input" placeholder="Enter city name..." />
            <button class="weather-search-btn">${SEARCH_ICON}</button>
          </div>
          <div class="weather-search-results"></div>
        </div>
      </div>
    `);
  }

  container.style.display = 'flex';
  setupLocationSetupEventListeners(container, minimized);
  makeWidgetDraggable(container, 'weather-widget-floating');
}

function setupLocationSetupEventListeners(
  container: HTMLElement,
  minimized: boolean
): void {
  const minimizeBtn = container.querySelector('.widget-minimize');
  const expandBtn = container.querySelector('.widget-expand');
  const hideBtn = container.querySelector('.widget-hide');
  const searchInput = container.querySelector(
    '.weather-location-input'
  ) as HTMLInputElement | null;
  const searchBtn = container.querySelector(
    '.weather-search-btn'
  ) as HTMLButtonElement | null;
  const resultsContainer = container.querySelector('.weather-search-results');

  if (minimizeBtn) {
    minimizeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: true, minimized: true });
      renderLocationSetupUI(container, true);
    });
  }

  if (expandBtn) {
    expandBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: true, minimized: false });
      renderLocationSetupUI(container, false);
    });
  }

  if (hideBtn) {
    hideBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetState({ visible: false, minimized: false });
      container.style.display = 'none';
    });
  }

  if (searchBtn && searchInput) {
    const performSearch = async () => {
      const query = searchInput.value.trim();
      if (!query) return;

      setHTML(searchBtn, LOADING_ICON);
      searchBtn.disabled = true;

      const results: GeocodingResult[] = await searchCity(query);

      setHTML(searchBtn, SEARCH_ICON);
      searchBtn.disabled = false;

      if (resultsContainer) {
        if (results.length === 0) {
          setHTML(resultsContainer, '<div class="weather-no-results">No results found</div>');
        } else {
          setHTML(resultsContainer, results
            .slice(0, 5)
            .map(
              (city) => `
            <div class="weather-city-result">
              <span>${city.name}, ${city.country}</span>
              <span class="weather-city-region">${city.admin1 || ''}</span>
            </div>
          `
            )
            .join(''));

          // Add click listeners to results
          const resultElements = resultsContainer.querySelectorAll(
            '.weather-city-result'
          );
          resultElements.forEach((el, index) => {
            (el as HTMLElement).onclick = () => {
              const city = results[index];
              updateSettings({
                weatherLocation: {
                  name: city.name,
                  lat: city.latitude,
                  lon: city.longitude,
                  country: city.country,
                },
              });
              saveSettings();
              // Reinitialize the widget with the new location
              initWeatherWidget();
            };
          });
        }
      }
    };

    searchBtn.onclick = performSearch;
    searchInput.onkeypress = (e) => {
      if (e.key === 'Enter') performSearch();
    };
  }
}
