import express from 'express';
import { Alert } from '../models/Alert.js';

const router = express.Router();

// GET all alerts
router.get('/', async (req, res) => {
  try {
    const query = {};
    if (req.query.status) {
      query.status = req.query.status.toUpperCase();
    }
    if (req.query.severity) {
      query.severity = req.query.severity.toUpperCase();
    }
    const alerts = await Alert.find(query);
    res.json({
      success: true,
      count: alerts.length,
      data: alerts
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST acknowledge alert
router.post('/:id/acknowledge', async (req, res) => {
  try {
    const updated = await Alert.updateOne(
      { id: req.params.id },
      { $set: { status: 'ACKNOWLEDGED' } }
    );
    res.json({ success: true, message: 'Alert acknowledged' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST dispatch emergency crew
router.post('/:id/dispatch', async (req, res) => {
  try {
    const unitName = req.body.unitName || 'Municipal Rapid Response Unit #4';
    await Alert.updateOne(
      { id: req.params.id },
      { $set: { status: 'DISPATCHED', dispatchedUnit: unitName } }
    );
    res.json({
      success: true,
      message: `Emergency unit [${unitName}] dispatched to zone.`,
      dispatchedUnit: unitName
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST resolve alert
router.post('/:id/resolve', async (req, res) => {
  try {
    await Alert.updateOne(
      { id: req.params.id },
      { $set: { status: 'RESOLVED', resolvedAt: new Date() } }
    );
    res.json({ success: true, message: 'Alert marked as resolved' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET Common Alerting Protocol (CAP) JSON export
router.get('/export/cap', async (req, res) => {
  try {
    const alerts = await Alert.find({ status: 'ACTIVE' });
    const capPayload = {
      identifier: `OMNIWAVE-CAP-${Date.now()}`,
      sender: 'municipal-early-warning@omniwave.gov',
      sent: new Date().toISOString(),
      status: 'Actual',
      msgType: 'Alert',
      scope: 'Public',
      info: alerts.map(a => ({
        category: 'Met',
        event: a.title,
        urgency: a.severity === 'CRITICAL' ? 'Immediate' : 'Expected',
        severity: a.severity === 'CRITICAL' ? 'Extreme' : 'Severe',
        certainty: 'Observed',
        headline: a.title,
        description: a.description,
        instruction: a.actionableGuidance,
        area: {
          areaDesc: a.zoneName,
          predictedDepth_cm: a.predictedDepth_cm,
          timeToPeakMinutes: a.timeToPeakMinutes
        }
      }))
    };
    res.json(capPayload);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// DELETE clear all alerts
router.delete('/', async (req, res) => {
  try {
    await Alert.deleteMany({});
    res.json({ success: true, message: 'Alert history cleared' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
