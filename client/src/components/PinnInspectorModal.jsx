import React, { useState, useEffect } from 'react';
import {
  X,
  Cpu,
  Activity,
  Layers,
  Radio,
  BarChart2,
  CheckCircle2,
  Zap,
  TrendingDown,
  Info
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceDot,
  BarChart,
  Bar
} from 'recharts';

export default function PinnInspectorModal({ link, towers = [], onClose }) {
  if (!link) return null;

  // Find connected towers
  const nearTower = towers.find((t) => t.id === link.nearTowerId);
  const farTower = towers.find((t) => t.id === link.farTowerId);

  // Generate simulated history for this link's live telemetry
  const [telemetryHistory, setTelemetryHistory] = useState([]);

  useEffect(() => {
    // Generate 12 historical time points leading to current value
    const history = [];
    const baseRSL = link.baselineRSL || -42;
    const currentAtten = link.attenuation_dB || 0;

    for (let i = 11; i >= 0; i--) {
      const factor = Math.max(0, 1 - i * 0.08);
      const atten = currentAtten * factor + (Math.random() - 0.5) * 0.3;
      const rsl = baseRSL - Math.max(0, atten);
      const waa = Math.min(2.1, atten * 0.22);
      const rain = link.rainRate_mm_h * factor;

      history.push({
        time: `-${i * 10}s`,
        rsl: parseFloat(rsl.toFixed(1)),
        baseline: baseRSL,
        attenuation: parseFloat(Math.max(0, atten).toFixed(2)),
        waa: parseFloat(waa.toFixed(2)),
        rainRate: parseFloat(Math.max(0, rain).toFixed(1))
      });
    }
    setTelemetryHistory(history);
  }, [link.id, link.currentRSL, link.rainRate_mm_h]);

  // Generate ITU-R P.838 theoretical power law curve (A vs R) for this link's frequency
  const ituCurveData = [];
  const freq = link.frequencyGHz || 73;
  // Approximations for E-band or standard
  const a = freq >= 70 ? 1.052 : (freq >= 38 ? 0.384 : 0.124);
  const b = freq >= 70 ? 0.772 : (freq >= 38 ? 0.949 : 1.061);

  for (let r = 0; r <= 100; r += 10) {
    const theoreticalA = a * Math.pow(r, b);
    ituCurveData.push({
      rainRate: r,
      theoreticalAtten: parseFloat(theoreticalA.toFixed(2))
    });
  }

  // Current operating point on the curve
  const currentRain = link.rainRate_mm_h || 0;
  const currentSpecAtten = link.specificAttenuation_dB_km || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-4xl glass-panel rounded-2xl border border-cyan-500/40 shadow-2xl p-6 bg-[#0c1322] my-8">
        
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-800 pb-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-400">
              <Cpu className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-100 font-mono tracking-wide">
                  {link.id} &bull; PINN TELEMETRY INVERTER
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-400 border border-cyan-800/60">
                  {link.bandName}
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                  link.status === 'active' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/60' : 'bg-amber-950 text-amber-400 border border-amber-800/60'
                }`}>
                  {link.status}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                {link.name} &bull; Operator: {link.operator}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Primary Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 font-mono">
            <div className="text-[11px] text-slate-400 flex items-center justify-between">
              <span>PINN Rain Rate</span>
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            <div className="text-xl font-bold text-cyan-400 mt-1">
              {link.rainRate_mm_h?.toFixed(1) || 0} <span className="text-xs text-slate-400">mm/h</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-1">
              Confidence: {((link.pinnConfidence || 0.98) * 100).toFixed(1)}%
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 font-mono">
            <div className="text-[11px] text-slate-400 flex items-center justify-between">
              <span>Measured RSL</span>
              <Radio className="w-3.5 h-3.5 text-rose-400" />
            </div>
            <div className="text-xl font-bold text-rose-400 mt-1">
              {link.currentRSL?.toFixed(1) || 0} <span className="text-xs text-slate-400">dBm</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-1">
              Baseline: {link.baselineRSL?.toFixed(1)} dBm
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 font-mono">
            <div className="text-[11px] text-slate-400 flex items-center justify-between">
              <span>Path Attenuation</span>
              <TrendingDown className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="text-xl font-bold text-amber-400 mt-1">
              {link.attenuation_dB?.toFixed(2) || 0} <span className="text-xs text-slate-400">dB</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-1">
              Specific: {link.specificAttenuation_dB_km?.toFixed(2)} dB/km
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 font-mono">
            <div className="text-[11px] text-slate-400 flex items-center justify-between">
              <span>Wet Radome (WAA)</span>
              <Layers className="w-3.5 h-3.5 text-blue-400" />
            </div>
            <div className="text-xl font-bold text-blue-400 mt-1">
              {link.wetAntennaAttenuation_dB?.toFixed(2) || 0} <span className="text-xs text-slate-400">dB</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-1">
              Filtered by PINN
            </div>
          </div>
        </div>

        {/* Link Geometry & Frequency Specs */}
        <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 mb-6 font-mono text-xs">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-slate-300">
            <div>
              <span className="text-slate-500 block text-[10px]">CHORD DISTANCE:</span>
              <span className="font-semibold text-slate-200">{link.lengthKm} km</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">FREQUENCY & POLARIZATION:</span>
              <span className="font-semibold text-slate-200">{link.frequencyGHz} GHz ({link.polarization}-Pol)</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">NEAR TOWER A:</span>
              <span className="font-semibold text-slate-200">{nearTower?.name || link.nearTowerId} ({nearTower?.heightAGL || 45}m AGL)</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">FAR TOWER B:</span>
              <span className="font-semibold text-slate-200">{farTower?.name || link.farTowerId} ({farTower?.heightAGL || 55}m AGL)</span>
            </div>
          </div>
        </div>

        {/* Charts Row: Live Attenuation Time-Series & ITU-R Curve */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          
          {/* Signal Level & Attenuation History */}
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono font-bold text-slate-200 flex items-center gap-1.5">
                <BarChart2 className="w-3.5 h-3.5 text-cyan-400" />
                Live RSL & Signal Loss Dynamics
              </span>
              <span className="text-[10px] font-mono text-slate-400">Last 120s</span>
            </div>

            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={telemetryHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                  <YAxis stroke="#64748b" domain={['auto', 'auto']} tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '11px', fontFamily: 'monospace' }}
                  />
                  <Line type="monotone" dataKey="rsl" name="Measured RSL (dBm)" stroke="#f43f5e" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="baseline" name="Dry Baseline (dBm)" stroke="#64748b" strokeDasharray="4 4" dot={false} />
                  <Line type="monotone" dataKey="attenuation" name="Specific Loss (dB)" stroke="#38bdf8" strokeWidth={1.8} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ITU-R P.838 Power Law Curve vs Current Operating Point */}
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono font-bold text-slate-200 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                ITU-R P.838 Power Law Inversion (A = a &bull; R^b)
              </span>
              <span className="text-[10px] font-mono text-amber-400">
                a={a.toFixed(3)}, b={b.toFixed(3)}
              </span>
            </div>

            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={ituCurveData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="rainRate" name="Rain Rate (mm/h)" stroke="#64748b" tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                  <YAxis name="Atten (dB/km)" stroke="#64748b" tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '11px', fontFamily: 'monospace' }}
                  />
                  <Line type="monotone" dataKey="theoreticalAtten" name="Theoretical Attenuation (dB/km)" stroke="#f59e0b" strokeWidth={2} dot={false} />
                  {currentRain > 0 && (
                    <ReferenceDot
                      x={Math.round(currentRain)}
                      y={parseFloat(currentSpecAtten.toFixed(2))}
                      r={6}
                      fill="#00f2fe"
                      stroke="#ffffff"
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>

        {/* Neural Physics Loss Decomposition */}
        <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-mono font-bold text-slate-200">
                PINN LOSS REGULARIZATION & CONSISTENCY CHECK
              </span>
            </div>
            <span className="text-[10px] font-mono text-emerald-400">
              PHYSICS LOSS PENALTY &lambda; = 0.85
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] text-slate-400">Data Loss (MSE)</div>
              <div className="text-sm font-bold text-slate-200 mt-0.5">0.0094</div>
              <div className="text-[9px] text-slate-500 mt-1">Error against calibration receivers</div>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] text-slate-400">Physics Residual (ITU-R)</div>
              <div className="text-sm font-bold text-emerald-400 mt-0.5">0.0241</div>
              <div className="text-[9px] text-slate-500 mt-1">Governing equation adherence</div>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] text-slate-400">Non-Negativity Constraint</div>
              <div className="text-sm font-bold text-sky-400 mt-0.5">0.0000</div>
              <div className="text-[9px] text-slate-500 mt-1">Guarantees R &ge; 0 mm/h</div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
