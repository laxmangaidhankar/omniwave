import React, { useRef, useEffect, useState, useMemo } from 'react';
import {
  Layers,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Eye,
  EyeOff,
  Crosshair,
  Compass,
  CloudRain,
  Activity,
  AlertTriangle,
  Move
} from 'lucide-react';

export default function RadarMap({
  towers = [],
  links = [],
  tomography = null,
  floodZones = [],
  storm = null,
  onSelectLink,
  onSelectZone,
  onUpdateStormCenter
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  // Map Pan and Zoom State
  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Dragging storm center
  const [isDraggingStorm, setIsDraggingStorm] = useState(false);

  // Layer toggles
  const [showLinks, setShowLinks] = useState(true);
  const [showTowers, setShowTowers] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showFloodZones, setShowFloodZones] = useState(true);
  const [showStormTracker, setShowStormTracker] = useState(true);
  const [radarSweepAngle, setRadarSweepAngle] = useState(0);

  // Hover state for tooltips
  const [hoveredLink, setHoveredLink] = useState(null);
  const [hoveredTower, setHoveredTower] = useState(null);
  const [hoveredZone, setHoveredZone] = useState(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // Geographic bounds
  const bounds = useMemo(() => {
    return tomography?.bounds || {
      minLat: 40.7000,
      maxLat: 40.8200,
      minLon: -74.0250,
      maxLon: -73.9250
    };
  }, [tomography]);

  // Fast tower lookup map
  const towersMap = useMemo(() => {
    const map = {};
    for (const t of towers) {
      map[t.id] = t;
    }
    return map;
  }, [towers]);

  // Convert GPS Coordinates to Canvas Pixels
  const projectCoordinates = (lat, lon, width, height) => {
    const latSpan = bounds.maxLat - bounds.minLat;
    const lonSpan = bounds.maxLon - bounds.minLon;

    // Normalised 0..1
    const nx = (lon - bounds.minLon) / lonSpan;
    const ny = (bounds.maxLat - lat) / latSpan; // Invert Y for canvas

    // Base padding
    const padding = 50;
    const innerW = width - padding * 2;
    const innerH = height - padding * 2;

    const baseX = padding + nx * innerW;
    const baseY = padding + ny * innerH;

    // Apply pan and zoom relative to center
    const cx = width / 2;
    const cy = height / 2;
    const x = cx + (baseX - cx) * zoom + pan.x;
    const y = cy + (baseY - cy) * zoom + pan.y;

    return { x, y };
  };

  // Inverse projection: Canvas Pixels to GPS Coordinates
  const unprojectCoordinates = (px, py, width, height) => {
    const cx = width / 2;
    const cy = height / 2;
    const baseX = (px - cx - pan.x) / zoom + cx;
    const baseY = (py - cy - pan.y) / zoom + cy;

    const padding = 50;
    const innerW = width - padding * 2;
    const innerH = height - padding * 2;

    const nx = Math.max(0, Math.min(1, (baseX - padding) / innerW));
    const ny = Math.max(0, Math.min(1, (baseY - padding) / innerH));

    const latSpan = bounds.maxLat - bounds.minLat;
    const lonSpan = bounds.maxLon - bounds.minLon;

    const lon = bounds.minLon + nx * lonSpan;
    const lat = bounds.maxLat - ny * latSpan;

    return { lat, lon };
  };

  // Color mapping function for rainfall rates (mm/h)
  const getRainColor = (mmh, alpha = 0.75) => {
    if (mmh < 0.5) return `rgba(14, 165, 233, 0)`; // transparent
    if (mmh < 5.0) return `rgba(56, 189, 248, ${alpha * 0.4})`; // light cyan
    if (mmh < 15.0) return `rgba(34, 197, 94, ${alpha * 0.65})`; // green
    if (mmh < 35.0) return `rgba(234, 179, 8, ${alpha * 0.8})`; // yellow
    if (mmh < 65.0) return `rgba(249, 115, 22, ${alpha * 0.9})`; // orange
    if (mmh < 90.0) return `rgba(239, 68, 68, ${alpha * 0.95})`; // red
    return `rgba(217, 70, 239, ${alpha})`; // extreme magenta
  };

  // Link attenuation color
  const getLinkColor = (attenuation_dB, rainRate) => {
    if (rainRate > 50 || attenuation_dB > 5.0) return '#f43f5e'; // red-pink
    if (rainRate > 20 || attenuation_dB > 2.5) return '#f59e0b'; // amber
    if (rainRate > 5 || attenuation_dB > 0.8) return '#10b981'; // emerald
    return '#0284c7'; // dark cyan / active idle
  };

  // Animation sweep angle for atmospheric radar
  useEffect(() => {
    let animFrame;
    const loop = () => {
      setRadarSweepAngle((prev) => (prev + 1.2) % 360);
      animFrame = requestAnimationFrame(loop);
    };
    animFrame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animFrame);
  }, []);

  // Main Canvas Rendering Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    // 1. Draw Cyber Geospatial Grid & Background Coordinates
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
    ctx.lineWidth = 1;
    const gridStep = 60 * zoom;
    const startX = (pan.x % gridStep);
    const startY = (pan.y % gridStep);

    for (let x = startX; x < width; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = startY; y < height; y += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // 2. Draw Reconstructed GNN Tomography Heatmap Layer
    if (showHeatmap && tomography && tomography.grid && tomography.grid.length > 0) {
      const N = tomography.resolution || 40;
      const cellLatDelta = (bounds.maxLat - bounds.minLat) / N;
      const cellLonDelta = (bounds.maxLon - bounds.minLon) / N;

      ctx.save();
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const rainVal = tomography.grid[r * N + c];
          if (rainVal > 0.6) {
            const cellLat = bounds.minLat + (r + 0.5) * cellLatDelta;
            const cellLon = bounds.minLon + (c + 0.5) * cellLonDelta;

            const p = projectCoordinates(cellLat, cellLon, width, height);
            const radius = Math.max(8, (width / N) * zoom * 0.95);

            const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
            grad.addColorStop(0, getRainColor(rainVal, 0.7));
            grad.addColorStop(0.7, getRainColor(rainVal * 0.6, 0.35));
            grad.addColorStop(1, 'rgba(0,0,0,0)');

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    // 3. Draw Commercial Microwave Links (CML Chords)
    if (showLinks) {
      ctx.save();
      for (const link of links) {
        const near = towersMap[link.nearTowerId];
        const far = towersMap[link.farTowerId];
        if (!near || !far) continue;

        const p1 = projectCoordinates(near.latitude, near.longitude, width, height);
        const p2 = projectCoordinates(far.latitude, far.longitude, width, height);

        const isHovered = hoveredLink?.id === link.id;
        const color = getLinkColor(link.attenuation_dB, link.rainRate_mm_h);
        const hasRain = (link.rainRate_mm_h || 0) > 1.0;

        ctx.strokeStyle = color;
        ctx.lineWidth = isHovered ? 3.5 : (hasRain ? 2.5 : 1.2);

        // Glowing shadow for active attenuated links
        if (hasRain || isHovered) {
          ctx.shadowColor = color;
          ctx.shadowBlur = isHovered ? 12 : 8;
        } else {
          ctx.shadowBlur = 0;
        }

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        // Directional pulse dots along severely attenuated links
        if (link.attenuation_dB > 2.0) {
          const t = ((Date.now() / 1500) % 1);
          const dotX = p1.x + t * (p2.x - p1.x);
          const dotY = p1.y + t * (p2.y - p1.y);

          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(dotX, dotY, 2.5 * zoom, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 4. Draw Cell Towers
    if (showTowers) {
      ctx.save();
      for (const tower of towers) {
        const p = projectCoordinates(tower.latitude, tower.longitude, width, height);
        const isHovered = hoveredTower?.id === tower.id;
        const is5G = tower.generation?.includes('5G');

        // Outer pulsing wave ring
        ctx.strokeStyle = is5G ? 'rgba(56, 189, 248, 0.4)' : 'rgba(148, 163, 184, 0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (isHovered ? 12 : 7) * zoom, 0, Math.PI * 2);
        ctx.stroke();

        // Center dot
        ctx.fillStyle = is5G ? '#38bdf8' : '#94a3b8';
        ctx.shadowColor = is5G ? '#38bdf8' : '#94a3b8';
        ctx.shadowBlur = isHovered ? 14 : 5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (isHovered ? 5 : 3.2) * zoom, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Draw Municipal Flood Catchments & Underpasses
    if (showFloodZones) {
      ctx.save();
      for (const zone of floodZones) {
        const p = projectCoordinates(zone.latitude, zone.longitude, width, height);
        const isCritical = zone.riskLevel === 'CRITICAL';
        const isWarning = zone.riskLevel === 'WARNING';
        const isHovered = hoveredZone?.id === zone.id;

        const color = isCritical ? '#f43f5e' : (isWarning ? '#f59e0b' : '#38bdf8');

        // Pulsing warning beacon ring
        if (isCritical || isWarning) {
          const pulseR = (12 + (Date.now() / 150) % 18) * zoom;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.8;
          ctx.shadowColor = color;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(p.x, p.y, pulseR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Catchment shield icon
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = isHovered ? 15 : 6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (isHovered ? 7.5 : 5.5) * zoom, 0, Math.PI * 2);
        ctx.fill();

        // Water depth pill label
        if (zone.currentWaterDepth_cm > 1.5 || isHovered || isCritical) {
          const label = `${zone.currentWaterDepth_cm.toFixed(1)} cm`;
          ctx.font = `bold ${Math.max(10, 11 * zoom)}px JetBrains Mono, monospace`;
          ctx.fillStyle = isCritical ? '#fecdd3' : '#e2e8f0';
          ctx.textAlign = 'center';
          ctx.shadowBlur = 4;
          ctx.shadowColor = '#000000';
          ctx.fillText(label, p.x, p.y - 12 * zoom);
        }
      }
      ctx.restore();
    }

    // 6. Draw Storm Epicenter, Convective Radius, and Velocity Heading Vector
    if (showStormTracker && storm && storm.active && storm.peakIntensity_mm_h > 0) {
      ctx.save();
      const p = projectCoordinates(storm.centerLat, storm.centerLon, width, height);

      // Pixels per km
      const pOffset = projectCoordinates(storm.centerLat + 0.009, storm.centerLon, width, height);
      const pxPerKm = Math.abs(p.y - pOffset.y);
      const stormRadiusPx = (storm.radiusKm || 2.0) * pxPerKm;

      // Outer convective rain footprint dotted perimeter
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.7)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, stormRadiusPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner intense core
      const innerCorePx = stormRadiusPx * 0.45;
      const coreGrad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, innerCorePx);
      coreGrad.addColorStop(0, 'rgba(244, 63, 94, 0.4)');
      coreGrad.addColorStop(1, 'rgba(244, 63, 94, 0.0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, innerCorePx, 0, Math.PI * 2);
      ctx.fill();

      // Heading vector arrow
      if (storm.velocityKmH > 0) {
        const headingRad = (storm.headingDeg * Math.PI) / 180;
        const arrowLen = Math.max(35, storm.velocityKmH * 2.5 * zoom);
        const arrowEndX = p.x + arrowLen * Math.sin(headingRad);
        const arrowEndY = p.y - arrowLen * Math.cos(headingRad);

        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(arrowEndX, arrowEndY);
        ctx.stroke();

        // Arrow head
        const headAngle = Math.PI / 7;
        const headLen = 10;
        const angle = Math.atan2(arrowEndY - p.y, arrowEndX - p.x);
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(arrowEndX, arrowEndY);
        ctx.lineTo(
          arrowEndX - headLen * Math.cos(angle - headAngle),
          arrowEndY - headLen * Math.sin(angle - headAngle)
        );
        ctx.lineTo(
          arrowEndX - headLen * Math.cos(angle + headAngle),
          arrowEndY - headLen * Math.sin(angle + headAngle)
        );
        ctx.closePath();
        ctx.fill();
      }

      // Storm Center Crosshair & Draggable Handle
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();

      // Storm HUD Label
      ctx.font = 'bold 11px JetBrains Mono, monospace';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.shadowBlur = 5;
      ctx.shadowColor = '#000000';
      ctx.fillText(`${storm.peakIntensity_mm_h.toFixed(0)} mm/h [${storm.velocityKmH} km/h]`, p.x, p.y + 22);

      ctx.restore();
    }

  }, [
    zoom,
    pan,
    showLinks,
    showTowers,
    showHeatmap,
    showFloodZones,
    showStormTracker,
    towers,
    links,
    tomography,
    floodZones,
    storm,
    hoveredLink,
    hoveredTower,
    hoveredZone,
    bounds,
    towersMap
  ]);

  // Handle Resize
  useEffect(() => {
    const handleResize = () => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (container && canvas) {
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Mouse Interaction: Dragging, Zooming, Hover Detection
  const handleMouseDown = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    // Check if clicked close to storm center to drag storm
    if (storm && storm.active) {
      const sp = projectCoordinates(storm.centerLat, storm.centerLon, canvasRef.current.width, canvasRef.current.height);
      const dist = Math.hypot(mx - sp.x, my - sp.y);
      if (dist < 25) {
        setIsDraggingStorm(true);
        return;
      }
    }

    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    setMousePos({ x: e.clientX, y: e.clientY });

    // Handle storm drag
    if (isDraggingStorm) {
      const coords = unprojectCoordinates(mx, my, canvasRef.current.width, canvasRef.current.height);
      if (onUpdateStormCenter) {
        onUpdateStormCenter({
          centerLat: parseFloat(coords.lat.toFixed(5)),
          centerLon: parseFloat(coords.lon.toFixed(5))
        });
      }
      return;
    }

    // Handle map pan
    if (isDragging) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      });
      return;
    }

    // Hover detection for Links
    let foundLink = null;
    if (showLinks) {
      for (const link of links) {
        const near = towersMap[link.nearTowerId];
        const far = towersMap[link.farTowerId];
        if (!near || !far) continue;

        const p1 = projectCoordinates(near.latitude, near.longitude, canvasRef.current.width, canvasRef.current.height);
        const p2 = projectCoordinates(far.latitude, far.longitude, canvasRef.current.width, canvasRef.current.height);

        // Distance from point to line segment
        const A = mx - p1.x;
        const B = my - p1.y;
        const C = p2.x - p1.x;
        const D = p2.y - p1.y;
        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        let param = -1;
        if (lenSq !== 0) param = dot / lenSq;

        let xx, yy;
        if (param < 0) { xx = p1.x; yy = p1.y; }
        else if (param > 1) { xx = p2.x; yy = p2.y; }
        else { xx = p1.x + param * C; yy = p1.y + param * D; }

        const dist = Math.hypot(mx - xx, my - yy);
        if (dist < 6) {
          foundLink = link;
          break;
        }
      }
    }
    setHoveredLink(foundLink);

    // Hover detection for Flood Zones
    let foundZone = null;
    if (showFloodZones && !foundLink) {
      for (const zone of floodZones) {
        const p = projectCoordinates(zone.latitude, zone.longitude, canvasRef.current.width, canvasRef.current.height);
        const dist = Math.hypot(mx - p.x, my - p.y);
        if (dist < 12 * zoom) {
          foundZone = zone;
          break;
        }
      }
    }
    setHoveredZone(foundZone);

    // Hover detection for Towers
    let foundTower = null;
    if (showTowers && !foundLink && !foundZone) {
      for (const tower of towers) {
        const p = projectCoordinates(tower.latitude, tower.longitude, canvasRef.current.width, canvasRef.current.height);
        const dist = Math.hypot(mx - p.x, my - p.y);
        if (dist < 10 * zoom) {
          foundTower = tower;
          break;
        }
      }
    }
    setHoveredTower(foundTower);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setIsDraggingStorm(false);
  };

  const handleClick = (e) => {
    if (hoveredLink && onSelectLink) {
      onSelectLink(hoveredLink);
    } else if (hoveredZone && onSelectZone) {
      onSelectZone(hoveredZone);
    }
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.15 : 0.85;
    setZoom((prev) => Math.max(0.6, Math.min(4.5, prev * zoomFactor)));
  };

  const resetView = () => {
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[580px] bg-[#070b14] overflow-hidden select-none">
      
      {/* Interactive Main Canvas */}
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onClick={handleClick}
        onWheel={handleWheel}
        className={`w-full h-full block ${isDraggingStorm ? 'cursor-grabbing' : (isDragging ? 'cursor-move' : (hoveredLink || hoveredZone ? 'cursor-pointer' : 'cursor-crosshair'))}`}
      />

      {/* Atmospheric Radar Sweep Visual Effect Overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-20"
        style={{
          background: `conic-gradient(from ${radarSweepAngle}deg at 50% 50%, rgba(56, 189, 248, 0.25) 0deg, transparent 55deg, transparent 360deg)`
        }}
      />

      {/* Floating HUD: Layer Toggles & View Controls */}
      <div className="absolute top-4 left-4 flex flex-col gap-2 z-20">
        <div className="glass-panel p-2.5 rounded-xl flex items-center gap-2 border border-slate-800 shadow-xl">
          <Layers className="w-4 h-4 text-cyan-400 mr-1" />
          <span className="text-xs font-mono text-slate-300 mr-1">Layers:</span>

          <button
            onClick={() => setShowHeatmap(!showHeatmap)}
            className={`px-2 py-1 rounded text-[11px] font-mono transition-all ${
              showHeatmap
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'bg-slate-800/60 text-slate-500'
            }`}
            title="Toggle GNN Reconstructed Rain Mesh"
          >
            Rain Radar
          </button>

          <button
            onClick={() => setShowLinks(!showLinks)}
            className={`px-2 py-1 rounded text-[11px] font-mono transition-all ${
              showLinks
                ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                : 'bg-slate-800/60 text-slate-500'
            }`}
            title="Toggle Commercial Microwave Links"
          >
            5G CML ({links.length})
          </button>

          <button
            onClick={() => setShowTowers(!showTowers)}
            className={`px-2 py-1 rounded text-[11px] font-mono transition-all ${
              showTowers
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'bg-slate-800/60 text-slate-500'
            }`}
            title="Toggle Cell Towers"
          >
            Towers ({towers.length})
          </button>

          <button
            onClick={() => setShowFloodZones(!showFloodZones)}
            className={`px-2 py-1 rounded text-[11px] font-mono transition-all ${
              showFloodZones
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                : 'bg-slate-800/60 text-slate-500'
            }`}
            title="Toggle Urban Underpasses & Catchments"
          >
            Flood Zones ({floodZones.length})
          </button>

          <button
            onClick={() => setShowStormTracker(!showStormTracker)}
            className={`px-2 py-1 rounded text-[11px] font-mono transition-all ${
              showStormTracker
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'bg-slate-800/60 text-slate-500'
            }`}
            title="Toggle Storm Epicenter & Vector"
          >
            Storm Tracker
          </button>
        </div>

        {/* Pan / Zoom Control Buttons */}
        <div className="glass-panel p-1.5 rounded-xl flex items-center gap-1 border border-slate-800 w-fit">
          <button
            onClick={() => setZoom((z) => Math.min(4.5, z * 1.25))}
            className="p-1.5 rounded-lg text-slate-300 hover:text-cyan-300 hover:bg-slate-800"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(0.6, z * 0.8))}
            className="p-1.5 rounded-lg text-slate-300 hover:text-cyan-300 hover:bg-slate-800"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={resetView}
            className="p-1.5 rounded-lg text-slate-300 hover:text-cyan-300 hover:bg-slate-800"
            title="Reset Map Center"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <span className="text-[10px] font-mono text-slate-400 px-2">
            {(zoom * 100).toFixed(0)}%
          </span>
        </div>
      </div>

      {/* Floating Radar Rain Scale Legend */}
      <div className="absolute bottom-4 left-4 glass-panel p-3 rounded-xl border border-slate-800 z-20 shadow-xl max-w-xs">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-mono text-slate-300 flex items-center gap-1.5">
            <CloudRain className="w-3.5 h-3.5 text-cyan-400" />
            Rainfall Intensity (mm/h)
          </span>
          <span className="text-[10px] font-mono text-cyan-400 font-bold">
            Max: {tomography?.maxIntensity_mm_h || 0} mm/h
          </span>
        </div>

        {/* Continuous Gradient Bar */}
        <div className="h-2.5 w-56 rounded-full bg-gradient-to-r from-sky-400 via-green-400 via-yellow-400 via-red-500 to-fuchsia-600 shadow-inner" />

        <div className="flex justify-between text-[9px] font-mono text-slate-400 mt-1">
          <span>0 (Dry)</span>
          <span>10 (Mod)</span>
          <span>35 (Heavy)</span>
          <span>65 (Violent)</span>
          <span>100+ (Burst)</span>
        </div>
      </div>

      {/* Floating Active Storm Indicator Widget */}
      {storm && storm.active && (
        <div className="absolute top-4 right-4 glass-panel p-3 rounded-xl border border-rose-900/50 z-20 shadow-xl max-w-sm">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
              </span>
              <span className="text-xs font-mono font-bold text-rose-300">
                ACTIVE ATMOSPHERIC STORM
              </span>
            </div>
            <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-rose-950 text-rose-400 border border-rose-800/60">
              Drag Red Crosshair
            </span>
          </div>

          <p className="text-xs font-semibold text-slate-100 mb-2">{storm.name}</p>

          <div className="grid grid-cols-3 gap-2 text-center font-mono">
            <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800">
              <div className="text-[10px] text-slate-400">Rain Core</div>
              <div className="text-xs font-bold text-rose-400">
                {storm.peakIntensity_mm_h.toFixed(1)} <span className="text-[9px]">mm/h</span>
              </div>
            </div>
            <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800">
              <div className="text-[10px] text-slate-400">Drift Speed</div>
              <div className="text-xs font-bold text-cyan-400">
                {storm.velocityKmH.toFixed(0)} <span className="text-[9px]">km/h</span>
              </div>
            </div>
            <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800">
              <div className="text-[10px] text-slate-400">Radius</div>
              <div className="text-xs font-bold text-amber-400">
                {storm.radiusKm.toFixed(1)} <span className="text-[9px]">km</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tooltip Hover Cards for Link / Tower / Zone */}
      {hoveredLink && (
        <div
          className="fixed pointer-events-none z-50 glass-panel p-2.5 rounded-lg border border-cyan-500/50 shadow-2xl text-xs font-mono"
          style={{ left: mousePos.x + 15, top: mousePos.y + 15 }}
        >
          <div className="flex items-center justify-between gap-3 text-cyan-300 font-bold mb-1">
            <span>{hoveredLink.id}</span>
            <span className="text-[10px] text-slate-400">{hoveredLink.bandName}</span>
          </div>
          <div className="text-[11px] text-slate-300 mb-1">{hoveredLink.name}</div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] text-slate-400">
            <div>Length: <span className="text-slate-200">{hoveredLink.lengthKm} km</span></div>
            <div>Freq: <span className="text-slate-200">{hoveredLink.frequencyGHz} GHz ({hoveredLink.polarization})</span></div>
            <div>RSL: <span className="text-rose-400 font-bold">{hoveredLink.currentRSL} dBm</span></div>
            <div>Baseline: <span className="text-slate-200">{hoveredLink.baselineRSL} dBm</span></div>
            <div>Loss: <span className="text-amber-400 font-bold">{hoveredLink.attenuation_dB} dB</span></div>
            <div>Rain Rate: <span className="text-cyan-400 font-bold">{hoveredLink.rainRate_mm_h} mm/h</span></div>
          </div>
          <div className="mt-1.5 pt-1 border-t border-slate-800 text-[9px] text-cyan-400 flex items-center gap-1">
            <Activity className="w-3 h-3" /> Click to open PINN Inversion Inspector
          </div>
        </div>
      )}

      {hoveredZone && (
        <div
          className="fixed pointer-events-none z-50 glass-panel p-2.5 rounded-lg border border-rose-500/50 shadow-2xl text-xs font-mono"
          style={{ left: mousePos.x + 15, top: mousePos.y + 15 }}
        >
          <div className="flex items-center justify-between gap-3 text-rose-300 font-bold mb-1">
            <span>{zoneRiskBadge(hoveredZone.riskLevel)}</span>
            <span className="text-[10px] text-slate-400">{hoveredZone.type}</span>
          </div>
          <div className="text-[11px] text-slate-200 font-bold mb-1">{hoveredZone.name}</div>
          <div className="text-[10px] text-slate-400 space-y-0.5">
            <div>Water Depth: <span className="text-rose-400 font-bold">{hoveredZone.currentWaterDepth_cm} cm</span> (Crit: {hoveredZone.criticalInundationThreshold_cm} cm)</div>
            <div>Drain Capacity: <span className="text-slate-200">{hoveredZone.drainageCapacity_mm_h} mm/h</span></div>
            <div>District: <span className="text-slate-200">{hoveredZone.district}</span></div>
          </div>
          <div className="mt-1.5 pt-1 border-t border-slate-800 text-[9px] text-rose-400 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Click to inspect catchment hydrograph
          </div>
        </div>
      )}

      {hoveredTower && !hoveredLink && !hoveredZone && (
        <div
          className="fixed pointer-events-none z-50 glass-panel p-2.5 rounded-lg border border-slate-700 shadow-xl text-xs font-mono"
          style={{ left: mousePos.x + 15, top: mousePos.y + 15 }}
        >
          <div className="font-bold text-sky-400 mb-0.5">{hoveredTower.name}</div>
          <div className="text-[10px] text-slate-400">
            {hoveredTower.generation} &bull; {hoveredTower.operator} &bull; {hoveredTower.heightAGL}m AGL
          </div>
          <div className="text-[9px] text-slate-500 mt-0.5">
            Lat: {hoveredTower.latitude.toFixed(4)}, Lon: {hoveredTower.longitude.toFixed(4)}
          </div>
        </div>
      )}

    </div>
  );
}

function zoneRiskBadge(level) {
  switch (level) {
    case 'CRITICAL':
      return '🚨 CRITICAL FLASH FLOOD';
    case 'WARNING':
      return '⚠️ FLOOD WARNING';
    case 'ADVISORY':
      return 'ℹ️ PONDING ADVISORY';
    default:
      return '✅ NOMINAL';
  }
}
