import express from 'express';
import { MicrowaveLink } from '../models/MicrowaveLink.js';
import { pinnEngine, getITURCoefficients } from '../services/pinnEngine.js';

const router = express.Router();

// GET all microwave links
router.get('/', async (req, res) => {
  try {
    const links = await MicrowaveLink.find();
    res.json({
      success: true,
      count: links.length,
      data: links
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET single link details with PINN telemetry analysis
router.get('/:id', async (req, res) => {
  try {
    const link = await MicrowaveLink.findOne({ id: req.params.id });
    if (!link) {
      return res.status(404).json({ success: false, error: 'Link not found' });
    }

    const itu = getITURCoefficients(link.frequencyGHz, link.polarization);
    const pinnStats = pinnEngine.getEngineStats();

    res.json({
      success: true,
      data: {
        ...link,
        ituCoefficients: itu,
        pinnModel: pinnStats
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
