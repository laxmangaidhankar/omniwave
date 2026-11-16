import express from 'express';
import { Tower } from '../models/Tower.js';

const router = express.Router();

// GET all towers
router.get('/', async (req, res) => {
  try {
    const towers = await Tower.find();
    res.json({
      success: true,
      count: towers.length,
      data: towers
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET tower by ID
router.get('/:id', async (req, res) => {
  try {
    const tower = await Tower.findOne({ id: req.params.id });
    if (!tower) {
      return res.status(404).json({ success: false, error: 'Tower not found' });
    }
    res.json({ success: true, data: tower });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST create tower
router.post('/', async (req, res) => {
  try {
    const tower = await Tower.create(req.body);
    res.status(201).json({ success: true, data: tower });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

export default router;
