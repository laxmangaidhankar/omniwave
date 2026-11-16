/**
 * Project OmniWave - Frontend API Client
 */

const API_BASE = '/api';

export async function fetchTowers() {
  const res = await fetch(`${API_BASE}/towers`);
  if (!res.ok) throw new Error('Failed to fetch towers');
  return res.json();
}

export async function fetchLinks() {
  const res = await fetch(`${API_BASE}/links`);
  if (!res.ok) throw new Error('Failed to fetch microwave links');
  return res.json();
}

export async function fetchLinkDetails(id) {
  const res = await fetch(`${API_BASE}/links/${id}`);
  if (!res.ok) throw new Error('Failed to fetch link details');
  return res.json();
}

export async function fetchTomography2D() {
  const res = await fetch(`${API_BASE}/tomography/2d-mesh`);
  if (!res.ok) throw new Error('Failed to fetch 2D tomography');
  return res.json();
}

export async function fetchAtmospheric3D() {
  const res = await fetch(`${API_BASE}/tomography/3d-slices`);
  if (!res.ok) throw new Error('Failed to fetch 3D slices');
  return res.json();
}

export async function fetchFloodZones() {
  const res = await fetch(`${API_BASE}/flood/zones`);
  if (!res.ok) throw new Error('Failed to fetch flood zones');
  return res.json();
}

export async function fetchAlerts() {
  const res = await fetch(`${API_BASE}/alerts`);
  if (!res.ok) throw new Error('Failed to fetch alerts');
  return res.json();
}

export async function acknowledgeAlert(id) {
  const res = await fetch(`${API_BASE}/alerts/${id}/acknowledge`, { method: 'POST' });
  return res.json();
}

export async function dispatchAlertCrew(id, unitName) {
  const res = await fetch(`${API_BASE}/alerts/${id}/dispatch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ unitName })
  });
  return res.json();
}

export async function resolveAlert(id) {
  const res = await fetch(`${API_BASE}/alerts/${id}/resolve`, { method: 'POST' });
  return res.json();
}

export async function fetchCAPExport() {
  const res = await fetch(`${API_BASE}/alerts/export/cap`);
  return res.json();
}

export async function clearAllAlerts() {
  const res = await fetch(`${API_BASE}/alerts`, { method: 'DELETE' });
  return res.json();
}

export async function fetchSimulatorStatus() {
  const res = await fetch(`${API_BASE}/simulator/status`);
  return res.json();
}

export async function setSimulatorPreset(presetKey) {
  const res = await fetch(`${API_BASE}/simulator/preset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ presetKey })
  });
  return res.json();
}

export async function updateStormParams(params) {
  const res = await fetch(`${API_BASE}/simulator/update`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  return res.json();
}

export async function toggleSimulator() {
  const res = await fetch(`${API_BASE}/simulator/toggle`, { method: 'POST' });
  return res.json();
}

export async function stepSimulator() {
  const res = await fetch(`${API_BASE}/simulator/step`, { method: 'POST' });
  return res.json();
}

export async function fetchAnalytics() {
  const res = await fetch(`${API_BASE}/analytics`);
  return res.json();
}
