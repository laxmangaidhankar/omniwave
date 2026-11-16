import React, { useState } from 'react';
import {
  Database,
  Search,
  Filter,
  Download,
  Activity,
  Layers,
  Radio,
  ExternalLink
} from 'lucide-react';

export default function LinksTable({ links = [], onSelectLink }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [bandFilter, setBandFilter] = useState('ALL');
  const [rainFilter, setRainFilter] = useState('ALL');

  const filteredLinks = links.filter((link) => {
    const matchesSearch =
      link.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      link.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      link.operator.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesBand =
      bandFilter === 'ALL' || link.bandName.toLowerCase().includes(bandFilter.toLowerCase());

    const matchesRain =
      rainFilter === 'ALL' ||
      (rainFilter === 'RAINING' && link.rainRate_mm_h > 1.0) ||
      (rainFilter === 'SEVERE' && link.attenuation_dB > 2.5);

    return matchesSearch && matchesBand && matchesRain;
  });

  // Export table data to CSV
  const exportCSV = () => {
    const headers = [
      'Link ID',
      'Name',
      'Operator',
      'Frequency GHz',
      'Polarization',
      'Length km',
      'Baseline RSL dBm',
      'Current RSL dBm',
      'Current SNR dB',
      'Attenuation dB',
      'PINN Rain Rate mm_h',
      'WAA dB',
      'Status'
    ];

    const rows = filteredLinks.map((l) => [
      l.id,
      `"${l.name}"`,
      l.operator,
      l.frequencyGHz,
      l.polarization,
      l.lengthKm,
      l.baselineRSL,
      l.currentRSL,
      l.currentSNR,
      l.attenuation_dB,
      l.rainRate_mm_h,
      l.wetAntennaAttenuation_dB,
      l.status
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `omniwave_cml_telemetry_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      
      {/* Header & Filter Controls */}
      <div className="glass-panel p-4 rounded-2xl border border-slate-800 font-mono text-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-3 mb-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-slate-100">
              COMMERCIAL MICROWAVE LINK (CML) TELEMETRY INVENTORY
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] bg-slate-900 text-cyan-400 border border-slate-800">
              {filteredLinks.length} / {links.length} Links Active
            </span>
          </div>

          <button
            onClick={exportCSV}
            className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-600/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-600/30 transition-all font-bold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Search bar */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by Link ID, Tower, Operator..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-200 outline-none focus:border-cyan-500"
            />
          </div>

          {/* Band Filter */}
          <div className="flex items-center gap-1 text-slate-400">
            <span>Band:</span>
            <select
              value={bandFilter}
              onChange={(e) => setBandFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-slate-200 focus:border-cyan-500 outline-none"
            >
              <option value="ALL">All Bands</option>
              <option value="E-Band">E-Band (73-80 GHz)</option>
              <option value="38">38 GHz</option>
              <option value="26">26 GHz</option>
              <option value="23">23 GHz</option>
              <option value="18">18 GHz</option>
            </select>
          </div>

          {/* Attenuation State Filter */}
          <div className="flex items-center gap-1 text-slate-400">
            <span>Status:</span>
            <select
              value={rainFilter}
              onChange={(e) => setRainFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-slate-200 focus:border-cyan-500 outline-none"
            >
              <option value="ALL">All Links</option>
              <option value="RAINING">Active Attenuation ({'>'}1 mm/h)</option>
              <option value="SEVERE">Severe Loss ({'>'}2.5 dB)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden font-mono text-xs">
        <div className="overflow-x-auto max-h-[580px]">
          <table className="w-full text-left">
            <thead className="bg-slate-950 text-slate-400 text-[11px] sticky top-0 z-10 border-b border-slate-800">
              <tr>
                <th className="p-3">Link ID</th>
                <th className="p-3">Carrier & Pol</th>
                <th className="p-3">Length</th>
                <th className="p-3">Baseline RSL</th>
                <th className="p-3">Current RSL</th>
                <th className="p-3">SNR</th>
                <th className="p-3">Attenuation</th>
                <th className="p-3">PINN Rain Rate</th>
                <th className="p-3">Wet Radome</th>
                <th className="p-3">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredLinks.map((link) => {
                const isHeavy = link.rainRate_mm_h > 20;
                const isModerate = link.rainRate_mm_h > 5;

                return (
                  <tr
                    key={link.id}
                    className="hover:bg-slate-900/60 transition-colors text-slate-300 cursor-pointer"
                    onClick={() => onSelectLink && onSelectLink(link)}
                  >
                    <td className="p-3 font-bold text-cyan-400 flex items-center gap-1.5">
                      <Radio className="w-3.5 h-3.5" />
                      {link.id}
                    </td>
                    <td className="p-3 text-[11px]">
                      {link.bandName} ({link.polarization})
                    </td>
                    <td className="p-3">{link.lengthKm} km</td>
                    <td className="p-3 text-slate-400">{link.baselineRSL} dBm</td>
                    <td className="p-3 font-semibold text-rose-400">{link.currentRSL} dBm</td>
                    <td className="p-3 text-slate-300">{link.currentSNR} dB</td>
                    <td className="p-3">
                      <span className={`px-1.5 py-0.5 rounded font-bold ${
                        link.attenuation_dB > 2.5
                          ? 'bg-rose-950 text-rose-400 border border-rose-800'
                          : (link.attenuation_dB > 0.5 ? 'bg-amber-950 text-amber-400 border border-amber-800' : 'text-slate-400')
                      }`}>
                        {link.attenuation_dB} dB
                      </span>
                    </td>
                    <td className="p-3 font-bold">
                      <span className={`${
                        isHeavy ? 'text-rose-400' : (isModerate ? 'text-amber-400' : (link.rainRate_mm_h > 0.5 ? 'text-cyan-400' : 'text-slate-500'))
                      }`}>
                        {link.rainRate_mm_h?.toFixed(1)} mm/h
                      </span>
                    </td>
                    <td className="p-3 text-slate-400">{link.wetAntennaAttenuation_dB} dB</td>
                    <td className="p-3">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectLink && onSelectLink(link);
                        }}
                        className="p-1 rounded hover:bg-slate-800 text-cyan-400"
                        title="Open PINN Telemetry Inspector"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
