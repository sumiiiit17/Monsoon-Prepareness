import assert from 'node:assert/strict';
import test from 'node:test';
import locations from '../api/locations.js';
import plan from '../api/plan.js';

test('Vercel location function exposes the expected API route', async () => {
  const response = await locations.fetch(new Request('https://example.vercel.app/api/locations?q='));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { locations: [] });
});

test('Vercel plan function rejects unsupported methods', async () => {
  const response = await plan.fetch(new Request('https://example.vercel.app/api/plan'));
  assert.equal(response.status, 405);
});

test('Vercel plan function validates request data before provider calls', async () => {
  const response = await plan.fetch(new Request('https://example.vercel.app/api/plan', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ place: '' })
  }));
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /location/i);
});
