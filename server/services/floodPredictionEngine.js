/**
 * Project OmniWave - Hydrological Runoff & Municipal Flash Flood Prediction Engine
 * Computes micro-catchment runoff, ponding depths, and minute-by-minute inundation alerts.
 */

import { FloodZone } from '../models/FloodZone.js';
import { Alert } from '../models/Alert.js';
import { gnnTomography } from './gnnTomographyEngine.js';

class FloodPredictionEngine {
  constructor() {
    this.lastEvaluationTime = Date.now();
    this.activeAlertCache = new Map(); // zoneId -> alert
  }

  /**
   * Evaluates all municipal flood catchment zones against real-time GNN tomography rainfall field
   */
  async evaluateZones() {
    const zones = await FloodZone.find();
    const now = Date.now();
    const dtHours = Math.max(0.001, (now - this.lastEvaluationTime) / (1000 * 3600)); // elapsed time in hours
    this.lastEvaluationTime = now;

    const updatedZones = [];
    const newAlerts = [];

    for (const zone of zones) {
      // 1. Sample real-time rainfall rate at zone coordinates from GNN spatial mesh
      const rainRate_mm_h = gnnTomography.samplePoint(zone.latitude, zone.longitude);

      // 2. Hydrological runoff inflow (mm/hr): Inflow = ImperviousRatio * RainRate
      const runoffInflow_mm_h = zone.imperviousRatio * rainRate_mm_h;

      // 3. Drainage capacity (mm/hr)
      const drainageCapacity_mm_h = zone.drainageCapacity_mm_h || 30.0;

      // 4. Net accumulation rate (mm/hr)
      const netRate_mm_h = runoffInflow_mm_h - drainageCapacity_mm_h;

      // 5. Water depth update (cm): 1 mm water = 0.1 cm
      let currentDepth_cm = zone.currentWaterDepth_cm || 0;

      if (netRate_mm_h > 0) {
        // Accumulating water
        currentDepth_cm += (netRate_mm_h * dtHours) * 0.1;
      } else {
        // Draining water
        const drainRate_cm_h = (drainageCapacity_mm_h - runoffInflow_mm_h) * 0.1;
        currentDepth_cm = Math.max(0, currentDepth_cm - (drainRate_cm_h * dtHours));
      }

      // Projected peak depth assuming storm persists for next 20 minutes
      const projectedPeakDepth_cm = Math.max(
        currentDepth_cm,
        currentDepth_cm + Math.max(0, netRate_mm_h * (20 / 60) * 0.1)
      );

      // Time to reach critical threshold (minutes)
      let timeToPeakMinutes = 0;
      const criticalThreshold = zone.criticalInundationThreshold_cm || 25.0;
      if (netRate_mm_h > 0 && currentDepth_cm < criticalThreshold) {
        const remainingCm = criticalThreshold - currentDepth_cm;
        const cmPerMin = (netRate_mm_h * 0.1) / 60;
        timeToPeakMinutes = Math.max(1, Math.round(remainingCm / cmPerMin));
      }

      // Risk level evaluation
      let riskLevel = 'NOMINAL';
      if (projectedPeakDepth_cm >= criticalThreshold || currentDepth_cm >= criticalThreshold * 0.8) {
        riskLevel = 'CRITICAL';
      } else if (projectedPeakDepth_cm >= criticalThreshold * 0.6 || currentDepth_cm >= 12.0) {
        riskLevel = 'WARNING';
      } else if (rainRate_mm_h >= 18.0 || currentDepth_cm >= 4.0) {
        riskLevel = 'ADVISORY';
      }

      // Check alert trigger
      if (riskLevel === 'CRITICAL' || riskLevel === 'WARNING') {
        const existingAlert = this.activeAlertCache.get(zone.id);

        if (!existingAlert || (Date.now() - new Date(existingAlert.timestamp).getTime() > 180000)) {
          const alertPayload = {
            id: `alt_${zone.id}_${Date.now()}`,
            zoneId: zone.id,
            zoneName: zone.name,
            severity: riskLevel,
            category: riskLevel === 'CRITICAL' ? 'FLASH_FLOOD' : 'UNDERPASS_INUNDATION',
            title: `${riskLevel === 'CRITICAL' ? 'Flash Flood Emergency' : 'Flood Warning'}: ${zone.name}`,
            description: `Localized microwave attenuation signals intense microburst (${rainRate_mm_h} mm/h) over ${zone.name}. Current depth: ${currentDepth_cm.toFixed(1)} cm. Predicted peak: ${projectedPeakDepth_cm.toFixed(1)} cm.`,
            actionableGuidance: riskLevel === 'CRITICAL'
              ? 'Immediately activate municipal storm pump stations. Reroute subterranean traffic. Restrict pedestrian access.'
              : 'Deploy municipal drainage crews. Monitor underpass sensors. Broadcast traffic advisory.',
            rainRate_mm_h: parseFloat(rainRate_mm_h.toFixed(1)),
            predictedDepth_cm: parseFloat(projectedPeakDepth_cm.toFixed(1)),
            timeToPeakMinutes: timeToPeakMinutes || 8,
            status: 'ACTIVE',
            timestamp: new Date()
          };

          await Alert.create(alertPayload);
          this.activeAlertCache.set(zone.id, alertPayload);
          newAlerts.push(alertPayload);
        }
      } else if (riskLevel === 'NOMINAL' && this.activeAlertCache.has(zone.id)) {
        this.activeAlertCache.delete(zone.id);
      }

      const updated = {
        ...zone,
        currentWaterDepth_cm: parseFloat(currentDepth_cm.toFixed(2)),
        projectedPeakDepth_cm: parseFloat(projectedPeakDepth_cm.toFixed(2)),
        timeToPeakMinutes,
        riskLevel,
        currentRainRate_mm_h: parseFloat(rainRate_mm_h.toFixed(1))
      };

      await FloodZone.updateOne({ id: zone.id }, { $set: updated });
      updatedZones.push(updated);
    }

    return { updatedZones, newAlerts };
  }
}

export const floodPredictionEngine = new FloodPredictionEngine();
