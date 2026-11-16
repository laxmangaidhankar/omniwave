import express from 'express';
import { gnnTomography } from '../services/gnnTomographyEngine.js';

const router = express.Router();

// GET 2D Reconstructed Rain Field Heatmap
router.get('/2d-mesh', (req, res) => {
  try {
    const payload = gnnTomography.exportHeatmapPayload();
    res.json({
      success: true,
      data: payload
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET 3D Atmospheric Boundary Layer Slices
router.get('/3d-slices', (req, res) => {
  try {
    const slices = gnnTomography.get3DAtmosphericSlices();
    res.json({
      success: true,
      count: slices.length,
      data: slices
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET point sampling
router.get('/sample', (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lon = parseFloat(req.query.lon);
    if (isNaN(lat) || isNaN(lon)) {
      return res.status(400).json({ success: false, error: 'Valid lat and lon queries required' });
    }
    const rain = gnnTomography.samplePoint(lat, lon);
    res.json({
      success: true,
      data: { lat, lon, rainRate_mm_h: rain }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
