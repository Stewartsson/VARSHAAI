# SMART INDIA HACKATHON 2026

# Problem Statement ID – SIH26071

# Problem Statement Title- 
  AI/ML-Based Integrated heavy rainfall Early Warning and Inundation Prediction System using Satellite, Radar, observational Weather and numerical weather prediction model data.

# Theme - Disaster Management

# PS Category - Software

# Team ID- 164865

# Team Name - IntelliX Titans 

# VARSHA AI

AI/ML-Based Integrated Heavy Rainfall Early Warning and Inundation Prediction System.

## Prototype architecture
- Frontend: React + Vite + Leaflet-ready dashboard
- Backend: FastAPI
- Prototype data: simulated meteorological/radar/satellite/NWP feeds
- Next integration: operational satellite, radar, observation and NWP adapters

## Run backend
```bash
cd backend
python -m venv .venv
# activate the environment
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Run frontend
```bash
cd frontend
npm install
npm run dev
```
## Live Website Link
```bash
https://varshaai-4js6.onrender.com/
```

# 🌧️ VARSHAAI

# AI/ML-Based Integrated Heavy Rainfall Early Warning and Inundation Prediction System

> **Observe. Predict. Simulate. Validate. Alert.**

VARSHAAI is an AI/ML-powered integrated disaster intelligence platform designed to provide early warning for heavy rainfall and predict rainfall-induced inundation using multi-source meteorological, satellite, radar, observational, numerical weather prediction and geospatial data.

The system integrates satellite observations, Doppler Weather Radar, Automatic Weather Stations (AWS), Automatic Rain Gauges (ARG), Numerical Weather Prediction (NWP), Digital Elevation Models (DEM), Land Use/Land Cover (LULC), drainage networks and historical observations.

VARSHAAI transforms heterogeneous environmental data into a common analysis framework and applies AI-based rainfall forecasting, NWP post-processing, rainfall-runoff analysis, inundation prediction, validation and risk-based alert generation.

The final output is presented through an interactive web-based disaster command center that allows users to understand rainfall conditions, forecast rainfall, flood risk, validation results and alerts from a single interface.

---

# 📌 SIH PROBLEM STATEMENT

**Problem Statement ID:** SIH26071

**Title:**

> AI/ML-Based Integrated Heavy Rainfall Early Warning and Inundation Prediction System using Satellite, Radar, Observational Weather and Numerical Weather Prediction Model Data

**Organization:** Ministry of Earth Sciences (MoES)

**Department:** India Meteorological Department (IMD)

**Category:** Software

**Theme:** Disaster Management

**Primary Demonstration Region:** Chennai District, Tamil Nadu, India

---

# 🚨 PROBLEM

Heavy rainfall events can rapidly create urban flooding, waterlogging, infrastructure damage, transportation disruption and risks to human life.

The major challenge is that weather and environmental information is distributed across different sources.

Satellite systems provide large-area observations.

Weather radar provides high-resolution precipitation information.

AWS and ARG stations provide ground-level measurements.

NWP systems provide future atmospheric conditions.

DEM, drainage and LULC datasets describe the physical environment.

However, these sources operate at different:

- Spatial resolutions
- Temporal resolutions
- Coordinate systems
- Data formats
- Measurement characteristics
- Quality levels

Therefore, simply collecting the data is not enough.

The real challenge is to create a unified system that can:

1. Collect multi-source data.
2. Clean and validate the data.
3. Harmonize spatial resolutions.
4. Harmonize temporal resolutions.
5. Forecast heavy rainfall.
6. Correct NWP forecast biases.
7. Predict rainfall-induced inundation.
8. Validate the predictions.
9. Generate meaningful alerts.
10. Present all information to disaster-management authorities.

VARSHAAI addresses this complete chain.

---

# 💡 SOLUTION

VARSHAAI follows an end-to-end disaster intelligence architecture.

The system follows the principle:

```text
OBSERVE
   ↓
UNDERSTAND
   ↓
PREDICT
   ↓
SIMULATE
   ↓
VALIDATE
   ↓
ALERT
   ↓
