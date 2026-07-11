import { calculateRisk, summarizeForecast } from './risk.js';

const weatherEndpoint = 'https://api.open-meteo.com/v1/forecast';
const geocodingEndpoint = 'https://geocoding-api.open-meteo.com/v1/search';

async function fetchJson(url, fetchFn = fetch, timeoutMs = 12_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFn(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Weather service returned HTTP ${response.status}.`);
    return await response.json();
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Weather service timed out. Please try again.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function searchLocations(query, fetchFn = fetch) {
  const clean = String(query || '').trim().slice(0, 80);
  if (clean.length < 2) return [];
  const params = new URLSearchParams({ name: clean, count: '6', language: 'en', format: 'json' });
  const data = await fetchJson(`${geocodingEndpoint}?${params}`, fetchFn);
  return (data.results || []).map((place) => ({
    id: place.id,
    name: place.name,
    admin: [place.admin1, place.country].filter(Boolean).join(', '),
    latitude: place.latitude,
    longitude: place.longitude,
    timezone: place.timezone
  }));
}

export async function getWeather(latitude, longitude, fetchFn = fetch) {
  const params = new URLSearchParams({
    latitude: String(latitude), longitude: String(longitude), timezone: 'auto', forecast_days: '3',
    current: 'temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
    hourly: 'precipitation_probability,precipitation,wind_speed_10m,weather_code',
    daily: 'weather_code,precipitation_sum,precipitation_probability_max,wind_speed_10m_max'
  });
  const weather = summarizeForecast(await fetchJson(`${weatherEndpoint}?${params}`, fetchFn));
  return { ...weather, risk: calculateRisk(weather) };
}
