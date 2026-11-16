import React, { useState } from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  Clock,
  Send,
  CheckCircle,
  FileText,
  Volume2,
  Trash2,
  Download,
  Flame,
  Truck,
  Droplets,
  ExternalLink
} from 'lucide-react';

export default function AlertsPanel({
  alerts = [],
  floodZones = [],
  onAcknowledge,
  onDispatch,
  onResolve,
  onClearAll,
  onExportCAP
}) {
  const [filterSeverity, setFilterSeverity] = useState('ALL');
  const [selectedUnit, setSelectedUnit] = useState('Municipal Storm Pump #4');

  const filteredAlerts = alerts.filter((a) => {
    if (filterSeverity === 'ALL') return true;
    return a.severity === filterSeverity;
  });

  const activeCount = alerts.filter((a) => a.status === 'ACTIVE').length;
  const criticalCount = alerts.filter((a) => a.severity === 'CRITICAL' && a.status === 'ACTIVE').length;

  return (
    <div className="space-y-6">
      
      {/* Top Banner / Summary HUD */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="glass-panel p-4 rounded-2xl border border-rose-500/40 bg-gradient-to-br from-rose-950/40 to-slate-900/60 font-mono">
          <div className="flex items-center justify-between text-xs text-rose-300">
            <span>Critical Flash Floods</span>
            <ShieldAlert className="w-4 h-4 text-rose-400 animate-pulse" />
          </div>
          <div className="text-3xl font-extrabold text-rose-400 mt-2">
            {criticalCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Immediate urban life-safety hazard
          </div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-950/40 to-slate-900/60 font-mono">
          <div className="flex items-center justify-between text-xs text-amber-300">
            <span>Active Warnings</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-3xl font-extrabold text-amber-400 mt-2">
            {activeCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Underpass & transit corridor inundations
          </div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-cyan-500/40 bg-gradient-to-br from-cyan-950/40 to-slate-900/60 font-mono">
          <div className="flex items-center justify-between text-xs text-cyan-300">
            <span>Detection Latency</span>
            <Clock className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-3xl font-extrabold text-cyan-400 mt-2">
            42 <span className="text-sm font-normal text-slate-400">sec</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            vs 600s traditional Doppler radar
          </div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-slate-700 bg-slate-900/60 font-mono flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Municipal Actions</span>
            <Download className="w-4 h-4 text-slate-400" />
          </div>
          <div className="flex gap-2 mt-2">
            <button
              onClick={onExportCAP}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono font-bold bg-cyan-600/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-600/30 transition-all"
              title="Export Common Alerting Protocol (CAP) XML/JSON"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export CAP</span>
            </button>
            <button
              onClick={onClearAll}
              className="px-3 py-2 rounded-xl text-xs font-mono text-slate-400 hover:text-rose-400 bg-slate-800/60 hover:bg-slate-800 transition-all"
              title="Clear Alert Logs"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Dispatch Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-900/80 border border-slate-800 font-mono text-xs">
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Severity:</span>
          {['ALL', 'CRITICAL', 'WARNING', 'ADVISORY'].map((sev) => (
            <button
              key={sev}
              onClick={() => setFilterSeverity(sev)}
              className={`px-2.5 py-1 rounded-lg text-xs transition-all ${
                filterSeverity === sev
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-slate-300">
          <Truck className="w-4 h-4 text-cyan-400" />
          <span className="text-slate-400">Unit:</span>
          <select
            value={selectedUnit}
            onChange={(e) => setSelectedUnit(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 text-xs font-mono focus:border-cyan-500 outline-none"
          >
            <option>Municipal Storm Pump #4</option>
            <option>Rapid Flood Barrier Team Alpha</option>
            <option>Traffic Divert & Evac Squad</option>
            <option>Metro Sub-level Sump Crew</option>
          </select>
        </div>
      </div>

      {/* Alert Feed */}
      <div className="space-y-3">
        {filteredAlerts.length === 0 ? (
          <div className="p-8 text-center glass-panel rounded-2xl border border-slate-800">
            <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto mb-2 opacity-80" />
            <h3 className="text-base font-bold text-slate-200 font-mono">
              All Urban Catchments Nominal
            </h3>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              Microwave attenuation across 4G/5G cell links shows zero flash flood inundation risks exceeding municipal safety thresholds.
            </p>
          </div>
        ) : (
          filteredAlerts.map((alert) => {
            const isCritical = alert.severity === 'CRITICAL';
            const isWarning = alert.severity === 'WARNING';
            const isActive = alert.status === 'ACTIVE';

            return (
              <div
                key={alert.id}
                className={`glass-panel p-4 rounded-2xl border transition-all ${
                  isCritical
                    ? 'border-rose-500/50 bg-rose-950/15 shadow-[0_0_20px_rgba(244,63,94,0.15)]'
                    : (isWarning ? 'border-amber-500/50 bg-amber-950/15' : 'border-slate-800 bg-slate-900/60')
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  
                  {/* Alert Icon & Text */}
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`p-2.5 rounded-xl border mt-0.5 ${
                        isCritical
                          ? 'bg-rose-500/20 border-rose-500/50 text-rose-400 animate-pulse'
                          : 'bg-amber-500/20 border-amber-500/50 text-amber-400'
                      }`}
                    >
                      <AlertTriangle className="w-5 h-5" />
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-extrabold ${
                            isCritical
                              ? 'bg-rose-900 text-rose-200 border border-rose-700'
                              : 'bg-amber-900 text-amber-200 border border-amber-700'
                          }`}
                        >
                          {alert.severity}
                        </span>

                        <span className="text-[10px] font-mono text-slate-400">
                          {alert.category} &bull; {new Date(alert.timestamp).toLocaleTimeString()}
                        </span>

                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                            alert.status === 'DISPATCHED'
                              ? 'bg-blue-950 text-blue-300 border border-blue-800'
                              : (alert.status === 'RESOLVED' ? 'bg-slate-800 text-slate-400' : 'bg-rose-950 text-rose-300')
                          }`}
                        >
                          {alert.status}
                        </span>

                        {alert.dispatchedUnit && (
                          <span className="text-[10px] font-mono text-blue-300 bg-blue-900/40 px-2 py-0.5 rounded border border-blue-800">
                            Unit: {alert.dispatchedUnit}
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-slate-100 font-mono">
                        {alert.title}
                      </h3>

                      <p className="text-xs text-slate-300 mt-1 max-w-3xl">
                        {alert.description}
                      </p>

                      <div className="mt-2 text-xs font-mono text-amber-300 bg-slate-950/60 p-2 rounded-lg border border-slate-800/80">
                        <span className="text-slate-400 font-semibold">ACTIONABLE ADVISORY: </span>
                        {alert.actionableGuidance}
                      </div>
                    </div>
                  </div>

                  {/* Quantitative Stats & Actions */}
                  <div className="flex flex-col sm:flex-row items-center gap-3 lg:border-l lg:border-slate-800 lg:pl-4">
                    <div className="grid grid-cols-2 gap-2 text-center font-mono w-full sm:w-auto">
                      <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800">
                        <div className="text-[10px] text-slate-400">Predicted Depth</div>
                        <div className="text-sm font-bold text-rose-400">
                          {alert.predictedDepth_cm} cm
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800">
                        <div className="text-[10px] text-slate-400">Time to Peak</div>
                        <div className="text-sm font-bold text-amber-400">
                          {alert.timeToPeakMinutes} min
                        </div>
                      </div>
                    </div>

                    <div className="flex sm:flex-col gap-1.5 w-full sm:w-auto">
                      {isActive && (
                        <button
                          onClick={() => onDispatch(alert.id, selectedUnit)}
                          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-rose-600 hover:bg-rose-500 text-white transition-all shadow-[0_0_12px_rgba(244,63,94,0.3)]"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Dispatch</span>
                        </button>
                      )}

                      {isActive && (
                        <button
                          onClick={() => onAcknowledge(alert.id)}
                          className="flex-1 px-3 py-1.5 rounded-lg text-xs font-mono text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 transition-all border border-slate-700"
                        >
                          Acknowledge
                        </button>
                      )}

                      {alert.status !== 'RESOLVED' && (
                        <button
                          onClick={() => onResolve(alert.id)}
                          className="flex-1 px-3 py-1.5 rounded-lg text-xs font-mono text-emerald-400 hover:bg-emerald-950/40 border border-emerald-800/60 transition-all"
                        >
                          Resolve
                        </button>
                      )}
                    </div>
                  </div>

                </div>
              </div>
            );
          })
        )}
      </div>

    </div>
  );
}
