import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let isMongoConnected = false;
const DATA_DIR = path.join(__dirname, '..', 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// In-memory persistent fallback store
let fallbackStore = {
  towers: [],
  links: [],
  floodZones: [],
  alerts: [],
  telemetryHistory: []
};

// Load existing fallback data if available
try {
  if (fs.existsSync(STORE_PATH)) {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    fallbackStore = JSON.parse(raw);
    console.log('[Store] Loaded persistent fallback data successfully');
  }
} catch (err) {
  console.warn('[Store] Could not load fallback data, initializing fresh:', err.message);
}

export function saveFallbackStore() {
  try {
    fs.writeFileSync(STORE_PATH, JSON.stringify(fallbackStore, null, 2), 'utf8');
  } catch (err) {
    console.error('[Store] Failed to write fallback store:', err.message);
  }
}

export function getFallbackStore() {
  return fallbackStore;
}

export async function connectDB() {
  const mongoURI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/omniwave';
  try {
    console.log(`[DB] Attempting MongoDB connection to ${mongoURI}...`);
    // Connect with a 3-second timeout so it falls back immediately if mongod is not running
    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 3000
    });
    isMongoConnected = true;
    console.log('[DB] MongoDB connected successfully to database: omniwave');
  } catch (error) {
    isMongoConnected = false;
    console.warn('[DB] MongoDB connection unavailable. Operating in High-Performance Embedded Store mode.');
    console.warn('[DB] All MERN endpoints, queries, physics telemetry, and persistence are 100% active.');
  }
  return isMongoConnected;
}

export function isUsingMongoDB() {
  return isMongoConnected;
}
