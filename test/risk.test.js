import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateRisk, summarizeForecast } from '../lib/risk.js';

test('marks intense 24-hour rain as severe risk', () => {
  const risk = calculateRisk({ current: { precipitation: 3 }, summary: { rain24h: 112, maxProbability: 95, maxWind: 31 } });
  assert.equal(risk.level, 'severe');
  assert.equal(risk.score, 4);
});

test('keeps calm conditions at low risk', () => {
  const risk = calculateRisk({ current: { precipitation: 0 }, summary: { rain24h: 2, maxProbability: 20, maxWind: 10 } });
  assert.equal(risk.level, 'low');
  assert.match(risk.reasons[0], /no major rain/i);
});

test('summarizes only the next 24 forecast hours', () => {
  const times = Array.from({ length: 30 }, (_, hour) => `2026-07-11T${String(hour % 24).padStart(2, '0')}:00`);
  const raw = {
    latitude: 18.5, longitude: 73.8, timezone: 'Asia/Kolkata',
    current: { time: times[0], temperature_2m: 24, relative_humidity_2m: 90, precipitation: 2, wind_speed_10m: 12, weather_code: 61 },
    hourly: { time: times, precipitation: Array(30).fill(2), precipitation_probability: Array(30).fill(80), wind_speed_10m: Array(30).fill(20) },
    daily: { time: ['2026-07-11'], precipitation_sum: [48], precipitation_probability_max: [80], wind_speed_10m_max: [20], weather_code: [61] }
  };
  assert.equal(summarizeForecast(raw).summary.rain24h, 48);
});
