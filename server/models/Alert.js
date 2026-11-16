import mongoose from 'mongoose';
import { isUsingMongoDB, getFallbackStore, saveFallbackStore } from '../config/db.js';

const AlertSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  zoneId: { type: String, required: true },
  zoneName: { type: String, required: true },
  severity: { type: String, enum: ['ADVISORY', 'WARNING', 'CRITICAL'], required: true },
  category: { type: String, enum: ['FLASH_FLOOD', 'MICROBURST_DETECTED', 'UNDERPASS_INUNDATION', 'DRAINAGE_SURCHARGE', 'COMMUNICATION_LINK_ATTENUATION'], default: 'FLASH_FLOOD' },
  title: { type: String, required: true },
  description: { type: String, required: true },
  actionableGuidance: { type: String, required: true },
  rainRate_mm_h: { type: Number, required: true },
  predictedDepth_cm: { type: Number, required: true },
  timeToPeakMinutes: { type: Number, default: 12 },
  status: { type: String, enum: ['ACTIVE', 'ACKNOWLEDGED', 'DISPATCHED', 'RESOLVED'], default: 'ACTIVE' },
  dispatchedUnit: { type: String, default: null },
  timestamp: { type: Date, default: Date.now },
  resolvedAt: { type: Date, default: null }
});

const MongoAlert = mongoose.model('Alert', AlertSchema);

export const Alert = {
  async find(query = {}) {
    if (isUsingMongoDB()) {
      return MongoAlert.find(query).sort({ timestamp: -1 }).lean();
    }
    const store = getFallbackStore();
    return store.alerts
      .filter(a => {
        for (const key of Object.keys(query)) {
          if (a[key] !== query[key]) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  },

  async create(data) {
    if (isUsingMongoDB()) {
      return MongoAlert.create(data);
    }
    const store = getFallbackStore();
    const alert = {
      ...data,
      _id: data.id || `alt_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      timestamp: data.timestamp || new Date()
    };
    store.alerts.unshift(alert);
    // keep latest 200
    if (store.alerts.length > 200) {
      store.alerts = store.alerts.slice(0, 200);
    }
    saveFallbackStore();
    return alert;
  },

  async updateOne(query, update) {
    if (isUsingMongoDB()) {
      return MongoAlert.updateOne(query, update);
    }
    const store = getFallbackStore();
    const alert = store.alerts.find(a => {
      for (const key of Object.keys(query)) {
        if (a[key] !== query[key]) return false;
      }
      return true;
    });
    if (alert) {
      const setVals = update.$set || update;
      Object.assign(alert, setVals);
      saveFallbackStore();
      return { acknowledged: true, modifiedCount: 1 };
    }
    return { acknowledged: true, modifiedCount: 0 };
  },

  async deleteMany(query = {}) {
    if (isUsingMongoDB()) {
      return MongoAlert.deleteMany(query);
    }
    const store = getFallbackStore();
    store.alerts = [];
    saveFallbackStore();
    return { acknowledged: true };
  }
};
