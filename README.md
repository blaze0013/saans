# Saans: know what you breathe

**Saans** (Hindi/Bengali for "breath") is a GenAI-powered assistant that helps families and communities get through severe winter smog and urban air pollution. It turns clean air into a **daily breathing budget** for every family member, shows exactly how each choice changes it, and explains the direct impact in plain language.

Built for the **Hack2skill virtual prompt war**, challenge: *"Create a GenAI-powered assistant that helps families and communities navigate severe winter smog and urban air pollution."*

> Saans is an educational tool, not a medical device. It does not diagnose or treat any condition. If you or a family member have symptoms, talk to a doctor.

---

## Why Saans is different

Most smog apps show an AQI number and a list of generic tips. Saans does three things differently:

1. **A personal breathing budget.** Exposure is calculated per person (child, adult, senior, asthma) from hourly PM2.5, activity and time spent indoors or outdoors.
2. **A Home Air Twin.** A room-level indoor air simulator. Close a window, switch on a purifier or a DIY box-fan filter, change how you cook, and watch indoor PM2.5 respond live.
3. **The maths is code, the explanation is AI.** All numbers come from a deterministic engine. Gemini only writes the plan and the explanations, and it is not allowed to invent figures. Its output uses placeholders that the UI fills from engine results.

## Features

- Live outdoor PM2.5 and AQI with a 48-hour hourly forecast, plus the best and worst 2-hour windows to go outside
- Household profiles (children, seniors, asthma, pregnancy), commute mode, home and cooking setup
- **Today vs Smart Day** impact card: total µg inhaled saved, percent reduction, and a rough cigarette equivalent
- **Home Air Twin** with window, purifier, DIY filter, cooking and incense or coil controls and a 24-hour indoor vs outdoor chart
- Top 3 highest-impact indoor hacks ranked by µg saved
- AI **Today's Plan** and sustainable alternatives, tailored to each family member and available in English and Hindi
- **Ask Saans**: a grounded Q&A chat with a medical-advice guardrail
- **Block Brief**: a shareable WhatsApp text and printable one-pager for a housing society, school or neighbourhood
- Weekly **Breath Saved** tracker with streaks
- **Demo mode** with bundled sample data so it works offline

## How it works

### Architecture

```mermaid
flowchart LR
    U["Family or community user"] --> UI["React app: Dashboard, Home Air Twin, Block Brief"]
    UI --> OM["Open-Meteo APIs: geocoding, air quality, weather"]
    OM --> ENG["Deterministic exposure engine"]
    UI --> ENG
    ENG -->|"action ids and before/after numbers"| API["Express proxy: /api/plan and /api/ask"]
    API --> G["Gemini model"]
    G -->|"JSON with placeholders only"| VAL["Validator: no numbers, known action ids, retry once"]
    VAL --> UI
    ENG -->|"every number shown comes from here"| UI
    UI --> LS[("localStorage")]
```

### Workflow

```mermaid
flowchart TD
    A["Set city and household"] --> B["Fetch 48h PM2.5 and weather"]
    B --> C{"Live data available?"}
    C -- "No" --> D["Use bundled demo data"]
    C -- "Yes" --> E["Build hourly exposure slots"]
    D --> E
    E --> F["Simulate indoor air with mass balance"]
    F --> G["Rank actions by µg saved"]
    G --> H["Gemini writes plan, numbers as placeholders"]
    H --> I{"Validation passed?"}
    I -- "No, retry once" --> H
    I -- "Still failing" --> J["Fallback demo plan"]
    I -- "Yes" --> K["UI fills numbers from engine"]
    J --> K
    K --> L["Today vs Smart Day summary"]
    L --> M["Home Air Twin what-if sliders"]
    L --> N["Block Brief for community"]
    L --> O["Weekly Breath Saved tracker"]
```

### The exposure engine (`src/engine`)

```text
Dose (µg)      = PM2.5 (µg/m³) × ventilation rate (m³/min) × minutes
Ventilation    = by activity (sleep, rest, light, walking, cycling), scaled by age group
Risk weight    = child, senior, asthma multipliers (capped), used only to rank actions
Indoor model   = Css = (ACH × P × Cout + S/V) / λ,   λ = ACH + k + CADR/V
                 Cin(t+1) = Css + (Cin(t) − Css) · e^(−λ)      (hourly step)
Cigarette eq.  = 24h time-weighted average PM2.5 / 22          (rough heuristic)
```

Emission rates, penetration (P) and deposition (k) are literature-informed approximations. The cigarette equivalent is a communication aid, not a health measurement.

### The AI guardrail

Gemini receives only structured data: the household profile, the forecast and the engine's before/after results. It must return JSON that refers to engine action IDs and uses placeholders such as `{{saved:ACTION_ID}}` instead of numbers. The server validator rejects any response with unknown action IDs or unit-bearing numerals, retries once, and then falls back to a demo plan.

## Tech stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, Recharts
- **Backend:** Node.js, Express proxy (keeps the API key off the client)
- **AI:** Gemini via the Google GenAI SDK (model set with `GEMINI_MODEL`)
- **Data:** Open-Meteo Geocoding, Air Quality and Forecast APIs (no API key needed)
- **Testing:** Vitest for the exposure engine
- **Storage:** `localStorage` for profiles, Home Air Twin state and the weekly tracker

## Getting started

### Prerequisites

- Node.js 18 or newer and npm
- A Gemini API key (from Google AI Studio)

### Run locally

```bash
# 1. Clone
git clone https://github.com/blaze0013/saans.git
cd saans

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
# open .env and add your Gemini API key

# 4. Start the app (frontend and server together)
npm run dev
```

Open the URL printed in the terminal (usually `http://localhost:5173`).

No API key or no internet? Switch on **Demo mode** in the header to explore the app with bundled sample data.

### Environment variables

| Variable | Description | Example |
|---|---|---|
| `GEMINI_API_KEY` | Your Gemini API key (server only, never exposed to the browser) | `your-key-here` |
| `GEMINI_MODEL` | Model used for `/api/plan` and `/api/ask` | `gemini-4-hydrogen` |
| `PORT` | Port for the Express server | `3001` |

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts Vite and the Express server together |
| `npm test` | Runs the engine unit tests (Vitest) |
| `npm run build` | Type-checks and builds the production bundle |
| `npm run preview` | Serves the production build locally |

## Project structure

```text
saans/
├── server/          Express proxy, Gemini calls, prompt files, response validator
├── src/
│   ├── engine/      Deterministic exposure and indoor-air maths, with tests
│   ├── services/    Open-Meteo client, demo data, AI client, localStorage
│   ├── components/  Dashboard, Home Air Twin, AI coach, Ask Saans, Block Brief, tracker
│   └── types/       Shared TypeScript interfaces
├── index.html
└── .env.example
```

## Deployment

The API routes are structured so they can run as serverless functions. Deploy the frontend and routes to **Vercel**, or run the Express server on **Render**, and set `GEMINI_API_KEY`, `GEMINI_MODEL` and `PORT` in the host's environment settings. Never commit your `.env` file.

## Limitations

- Outdoor values from Open-Meteo are **model-based estimates**, not ground-sensor readings. Use the "Use my local reading" PM2.5 override if you have a monitor.
- Indoor emission, penetration and deposition values are simplified approximations.
- The cigarette equivalent is a rough heuristic.
- Saans gives educational guidance only and does not replace medical advice.

## Data sources

- [Open-Meteo](https://open-meteo.com/) Geocoding, Air Quality and Weather Forecast APIs

## Acknowledgements

Built with Google Antigravity for the Hack2skill virtual prompt war.
