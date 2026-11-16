/**
 * Project OmniWave - GNN Dynamic Spatial Tomography Engine
 * Inverts sparse intersecting Commercial Microwave Links (CML)
 * into a continuous, street-level 2D/3D urban microclimate precipitation mesh.
 */

export class GNNTomographyEngine {
  constructor(bounds, gridResolution = 40) {
    // Default Metropolitan Core Bounding Box (e.g., Central Metro Core)
    this.bounds = bounds || {
      minLat: 40.7000,
      maxLat: 40.8200,
      minLon: -74.0250,
      maxLon: -73.9250
    };

    this.gridResolution = gridResolution; // NxN cells
    this.cellLatDelta = (this.bounds.maxLat - this.bounds.minLat) / this.gridResolution;
    this.cellLonDelta = (this.bounds.maxLon - this.bounds.minLon) / this.gridResolution;

    // Ray-grid intersection cache: linkId -> array of { cellX, cellY, weight }
    this.linkIntersections = new Map();

    // Latest reconstructed 2D grid: 2D array [row][col] of rain rates in mm/h
    this.grid2D = Array.from({ length: this.gridResolution }, () =>
      new Float32Array(this.gridResolution).fill(0)
    );

    // Latest 3D height tiers: 4 elevation slices
    this.elevationTiers = [
      { name: 'Ground Tier (0-20m)', altitudeM: 10, factor: 1.05 },
      { name: 'Micro-Cell Tier (20-50m)', altitudeM: 35, factor: 1.00 },
      { name: 'Macro-Tower Tier (50-100m)', altitudeM: 75, factor: 0.94 },
      { name: 'Skyline Tier (100-150m)', altitudeM: 125, factor: 0.88 }
    ];

    this.lastComputedAt = null;
    this.iterationsCount = 0;
  }

  /**
   * Precomputes ray intersection chords for each link across the discrete grid
   */
  registerLink(link, nearTower, farTower) {
    if (!nearTower || !farTower) return;

    const intersections = [];
    const steps = 30; // sample points along the ray chord
    const totalDistKm = link.lengthKm || 1.0;
    const stepDist = totalDistKm / steps;

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const lat = nearTower.latitude + t * (farTower.latitude - nearTower.latitude);
      const lon = nearTower.longitude + t * (farTower.longitude - nearTower.longitude);

      const col = Math.floor((lon - this.bounds.minLon) / this.cellLonDelta);
      const row = Math.floor((lat - this.bounds.minLat) / this.cellLatDelta);

      if (row >= 0 && row < this.gridResolution && col >= 0 && col < this.gridResolution) {
        intersections.push({ row, col, weight: stepDist });
      }
    }

