import { searchLocations } from '../lib/weather.js';

const securityHeaders = {
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff'
};

const json = (value, status = 200) => Response.json(value, { status, headers: securityHeaders });

export default {
  async fetch(request) {
    if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
    try {
      const query = new URL(request.url).searchParams.get('q');
      return json({ locations: await searchLocations(query) });
    } catch (error) {
      console.error(`Location function error: ${error.message}`);
      return json({ error: 'Live location search is temporarily unavailable.' }, 502);
    }
  }
};
