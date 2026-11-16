import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { connectDB, isUsingMongoDB } from './config/db.js';
import { Tower } from './models/Tower.js';
import { MicrowaveLink } from './models/MicrowaveLink.js';
import { FloodZone } from './models/FloodZone.js';
import {
  generateInitialTowers,
  generateInitialLinks,
  generateInitialFloodZones
} from './data/initialData.js';

import towerRoutes from './routes/towers.js';
import linkRoutes from './routes/links.js';
import tomographyRoutes from './routes/tomography.js';
import floodRoutes from './routes/flood.js';
import alertRoutes from './routes/alerts.js';
import simulatorRoutes from './routes/simulator.js';
import analyticsRoutes from './routes/analytics.js';

import { telemetrySimulator } from './services/telemetrySimulator.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

// Cross-Origin Resource Sharing
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']
}));
app.use(express.json());

// Initialize Socket.io
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Pass Socket.io instance to the simulation engine
telemetrySimulator.setSocketIO(io);

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id}`);

  // Send current simulator status immediately
  socket.emit('simulator_status', {
    isRunning: telemetrySimulator.isRunning,
    storm: telemetrySimulator.storm,
    tickCount: telemetrySimulator.tickCount
  });

  socket.on('disconnect', () => {
    console.log(`[Socket.io] Client disconnected: ${socket.id}`);
  });
});

// Register REST API Endpoints
app.use('/api/towers', towerRoutes);
app.use('/api/links', linkRoutes);
app.use('/api/tomography', tomographyRoutes);
app.use('/api/flood', floodRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/simulator', simulatorRoutes);
app.use('/api/analytics', analyticsRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ONLINE',
    project: 'OmniWave - 5G CML Atmospheric Radar & Urban Flash Flood System',
    timestamp: new Date().toISOString(),
    database: isUsingMongoDB() ? 'MongoDB Native' : 'High-Performance Embedded Store',
    telemetryStreaming: telemetrySimulator.isRunning ? 'ACTIVE' : 'IDLE'
  });
});

// Serve frontend build if present
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
  console.log(`[Static] Serving React frontend from ${clientDistPath}`);
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

// Database Seeding & Startup
async function startServer() {
  await connectDB();

  // Check if initial seed is required
  const towerCount = await Tower.countDocuments();
  if (towerCount === 0) {
    console.log('[Seed] Seeding initial urban telecom infrastructure...');
    const initialTowers = generateInitialTowers();
    await Tower.insertMany(initialTowers);
    console.log(`[Seed] Created ${initialTowers.length} cell towers.`);

    const initialLinks = generateInitialLinks(initialTowers);
    await MicrowaveLink.insertMany(initialLinks);
    console.log(`[Seed] Created ${initialLinks.length} commercial microwave links.`);

    const initialZones = generateInitialFloodZones();
    await FloodZone.insertMany(initialZones);
    console.log(`[Seed] Created ${initialZones.length} critical flood catchment zones.`);
  } else {
    console.log(`[DB] Infrastructure topology verified: ${towerCount} towers present.`);
  }

  // Initialize simulation engine with topology
  await telemetrySimulator.initialize();

  // Start real-time simulation loop
  telemetrySimulator.start();

  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(`🚀 OmniWave Backend Server running on http://localhost:${PORT}`);
    console.log(`📡 WebSocket stream open on ws://localhost:${PORT}`);
    console.log(`🧠 Physics Inversion (PINN) & GNN Tomography: ACTIVE`);
    console.log(`🌊 Municipal Flash Flood Predictor: ACTIVE`);
    console.log(`=======================================================`);
  });
}

startServer().catch(err => {
  console.error('[Fatal Error] Failed to boot OmniWave server:', err);
});
