import React, { useState, useEffect, useRef } from 'react';
import Header from './components/Header.jsx';
import RadarMap from './components/RadarMap.jsx';
import PinnInspectorModal from './components/PinnInspectorModal.jsx';
import AlertsPanel from './components/AlertsPanel.jsx';
import SimulatorControls from './components/SimulatorControls.jsx';
import Atmospheric3DView from './components/Atmospheric3DView.jsx';
import BenchmarkView from './components/BenchmarkView.jsx';
import LinksTable from './components/LinksTable.jsx';

import {
  fetchTowers,
  fetchLinks,
  fetchTomography2D,
  fetchAtmospheric3D,
  fetchFloodZones,
  fetchAlerts,
  acknowledgeAlert,
  dispatchAlertCrew,
  resolveAlert,
  clearAllAlerts,
  fetchCAPExport,
  fetchSimulatorStatus,
  setSimulatorPreset,
  updateStormParams,
  toggleSimulator,
  stepSimulator,
  fetchAnalytics
} from './services/api.js';

import { initSocket } from './services/socket.js';

export default function App() {
  const [activeTab, setActiveTab] = useState('radar');

  // Application Data States
  const [towers, setTowers] = useState([]);
  const [links, setLinks] = useState([]);
  const [tomography, setTomography] = useState(null);
  const [slices3d, setSlices3d] = useState([]);
  const [floodZones, setFloodZones] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [storm, setStorm] = useState(null);
  const [analytics, setAnalytics] = useState(null);

  // UI Control States
  const [isSimRunning, setIsSimRunning] = useState(true);
  const [selectedLinkForPinn, setSelectedLinkForPinn] = useState(null);
  const [audioAlertsEnabled, setAudioAlertsEnabled] = useState(true);
  const [lastTickTime, setLastTickTime] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Web Audio Context for acoustic municipal warning chimes
  const audioCtxRef = useRef(null);

  const playAlertChime = (severity) => {
    if (!audioAlertsEnabled) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = severity === 'CRITICAL' ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(severity === 'CRITICAL' ? 880 : 587, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(severity === 'CRITICAL' ? 440 : 440, ctx.currentTime + 0.35);

      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch (e) {
      console.warn('Web Audio chime could not play:', e);
    }
  };

  // Initial Data Bootstrap
  useEffect(() => {
    async function loadInitialData() {
      try {
        setIsLoading(true);
        const [
          towersRes,
          linksRes,
          tomoRes,
          slicesRes,
          zonesRes,
          alertsRes,
          simRes,
          analyticsRes
        ] = await Promise.all([
          fetchTowers().catch(() => ({ data: [] })),
          fetchLinks().catch(() => ({ data: [] })),
          fetchTomography2D().catch(() => ({ data: null })),
          fetchAtmospheric3D().catch(() => ({ data: [] })),
          fetchFloodZones().catch(() => ({ data: [] })),
          fetchAlerts().catch(() => ({ data: [] })),
          fetchSimulatorStatus().catch(() => ({ data: null })),
          fetchAnalytics().catch(() => ({ data: null }))
        ]);

        if (towersRes.data) setTowers(towersRes.data);
        if (linksRes.data) setLinks(linksRes.data);
        if (tomoRes.data) setTomography(tomoRes.data);
        if (slicesRes.data) setSlices3d(slicesRes.data);
        if (zonesRes.data) setFloodZones(zonesRes.data);
        if (alertsRes.data) setAlerts(alertsRes.data);
        if (simRes.data) {
          setStorm(simRes.data.storm);
          setIsSimRunning(simRes.data.isRunning);
        }
        if (analyticsRes.data) setAnalytics(analyticsRes.data);

        // Pre-select first link for PINN modal preview
        if (linksRes.data && linksRes.data.length > 0) {
          setSelectedLinkForPinn(linksRes.data[0]);
        }
      } catch (err) {
        console.error('[App] Failed to load initial data:', err);
      } finally {
        setIsLoading(false);
      }
    }

    loadInitialData();
  }, []);

  // Real-Time WebSocket Telemetry Stream Subscription
  useEffect(() => {
    const socket = initSocket();

    // Telemetry Tick: updates link signal loss, PINN rain rate, storm position
    socket.on('telemetry_tick', (data) => {
      setLastTickTime(data.timestamp);
      if (data.storm) setStorm(data.storm);

      if (data.linksTelemetry && data.linksTelemetry.length > 0) {
        const telemetryMap = {};
        for (const t of data.linksTelemetry) {
          telemetryMap[t.id] = t;
        }

        setLinks((prevLinks) =>
          prevLinks.map((l) => {
            const update = telemetryMap[l.id];
            if (!update) return l;
            return {
              ...l,
              currentRSL: update.rsl,
              currentTSL: update.tsl,
              currentSNR: update.snr,
              attenuation_dB: update.atten,
              specificAttenuation_dB_km: update.specAtten,
              rainRate_mm_h: update.rainRate,
              pinnConfidence: update.confidence
            };
          })
        );

        // Also update currently inspected link in PINN modal
        setSelectedLinkForPinn((curr) => {
          if (!curr) return curr;
          const up = telemetryMap[curr.id];
          if (!up) return curr;
          return {
            ...curr,
            currentRSL: up.rsl,
            currentTSL: up.tsl,
            currentSNR: up.snr,
            attenuation_dB: up.atten,
            specificAttenuation_dB_km: up.specAtten,
            rainRate_mm_h: up.rainRate,
            pinnConfidence: up.confidence
          };
        });
      }
    });

    // Spatial Tomography Update: Reconstructed 2D rain mesh
    socket.on('tomography_update', (tomoData) => {
      setTomography(tomoData);
    });

    // Flood Alert & Underpass Water Depth Update
    socket.on('flood_update', ({ zones, newAlerts }) => {
      if (zones) setFloodZones(zones);

      if (newAlerts && newAlerts.length > 0) {
        setAlerts((prev) => {
          const combined = [...newAlerts, ...prev];
          return combined.slice(0, 100);
        });

        // Play audible emergency chime
        const hasCritical = newAlerts.some((a) => a.severity === 'CRITICAL');
        playAlertChime(hasCritical ? 'CRITICAL' : 'WARNING');
      }
    });

    return () => {
      socket.off('telemetry_tick');
      socket.off('tomography_update');
      socket.off('flood_update');
    };
  }, [audioAlertsEnabled]);

  // Actions
  const handleToggleSimulator = async () => {
    try {
      const res = await toggleSimulator();
      if (res.success) setIsSimRunning(res.isRunning);
    } catch (err) {
      console.error(err);
    }
  };

  const handleStepSimulator = async () => {
    try {
      const res = await stepSimulator();
      if (res.success && res.storm) setStorm(res.storm);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSelectPreset = async (presetKey) => {
    try {
      const res = await setSimulatorPreset(presetKey);
      if (res.success && res.storm) setStorm(res.storm);
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateStormParams = async (params) => {
    try {
      const res = await updateStormParams(params);
      if (res.success && res.storm) setStorm(res.storm);
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateStormCenter = async (coords) => {
    try {
      const res = await updateStormParams(coords);
      if (res.success && res.storm) setStorm(res.storm);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAcknowledgeAlert = async (id) => {
    await acknowledgeAlert(id);
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: 'ACKNOWLEDGED' } : a))
    );
  };

  const handleDispatchCrew = async (id, unitName) => {
    const res = await dispatchAlertCrew(id, unitName);
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, status: 'DISPATCHED', dispatchedUnit: res.dispatchedUnit } : a
      )
    );
  };

  const handleResolveAlert = async (id) => {
    await resolveAlert(id);
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: 'RESOLVED' } : a))
    );
  };

  const handleClearAllAlerts = async () => {
    await clearAllAlerts();
    setAlerts([]);
  };

  const handleExportCAP = async () => {
    const cap = await fetchCAPExport();
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(cap, null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute('href', dataStr);
    dlAnchor.setAttribute('download', `omniwave_cap_alert_${Date.now()}.json`);
    document.body.appendChild(dlAnchor);
    dlAnchor.click();
    dlAnchor.remove();
  };

  const activeAlertCount = alerts.filter((a) => a.status === 'ACTIVE').length;
  const criticalAlertCount = alerts.filter((a) => a.status === 'ACTIVE' && a.severity === 'CRITICAL').length;

  return (
    <div className="min-h-screen bg-[#070b12] text-slate-100 flex flex-col font-sans">
      
      {/* Top Navigation & Status Bar */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        alertCount={activeAlertCount}
        criticalAlertCount={criticalAlertCount}
        isSimRunning={isSimRunning}
        onToggleSim={handleToggleSimulator}
        audioAlertsEnabled={audioAlertsEnabled}
        setAudioAlertsEnabled={setAudioAlertsEnabled}
        lastTickTime={lastTickTime}
      />

      {/* Main Container Viewport */}
      <main className="flex-1 max-w-[1920px] w-full mx-auto p-4 flex flex-col gap-4">
        
        {/* TAB 1: Real-time Atmospheric Radar & Geospatial Tomography Map */}
        {activeTab === 'radar' && (
          <div className="flex flex-col gap-4">
            
            {/* Interactive Map Canvas */}
            <div className="w-full h-[660px] rounded-2xl overflow-hidden border border-cyber-border shadow-2xl relative">
              <RadarMap
                towers={towers}
                links={links}
                tomography={tomography}
                floodZones={floodZones}
                storm={storm}
                onSelectLink={(link) => setSelectedLinkForPinn(link)}
                onSelectZone={() => setActiveTab('flood')}
                onUpdateStormCenter={handleUpdateStormCenter}
              />
            </div>

            {/* Quick Digital Twin Simulator Console Bar */}
            <SimulatorControls
              storm={storm}
              isRunning={isSimRunning}
              onToggleRun={handleToggleSimulator}
              onStep={handleStepSimulator}
              onSelectPreset={handleSelectPreset}
              onUpdateParams={handleUpdateStormParams}
            />

          </div>
        )}

        {/* TAB 2: Municipal Early Warning Center */}
        {activeTab === 'flood' && (
          <AlertsPanel
            alerts={alerts}
            floodZones={floodZones}
            onAcknowledge={handleAcknowledgeAlert}
            onDispatch={handleDispatchCrew}
            onResolve={handleResolveAlert}
            onClearAll={handleClearAllAlerts}
            onExportCAP={handleExportCAP}
          />
        )}

        {/* TAB 3: 3D Urban Microclimate Tomography Slices */}
        {activeTab === '3d' && (
          <Atmospheric3DView
            slices={slices3d}
            currentMaxRain={tomography?.maxIntensity_mm_h || 0}
          />
        )}

        {/* TAB 4: PINN Physics Lab & Neural Loss Inversion */}
        {activeTab === 'pinn' && (
          <div className="space-y-4">
            <div className="glass-panel p-4 rounded-2xl border border-slate-800 font-mono text-xs flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-100">
                  PHYSICS-INFORMED NEURAL NETWORK (PINN) INVERSION LAB
                </h2>
                <p className="text-slate-400 text-[11px] mt-0.5">
                  Select any active microwave link chord to inspect its real-time attenuation inversion, wet antenna compensation, and physics loss residuals.
                </p>
              </div>

              {selectedLinkForPinn && (
                <div className="px-3 py-1 rounded-xl bg-cyan-950 text-cyan-300 border border-cyan-800 font-bold">
                  Active Link: {selectedLinkForPinn.id} ({selectedLinkForPinn.bandName})
                </div>
              )}
            </div>

            {selectedLinkForPinn && (
              <PinnInspectorModal
                link={selectedLinkForPinn}
                towers={towers}
                onClose={() => {}}
              />
            )}
          </div>
        )}

        {/* TAB 5: Technology Economics & 5G Densification ROI */}
        {activeTab === 'benchmark' && (
          <BenchmarkView analytics={analytics} />
        )}

        {/* TAB 6: 5G CML Telemetry Link Inventory */}
        {activeTab === 'links' && (
          <LinksTable
            links={links}
            onSelectLink={(link) => setSelectedLinkForPinn(link)}
          />
        )}

      </main>

      {/* Floating PINN Modal when clicking links on Radar Map or Inventory */}
      {selectedLinkForPinn && activeTab !== 'pinn' && (
        <PinnInspectorModal
          link={selectedLinkForPinn}
          towers={towers}
          onClose={() => setSelectedLinkForPinn(null)}
        />
      )}

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-[#060911] py-3 px-4 text-center text-xs text-slate-500 font-mono flex flex-col sm:flex-row items-center justify-between gap-2 max-w-[1920px] mx-auto w-full">
        <div>
          PROJECT OMNIWAVE &bull; 5G CML Opportunistic Atmospheric Radar &bull; Built on MERN Stack
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span>PINN Loss: 0.024</span>
          <span>&bull;</span>
          <span>49 Towers</span>
          <span>&bull;</span>
          <span>118 Microwave Links</span>
          <span>&bull;</span>
          <span className="text-emerald-400">ITU-R P.838 Compliant</span>
        </div>
      </footer>

    </div>
  );
}
