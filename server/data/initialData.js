/**
 * Realistic Urban Metropolitan Core Topology for Project OmniWave
 * Includes 5G/4G Cell Towers, Commercial Microwave Links, and Flood Catchment Zones.
 */

// Generate 48 realistic cell towers in an urban metropolitan grid
export function generateInitialTowers() {
  const towers = [];
  const baseLat = 40.7100;
  const baseLon = -74.0150;
  const operators = ['5G-MetroNet', 'CityCell-Telco', 'AeroWave-5G', 'GlobalLink-Urban'];
  const bandsList = [
    ['24GHz', '38GHz', 'E-Band 73GHz'],
    ['18GHz', '26GHz'],
    ['38GHz', 'E-Band 80GHz'],
    ['15GHz', '23GHz', 'E-Band 73GHz']
  ];

  const districts = [
    'Downtown Financial Core',
    'Midtown Tech Corridor',
    'Harbor Basin & Waterfront',
    'Civic Center & Transit Hub',
    'Uptown Commercial District',
    'Riverfront Industrial Park'
  ];

  let idCounter = 1;
  const rows = 7;
  const cols = 7;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Add slight jitter for realistic non-uniform tower placements
      const jitterLat = (Math.random() - 0.5) * 0.0035;
      const jitterLon = (Math.random() - 0.5) * 0.0035;
      const lat = baseLat + (r * 0.015) + jitterLat;
      const lon = baseLon + (c * 0.012) + jitterLon;

      const opIdx = (r + c) % operators.length;
      const distIdx = Math.floor((r / rows) * districts.length);
      const is5G = (r + c) % 3 !== 0;

      towers.push({
        id: `TOW-${String(idCounter).padStart(3, '0')}`,
        name: `Tower ${String(idCounter).padStart(3, '0')} (${districts[distIdx]})`,
        operator: operators[opIdx],
        generation: is5G ? '5G-NR' : '4G-LTE',
        latitude: parseFloat(lat.toFixed(5)),
        longitude: parseFloat(lon.toFixed(5)),
        heightAGL: Math.round(35 + Math.random() * 45), // 35m to 80m
        antennaBands: bandsList[opIdx],
        district: districts[distIdx],
        status: 'active'
      });

      idCounter++;
    }
  }

  return towers;
}

