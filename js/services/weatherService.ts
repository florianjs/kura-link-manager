import type {
  WeatherData,
  WeatherApiResponse,
  GeocodingResult,
  GeocodingApiResponse,
  WeatherUnit,
} from '../types/index.ts';

const API_URL = 'https://api.open-meteo.com/v1/forecast';

export async function fetchWeather(
  lat: number,
  lon: number,
  unit: WeatherUnit = 'celsius'
): Promise<WeatherData | null> {
  try {
    const unitParam =
      unit === 'fahrenheit' ? '&temperature_unit=fahrenheit' : '';
    const response = await fetch(
      `${API_URL}?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto${unitParam}`
    );
    if (!response.ok) throw new Error('Weather API error');

    const data: WeatherApiResponse = await response.json();
    return {
      temp: Math.round(data.current.temperature_2m),
      code: data.current.weather_code,
      unit: data.current_units.temperature_2m,
    };
  } catch (error) {
    console.error('Error fetching weather:', error);
    return null;
  }
}

export async function searchCity(query: string): Promise<GeocodingResult[]> {
  try {
    const response = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        query
      )}&count=5&language=en&format=json`
    );
    if (!response.ok) throw new Error('Geocoding API error');

    const data: GeocodingApiResponse = await response.json();
    return data.results || [];
  } catch (error) {
    console.error('Error searching city:', error);
    return [];
  }
}

// SVG Weather Icons (Lucide/Feather style)
const WEATHER_ICONS = {
  sun: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>',
  cloudSun:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="M20 12h2"/><path d="m19.07 4.93-1.41 1.41"/><path d="M15.947 12.65a4 4 0 0 0-5.925-4.128"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/></svg>',
  cloud:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>',
  cloudFog:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 17H7"/><path d="M17 21H9"/></svg>',
  cloudRain:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 14v6"/><path d="M8 14v6"/><path d="M12 16v6"/></svg>',
  cloudSnow:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M8 15h.01"/><path d="M8 19h.01"/><path d="M12 17h.01"/><path d="M12 21h.01"/><path d="M16 15h.01"/><path d="M16 19h.01"/></svg>',
  cloudLightning:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973"/><path d="m13 12-3 5h4l-3 5"/></svg>',
  thermometer:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/></svg>',
};

export function getWeatherIcon(code: number): string {
  // WMO Weather interpretation codes (WW)
  // 0: Clear sky
  // 1, 2, 3: Mainly clear, partly cloudy, and overcast
  // 45, 48: Fog and depositing rime fog
  // 51, 53, 55: Drizzle: Light, moderate, and dense intensity
  // 61, 63, 65: Rain: Slight, moderate and heavy intensity
  // 71, 73, 75: Snow fall: Slight, moderate, and heavy intensity
  // 95: Thunderstorm: Slight or moderate

  if (code === 0) return WEATHER_ICONS.sun;
  if (code === 1) return WEATHER_ICONS.cloudSun;
  if (code >= 2 && code <= 3) return WEATHER_ICONS.cloud;
  if (code >= 45 && code <= 48) return WEATHER_ICONS.cloudFog;
  if (code >= 51 && code <= 67) return WEATHER_ICONS.cloudRain;
  if (code >= 71 && code <= 77) return WEATHER_ICONS.cloudSnow;
  if (code >= 95) return WEATHER_ICONS.cloudLightning;
  return WEATHER_ICONS.thermometer;
}

export interface UserLocation {
  lat: number;
  lon: number;
}

export function getUserLocation(): Promise<UserLocation> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation not supported'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        });
      },
      (error) => {
        reject(error);
      }
    );
  });
}
