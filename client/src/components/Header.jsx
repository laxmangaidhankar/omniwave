import React, { useState, useEffect } from 'react';
import {
  Radio,
  Activity,
  AlertTriangle,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Layers,
  BarChart3,
  Waves,
  Cpu,
  Database,
  Compass
} from 'lucide-react';

export default function Header({
  activeTab,
  setActiveTab,
  alertCount,
  criticalAlertCount,
  isSimRunning,
  onToggleSim,
  audioAlertsEnabled,
  setAudioAlertsEnabled,
  lastTickTime
}) {
  const [clock, setClock] = useState(new Date().toLocaleTimeString());

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const navItems = [
    { id: 'radar', label: 'Atmospheric Radar', icon: Radio },
    { id: 'flood', label: 'Municipal Warning Center', icon: AlertTriangle, count: alertCount, isCritical: criticalAlertCount > 0 },
    { id: '3d', label: '3D Atmospheric Slices', icon: Layers },
    { id: 'pinn', label: 'PINN Physics Lab', icon: Cpu },
    { id: 'benchmark', label: 'Tech Economics & ROI', icon: BarChart3 },
    { id: 'links', label: '5G Link Inventory', icon: Database }
  ];

  return (
    <header className="border-b border-cyber-border/80 bg-[#080d1a]/95 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-[1920px] mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
        
        {/* Brand / Title */}
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-600/30 border border-cyan-500/40 shadow-[0_0_15px_rgba(56,189,248,0.3)]">
            <Radio className="w-5 h-5 text-cyan-400 animate-pulse" />
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500"></span>
            </span>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-lg tracking-wider bg-gradient-to-r from-cyan-400 via-sky-300 to-blue-500 bg-clip-text text-transparent">
                PROJECT OMNIWAVE
              </span>
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-widest rounded bg-cyan-950/80 text-cyan-400 border border-cyan-800/50">
                5G CML Radar
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono hidden sm:block">
              Zero-Hardware Opportunistic Sensing &bull; PINN Inversion &bull; GNN Tomography
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="hidden lg:flex items-center gap-1.5 p-1 rounded-xl bg-slate-900/80 border border-slate-800">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40 shadow-[0_0_12px_rgba(56,189,248,0.2)]'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>

                {item.count !== undefined && item.count > 0 && (
                  <span
                    className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                      item.isCritical
                        ? 'bg-rose-500/80 text-white animate-pulse'
                        : 'bg-amber-500/80 text-black'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Status Indicators & Action Controls */}
        <div className="flex items-center gap-3">
          
          {/* Simulator Quick Toggle */}
          <button
            onClick={onToggleSim}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono transition-all border ${
              isSimRunning
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                : 'bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/20'
            }`}
            title={isSimRunning ? 'Pause Real-Time Simulation' : 'Resume Simulation'}
          >
            {isSimRunning ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-emerald-400" />
                <span className="hidden md:inline font-semibold">STREAMING</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-amber-400" />
                <span className="hidden md:inline font-semibold">PAUSED</span>
              </>
            )}
          </button>

          {/* Audio Chime Toggle */}
          <button
            onClick={() => setAudioAlertsEnabled(!audioAlertsEnabled)}
            className={`p-2 rounded-lg text-xs transition-colors border ${
              audioAlertsEnabled
                ? 'bg-slate-800/80 text-cyan-400 border-cyan-800/60 hover:bg-slate-700/80'
                : 'bg-slate-900/60 text-slate-500 border-slate-800 hover:bg-slate-800'
            }`}
            title={audioAlertsEnabled ? 'Acoustic Warning Sirens Enabled' : 'Audio Sirens Muted'}
          >
            {audioAlertsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Live System Telemetry Clock */}
          <div className="hidden sm:flex flex-col items-end pl-2 border-l border-slate-800 font-mono text-[11px]">
            <div className="flex items-center gap-1.5 text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="font-semibold">{clock}</span>
            </div>
            <span className="text-[10px] text-slate-500">
              {lastTickTime ? `Tick: ${new Date(lastTickTime).toLocaleTimeString()}` : 'Telemetry Syncing'}
            </span>
          </div>

        </div>
      </div>

      {/* Mobile Nav Drawer */}
      <div className="flex lg:hidden overflow-x-auto px-3 py-1.5 border-t border-slate-800/80 gap-1 bg-slate-950/80">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs whitespace-nowrap ${
                isActive ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {item.count > 0 && (
                <span className="px-1 text-[9px] rounded-full bg-amber-500/80 text-black">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
}
