import { validateGeneratedPlan } from './validation.js';

const endpoint = 'https://openrouter.ai/api/v1/chat/completions';
const defaultModel = 'nvidia/nemotron-3-ultra-550b-a55b:free';

export const planSchema = {
  type: 'object', additionalProperties: false,
  required: ['headline', 'summary', 'before', 'during', 'after', 'emergencyChecklist', 'travelAdvisory', 'familyGuidance', 'localHelp'],
  properties: {
    headline: { type: 'string' }, summary: { type: 'string' },
    before: { type: 'array', items: { type: 'string' } },
    during: { type: 'array', items: { type: 'string' } },
    after: { type: 'array', items: { type: 'string' } },
    emergencyChecklist: { type: 'array', items: { type: 'string' } },
    travelAdvisory: { type: 'array', items: { type: 'string' } },
    familyGuidance: { type: 'array', items: { type: 'string' } },
    localHelp: { type: 'array', items: { type: 'string' } }
  }
};

function extractJson(content) {
  const clean = String(content || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('AI did not return a JSON plan.');
  return JSON.parse(clean.slice(start, end + 1));
}

async function callOpenRouter(body, apiKey, fetchFn) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    return await fetchFn(endpoint, {
      method: 'POST', signal: controller.signal,
      headers: {
        'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': 'http://localhost:3000', 'X-Title': 'Monsoon Saathi'
      },
      body: JSON.stringify(body)
    });
  } finally { clearTimeout(timer); }
}

export async function generatePreparednessPlan(profile, weather, apiKey = process.env.OPENROUTER_API_KEY, fetchFn = fetch) {
  if (!apiKey) throw new Error('Set OPENROUTER_API_KEY before generating a plan.');
  const model = process.env.OPENROUTER_MODEL || defaultModel;
  const context = JSON.stringify({ profile, liveWeather: weather });
  const system = `You are Monsoon Saathi, an Indian disaster-preparedness assistant. Produce concise, specific, life-safety guidance using the supplied live forecast and household context. Do not invent current conditions, official alerts, phone numbers, shelters, roads, or local authority instructions. Never claim forecast-derived risk is an official warning. Tell users to follow IMD, NDMA, local government, police, and emergency services for official directions. Write entirely in ${profile.language}. Each action must be practical and personalized. Return only valid JSON matching the requested shape.`;
  const user = `Create a before/during/after monsoon plan from this data:\n${context}\nInclude 3-6 items per phase, 6-10 emergency checklist items, personalized travel advice, guidance for vulnerable household members, and safe ways to find verified local help. Keep each item under 24 words.`;
  const base = { model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], temperature: 0.2, max_tokens: 3500 };
  const structured = { ...base, response_format: { type: 'json_schema', json_schema: { name: 'monsoon_preparedness_plan', strict: true, schema: planSchema } } };

  let response = await callOpenRouter(structured, apiKey, fetchFn);
  if (response.status === 400 || response.status === 422) response = await callOpenRouter(base, apiKey, fetchFn);
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    const message = error?.error?.message || `OpenRouter returned HTTP ${response.status}.`;
    console.error(`OpenRouter error ${response.status}: ${message}`);
    if (response.status === 401 || response.status === 403) throw new Error('OpenRouter rejected the API key. Create a new key and restart the app.');
    if (response.status === 429) throw new Error('The free AI model is busy or rate-limited. Please wait and retry.');
    throw new Error('The AI planner is temporarily unavailable. Please try again.');
  }
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  return validateGeneratedPlan(extractJson(content));
}
