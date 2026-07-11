import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatePreparednessPlan } from './lib/ai.js';
import { validatePlanRequest } from './lib/validation.js';
import { getWeather, searchLocations } from './lib/weather.js';

const root = process.cwd();
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
const requestLog = new Map();

const json = (response, status, value) => {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(value));
};

function securityHeaders(response) {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
  response.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; form-action 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'");
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', (chunk) => {
      body += chunk;
      if (body.length > 20_000) reject(new Error('Request is too large.'));
    });
    request.on('end', () => { try { resolve(JSON.parse(body || '{}')); } catch { reject(new Error('Invalid request data.')); } });
    request.on('error', reject);
  });
}

function rateLimited(request) {
  const key = request.socket.remoteAddress || 'local';
  const now = Date.now();
  const recent = (requestLog.get(key) || []).filter((time) => now - time < 60_000);
  recent.push(now); requestLog.set(key, recent);
  return recent.length > 8;
}

export function createApp() {
  return createServer(async (request, response) => {
    securityHeaders(response);
    try {
      const url = new URL(request.url, 'http://localhost');
      if (request.method === 'GET' && url.pathname === '/api/locations') {
        return json(response, 200, { locations: await searchLocations(url.searchParams.get('q')) });
      }
      if (request.method === 'POST' && url.pathname === '/api/plan') {
        if (rateLimited(request)) return json(response, 429, { error: 'Too many requests. Wait one minute and try again.' });
        let profile;
        try { profile = validatePlanRequest(await readJson(request)); }
        catch (error) { return json(response, 400, { error: error.message }); }
        const weather = await getWeather(profile.latitude, profile.longitude);
        const plan = await generatePreparednessPlan(profile, weather);
        return json(response, 200, { place: profile.place, weather, plan, model: process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b:free' });
      }
      if (request.method !== 'GET') return json(response, 405, { error: 'Method not allowed.' });
      const requestPath = url.pathname === '/' ? '/index.html' : url.pathname;
      if (requestPath.split('/').some((segment) => segment.startsWith('.'))) throw new Error('Not found');
      const filePath = normalize(join(root, requestPath));
      if (!filePath.startsWith(root)) throw new Error('Not found');
      let content;
      try { content = await readFile(filePath); }
      catch (error) { if (error.code === 'ENOENT') throw new Error('Not found'); throw error; }
      response.writeHead(200, { 'Content-Type': mime[extname(filePath)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      response.end(content);
    } catch (error) {
      console.error(error.message);
      const status = error.message === 'Not found' ? 404 : 500;
      json(response, status, { error: status === 404 ? 'Not found.' : error.message || 'Something went wrong.' });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  createApp().listen(port, () => console.log(`Monsoon Saathi is running at http://localhost:${port}`));
}
