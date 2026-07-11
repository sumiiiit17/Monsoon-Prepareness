# Monsoon Saathi

Monsoon Saathi is a GenAI-powered citizen preparedness assistant. It combines a live local forecast with household context to create a practical plan for before, during, and after severe monsoon weather.

## Why this is not a static demo

- Location search uses the live Open-Meteo Geocoding API.
- Weather values are fetched from Open-Meteo for the selected coordinates on every plan request.
- Risk level is calculated deterministically from the live 24-hour rain, probability, and wind forecast.
- The personalized plan is generated through a real OpenRouter call to `nvidia/nemotron-3-ultra-550b-a55b:free`.
- The UI renders no sample weather, fake alerts, or pre-written preparedness output.

## Challenge coverage

| Requirement | Implementation |
| --- | --- |
| Personalized preparedness | Household size, home type, travel, vulnerable members, medical/accessibility needs, and routine context |
| Weather-aware guidance | Live current conditions plus 24-hour and three-day forecast |
| Emergency checklist | Interactive, generated ready-bag checklist with packing progress |
| Travel advisories | Personalized by weather risk and usual travel mode |
| Safety recommendations | Before/during/after action timeline |
| Multilingual assistance | English, Hindi, Marathi, Bengali, Tamil, and Telugu generation |
| Real-time alerts | Forecast-derived readiness signal recalculated on every request |

The readiness signal is explicitly labelled as forecast-based guidance—not an official emergency warning.

## Run locally

Requires Node.js 20 or newer. No package installation is required because the app uses only built-in Node APIs.

```bash
cd /Users/sumitchoudhari/Desktop/promptwars/Monsoon-Prepareness
export OPENROUTER_API_KEY="your_new_openrouter_key"
npm start
```

Open [http://localhost:3000](http://localhost:3000).

Never commit an API key. If a key is pasted into chat, screenshots, source code, or GitHub, revoke it and create a new one at [OpenRouter Keys](https://openrouter.ai/keys).

Optional configuration:

```bash
export OPENROUTER_MODEL="nvidia/nemotron-3-ultra-550b-a55b:free"
export PORT=3000
```

## Deploy on Vercel

The repository includes Vercel-native functions at `/api/locations` and `/api/plan`. Connect the GitHub repository to Vercel, then add these variables under **Project Settings → Environment Variables**:

```env
OPENROUTER_API_KEY=your_new_openrouter_key
OPENROUTER_MODEL=nvidia/nemotron-3-ultra-550b-a55b:free
```

Redeploy after saving the variables. `vercel.json` allows up to 60 seconds for Nemotron generation. Do not add `PORT` on Vercel; the platform manages the function runtime.

## Test

```bash
npm test
```

The test suite covers risk thresholds, forecast summarization, request validation, generated-output validation, and OpenRouter response parsing without using mock data in the product UI.

## Architecture

```text
Browser
  ├── /api/locations ──> Open-Meteo geocoding
  └── /api/plan
        ├── validate household profile
        ├── fetch live Open-Meteo forecast
        ├── calculate deterministic readiness risk
        ├── call OpenRouter / NVIDIA Nemotron
        └── validate and return structured plan
```

The API key stays server-side. The server also provides request-size limits, basic generation rate limiting, strict input bounds, output validation, timeouts, no-store API responses, and browser security headers.

## Safety and data boundaries

- The app never invents current weather, shelters, phone numbers, road closures, or official alerts.
- User coordinates and household context are processed per request and are not stored.
- AI recommendations are separated visually from live forecast facts.
- Users are directed to IMD, NDMA, local authorities, and emergency services for official instructions.
- Forecast risk thresholds are product heuristics, documented in `lib/risk.js`; they are not government alert thresholds.

## Data and AI providers

- [Open-Meteo Forecast API](https://open-meteo.com/en/docs)
- [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api)
- [OpenRouter Chat Completions API](https://openrouter.ai/docs/api/reference/overview)
- [NVIDIA Nemotron 3 Ultra model card](https://build.nvidia.com/nvidia/nemotron-3-ultra-550b-a55b/modelcard)
