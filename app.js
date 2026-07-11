const $ = (selector) => document.querySelector(selector);
const state = { location: null, plan: null, searchTimer: null };

const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);
const weatherSymbol = (code) => code >= 95 ? '⛈' : code >= 80 ? '☔' : code >= 51 ? '🌧' : code >= 1 ? '☁' : '☀';

function setLocation(location) {
  state.location = location;
  $('#locationInput').value = location.admin ? `${location.name}, ${location.admin}` : location.name;
  $('#locationResults').hidden = true;
  $('#locationInput').setAttribute('aria-expanded', 'false');
  $('#locationHint').textContent = `Selected: ${location.latitude.toFixed(3)}, ${location.longitude.toFixed(3)} · coordinates used only for this request.`;
}

async function searchLocations(query) {
  const results = $('#locationResults');
  if (query.trim().length < 2) { results.hidden = true; return; }
  try {
    const response = await fetch(`/api/locations?q=${encodeURIComponent(query)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Location search failed.');
    results.innerHTML = data.locations.length ? data.locations.map((location) => `
      <button type="button" class="location-option" role="option" data-name="${escapeHtml(location.name)}" data-admin="${escapeHtml(location.admin)}" data-latitude="${location.latitude}" data-longitude="${location.longitude}">
        <strong>${escapeHtml(location.name)}</strong><span>${escapeHtml(location.admin)}</span>
      </button>`).join('') : '<div class="location-option"><span>No matching location found.</span></div>';
    results.hidden = false;
    $('#locationInput').setAttribute('aria-expanded', 'true');
  } catch (error) {
    $('#locationHint').textContent = error.message;
  }
}

$('#locationInput').addEventListener('input', (event) => {
  state.location = null;
  clearTimeout(state.searchTimer);
  state.searchTimer = setTimeout(() => searchLocations(event.target.value), 300);
});

$('#locationResults').addEventListener('click', (event) => {
  const option = event.target.closest('.location-option[data-latitude]');
  if (!option) return;
  setLocation({ name: option.dataset.name, admin: option.dataset.admin, latitude: Number(option.dataset.latitude), longitude: Number(option.dataset.longitude) });
});

$('#useLocation').addEventListener('click', () => {
  const button = $('#useLocation');
  if (!navigator.geolocation) { $('#locationHint').textContent = 'Location access is unavailable in this browser.'; return; }
  button.disabled = true; button.textContent = 'Locating…';
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => { setLocation({ name: 'Current location', admin: '', latitude: coords.latitude, longitude: coords.longitude }); button.disabled = false; button.textContent = 'Use my location'; },
    () => { $('#locationHint').textContent = 'Location permission was not granted. Search for your city instead.'; button.disabled = false; button.textContent = 'Use my location'; },
    { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
  );
});

document.querySelectorAll('.number-control button').forEach((button) => button.addEventListener('click', () => {
  const input = $('#householdSize');
  input.value = Math.max(1, Math.min(20, Number(input.value) + Number(button.dataset.step)));
  $('#householdOutput').textContent = input.value;
}));

function renderList(selector, items) {
  $(selector).innerHTML = items.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
}

function renderChecklist(items) {
  $('#emergencyList').innerHTML = items.map((item, index) => `<label class="check-item"><input type="checkbox" data-index="${index}" /><span>${escapeHtml(item)}</span></label>`).join('');
  updateChecklist();
}

function updateChecklist() {
  const boxes = [...document.querySelectorAll('#emergencyList input')];
  $('#checkProgress').textContent = `${boxes.filter((box) => box.checked).length} / ${boxes.length} packed`;
}

$('#emergencyList').addEventListener('change', updateChecklist);

function renderPlan(data) {
  state.plan = data;
  const { weather, plan } = data;
  $('#resultHeadline').textContent = plan.headline;
  $('#resultSummary').textContent = plan.summary;
  $('#riskBanner').dataset.level = weather.risk.level;
  $('#riskLevel').textContent = weather.risk.level.toUpperCase();
  $('#riskLabel').textContent = weather.risk.label;
  $('#riskReasons').textContent = weather.risk.reasons.join(' · ');
  $('#updatedAt').textContent = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(weather.updatedAt));
  $('#rain24').textContent = weather.summary.rain24h;
  $('#rainChance').textContent = `${weather.summary.maxProbability}%`;
  $('#maxWind').textContent = weather.summary.maxWind;
  $('#temperature').textContent = `${Math.round(weather.current.temperature)}°C`;
  $('#humidity').textContent = `${Math.round(weather.current.humidity)}% humidity`;
  $('#forecastStrip').innerHTML = weather.daily.map((day) => `<div class="forecast-day"><b>${weatherSymbol(day.weatherCode)}</b><strong>${new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric' }).format(new Date(`${day.date}T12:00:00`))}</strong><span>${Math.round(day.rain)} mm · ${Math.round(day.probability)}%</span></div>`).join('');
  $('#modelBadge').textContent = `Generated by ${data.model.split('/').pop().replace(':free', '')}`;
  renderList('#beforeList', plan.before); renderList('#duringList', plan.during); renderList('#afterList', plan.after);
  renderList('#travelList', plan.travelAdvisory); renderList('#familyList', plan.familyGuidance); renderList('#helpList', plan.localHelp);
  renderChecklist(plan.emergencyChecklist);
  $('#results').hidden = false;
  $('#results').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

$('#planForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const error = $('#formError');
  if (!state.location) { error.textContent = 'Search and select your location before generating a plan.'; error.hidden = false; $('#locationInput').focus(); return; }
  error.hidden = true;
  const button = $('#generateButton');
  const original = button.innerHTML;
  button.disabled = true; button.querySelector('span').textContent = 'Reading the forecast…';
  try {
    const payload = {
      place: $('#locationInput').value, latitude: state.location.latitude, longitude: state.location.longitude,
      householdSize: Number($('#householdSize').value), homeType: $('#homeType').value, travelMode: $('#travelMode').value,
      phase: $('#phase').value, language: $('#language').value, hasChildren: $('#hasChildren').checked,
      hasSeniors: $('#hasSeniors').checked, hasPets: $('#hasPets').checked, medicalNeeds: $('#medicalNeeds').value, notes: $('#notes').value
    };
    const response = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not create your plan.');
    renderPlan(data);
  } catch (failure) {
    error.textContent = failure.message; error.hidden = false;
  } finally { button.disabled = false; button.innerHTML = original; }
});

$('#copyPlan').addEventListener('click', async () => {
  if (!state.plan) return;
  const { place, weather, plan } = state.plan;
  const section = (title, items) => `${title}\n${items.map((item) => `• ${item}`).join('\n')}`;
  const text = `${plan.headline}\n${place} · ${weather.risk.level.toUpperCase()} forecast-based risk\n\n${plan.summary}\n\n${section('BEFORE', plan.before)}\n\n${section('DURING', plan.during)}\n\n${section('AFTER', plan.after)}\n\n${section('EMERGENCY CHECKLIST', plan.emergencyChecklist)}\n\nAI-assisted guidance; follow official local alerts.`;
  await navigator.clipboard.writeText(text);
  $('#copyPlan').textContent = 'Copied!'; setTimeout(() => $('#copyPlan').textContent = 'Copy plan', 1500);
});

$('#printPlan').addEventListener('click', () => window.print());