ACTION
```

The prototype intentionally labels simulated values. Replace the adapter layer with verified data providers before operational use.


---

# 🚀 Production Modules & Feature Expansions

Beyond the baseline hydrological prototype, VARSHAAI includes full-stack live telemetry fusion, satellite Earth observation layers, AI computer-vision crowdsourced triage, inclusive citizen alerts, urban drainage simulation, and Google Cloud Firebase Firestore persistence.

---

## 1. Live Data Integration & Dual-Provider Weather Fusion

- **Dual-Provider Atmospheric Engine (`backend/app/data_sources/weather.py`):** Concurrently fuses **Open-Meteo WMO** telemetry (`forecast`, `dwd-icon`, `gfs`) with **OpenWeatherMap API** (`OPENWEATHER_API_KEY`) via `asyncio.gather`, computing harmonized precipitation intensities (`effective_rainfall_mm`) across Indian metros with a 90-second cache.
- **Secure Tile Proxy (`backend/app/main.py`):** Exposes `/api/tiles/openweather/{layer}/{z}/{x}/{y}.png` (`precipitation_new`, `clouds_new`, `wind_new`, `temp_new`, `pressure_new`) so OpenWeatherMap API keys remain strictly server-side while gracefully falling back to a 1x1 transparent PNG when unconfigured.
- **Live Cloud Adapter Telemetry (`/api/integrations/status`):** Reports live readiness of `Open-Meteo`, `NASA GIBS`, `RainViewer`, `OpenWeatherMap`, `Fast2SMS`, `IMD`, `MOSDAC`, and the local `HistGradientBoostingRegressor` post-processor model (`rainguard_nwp_postprocessor.joblib`).
- **IMD & MOSDAC Operational Adapters (`backend/app/data_sources/`):** Includes modular hooks for official `IMD_API_TOKEN`, `IMD_JWT_TOKEN`, `IMD_API_KEY`, and `MOSDAC_CREDENTIALS` alongside `INSAT-3DR HEM`, `DWR Radar`, and `NWP` pipelines.

---

## 2. NASA GIBS Live Satellite, Ocean & Atmospheric Maps

- **6-Band Earth Observation Observatory (`frontend/src/components/LiveSatelliteMaps.jsx`):**
  1. **Visible (Cloud) Map:** `NASA EOSDIS GIBS` Suomi-NPP `VIIRS_SNPP_CorrectedReflectance_TrueColor` (`GoogleMapsCompatible_Level9`) + RainViewer satellite overlay.
  2. **Thermal / Infrared (IR) Map:** `NASA GIBS` `MODIS_Terra_Cloud_Top_Temp_Day` (`Level6`) + RainViewer Global IR cloud-top temperatures.
  3. **Water Vapor Map:** `NASA GIBS` `MODIS_Terra_Water_Vapor_5km_Day` (`Level6`) tracking mid-to-upper tropospheric moisture plumes.
  4. **Wind & Weather Overlays:** Live **RainViewer** Doppler precipitation radar fused with server-proxied **OpenWeatherMap** precipitation tiles (`/api/tiles/openweather/precipitation_new`).
  5. **Ocean & Marine Map:** `NASA JPL` `GHRSST_L4_MUR_Sea_Surface_Temperature` (`Level7`) layered over Esri `World_Ocean_Base` for cyclone intensification and Bay of Bengal / Arabian Sea SST monitoring.
  6. **Aerosol & Nighttime Lights Map:** `NASA GIBS` `VIIRS_Black_Marble` (`Level8`) combined with `MODIS_Terra_Aerosol` (`Level6`) optical depth.
- **Command Center Interactive Map (`frontend/src/components/MapView.jsx`):** Supports **Cosmic Radar**, **Live Precip** (OpenWeatherMap Proxy + RainViewer + NASA `IMERG_Precipitation_Rate`), **NASA Satellite** (VIIRS TrueColor), and **Cyber Dark** modes.
- **Regional Synoptic Presets & Scrubber:** One-click presets (`All-India`, `Bay of Bengal & Chennai`, `Arabian Sea & Mumbai`, `Delhi & Northern Plains`, `Kolkata & Sundarbans Delta`), opacity slider, and animated 2-hour timelapse playback.

---

## 3. National Multi-City Radar Grid (`frontend/src/components/CityHub.jsx` & `backend/app/cities_service.py`)

Parallel real-time hydrological monitoring across 5 major Indian metropolitan basins:
- **Chennai** (Adyar / Cooum / Velachery Basin — Sriharikota / NIOT DWR)
- **Mumbai** (Mithi Basin / Milan Subway / Hindmata — Colaba & Veravali DWR)
- **Delhi (NCR)** (Yamuna Floodplain / ITO / Minto Bridge — Palam & Mausam Bhavan DWR)
- **Hyderabad** (Musi Basin / Tolichowki / Begumpet — Begumpet DWR)
- **Kolkata** (Hooghly / East Kolkata Wetlands / Thanthania — New Town Rajarhat DWR)

Risk tiers align dynamically with live current + 3-hour precipitation under IMD thresholds (`GREEN < 2.5 mm/hr`, `YELLOW 2.5–15 mm/hr`, `ORANGE 15–35 mm/hr`, `RED >= 35 mm/hr`).

---

## 4. Tactile Alert Center, Fast2SMS Dispatch & Vernacular Voice/IVR (`AlertCenter.jsx` & `CitizenAlert.jsx`)

- **OASIS CAP 1.2 XML Generator:** Produces standards-compliant CAP 1.2 XML payloads dynamically synced to the active metro's live weather or 180 mm/hr Cloudburst Simulation mode.
- **QR Code Handset Proof & Standalone Portal (`?page=citizen-alert`):** Judges and emergency responders can scan live QR codes to receive pre-filled WhatsApp evacuation directions or launch the mobile **Citizen Evacuation Terminal** (`CitizenAlert.jsx`) complete with shelter elevation, safe corridor routing, and emergency civil-defense siren feedback.
- **Live SMS Gateway & URI Handshake (`POST /api/alert/dispatch`):** Integrates `Fast2SMS` (`https://www.fast2sms.com/dev/bulkV2` via `FAST2SMS_API_KEY`, defaulting `FAST2SMS_ROUTE=q` or optional DLT `FAST2SMS_ROUTE=dlt`) with transparent fallback to zero-cost native handset `sms:` and WhatsApp URI handshakes.
- **Vernacular Voice & IVR Call Simulator:** Browser speech synthesis (`SpeechSynthesisUtterance`) and simulated incoming phone UI supporting **Tamil (`ta-IN`)**, **Telugu (`te-IN`)**, **Hindi (`hi-IN`)**, and **English (`en-IN`)** evacuation broadcasts.

