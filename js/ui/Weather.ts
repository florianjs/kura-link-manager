import { fetchWeather, getWeatherIcon } from '../services/weatherService.ts';
import { store } from '../state/store.ts';
import { setHTML } from '../utils/domUtils.ts';

export async function initWeather(): Promise<void> {
  const weatherContainer = document.getElementById('weather-widget');
  if (!weatherContainer) return;

  // Check if enabled
  if (!store.settings.weatherEnabled) {
    setHTML(weatherContainer, '');
    weatherContainer.style.display = 'none';
    return;
  }
  weatherContainer.style.display = 'flex';

  // Check location
  const location = store.settings.weatherLocation;
  if (!location) {
    setHTML(weatherContainer, '<span style="font-size: 0.8rem; color: rgba(255, 255, 255, 0.5);">Set Location →</span>');
    return;
  }

  await updateWeatherDisplay(location.lat, location.lon);

  // Update every 30 minutes
  // Clear existing interval if any
  if (window.weatherInterval) clearInterval(window.weatherInterval);
  window.weatherInterval = setInterval(
    () => updateWeatherDisplay(location.lat, location.lon),
    30 * 60 * 1000
  );
}

async function updateWeatherDisplay(lat: number, lon: number): Promise<void> {
  const weatherContainer = document.getElementById('weather-widget');
  if (!weatherContainer) return;

  const weather = await fetchWeather(lat, lon, store.settings.weatherUnit);
  if (weather) {
    const icon = getWeatherIcon(weather.code);
    setHTML(weatherContainer, `
      <span class="weather-icon" style="display: flex; align-items: center; color: rgba(255, 255, 255, 0.9); filter: drop-shadow(0 1px 2px rgba(0,0,0,0.3));">${icon}</span>
      <span style="font-size: 0.9rem; font-weight: 500; color: rgba(255, 255, 255, 0.9);">${weather.temp}${weather.unit}</span>
    `);
  }
}
