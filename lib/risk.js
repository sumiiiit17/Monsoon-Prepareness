const safeNumber = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;

export function calculateRisk(weather) {
  const currentRain = safeNumber(weather.current?.precipitation);
  const rain24h = safeNumber(weather.summary?.rain24h);
  const maxProbability = safeNumber(weather.summary?.maxProbability);
  const maxWind = safeNumber(weather.summary?.maxWind);

  let level = 'low';
  let score = 1;
  const reasons = [];

  if (rain24h >= 100 || maxWind >= 60 || currentRain >= 20) {
    level = 'severe'; score = 4;
  } else if (rain24h >= 50 || maxWind >= 40 || currentRain >= 10 || (maxProbability >= 90 && rain24h >= 30)) {
    level = 'high'; score = 3;
  } else if (rain24h >= 15 || maxWind >= 25 || maxProbability >= 60) {
    level = 'moderate'; score = 2;
  }

  if (rain24h >= 15) reasons.push(`${Math.round(rain24h)} mm rain forecast in the next 24 hours`);
  if (maxProbability >= 60) reasons.push(`rain probability peaks at ${Math.round(maxProbability)}%`);
  if (maxWind >= 25) reasons.push(`winds may reach ${Math.round(maxWind)} km/h`);
  if (!reasons.length) reasons.push('no major rain or wind threshold is currently crossed');

  const labels = { low: 'Stay aware', moderate: 'Prepare today', high: 'Take precautions', severe: 'Act now' };
  return { level, score, label: labels[level], reasons };
}

export function summarizeForecast(raw) {
  if (!raw?.current || !raw?.hourly?.time) throw new Error('Weather provider returned incomplete data.');
  const start = Math.max(0, raw.hourly.time.findIndex((time) => time >= raw.current.time));
  const end = Math.min(raw.hourly.time.length, start + 24);
  const slice = (key) => (raw.hourly[key] || []).slice(start, end).map(safeNumber);
  const sum = (values) => values.reduce((total, value) => total + value, 0);
  const max = (values) => values.length ? Math.max(...values) : 0;
  const rain = slice('precipitation');
  const probabilities = slice('precipitation_probability');
  const winds = slice('wind_speed_10m');

  return {
    location: { latitude: raw.latitude, longitude: raw.longitude, timezone: raw.timezone },
    current: {
      time: raw.current.time,
      temperature: safeNumber(raw.current.temperature_2m),
      humidity: safeNumber(raw.current.relative_humidity_2m),
      precipitation: safeNumber(raw.current.precipitation),
      wind: safeNumber(raw.current.wind_speed_10m),
      weatherCode: safeNumber(raw.current.weather_code)
    },
    summary: {
      rain24h: Number(sum(rain).toFixed(1)),
      maxProbability: Math.round(max(probabilities)),
      maxWind: Number(max(winds).toFixed(1))
    },
    daily: (raw.daily?.time || []).slice(0, 3).map((date, index) => ({
      date,
      rain: safeNumber(raw.daily.precipitation_sum?.[index]),
      probability: safeNumber(raw.daily.precipitation_probability_max?.[index]),
      wind: safeNumber(raw.daily.wind_speed_10m_max?.[index]),
      weatherCode: safeNumber(raw.daily.weather_code?.[index])
    })),
    updatedAt: new Date().toISOString()
  };
}
