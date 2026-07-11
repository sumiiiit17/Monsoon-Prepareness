import assert from 'node:assert/strict';
import test from 'node:test';
import { generatePreparednessPlan } from '../lib/ai.js';

test('parses and validates a real OpenRouter-shaped completion', async () => {
  const plan = {
    headline: 'Prepare before evening rain', summary: 'A focused household plan.',
    before: ['Charge phones', 'Clear the balcony drain'], during: ['Stay indoors', 'Avoid floodwater'], after: ['Check electrical points', 'Discard unsafe food'],
    emergencyChecklist: ['Water', 'Torch', 'Medicines', 'Power bank'], travelAdvisory: ['Leave early', 'Use verified routes'],
    familyGuidance: ['Keep children nearby', 'Label medicines'], localHelp: ['Check official district updates', 'Call emergency services in immediate danger']
  };
  const fetchFn = async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify(plan) } }] }) });
  const result = await generatePreparednessPlan({ language: 'English' }, { risk: { level: 'moderate' } }, 'test-key', fetchFn);
  assert.equal(result.headline, plan.headline);
  assert.equal(result.before.length, 2);
});