// Generate realistic microwave link chords connecting adjacent and line-of-sight towers
export function generateInitialLinks(towers) {
  const links = [];
  const frequencies = [18.0, 23.0, 26.0, 38.0, 73.0, 80.0];
  const polarizations = ['H', 'V'];
  let linkCounter = 1;

  // Haversine distance in km
  function getDistanceKm(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  for (let i = 0; i < towers.length; i++) {
    for (let j = i + 1; j < towers.length; j++) {
      const distKm = getDistanceKm(
        towers[i].latitude, towers[i].longitude,
        towers[j].latitude, towers[j].longitude
      );

      // Microwave links typically connect line-of-sight towers within 0.5km to 3.2km
      if (distKm >= 0.6 && distKm <= 2.8) {
        // Limit total connections per tower to prevent excessive density
        if (links.filter(l => l.nearTowerId === towers[i].id || l.farTowerId === towers[i].id).length >= 5) {
          continue;
        }

        const freq = frequencies[(i * 3 + j) % frequencies.length];
        const pol = polarizations[(i + j) % polarizations.length];
        const bandName = freq >= 70 ? `E-Band ${freq}GHz` : `${freq}GHz Link`;
        const baselineRSL = -38.0 - (distKm * 2.5) + (Math.random() * 2.0);

        links.push({
          id: `CML-${String(linkCounter).padStart(3, '0')}`,
          name: `Link ${towers[i].id} ↔ ${towers[j].id}`,
          nearTowerId: towers[i].id,
          farTowerId: towers[j].id,
          frequencyGHz: freq,
          polarization: pol,
          lengthKm: parseFloat(distKm.toFixed(2)),
          baselineRSL: parseFloat(baselineRSL.toFixed(1)),
          currentTSL: 18.0,
          currentRSL: parseFloat(baselineRSL.toFixed(1)),
          currentSNR: parseFloat((34.0 + Math.random() * 4.0).toFixed(1)),
          attenuation_dB: 0.0,
          specificAttenuation_dB_km: 0.0,
          rainRate_mm_h: 0.0,
          pinnConfidence: 0.98,
          wetAntennaAttenuation_dB: 0.0,
          status: 'active',
          operator: towers[i].operator,
          bandName
        });

        linkCounter++;
        if (links.length >= 125) break;
      }
    }
    if (links.length >= 125) break;
  }

  return links;
}

// Key urban flood catchment zones and critical municipal underpasses
export function generateInitialFloodZones() {
  return [
    {
      id: 'ZONE-UND-01',
      name: 'West Highway Subterranean Underpass',
      type: 'underpass',
      district: 'Downtown Financial Core',
      latitude: 40.7220,
      longitude: -74.0110,
      elevation_m: 3.2,
      imperviousRatio: 0.96,
      drainageCapacity_mm_h: 28.0,
      currentWaterDepth_cm: 0.0,
      projectedPeakDepth_cm: 0.0,
      timeToPeakMinutes: 0,
      riskLevel: 'NOMINAL',
      criticalInundationThreshold_cm: 22.0,
      historicalIncidents: 6
    },
    {
      id: 'ZONE-TRN-02',
      name: 'Metro Terminal Depressed Rail Trench',
      type: 'transit_hub',
      district: 'Civic Center & Transit Hub',
      latitude: 40.7410,
      longitude: -73.9920,
      elevation_m: 2.8,
      imperviousRatio: 0.94,
      drainageCapacity_mm_h: 32.0,
      currentWaterDepth_cm: 0.0,
      projectedPeakDepth_cm: 0.0,
      timeToPeakMinutes: 0,
      riskLevel: 'NOMINAL',
      criticalInundationThreshold_cm: 25.0,
      historicalIncidents: 9
    },
    {
      id: 'ZONE-RIV-03',
      name: 'Battery Park Waterfront Siphon Basin',
      type: 'river_basin',
      district: 'Harbor Basin & Waterfront',
      latitude: 40.7060,
      longitude: -74.0160,
      elevation_m: 1.5,
      imperviousRatio: 0.90,
      drainageCapacity_mm_h: 24.0,
      currentWaterDepth_cm: 0.0,
      projectedPeakDepth_cm: 0.0,
      timeToPeakMinutes: 0,
      riskLevel: 'NOMINAL',
      criticalInundationThreshold_cm: 18.0,
      historicalIncidents: 12
    },
    {
      id: 'ZONE-CUL-04',
      name: 'Midtown East Storm Culvert Junction',
      type: 'storm_culvert',
      district: 'Midtown Tech Corridor',
      latitude: 40.7550,
      longitude: -73.9740,
      elevation_m: 5.4,
      imperviousRatio: 0.92,
      drainageCapacity_mm_h: 35.0,
      currentWaterDepth_cm: 0.0,
      projectedPeakDepth_cm: 0.0,
      timeToPeakMinutes: 0,
      riskLevel: 'NOMINAL',
      criticalInundationThreshold_cm: 30.0,
      historicalIncidents: 3
    },
    {
      id: 'ZONE-PLZ-05',
      name: 'Civic Plaza Sunken Amphitheater',
      type: 'urban_plaza',
      district: 'Civic Center & Transit Hub',
      latitude: 40.7320,
      longitude: -73.9980,
      elevation_m: 4.1,
      imperviousRatio: 0.88,
      drainageCapacity_mm_h: 26.0,
      currentWaterDepth_cm: 0.0,
      projectedPeakDepth_cm: 0.0,
      timeToPeakMinutes: 0,
      riskLevel: 'NOMINAL',
      criticalInundationThreshold_cm: 20.0,
      historicalIncidents: 4
    },
    {
      id: 'ZONE-UND-06',
      name: 'Canal Street East Underpass',
      type: 'underpass',
      district: 'Downtown Financial Core',
      latitude: 40.7180,
      longitude: -73.9980,
      elevation_m: 2.1,
      imperviousRatio: 0.95,
      drainageCapacity_mm_h: 25.0,
      currentWaterDepth_cm: 0.0,
      projectedPeakDepth_cm: 0.0,
      timeToPeakMinutes: 0,
      riskLevel: 'NOMINAL',
      criticalInundationThreshold_cm: 20.0,
      historicalIncidents: 8
    },
    {
      id: 'ZONE-RIV-07',
      name: 'East River Promenade Drainage Basin',
      type: 'river_basin',
      district: 'Harbor Basin & Waterfront',
      latitude: 40.7280,
      longitude: -73.9720,
      elevation_m: 1.8,
      imperviousRatio: 0.89,
      drainageCapacity_mm_h: 22.0,
      currentWaterDepth_cm: 0.0,
      projectedPeakDepth_cm: 0.0,
      timeToPeakMinutes: 0,
      riskLevel: 'NOMINAL',
      criticalInundationThreshold_cm: 19.0,
      historicalIncidents: 7
    },
    {
      id: 'ZONE-TRN-08',
      name: 'Uptown Express Subway Ventilation Vault',
      type: 'transit_hub',
      district: 'Uptown Commercial District',
      latitude: 40.7760,
      longitude: -73.9600,
      elevation_m: 7.2,
      imperviousRatio: 0.95,
      drainageCapacity_mm_h: 38.0,
      currentWaterDepth_cm: 0.0,
      projectedPeakDepth_cm: 0.0,
      timeToPeakMinutes: 0,
      riskLevel: 'NOMINAL',
      criticalInundationThreshold_cm: 28.0,
      historicalIncidents: 2
    }
  ];
}
