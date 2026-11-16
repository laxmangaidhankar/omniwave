import express from 'express';
import { FloodZone } from '../models/FloodZone.js';

const router = express.Router();

// GET all flood zones with latest depth and risk levels
router.get('/zones', async (req, res) => {
  try {
    const zones = await FloodZone.find();
    res.json({
      success: true,
      count: zones.length,
      data: zones
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET single zone detail
router.get('/zones/:id', async (req, res) => {
  try {
    const zone = await FloodZone.findOne({ id: req.params.id });
    if (!zone) {
      return res.status(404).json({ success: false, error: 'Flood zone not found' });
    }
    res.json({ success: true, data: zone });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