---

## 5. Flood-Aware Safe Routing & "What-If" Drainage Stress (`UrbanSimulation.jsx`)

- **Dynamic Safe Routing Simulator:** Lets operators slide rainfall intensity from `0` to `120 mm/hr` (or click **Sync with Live Radar** using real Open-Meteo data) across **Chennai**, **Mumbai**, and **Delhi (NCR)**. When standing underpass water depth passes critical threshold (`>= 45 mm/hr`), direct corridors through chronic chokepoints (Velachery MRTS Subway, Milan Subway, Minto Bridge) turn blocked red while elevated AI bypass flyovers highlight in cyan.
- **Explainable "What-If" Drainage Clogging Panel (`POST /api/simulation/stress`):** Uses the **SCS-CN (Soil Conservation Service Curve Number)** runoff model paired with stormwater conveyance loss (`0–90%` silt/solid-waste clogging), coastal tidal lockage surge (`0.2–1.8 m`), and Antecedent Moisture Conditions (`AMC-I`, `AMC-II`, `AMC-III`) to compare pristine drainage (`0%` clogged) vs blocked infrastructure side-by-side.

---

## 6. Citizen "Snap & Verify" Crowdsourced AI Triage (`CrowdsourceTriage.jsx`)

- **In-Browser HTML5 Canvas Computer Vision (`analyzeImagePixelsForWater`):** Analyzes uploaded ground photos pixel-by-pixel for turbid floodwater reflection chroma (`waterRatio`), submerged horizon line height, and estimated inundation depth (`cvEstimatedDepthM`).
- **Live Radar & SCS-CN Anti-Spoof Cross-Check (`POST /api/triage/verify`):** Compares CV-estimated flood depth against live Doppler / Open-Meteo rainfall and urban runoff plausibility (`CN = 90`) at the incident's GPS coordinates — classifying genuine reports (`VERIFIED`), nominal dry checks (`SAFE_CLEAR`), or recycled fake media (`FLAGGED_SPOOF`).

