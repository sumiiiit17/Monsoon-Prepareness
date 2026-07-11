const allowedLanguages = new Set(['English', 'हिन्दी', 'मराठी', 'বাংলা', 'தமிழ்', 'తెలుగు']);
const allowedModes = new Set(['walking', 'two-wheeler', 'car', 'public-transport', 'staying-home']);
const allowedPhases = new Set(['auto', 'before', 'during', 'after']);

export function validatePlanRequest(value) {
  if (!value || typeof value !== 'object') throw new Error('Please complete the preparedness form.');
  const profile = {
    place: String(value.place || '').trim().slice(0, 100),
    latitude: Number(value.latitude),
    longitude: Number(value.longitude),
    householdSize: Number(value.householdSize),
    hasChildren: Boolean(value.hasChildren),
    hasSeniors: Boolean(value.hasSeniors),
    hasPets: Boolean(value.hasPets),
    medicalNeeds: String(value.medicalNeeds || '').trim().slice(0, 300),
    homeType: String(value.homeType || '').trim().slice(0, 50),
    travelMode: String(value.travelMode || ''),
    phase: String(value.phase || ''),
    language: String(value.language || ''),
    notes: String(value.notes || '').trim().slice(0, 500)
  };

  if (!profile.place) throw new Error('Choose a location first.');
  if (!Number.isFinite(profile.latitude) || profile.latitude < -90 || profile.latitude > 90) throw new Error('Invalid latitude.');
  if (!Number.isFinite(profile.longitude) || profile.longitude < -180 || profile.longitude > 180) throw new Error('Invalid longitude.');
  if (!Number.isInteger(profile.householdSize) || profile.householdSize < 1 || profile.householdSize > 20) throw new Error('Household size must be between 1 and 20.');
  if (!allowedModes.has(profile.travelMode)) throw new Error('Choose a valid travel mode.');
  if (!allowedPhases.has(profile.phase)) throw new Error('Choose a valid monsoon phase.');
  if (!allowedLanguages.has(profile.language)) throw new Error('Choose a supported language.');
  return profile;
}

export function validateGeneratedPlan(plan) {
  const phases = ['before', 'during', 'after'];
  if (!plan || typeof plan !== 'object') throw new Error('AI returned an unreadable plan.');
  if (!plan.headline || !plan.summary || !phases.every((key) => Array.isArray(plan[key]))) throw new Error('AI returned an incomplete preparedness plan.');
  if (![plan.emergencyChecklist, plan.travelAdvisory, plan.familyGuidance, plan.localHelp].every(Array.isArray)) throw new Error('AI omitted required safety guidance.');
  if (phases.some((key) => plan[key].length < 2) || plan.emergencyChecklist.length < 4) throw new Error('AI plan did not include enough actionable guidance.');
  return plan;
}
