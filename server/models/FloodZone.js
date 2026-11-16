import mongoose from 'mongoose';
import { isUsingMongoDB, getFallbackStore, saveFallbackStore } from '../config/db.js';

const FloodZoneSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  type: { type: String, enum: ['underpass', 'transit_hub', 'river_basin', 'storm_culvert', 'urban_plaza'], default: 'underpass' },
  district: { type: String, required: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  polygon: [[Number]], // array of [lat, lon] points for catchment boundary
  elevation_m: { type: Number, default: 8.5 },
  imperviousRatio: { type: Number, default: 0.92 }, // 0 to 1 asphalt/concrete fraction
  drainageCapacity_mm_h: { type: Number, default: 30.0 }, // max drainage before water ponds
  currentWaterDepth_cm: { type: Number, default: 0.0 },
  projectedPeakDepth_cm: { type: Number, default: 0.0 },
  timeToPeakMinutes: { type: Number, default: 0 },
  riskLevel: { type: String, enum: ['NOMINAL', 'ADVISORY', 'WARNING', 'CRITICAL'], default: 'NOMINAL' },
  criticalInundationThreshold_cm: { type: Number, default: 25.0 }, // road submerged threshold
  historicalIncidents: { type: Number, default: 4 },
  lastUpdated: { type: Date, default: Date.now }
});

const MongoFloodZone = mongoose.model('FloodZone', FloodZoneSchema);

export const FloodZone = {
  async find(query = {}) {
    if (isUsingMongoDB()) {
      return MongoFloodZone.find(query).lean();
    }
    const store = getFallbackStore();
    return store.floodZones.filter(z => {
      for (const key of Object.keys(query)) {
        if (z[key] !== query[key]) return false;
      }
      return true;
    });
  },

  async findOne(query) {
    if (isUsingMongoDB()) {
      return MongoFloodZone.findOne(query).lean();
    }
    const store = getFallbackStore();
    return store.floodZones.find(z => {
      for (const key of Object.keys(query)) {
        if (z[key] !== query[key]) return false;
      }
      return true;
    }) || null;
  },

  async updateOne(query, update) {
    if (isUsingMongoDB()) {
      return MongoFloodZone.updateOne(query, update);
    }
    const store = getFallbackStore();
    const zone = store.floodZones.find(z => {
      for (const key of Object.keys(query)) {
        if (z[key] !== query[key]) return false;
      }
      return true;
    });
    if (zone) {
      const setVals = update.$set || update;
      Object.assign(zone, setVals, { lastUpdated: new Date() });
      saveFallbackStore();
      return { acknowledged: true, modifiedCount: 1 };
    }
    return { acknowledged: true, modifiedCount: 0 };
  },

  async insertMany(items) {
    if (isUsingMongoDB()) {
      return MongoFloodZone.insertMany(items);
    }
    const store = getFallbackStore();
    for (const item of items) {
      store.floodZones.push({ ...item, _id: item.id, lastUpdated: new Date() });
    }
    saveFallbackStore();
    return items;
  },

  async countDocuments() {
    if (isUsingMongoDB()) {
      return MongoFloodZone.countDocuments();
    }
    return getFallbackStore().floodZones.length;
  },

  async deleteMany() {
    if (isUsingMongoDB()) {
      return MongoFloodZone.deleteMany({});
    }
    const store = getFallbackStore();
    store.floodZones = [];
    saveFallbackStore();
    return { acknowledged: true };
  }
};
