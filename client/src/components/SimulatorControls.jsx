import React from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Wind,
  Compass,
  CloudRain,
  Flame,
  Radio,
  Sliders,
  Sun
} from 'lucide-react';

export default function SimulatorControls({
  storm,
  isRunning,
  onToggleRun,
  onStep,
  onSelectPreset,
  onUpdateParams
}) {
  const presets = [
    { key: 'CLOUDBURST_SEVERE', label: 'Severe Cloudburst', intensity: '110 mm/h', icon: Flame, color: 'text-rose-400 border-rose-500/40 bg-rose-950/30' },
    { key: 'FAST_SQUALL', label: 'Fast Squall Line', intensity: '65 mm/h (26 km/h)', icon: Wind, color: 'text-amber-400 border-amber-500/40 bg-amber-950/30' },
    { key: 'MICROBURST_ISOLATED', label: 'Midtown Microburst', intensity: '88 mm/h', icon: CloudRain, color: 'text-purple-400 border-purple-500/40 bg-purple-950/30' },
    { key: 'MODERATE_RAIN', label: 'Widespread Rain', intensity: '24 mm/h', icon: CloudRain, color: 'text-cyan-400 border-cyan-500/40 bg-cyan-950/30' },
    { key: 'CLEAR_DRY', label: 'Clear Sky Dry Calibration', intensity: '0 mm/h', icon: Sun, color: 'text-emerald-400 border-emerald-500/40 bg-emerald-950/30' }
  ];

  if (!storm) return null;

  return (
    <div className="glass-panel p-4 rounded-2xl border border-slate-800 font-mono text-xs">
      
      {/* Header & Main Play/Step Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3 mb-4">
        <div className="flex items-center gap-2.5">
          <Sliders className="w-4 h-4 text-cyan-400" />
          <span className="font-bold text-slate-100 text-sm">
            ATMOSPHERIC DIGITAL TWIN SIMULATOR
          </span>
          <span className="px-2 py-0.5 rounded text-[10px] bg-slate-900 text-slate-400 border border-slate-800">
            Real-time Telemetry Synthetic Loop
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onToggleRun}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition-all border ${
              isRunning
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 hover:bg-emerald-500/30'
                : 'bg-amber-500/20 text-amber-300 border-amber-500/50 hover:bg-amber-500/30'
            }`}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5 fill-emerald-400" /> : <Play className="w-3.5 h-3.5 fill-amber-400" />}
            <span>{isRunning ? 'Pause Loop' : 'Start Loop'}</span>
          </button>

          <button
            onClick={onStep}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-all"
            title="Single Simulation Step (2 sec)"
          >
            <StepForward className="w-3.5 h-3.5" />
            <span>Step</span>
          </button>
        </div>
      </div>

      {/* Preset Scenario Cards */}
      <div className="mb-4">
        <div className="text-[11px] text-slate-400 mb-2">Simulated Storm Scenarios:</div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {presets.map((p) => {
            const Icon = p.icon;
            const isSelected = storm.name.includes(p.label.split(' ')[0]);
            return (
              <button
                key={p.key}
                onClick={() => onSelectPreset(p.key)}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  isSelected ? 'border-cyan-400 shadow-[0_0_12px_rgba(56,189,248,0.25)] ' + p.color : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold mb-1">
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate">{p.label}</span>
                </div>
                <div className="text-[10px] text-slate-400">{p.intensity}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dynamic Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
        
        {/* Peak Rain Rate */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-slate-400">Rain Rate:</span>
            <span className="font-bold text-rose-400">{storm.peakIntensity_mm_h.toFixed(0)} mm/h</span>
          </div>
          <input
            type="range"
            min="0"
            max="120"
            step="5"
            value={storm.peakIntensity_mm_h}
            onChange={(e) => onUpdateParams({ peakIntensity_mm_h: parseFloat(e.target.value) })}
            className="w-full accent-rose-500 h-1.5 bg-slate-800 rounded cursor-pointer"
          />
        </div>

        {/* Storm Radius */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-slate-400">Storm Radius:</span>
            <span className="font-bold text-amber-400">{storm.radiusKm.toFixed(1)} km</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="5.0"
            step="0.2"
            value={storm.radiusKm}
            onChange={(e) => onUpdateParams({ radiusKm: parseFloat(e.target.value) })}
            className="w-full accent-amber-500 h-1.5 bg-slate-800 rounded cursor-pointer"
          />
        </div>

        {/* Drift Speed */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-slate-400">Drift Speed:</span>
            <span className="font-bold text-cyan-400">{storm.velocityKmH.toFixed(0)} km/h</span>
          </div>
          <input
            type="range"
            min="0"
            max="40"
            step="2"
            value={storm.velocityKmH}
            onChange={(e) => onUpdateParams({ velocityKmH: parseFloat(e.target.value) })}
            className="w-full accent-cyan-500 h-1.5 bg-slate-800 rounded cursor-pointer"
          />
        </div>

        {/* Wind Heading */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-slate-400">Wind Heading:</span>
            <span className="font-bold text-purple-400">{storm.headingDeg.toFixed(0)}&deg;</span>
          </div>
          <input
            type="range"
            min="0"
            max="360"
            step="10"
            value={storm.headingDeg}
            onChange={(e) => onUpdateParams({ headingDeg: parseFloat(e.target.value) })}
            className="w-full accent-purple-500 h-1.5 bg-slate-800 rounded cursor-pointer"
          />
        </div>

      </div>

    </div>
  );
}