    this.linkIntersections.set(link.id, intersections);
  }

  /**
   * Performs dynamic tomographic reconstruction using Algebraic Reconstruction Technique (ART)
   * with spatial Graph Laplacian smoothing
   */
  reconstructRainField(links, towersMap) {
    this.iterationsCount++;
    const N = this.gridResolution;
    
    // Create new working grid
    const newGrid = Array.from({ length: N }, () => new Float32Array(N).fill(0));
    const cellHits = Array.from({ length: N }, () => new Uint16Array(N).fill(0));

    // 1. Ray back-projection from all active links
    for (const link of links) {
      if (link.status === 'offline') continue;

      let chords = this.linkIntersections.get(link.id);
      if (!chords || chords.length === 0) {
        const nearTower = towersMap[link.nearTowerId];
        const farTower = towersMap[link.farTowerId];
        if (nearTower && farTower) {
          this.registerLink(link, nearTower, farTower);
          chords = this.linkIntersections.get(link.id) || [];
        }
      }

      if (chords.length === 0) continue;

      const linkRainRate = link.rainRate_mm_h || 0;

      for (const { row, col } of chords) {
        newGrid[row][col] += linkRainRate;
        cellHits[row][col] += 1;
      }
    }

    // 2. Average chord values
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (cellHits[r][c] > 0) {
          newGrid[r][c] /= cellHits[r][c];
        }
      }
    }

    // 3. Graph Laplacian Spatial Diffusion (GNN message passing simulation)
    // Diffuses rain smoothly into adjacent urban blocks without microwave links
    const smoothedGrid = Array.from({ length: N }, () => new Float32Array(N).fill(0));
    const diffusionFactor = 0.45;

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        let neighborSum = 0;
        let neighborCount = 0;

        // 4-neighborhood
        if (r > 0) { neighborSum += newGrid[r - 1][c]; neighborCount++; }
        if (r < N - 1) { neighborSum += newGrid[r + 1][c]; neighborCount++; }
        if (c > 0) { neighborSum += newGrid[r][c - 1]; neighborCount++; }
        if (c < N - 1) { neighborSum += newGrid[r][c + 1]; neighborCount++; }

        const localVal = newGrid[r][c];
        if (cellHits[r][c] > 0) {
          // Constrained to measured links
          smoothedGrid[r][c] = (1 - diffusionFactor) * localVal + diffusionFactor * (neighborSum / neighborCount);
        } else if (neighborCount > 0 && neighborSum > 0.05) {
          // Spatial tomography fill
          smoothedGrid[r][c] = (neighborSum / neighborCount) * 0.75;
        } else {
          smoothedGrid[r][c] = 0;
        }
      }
    }

    this.grid2D = smoothedGrid;
    this.lastComputedAt = new Date();

    return this.grid2D;
  }

  /**
   * Generates 3D Volumetric Slices across atmospheric boundary layer heights
   */
  get3DAtmosphericSlices() {
    const N = this.gridResolution;
    return this.elevationTiers.map(tier => {
      const slice = [];
      for (let r = 0; r < N; r += 2) { // 2x downsample for 3D transmission efficiency
        const row = [];
        for (let c = 0; c < N; c += 2) {
          row.push(parseFloat((this.grid2D[r][c] * tier.factor).toFixed(2)));
        }
        slice.push(row);
      }
      return {
        tierName: tier.name,
        altitudeMeters: tier.altitudeM,
        grid: slice
      };
    });
  }

  /**
   * Samples rain rate at specific coordinates (latitude, longitude)
   */
  samplePoint(lat, lon) {
    if (lat < this.bounds.minLat || lat > this.bounds.maxLat ||
        lon < this.bounds.minLon || lon > this.bounds.maxLon) {
      return 0;
    }

    const row = Math.floor((lat - this.bounds.minLat) / this.cellLatDelta);
    const col = Math.floor((lon - this.bounds.minLon) / this.cellLonDelta);

    const r = Math.max(0, Math.min(this.gridResolution - 1, row));
    const c = Math.max(0, Math.min(this.gridResolution - 1, col));

    return parseFloat(this.grid2D[r][c].toFixed(2));
  }

  /**
   * Serializes current grid for frontend visualization
   */
  exportHeatmapPayload() {
    const N = this.gridResolution;
    const flatGrid = [];
    let maxRain = 0;
    let activeRainAreaKm2 = 0;
    const cellAreaKm2 = ((this.cellLatDelta * 111.0) * (this.cellLonDelta * 85.0));

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const val = this.grid2D[r][c];
        if (val > maxRain) maxRain = val;
        if (val > 1.0) activeRainAreaKm2 += cellAreaKm2;
        flatGrid.push(parseFloat(val.toFixed(2)));
      }
    }

    return {
      bounds: this.bounds,
      resolution: this.gridResolution,
      maxIntensity_mm_h: parseFloat(maxRain.toFixed(2)),
      activeRainAreaKm2: parseFloat(activeRainAreaKm2.toFixed(2)),
      lastUpdated: this.lastComputedAt,
      grid: flatGrid
    };
  }
}

export const gnnTomography = new GNNTomographyEngine();
