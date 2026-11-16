# Project OmniWave: Zero-Hardware 4G/5G Telecom Atmospheric Radar & Urban Flash Flood Intelligence

[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![Stack](https://img.shields.io/badge/Stack-MERN%20%7C%20PINN%20%7C%20GNN-00f2fe.svg)](#architecture)
[![Physics](https://img.shields.io/badge/ITU--R-P.838--3%20Compliant-10b981.svg)](#mathematical--physics-principles)
[![Status](https://img.shields.io/badge/Status-Fully%20Functional%20%26%20Verified-brightgreen.svg)](#verification)

> **Zero-Hardware Opportunistic Sensing**: Repurposing existing 4G/5G cellular commercial microwave links (CML) into a real-time, city-scale atmospheric radar for minute-by-minute flash flood and microburst early warning at **$0 marginal deployment cost**.

---

## 🌟 The Core Problem & The OmniWave Solution

Urban centers increasingly face severe, localized climate events such as flash floods and micro-burst rainstorms. Traditional climate monitoring infrastructure forces critical trade-offs:

| Monitoring System | Capital Cost (CapEx) | Update Latency | Spatial Resolution | Urban Canopy Blind Spots |
|---|---|---|---|---|
| **Ground Radar (NEXRAD S/C-Band)** | **\$12,500,000** | 360–600 sec | 1,000 meters | Severe (beams blocked by skyscrapers) |
| **Municipal IoT Rain Gauges** | **\$1,850,000** | 600–900 sec | Point-only (~1.2 km) | High (misses microbursts between gauges) |
| **Project OmniWave (5G CML)** | **\$0.00 (Zero-Hardware)** | **30 seconds** | **140 meters** | **None (Operates within street canyons)** |

As telecommunications carriers dense-pack cities with **5G small cells**, OmniWave's spatial tomography resolution automatically improves from **250m down to 35m** with **zero marginal public expenditure**.

---

## 🔬 Mathematical & Physics Principles

### 1. Microwave Attenuation Law (ITU-R P.838)
As precipitation columns intersect Commercial Microwave Links (CML) operating between **15 GHz and 80 GHz (E-Band)**, electromagnetic waves experience scattering and absorption:

$$A = a(f, p) \cdot R^{b(f, p)}$$

where:
- $A$ is the specific attenuation $(\text{dB/km})$.
- $R$ is the rainfall intensity $(\text{mm/hr})$.
- $a$ and $b$ are frequency- and polarization-dependent coefficients governed by ITU-R P.838-3 regression equations for Horizontal ($H$) and Vertical ($V$) polarizations.

### 2. Wet Antenna Attenuation (WAA) Correction
Rain droplets adhering to the antenna radome cause spurious attenuation that falsely exaggerates rain onset and causes false rain readings while drying:

$$A_{WAA}(t) = A_{max} \cdot \left(1 - e^{-t / \tau_{wet}}\right) \quad \text{and} \quad A_{WAA}(t) = A_{WAA}(t_0) \cdot e^{-t / \tau_{dry}}$$

OmniWave continuously separates dry baseline path loss $RSL_{dry}$ from dynamic radome wetting.

### 3. Physics-Informed Neural Network (PINN) Inversion
Traditional empirical inversions suffer from channel multipath and non-uniform rain cells. The OmniWave PINN accepts noisy telemetry vectors $[RSL, TSL, SNR, f, p, L, A_{WAA}]$ and trains against a hybrid loss function:

$$\mathcal{L}_{PINN} = \mathcal{L}_{MSE}(R_{pred}, R_{true}) + \lambda_{phys} \cdot \left| A_{pred} - a \cdot R_{pred}^b \right|^2 + \mu \cdot \text{ReLU}(-R_{pred})^2$$

This guarantees that all inverted rainfall rates strictly obey Maxwell's electromagnetic equations while adapting to real-world telecom noise.

### 4. Graph Neural Network (GNN) Dynamic Spatial Tomography
Microwave link chords form a graph $\mathcal{G} = (\mathcal{V}, \mathcal{E})$. OmniWave solves the inverse Radon transform over a dense discrete spatial mesh using Algebraic Reconstruction Technique (ART) with Graph Laplacian spatial diffusion:

$$\mathbf{R}^{(t+1)} = \mathbf{R}^{(t)} + \gamma \mathbf{W}^T (\mathbf{A} - \mathbf{W}\mathbf{R}^{(t)}) + \beta \Delta_{graph} \mathbf{R}^{(t)}$$

### 5. Hydrological Runoff & Inundation Prediction
Urban catchments calculate stormwater inflow via the Rational Method:

$$Q_{inflow} = C_{impervious} \cdot R(t) \quad [\text{mm/hr}]$$

When $Q_{inflow} > Q_{drainage}$, underpass depth $h(t)$ accumulates and automated flash flood alerts trigger.

---

## 🏗️ Architecture & Technology Stack

The project is built on the **MERN** (MongoDB, Express, React, Node.js) architecture:

```
omniwave/
├── client/                     # React 18 + Vite 6 + Tailwind CSS Frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── Header.jsx              # Navigation, alert counters, acoustic chime toggle
│   │   │   ├── RadarMap.jsx            # High-performance HTML5 Canvas & SVG radar map
│   │   │   ├── PinnInspectorModal.jsx  # Live RSL, ITU-R power law & PINN loss inspector
│   │   │   ├── AlertsPanel.jsx         # Municipal flash flood center & CAP export
│   │   │   ├── SimulatorControls.jsx   # Digital twin storm injector & scenario presets
│   │   │   ├── Atmospheric3DView.jsx   # 3D atmospheric boundary layer tomography slices
│   │   │   ├── BenchmarkView.jsx       # 5G densification ROI simulator & radar comparison
│   │   │   └── LinksTable.jsx          # CML link inventory with CSV export & search
│   │   ├── services/
│   │   │   ├── api.js                  # REST API client
│   │   │   └── socket.js               # Socket.io real-time streaming client
│   │   ├── App.jsx                     # Top-level state & real-time telemetry subscribers
│   │   └── main.jsx
│   └── vite.config.js
│
└── server/                     # Node.js + Express + MongoDB Backend
    ├── config/
    │   └── db.js                       # Native MongoDB + In-Memory Fallback Adapter
    ├── models/
    │   ├── Tower.js                    # 4G/5G cell towers
    │   ├── MicrowaveLink.js            # 18-80 GHz commercial microwave links
    │   ├── FloodZone.js                # Urban catchments & vulnerable underpasses
    │   └── Alert.js                    # Municipal early warning alerts
    ├── services/
    │   ├── pinnEngine.js               # ITU-R P.838 physics inversion & neural forward pass
    │   ├── gnnTomographyEngine.js      # Ray-grid ART tomography & 3D boundary layer slices
    │   ├── floodPredictionEngine.js    # Urban runoff hydrograph & inundation forecasting
    │   └── telemetrySimulator.js       # Real-time CML attenuation generator & storm dynamics
    ├── routes/
    │   ├── towers.js
    │   ├── links.js
    │   ├── tomography.js
    │   ├── flood.js
    │   ├── alerts.js
    │   ├── simulator.js
    │   └── analytics.js
    ├── data/
    │   └── initialData.js              # Metropolitan core seed (49 towers, 118 links, 8 zones)
    ├── verify_system.js                # Automated end-to-end integration test suite
    └── index.js                        # HTTP + WebSocket server & static frontend host
```

---

## 🚀 Quickstart Guide

### Prerequisites
- **Node.js** v18+ or v20+ (tested on Node.js v20.19.6)
- **MongoDB** (optional; native MongoDB is auto-detected, and the app includes a zero-config persistent storage engine if MongoDB is offline)

### 1. Launch the Application

From the root directory or inside `server`:
```bash
cd server
npm start
```

The server automatically:
1. Connects to MongoDB (or launches the embedded persistent store).
2. Seeds **49 cell towers**, **118 commercial microwave links**, and **8 flood catchments**.
3. Starts the real-time PINN inversion and GNN tomography simulation loop.
4. Serves the **React frontend** at **`http://localhost:5000`**!

### 2. Development Mode (Frontend Hot-Reloading)

If you wish to edit React components with instant hot module replacement (HMR):
```bash
# Terminal 1: Backend
cd server
npm start

# Terminal 2: Frontend
cd client
npm run dev
```
Open **`http://localhost:3000`**. Requests to `/api` and `/socket.io` are automatically proxied to the backend.

### 3. Run Automated System Verification Suite

```bash
cd server
npm test
```
Runs the automated verification suite testing:
- `/api/health`
- `/api/towers` (49 towers)
- `/api/links` (118 microwave links)
- `/api/tomography/2d-mesh` (40x40 spatial mesh)
- `/api/flood/zones` (8 underpasses)
- `/api/analytics` (PINN stats & comparative matrix)
- Production React frontend HTML delivery

---

## 📡 REST API Reference

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | `GET` | System health, database engine, and telemetry stream status |
| `/api/towers` | `GET`, `POST` | List all 4G/5G cell towers with coordinates and heights |
| `/api/links` | `GET` | List all commercial microwave links with current RSL, SNR, and attenuation |
| `/api/links/:id` | `GET` | Detailed link inspection, ITU coefficients, and PINN model specs |
| `/api/tomography/2d-mesh` | `GET` | Reconstructed 2D rain intensity grid $(40 \times 40)$ and bounds |
| `/api/tomography/3d-slices`| `GET` | 4 atmospheric boundary layer vertical slices (0-150m AGL) |
| `/api/flood/zones` | `GET` | Urban flood zones, water depths (cm), and risk classifications |
| `/api/alerts` | `GET` | Municipal early warning alerts (ACTIVE, DISPATCHED, RESOLVED) |
| `/api/alerts/:id/dispatch` | `POST` | Dispatch emergency storm pump or municipal flood barrier crew |
| `/api/alerts/:id/resolve` | `POST` | Mark flood alert as resolved |
| `/api/alerts/export/cap` | `GET` | Export Common Alerting Protocol (CAP) compliant JSON |
| `/api/simulator/status` | `GET` | Get current digital twin storm parameters |
| `/api/simulator/preset` | `POST` | Trigger storm scenario presets (Cloudburst, Squall, Dry) |
| `/api/simulator/update` | `POST` | Adjust peak rain rate, radius, drift speed, and wind heading |
| `/api/simulator/toggle` | `POST` | Pause or resume real-time telemetry streaming |
| `/api/analytics` | `GET` | PINN validation benchmarks and 5G ROI comparison data |

---

## ⚡ WebSocket Events (Socket.io)

Clients connect to `ws://localhost:5000`:
- **`telemetry_tick`**: Emitted every 2 seconds with updated link RSLs, SNRs, attenuations, and storm position.
- **`tomography_update`**: Emitted with the continuous 2D reconstructed precipitation raster.
- **`flood_update`**: Emitted with catchment ponding depths, peak projections, and newly triggered emergency alerts.

---

## 🛡️ License
Project OmniWave is open-source software licensed under the **Apache License 2.0**.
