import mongoose from 'mongoose';
import { isUsingMongoDB, getFallbackStore, saveFallbackStore } from '../config/db.js';

const MicrowaveLinkSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  nearTowerId: { type: String, required: true },
  farTowerId: { type: String, required: true },
  frequencyGHz: { type: Number, required: true }, // 15 to 80 GHz
  polarization: { type: String, enum: ['H', 'V'], default: 'H' }, // Horizontal or Vertical
  lengthKm: { type: Number, required: true },
  baselineRSL: { type: Number, default: -42.0 }, // Dry baseline Received Signal Level in dBm
  currentTSL: { type: Number, default: 18.0 }, // Transmitted Signal Level in dBm
  currentRSL: { type: Number, default: -42.0 }, // Current Received Signal Level in dBm
  currentSNR: { type: Number, default: 34.5 }, // Signal to noise ratio in dB
  attenuation_dB: { type: Number, default: 0.0 }, // Path attenuation
  specificAttenuation_dB_km: { type: Number, default: 0.0 }, // dB/km
  rainRate_mm_h: { type: Number, default: 0.0 }, // Inverted rain rate
  pinnConfidence: { type: Number, default: 0.98 },
  wetAntennaAttenuation_dB: { type: Number, default: 0.0 },
  status: { type: String, enum: ['active', 'degraded', 'offline'], default: 'active' },
  operator: { type: String, default: '5G-MetroNet' },
  bandName: { type: String, default: 'E-Band 73GHz' },
  lastUpdated: { type: Date, default: Date.now }
});

const MongoMicrowaveLink = mongoose.model('MicrowaveLink', MicrowaveLinkSchema);

export const MicrowaveLink = {
  async find(query = {}) {
    if (isUsingMongoDB()) {
      return MongoMicrowaveLink.find(query).lean();
    }
    const store = getFallbackStore();
    return store.links.filter(l => {
      for (const key of Object.keys(query)) {
        if (l[key] !== query[key]) return false;
      }
      return true;
    });
  },

  async findOne(query) {
    if (isUsingMongoDB()) {
      return MongoMicrowaveLink.findOne(query).lean();
    }
    const store = getFallbackStore();
    return store.links.find(l => {
      for (const key of Object.keys(query)) {
        if (l[key] !== query[key]) return false;
      }
      return true;
    }) || null;
  },

  async updateOne(query, update) {
    if (isUsingMongoDB()) {
      return MongoMicrowaveLink.updateOne(query, update);
    }
    const store = getFallbackStore();
    const link = store.links.find(l => {
      for (const key of Object.keys(query)) {
        if (l[key] !== query[key]) return false;
      }
      return true;
    });
    if (link) {
      const setVals = update.$set || update;
      Object.assign(link, setVals, { lastUpdated: new Date() });
      saveFallbackStore();
      return { acknowledged: true, modifiedCount: 1 };
    }
    return { acknowledged: true, modifiedCount: 0 };
  },

  async insertMany(items) {
    if (isUsingMongoDB()) {
      return MongoMicrowaveLink.insertMany(items);
    }
    const store = getFallbackStore();
    for (const item of items) {
      store.links.push({ ...item, _id: item.id, lastUpdated: new Date() });
    }
    saveFallbackStore();
    return items;
  },

  async countDocuments() {
    if (isUsingMongoDB()) {
      return MongoMicrowaveLink.countDocuments();
    }
    return getFallbackStore().links.length;
  },

  async deleteMany() {
    if (isUsingMongoDB()) {
      return MongoMicrowaveLink.deleteMany({});
    }
    const store = getFallbackStore();
    store.links = [];
    saveFallbackStore();
    return { acknowledged: true };
  }
};
