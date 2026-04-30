import { store, updateSettings } from '../../../state/store.ts';
import { saveSettings } from '../../../services/storage.ts';
import { searchCity } from '../../../services/weatherService.ts';
import { initWeather } from '../../Weather.ts';
import { t } from '../../../i18n/i18n.ts';
import type { GeocodingResult } from '../../../types/index.ts';
import { setHTML } from '../../../utils/domUtils.ts';

export function renderWeatherSettings(): void {
  const { settings } = store;
  const weatherContent = document.getElementById('weather-settings-content');
  const weatherEnabledInput = document.getElementById(
    'weather-enabled'
  ) as HTMLInputElement | null;
  const unitCelsius = document.getElementById(
    'unit-celsius'
  ) as HTMLInputElement | null;
  const unitFahrenheit = document.getElementById(
    'unit-fahrenheit'
  ) as HTMLInputElement | null;
  const currentLocation = document.getElementById('current-weather-location');

  if (weatherEnabledInput)
    weatherEnabledInput.checked = settings.weatherEnabled;

  if (weatherContent) {
    if (settings.weatherEnabled) {
      weatherContent.classList.add('visible');
    } else {
      weatherContent.classList.remove('visible');
    }
  }

  if (unitCelsius && unitFahrenheit) {
    if (settings.weatherUnit === 'fahrenheit') {
      unitFahrenheit.checked = true;
    } else {
      unitCelsius.checked = true;
    }
  }

  if (currentLocation) {
    if (settings.weatherLocation) {
      currentLocation.textContent = `${t('currentLocation')}: ${
        settings.weatherLocation.name
      }, ${settings.weatherLocation.country}`;
    } else {
      currentLocation.textContent = t('noLocationSelected');
    }
  }
}

export function initWeatherSettings(): void {
  // Enable/Disable Toggle
  const weatherEnabledInput = document.getElementById(
    'weather-enabled'
  ) as HTMLInputElement | null;
  if (weatherEnabledInput) {
    weatherEnabledInput.onchange = (e) => {
      const target = e.target as HTMLInputElement;
      updateSettings({ weatherEnabled: target.checked });
      // Reset widget visibility state when enabling
      if (target.checked) {
        const widgetStates = store.settings.widgetStates ?? {};
        updateSettings({
          widgetStates: {
            ...widgetStates,
            weather: { visible: true, minimized: false },
          },
        });
      }
      saveSettings();
      // Import applySettings dynamically to avoid circular dependency
      import('../../Settings.ts').then(({ applySettings }) => {
        applySettings();
      });
      initWeather();
      
      if (store.settings.widgetLocation === 'header') {
        import('../../HeaderWidgets.ts').then(({ initHeaderWidgets }) => {
          initHeaderWidgets();
        });
      } else {
        // Reinitialize the Weather Widget
        import('../../WeatherWidget.ts').then(({ initWeatherWidget }) => {
          initWeatherWidget();
        });
      }
    };
  }

  const showTopSitesInput = document.getElementById(
    'show-top-sites'
  ) as HTMLInputElement | null;
  if (showTopSitesInput) {
    showTopSitesInput.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      updateSettings({ showTopSites: target.checked });
      saveSettings();
      // Import applySettings dynamically
      import('../../Settings.ts').then(({ applySettings }) => {
        applySettings();
      });
    });
  }

  // Unit Selection
  const unitInputs = document.querySelectorAll(
    'input[name="weather-unit"]'
  ) as NodeListOf<HTMLInputElement>;
  unitInputs.forEach((input) => {
    input.onchange = (e) => {
      const target = e.target as HTMLInputElement;
      if (target.checked) {
        updateSettings({
          weatherUnit: target.value as 'celsius' | 'fahrenheit',
        });
        saveSettings();
        initWeather();
      }
    };
  });

  // Section Layout
  const layoutInputs = document.querySelectorAll(
    'input[name="section-layout"]'
  ) as NodeListOf<HTMLInputElement>;
  layoutInputs.forEach((input) => {
    input.onchange = (e) => {
      const target = e.target as HTMLInputElement;
      if (target.checked) {
        updateSettings({ sectionLayout: target.value as 'grid' | 'scroll' });
        saveSettings();
        // Import applySettings dynamically
        import('../../Settings.ts').then(({ applySettings }) => {
          applySettings();
        });
      }
    };
  });

  // Card Style
  const cardStyleInputs = document.querySelectorAll(
    'input[name="card-style"]'
  ) as NodeListOf<HTMLInputElement>;
  cardStyleInputs.forEach((input) => {
    input.onchange = (e) => {
      const target = e.target as HTMLInputElement;
      if (target.checked) {
        updateSettings({
          cardStyle: target.value as 'dark' | 'light' | 'glass',
        });
        saveSettings();
        import('../../Settings.ts').then(({ applySettings }) => {
          applySettings();
        });
      }
    };
  });

  // Location Search
  const searchInput = document.getElementById(
    'weather-location-input'
  ) as HTMLInputElement | null;
  const searchBtn = document.getElementById(
    'weather-search-btn'
  ) as HTMLButtonElement | null;
  const resultsContainer = document.getElementById('weather-search-results');

  if (searchBtn && searchInput) {
    const searchIcon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>`;
    const loadingIcon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="animation: spin 1s linear infinite;"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>`;

    searchBtn.onclick = async () => {
      const query = searchInput.value.trim();
      if (!query) return;

      setHTML(searchBtn, loadingIcon);
      searchBtn.disabled = true;

      const results: GeocodingResult[] = await searchCity(query);

      setHTML(searchBtn, searchIcon);
      searchBtn.disabled = false;

      if (resultsContainer) {
        setHTML(resultsContainer, results
          .map(
            (city) => `
          <div class="weather-city-result" style="padding: 0.5rem; background: rgba(255,255,255,0.1); border-radius: 4px; cursor: pointer; display: flex; justify-content: space-between; align-items: center;">
            <span>${city.name}, ${city.country}</span>
            <span style="font-size: 0.8rem; opacity: 0.7;">${
              city.admin1 || ''
            }</span>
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
            // Import applySettings dynamically
            import('../../Settings.ts').then(({ applySettings }) => {
              applySettings();
            });
            initWeather();
            // Reinitialize the Weather Widget
            import('../../WeatherWidget.ts').then(({ initWeatherWidget }) => {
              initWeatherWidget();
            });
            setHTML(resultsContainer, '');
            searchInput.value = '';
          };
        });
      }
    };

    // Allow Enter key to search
    searchInput.onkeypress = (e) => {
      if (e.key === 'Enter') searchBtn.click();
    };
  }
}
