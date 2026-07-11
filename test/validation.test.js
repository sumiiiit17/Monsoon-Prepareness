import assert from 'node:assert/strict';
import test from 'node:test';
import { validateGeneratedPlan, validatePlanRequest } from '../lib/validation.js';

const request = { place: 'Pune, Maharashtra', latitude: 18.52, longitude: 73.85, householdSize: 4, travelMode: 'public-transport', phase: 'auto', language: 'English' };

test('normalizes a valid citizen profile', () => {
  const result = validatePlanRequest(request);
  assert.equal(result.householdSize, 4);
  assert.equal(result.hasChildren, false);
});

test('rejects coordinates and household sizes outside safe bounds', () => {
  assert.throws(() => validatePlanRequest({ ...request, latitude: 200 }), /latitude/i);
  assert.throws(() => validatePlanRequest({ ...request, householdSize: 0 }), /household/i);
});

test('rejects an incomplete AI response', () => {
  assert.throws(() => validateGeneratedPlan({ headline: 'Incomplete' }), /incomplete/i);
});