---

## 7. Firebase Cloud Firestore Real-Time Storage (`varshaai-flood-grid`)

VARSHAAI persists operational telemetry, emergency dispatches, AI triage verifications, and hydrological simulations in **Google Cloud Firestore** using the **Modular Firebase Web SDK (`firebase` v13.5.0)** (`frontend/src/firebase.js`) and real-time `onSnapshot` listeners.

### Firestore Collections & Immutability Model
| Collection | Source Module(s) | Purpose & Stored Fields |
| :--- | :--- | :--- |
| `city_telemetry_snapshots` | `CommandCenter.jsx`, `CityHub.jsx`, `FirebaseCloudPanel.jsx` | Throttled (3-min per city) or on-demand 5-metro live weather snapshots (`city_id`, `precipitation_mm`, `temperature_c`, `humidity_percent`, `wind_speed_kmh`, `pressure_hpa`, `alert_level`, `data_source`, `mode`, `created_at`). |
| `cap_alert_dispatches` | `AlertCenter.jsx` | CAP 1.2 generations and WhatsApp/SMS dispatches (`dispatch_id`, `city_id`, `alert_level`, `channel`, `delivery_status`, privacy-masked `phone_masked`, `shelter_name`, `created_at`). |
| `crowdsourced_reports` | `CrowdsourceTriage.jsx` | Citizen upload AI Canvas CV depth, GPS (`lat`/`lon`), live radar rain, `verification_status`, `confidence_score`, and recommended action. |
| `drainage_simulations` | `UrbanSimulation.jsx` | Archived Safe Routing broadcasts & What-If drainage clogging scenarios (`city`, `scenario_type`, `rainfall_mm_hr`, `drain_clogging_percent`, `tide_surge_m`, `soil_amc`, `street_ponding_depth_m`, `risk_level`). |

### Cloud Security & Resilience Features
- **Silent Anonymous Authentication (`signInAnonymously`):** Operators and hackathon judges access the live dashboard with zero login friction while every Cloud Firestore session holds an authenticated `request.auth.uid`.
- **Prototype Security Rules (`firestore.rules`):** Enforces `request.auth != null`, `uid == request.auth.uid`, strict field allowlists (`hasOnlyAllowedFields`), numeric/enum range bounds, `created_at == request.time`, regex filtering rejecting unmasked raw phone numbers (`7+` digits), append-only immutability (`allow update, delete: if false;`), and a root default-deny fallback. Review and harden these prototype rules (e.g., adding Firebase App Check) before broad public production distribution.
- **In-App Cloud Telemetry Vault (`FirebaseCloudPanel.jsx`):** Available under **Data Intelligence -> Firebase Real-Time Telemetry Vault**, displaying live `onSnapshot` streams across all 4 collections, returned Firestore Document IDs, manual 5-metro sync trigger, runtime config override drawer, and direct Console inspection links.
- **UI Resiliency (`App.jsx`):** Synchronizes browser `history.pushState` / `popstate` across views for Header/Browser Back-Forward navigation and isolates views inside `PageErrorBoundary`.

---

