import express from 'express';
import { telemetrySimulator } from '../services/telemetrySimulator.js';

const router = express.Router();

// GET simulator current state
router.get('/status', (req, res) => {
  res.json({
    success: true,
    data: {
      isRunning: telemetrySimulator.isRunning,
      storm: telemetrySimulator.storm,
      tickCount: telemetrySimulator.tickCount,
      intervalMs: telemetrySimulator.intervalMs
    }
  });
});

// POST change preset
router.post('/preset', (req, res) => {
  try {
    const { presetKey } = req.body;
    const updatedStorm = telemetrySimulator.setStormPreset(presetKey);
    res.json({ success: true, storm: updatedStorm });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// POST update storm parameters
router.post('/update', (req, res) => {
  try {
    const updated = telemetrySimulator.updateStormParams(req.body);
    res.json({ success: true, storm: updated });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// POST toggle simulation running state
router.post('/toggle', (req, res) => {
  try {
    if (telemetrySimulator.isRunning) {
      telemetrySimulator.stop();
    } else {
      telemetrySimulator.start();
    }
    res.json({
      success: true,
      isRunning: telemetrySimulator.isRunning
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST single step manual tick
router.post('/step', async (req, res) => {
  try {
    await telemetrySimulator.tick();
    res.json({
      success: true,
      tickCount: telemetrySimulator.tickCount,
      storm: telemetrySimulator.storm
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
