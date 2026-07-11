import { generatePreparednessPlan } from '../lib/ai.js';
import { validatePlanRequest } from '../lib/validation.js';
import { getWeather } from '../lib/weather.js';

const securityHeaders = {
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff'
};

const json = (value, status = 200) => Response.json(value, { status, headers: securityHeaders });

export default {
  async fetch(request) {
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
    try {
      const contentLength = Number(request.headers.get('content-length') || 0);
      if (contentLength > 20_000) return json({ error: 'Request is too large.' }, 413);

      let body;
      try { body = await request.json(); }
      catch { return json({ error: 'Invalid request data.' }, 400); }

      let profile;
      try { profile = validatePlanRequest(body); }
      catch (error) { return json({ error: error.message }, 400); }

      const weather = await getWeather(profile.latitude, profile.longitude);
      const plan = await generatePreparednessPlan(profile, weather);
      return json({
        place: profile.place,
        weather,
        plan,
        model: process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b:free'
      });
    } catch (error) {
      console.error(`Plan function error: ${error.message}`);
      return json({ error: error.message || 'Could not create the preparedness plan.' }, 500);
    }
  }
};