## 8. FastAPI Backend Endpoints Summary (`backend/app/main.py`)

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Service health check |
| `/api/dashboard` | `GET` | Chennai live telemetry + system source & model status |
| `/api/integrations/status` | `GET` | Non-secret environment adapter & ML runtime readiness (`HistGradientBoosting` / `ConvLSTM` / `SCS-CN`) |
| `/api/tiles/openweather/{layer}/{z}/{x}/{y}.png` | `GET` | Server-side OpenWeatherMap map tile proxy (1x1 PNG fallback when unconfigured) |
| `/api/cities`, `/api/cities/{city_id}` | `GET` | Parallel 5-metro National Urban Flood Grid summary and 48h deep-dive |
| `/api/flood/risk`, `/api/flood/predict`, `/api/flood/demo` | `GET`/`POST` | Hydrodynamic flood classification, SCS-CN runoff, and DEM/LULC screening |
| `/api/alert/message`, `/api/alert/dispatch` | `GET`/`POST` | Formatted shelter evacuation alerts & live Fast2SMS / native URI dispatch |
| `/api/triage/verify` | `POST` | Crowdsourced photo CV depth + live Open-Meteo/OpenWeather + SCS-CN anti-spoof verification |
| `/api/simulation/stress` | `POST` | Explainable SCS-CN runoff under drain clogging and tidal lockage |
| `/api/sources`, `/api/models`, `/api/validation`, `/api/validation/summary`, `/api/alerts`, `/api/analyst`, `/api/pipeline/run` | `GET` | Ingestion statuses, model architectures, historical validation metrics, and end-to-end orchestration |

---

## 9. Environment Variables & Repository Structure

### Render Environment Configuration
- **Frontend Static Site (`frontend/`) Environment Variables:**
  ```env
  VITE_API_BASE_URL=https://varshaai-api.onrender.com
  VITE_FIREBASE_API_KEY=<your-firebase-web-api-key>
  VITE_FIREBASE_AUTH_DOMAIN=<your-project-id>.firebaseapp.com
  VITE_FIREBASE_PROJECT_ID=<your-project-id>
  VITE_FIREBASE_STORAGE_BUCKET=<your-project-id>.firebasestorage.app
  VITE_FIREBASE_MESSAGING_SENDER_ID=<your-sender-id>
  VITE_FIREBASE_APP_ID=<your-web-app-id>
  ```
- **Backend Web Service (`backend/`) Environment Variables (Optional Live Keys):**
  ```env
  OPENWEATHER_API_KEY=<your-openweathermap-key>
  FAST2SMS_API_KEY=<your-fast2sms-key>
  FAST2SMS_ROUTE=q
  ```
  *(Optional official govt adapters: `IMD_API_TOKEN`, `IMD_JWT_TOKEN`, `IMD_API_KEY`, `MOSDAC_CREDENTIALS`.)*

### Key Project Layout
```text
VARSHAAI/
├── firebase.json                       # Firebase CLI Firestore config
├── firestore.rules                     # Validated append-only Cloud Firestore security rules
├── firestore.indexes.json              # Firestore index definitions
├── backend/
│   ├── requirements.txt / requirements-render.txt
│   └── app/
│       ├── main.py                     # FastAPI server, tile proxy, triage, alerts & simulation APIs
│       ├── cities_service.py           # Parallel 5-metro radar & risk aggregation
│       ├── orchestrator.py             # End-to-end ingestion -> ML -> flood -> CAP pipeline
│       ├── data_sources/
│       │   ├── weather.py              # Dual Open-Meteo + OpenWeatherMap live fusion
│       │   ├── radar_service.py / imd_api.py / imd_observations.py / nwp_service.py
│       │   └── mosdac/                 # INSAT-3DR HEM satellite time-series APIs
│       ├── ml/                         # HistGradientBoosting NWP post-processing & flood pipeline
│       └── alerts/                     # Risk classifier & OASIS CAP 1.2 XML generator
└── frontend/
    ├── package.json                    # React 19, Vite 8, Leaflet, Recharts, Lucide, Firebase 13.5
    └── src/
        ├── App.jsx                     # History router & PageErrorBoundary isolation
        ├── api.js                      # Backend API base URL & fetch helper
        ├── firebase.js                 # Modular Firebase App, Anonymous Auth & Firestore writers/listeners
        └── components/
            ├── CommandCenter.jsx / MapView.jsx
            ├── DataIntelligence.jsx / SourceDetail.jsx / FirebaseCloudPanel.jsx
            ├── AIForecast.jsx / Inundation.jsx / Validation.jsx
            ├── AlertCenter.jsx / CitizenAlert.jsx
            ├── CityHub.jsx / LiveSatelliteMaps.jsx
            ├── UrbanSimulation.jsx / CrowdsourceTriage.jsx
            ├── Header.jsx / Sidebar.jsx
```
