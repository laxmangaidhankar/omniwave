import React, { useState } from 'react';
import {
  Layers,
  CloudRain,
  Activity,
  ArrowUp,
  Maximize2,
  Box,
  Compass,
  Zap,
  Info
} from 'lucide-react';

export default function Atmospheric3DView({ slices = [], currentMaxRain = 0 }) {
  const [activeTierIdx, setActiveTierIdx] = useState(0);

  const tierColors = [
    'from-blue-600/30 to-cyan-500/10 border-cyan-500/40 text-cyan-400',
    'from-emerald-600/30 to-green-500/10 border-emerald-500/40 text-emerald-400',
    'from-amber-600/30 to-yellow-500/10 border-amber-500/40 text-amber-400',
    'from-purple-600/30 to-pink-500/10 border-purple-500/40 text-purple-400'
  ];

  return (
    <div className="space-y-6">
      
      {/* Intro Header */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-400">
              <Box className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100 font-mono">
                3D URBAN MICROCLIMATE TOMOGRAPHY
              </h2>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Multi-height microwave link chord inversion reconstructing rain density across urban vertical canopy
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <span className="text-slate-400">Atmospheric Boundary Layer:</span>
            <span className="px-2 py-0.5 rounded bg-slate-900 text-cyan-400 border border-slate-700">
              0 - 150m AGL
            </span>
          </div>
        </div>
      </div>

      {/* Isometric 3D Elevation Stack */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {slices.map((tier, idx) => {
          const isSelected = activeTierIdx === idx;
          const colorClass = tierColors[idx % tierColors.length];

          // Compute max rain in this tier
          let tierMax = 0;
          if (tier.grid) {
            for (const row of tier.grid) {
              for (const val of row) {
                if (val > tierMax) tierMax = val;
              }
            }
          }

          return (
            <div
              key={tier.tierName || idx}
              onClick={() => setActiveTierIdx(idx)}
              className={`glass-panel p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
                isSelected
                  ? 'border-cyan-500/80 bg-gradient-to-br shadow-[0_0_25px_rgba(56,189,248,0.2)] ' + colorClass
                  : 'border-slate-800 hover:border-slate-700 bg-slate-900/60'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-mono font-bold text-slate-200">
                  {tier.tierName}
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-950 text-slate-300 border border-slate-800">
                  {tier.altitudeMeters}m AGL
                </span>
              </div>

              {/* 2D Mini Raster Matrix */}
              <div className="w-full aspect-square bg-[#070b14] rounded-xl border border-slate-800 p-1.5 grid grid-cols-20 gap-0.5 overflow-hidden mb-3">
                {tier.grid && tier.grid.slice(0, 15).map((row, r) =>
                  row.slice(0, 15).map((val, c) => {
                    const alpha = Math.min(1.0, val / 40);
                    return (
                      <div
                        key={`${r}-${c}`}
                        className="w-full h-full rounded-[1px]"
                        style={{
                          backgroundColor: val > 0.5 ? `rgba(56, 189, 248, ${Math.max(0.15, alpha)})` : '#0f172a'
                        }}
                      />
                    );
                  })
                )}
              </div>

              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-400">Peak Intensity:</span>
                <span className="font-bold text-cyan-400">
                  {tierMax.toFixed(1)} mm/h
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Tier Deep Inspector */}
      {slices[activeTierIdx] && (
        <div className="glass-panel p-5 rounded-2xl border border-slate-800 bg-slate-900/70 font-mono">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-slate-100">
                Detailed Atmospheric Profiling: {slices[activeTierIdx].tierName}
              </h3>
            </div>
            <span className="text-xs text-slate-400">
              Altitude: {slices[activeTierIdx].altitudeMeters} meters Above Ground Level
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="text-[11px] text-slate-400 mb-1">Beam-Droplet Collision Matrix</div>
              <p className="text-slate-300 text-[11px] leading-relaxed">
                At {slices[activeTierIdx].altitudeMeters}m, microwave chords intersect the falling Marshall-Palmer drop size distribution N(D) = N0 &bull; exp(-&Lambda; &bull; D). Rain droplets scatter 18-73 GHz wavelengths via Rayleigh-Mie extinction.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="text-[11px] text-slate-400 mb-1">Urban Canopy Boundary Effects</div>
              <p className="text-slate-300 text-[11px] leading-relaxed">
                Higher skyline tiers ({'>'}75m) detect convective downdraft velocity prior to ground impact, enabling minute-by-minute early warning 6 to 12 minutes before underpasses inundate.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="text-[11px] text-slate-400 mb-1">Tomographic Graph Laplacian</div>
              <p className="text-slate-300 text-[11px] leading-relaxed">
                Smooth 3D reconstruction is regularized across adjacent vertical tiers to ensure physical conservation of mass and fluid continuity $\nabla \cdot \mathbf{v} = 0$.
              </p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
