/**
 * Project OmniWave - Real-Time Telemetry & Storm Physics Simulator
 * Simulates telecom CML attenuation under dynamic urban weather fronts,
 * feeds the PINN inversion and GNN tomography engines, and streams over WebSockets.
 */

import { Tower } from '../models/Tower.js';
import { MicrowaveLink } from '../models/MicrowaveLink.js';
import { pinnEngine, getITURCoefficients, calculateWetAntennaLoss } from './pinnEngine.js';
import { gnnTomography } from './gnnTomographyEngine.js';
import { floodPredictionEngine } from './floodPredictionEngine.js';

class TelemetrySimulator {
  constructor() {
    this.io = null;
    this.timer = null;
    this.intervalMs = 2000; // 2-second simulation tick
    this.isRunning = false;

    // Storm Physics State
    this.storm = {
      active: true,
      name: 'Central Manhattan Severe Microburst',
      centerLat: 40.7350,
      centerLon: -73.9950,
      radiusKm: 2.2,
      peakIntensity_mm_h: 68.0,
      velocityKmH: 12.0,
      headingDeg: 55.0, // moving Northeast
      durationMinutes: 14,
      isDrying: false,
      convectiveCoreFactor: 1.35
    };

    // Cache of loaded towers and links for high-frequency ticks
    this.towersMap = {};
    this.links = [];
    this.tickCount = 0;
    this.waaState = new Map(); // linkId -> { isRaining, wetMin, dryMin }
  }

  setSocketIO(io) {
    this.io = io;
  }

  async initialize() {
    const rawTowers = await Tower.find();
    this.towersMap = {};
    for (const t of rawTowers) {
      this.towersMap[t.id] = t;
    }

    this.links = await MicrowaveLink.find();

    // Register all links in GNN Tomography ray-grid intersection matrix
    for (const link of this.links) {
      const nearTower = this.towersMap[link.nearTowerId];
      const farTower = this.towersMap[link.farTowerId];
      if (nearTower && farTower) {
        gnnTomography.registerLink(link, nearTower, farTower);
      }
    }

    console.log(`[Simulator] Initialized with ${rawTowers.length} cell towers and ${this.links.length} microwave links.`);
  }

