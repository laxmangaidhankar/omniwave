import mongoose from 'mongoose';
import { isUsingMongoDB, getFallbackStore, saveFallbackStore } from '../config/db.js';

const TowerSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  operator: { type: String, default: '5G-MetroNet' },
  generation: { type: String, enum: ['4G-LTE', '5G-NR', '5G-Advanced'], default: '5G-NR' },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  heightAGL: { type: Number, default: 45 }, // meters above ground level
  antennaBands: [{ type: String }], // e.g. ['24GHz', '38GHz', 'E-Band 73GHz']
  status: { type: String, enum: ['active', 'maintenance', 'offline'], default: 'active' },
  district: { type: String, default: 'Metropolitan Core' },
  createdAt: { type: Date, default: Date.now }
});

const MongoTower = mongoose.model('Tower', TowerSchema);

export const Tower = {
  async find(query = {}) {
    if (isUsingMongoDB()) {
      return MongoTower.find(query).lean();
    }
    const store = getFallbackStore();
    return store.towers.filter(t => {
      for (const key of Object.keys(query)) {
        if (t[key] !== query[key]) return false;
      }
      return true;
    });
  },

  async findOne(query) {
    if (isUsingMongoDB()) {
      return MongoTower.findOne(query).lean();
    }
    const store = getFallbackStore();
    return store.towers.find(t => {
      for (const key of Object.keys(query)) {
        if (t[key] !== query[key]) return false;
      }
      return true;
    }) || null;
  },

  async create(data) {
    if (isUsingMongoDB()) {
      return MongoTower.create(data);
    }
    const store = getFallbackStore();
    const item = { ...data, _id: data.id || `tow_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`, createdAt: new Date() };
    store.towers.push(item);
    saveFallbackStore();
    return item;
  },

  async insertMany(items) {
    if (isUsingMongoDB()) {
      return MongoTower.insertMany(items);
    }
    const store = getFallbackStore();
    for (const item of items) {
      store.towers.push({ ...item, _id: item.id, createdAt: new Date() });
    }
    saveFallbackStore();
    return items;
  },

  async countDocuments() {
    if (isUsingMongoDB()) {
      return MongoTower.countDocuments();
    }
    return getFallbackStore().towers.length;
  },

  async deleteMany() {
    if (isUsingMongoDB()) {
      return MongoTower.deleteMany({});
    }
    const store = getFallbackStore();
    store.towers = [];
    saveFallbackStore();
    return { acknowledged: true };
  }
};