  // Haversine distance in km
  haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    console.log('[Simulator] Real-time CML telemetry streaming engine started.');
    this.timer = setInterval(() => this.tick(), this.intervalMs);
  }

  stop() {
    this.isRunning = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    console.log('[Simulator] Simulation stopped.');
  }

  /**
   * Main simulation tick: moves storm, attenuates microwave links,
   * runs PINN inference, updates GNN tomography mesh, evaluates flood risk
   */
  async tick() {
    this.tickCount++;

    // 1. Advance storm position if active
    if (this.storm.active && this.storm.velocityKmH > 0) {
      const dtSeconds = this.intervalMs / 1000;
      const distTraveledKm = (this.storm.velocityKmH / 3600) * dtSeconds;
      const headingRad = (this.storm.headingDeg * Math.PI) / 180;

      // Approximate lat/lon translation
      const deltaLat = (distTraveledKm * Math.cos(headingRad)) / 111.0;
      const deltaLon = (distTraveledKm * Math.sin(headingRad)) / (111.0 * Math.cos(this.storm.centerLat * Math.PI / 180));

      this.storm.centerLat += deltaLat;
      this.storm.centerLon += deltaLon;

      // Wrap-around storm boundary if it drifts out of city bounds
      if (this.storm.centerLat > 40.815) this.storm.centerLat = 40.705;
      if (this.storm.centerLon > -73.930) this.storm.centerLon = -74.020;
    }

    // 2. Synthesize true microwave attenuation for each CML chord
    const updatedLinks = [];
    const linkTelemetryList = [];

    for (const link of this.links) {
      const nearTower = this.towersMap[link.nearTowerId];
      const farTower = this.towersMap[link.farTowerId];
      if (!nearTower || !farTower) continue;

      // Calculate true path attenuation through the Gaussian storm rain field
      const steps = 12;
      let integratedRain = 0;
      const sigmaKm = Math.max(0.5, this.storm.radiusKm / 2.0);

      if (this.storm.active && this.storm.peakIntensity_mm_h > 0) {
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const sampleLat = nearTower.latitude + t * (farTower.latitude - nearTower.latitude);
          const sampleLon = nearTower.longitude + t * (farTower.longitude - nearTower.longitude);

          const distToStormCenterKm = this.haversineKm(sampleLat, sampleLon, this.storm.centerLat, this.storm.centerLon);
          if (distToStormCenterKm < this.storm.radiusKm * 1.5) {
            const pointRain = this.storm.peakIntensity_mm_h * Math.exp(-(distToStormCenterKm * distToStormCenterKm) / (2 * sigmaKm * sigmaKm));
            integratedRain += pointRain;
          }
        }
        integratedRain = integratedRain / (steps + 1);
      }

      const isRainingOnLink = integratedRain > 0.5;

      // Update Wet Antenna Attenuation state
      let waa = this.waaState.get(link.id) || { isRaining: false, wetMin: 0, dryMin: 15 };
      if (isRainingOnLink) {
        waa.isRaining = true;
        waa.wetMin += (this.intervalMs / 60000);
        waa.dryMin = 0;
      } else {
        waa.isRaining = false;
        waa.dryMin += (this.intervalMs / 60000);
      }
      this.waaState.set(link.id, waa);

      const wetAntennaLoss = calculateWetAntennaLoss(waa.isRaining, waa.wetMin, waa.dryMin);

      // ITU true theoretical path loss
      const { a, b } = getITURCoefficients(link.frequencyGHz, link.polarization);
      const trueSpecificAtten = integratedRain > 0 ? a * Math.pow(integratedRain, b) : 0;
      const truePathAtten = trueSpecificAtten * link.lengthKm;

      // Add realistic telecom channel noise (multipath, thermal jitter +/- 0.25 dB)
      const noise = (Math.random() - 0.5) * 0.45;
      const measuredTotalAtten = Math.max(0, truePathAtten + wetAntennaLoss + noise);

      const measuredRSL = link.baselineRSL - measuredTotalAtten;
      const measuredSNR = Math.max(8.0, 35.0 - (measuredTotalAtten * 1.4) + (Math.random() - 0.5) * 1.2);

      // Run Physics-Informed Neural Network (PINN) inversion
      const pinnResult = pinnEngine.predict(link, measuredRSL, link.baselineRSL, wetAntennaLoss);

      // Update link record
      link.currentRSL = parseFloat(measuredRSL.toFixed(1));
      link.currentSNR = parseFloat(measuredSNR.toFixed(1));
      link.attenuation_dB = pinnResult.attenuation_dB;
      link.specificAttenuation_dB_km = pinnResult.specificAttenuation_dB_km;
      link.rainRate_mm_h = pinnResult.rainRate;
      link.pinnConfidence = pinnResult.pinnConfidence;
      link.wetAntennaAttenuation_dB = pinnResult.wetAntennaLoss_dB;
      link.status = measuredSNR < 10.0 ? 'degraded' : 'active';

      updatedLinks.push(link);
      linkTelemetryList.push({
        id: link.id,
        rsl: link.currentRSL,
        tsl: link.currentTSL,
        snr: link.currentSNR,
        atten: link.attenuation_dB,
        specAtten: link.specificAttenuation_dB_km,
        rainRate: link.rainRate_mm_h,
        confidence: link.pinnConfidence,
        lossMetrics: pinnResult.lossMetrics
      });
    }

    // 3. Reconstruct continuous 2D/3D rain field via GNN Tomography
    gnnTomography.reconstructRainField(updatedLinks, this.towersMap);

    // 4. Hydrological flood risk evaluation
    const { updatedZones, newAlerts } = await floodPredictionEngine.evaluateZones();

    // 5. Broadcast updates over Socket.io to connected frontend clients
    if (this.io) {
      // Send telemetry tick
      this.io.emit('telemetry_tick', {
        tick: this.tickCount,
        timestamp: new Date().toISOString(),
        storm: this.storm,
        activeLinksCount: updatedLinks.length,
        linksTelemetry: linkTelemetryList
      });

      // Send spatial tomography update
      this.io.emit('tomography_update', gnnTomography.exportHeatmapPayload());

      // Send flood zones and any emergency alerts
      this.io.emit('flood_update', {
        zones: updatedZones,
        newAlerts
      });
    }
  }

  // Preset scenarios
  setStormPreset(presetKey) {
    switch (presetKey) {
      case 'CLOUDBURST_SEVERE':
        this.storm = {
          active: true,
          name: 'Catastrophic Cloudburst (110 mm/h)',
          centerLat: 40.7320,
          centerLon: -73.9980,
          radiusKm: 2.8,
          peakIntensity_mm_h: 105.0,
          velocityKmH: 8.0,
          headingDeg: 40.0,
          durationMinutes: 25,
          isDrying: false,
          convectiveCoreFactor: 1.6
        };
        break;

      case 'FAST_SQUALL':
        this.storm = {
          active: true,
          name: 'Fast-Moving Convective Squall Line',
          centerLat: 40.7150,
          centerLon: -74.0150,
          radiusKm: 1.8,
          peakIntensity_mm_h: 65.0,
          velocityKmH: 26.0,
          headingDeg: 65.0,
          durationMinutes: 10,
          isDrying: false,
          convectiveCoreFactor: 1.3
        };
        break;

      case 'MICROBURST_ISOLATED':
        this.storm = {
          active: true,
          name: 'Supercell Microburst over Midtown',
          centerLat: 40.7520,
          centerLon: -73.9800,
          radiusKm: 1.4,
          peakIntensity_mm_h: 88.0,
          velocityKmH: 6.0,
          headingDeg: 90.0,
          durationMinutes: 18,
          isDrying: false,
          convectiveCoreFactor: 1.45
        };
        break;

      case 'MODERATE_RAIN':
        this.storm = {
          active: true,
          name: 'Widespread Moderate Rain Front',
          centerLat: 40.7400,
          centerLon: -73.9850,
          radiusKm: 4.5,
          peakIntensity_mm_h: 24.0,
          velocityKmH: 14.0,
          headingDeg: 50.0,
          durationMinutes: 45,
          isDrying: false,
          convectiveCoreFactor: 1.1
        };
        break;

      case 'CLEAR_DRY':
      default:
        this.storm = {
          active: false,
          name: 'Clear Sky Dry Calibration (Zero Rain)',
          centerLat: 40.7300,
          centerLon: -73.9900,
          radiusKm: 1.0,
          peakIntensity_mm_h: 0.0,
          velocityKmH: 0.0,
          headingDeg: 0.0,
          durationMinutes: 0,
          isDrying: true,
          convectiveCoreFactor: 1.0
        };
        break;
    }
    console.log(`[Simulator] Storm preset switched to: ${this.storm.name}`);
    return this.storm;
  }

  updateStormParams(params) {
    Object.assign(this.storm, params);
    return this.storm;
  }
}

export const telemetrySimulator = new TelemetrySimulator();
