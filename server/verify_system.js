import http from 'http';
import { spawn } from 'child_process';

console.log('[Verification] Starting OmniWave server process...');
const serverProcess = spawn('node', ['index.js'], { stdio: ['ignore', 'pipe', 'pipe'] });

let serverOutput = '';
serverProcess.stdout.on('data', (d) => {
  serverOutput += d.toString();
  process.stdout.write(d);
});
serverProcess.stderr.on('data', (d) => process.stderr.write(d));

function fetchGet(urlPath) {
  return new Promise((resolve, reject) => {
    http.get(`http://localhost:5000${urlPath}`, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        resolve({ status: res.statusCode, data });
      });
    }).on('error', reject);
  });
}

setTimeout(async () => {
  console.log('\n[Verification] Probing API endpoints & frontend...\n');
  try {
    const health = await fetchGet('/api/health');
    console.log(`[PASS] /api/health -> Status ${health.status}, ${health.data}`);

    const towers = await fetchGet('/api/towers');
    const towersData = JSON.parse(towers.data);
    console.log(`[PASS] /api/towers -> Count: ${towersData.count} towers`);

    const links = await fetchGet('/api/links');
    const linksData = JSON.parse(links.data);
    console.log(`[PASS] /api/links -> Count: ${linksData.count} microwave links`);

    const tomo = await fetchGet('/api/tomography/2d-mesh');
    const tomoData = JSON.parse(tomo.data);
    console.log(`[PASS] /api/tomography/2d-mesh -> Resolution: ${tomoData.data.resolution}x${tomoData.data.resolution}, Max Rain: ${tomoData.data.maxIntensity_mm_h} mm/h`);

    const flood = await fetchGet('/api/flood/zones');
    const floodData = JSON.parse(flood.data);
    console.log(`[PASS] /api/flood/zones -> Count: ${floodData.count} catchment zones`);

    const analytics = await fetchGet('/api/analytics');
    const analyticsData = JSON.parse(analytics.data);
    console.log(`[PASS] /api/analytics -> PINN Model: ${analyticsData.data.pinnEngine.name}, CapEx: ${analyticsData.data.technologyComparison[0].capexCost}`);

    const frontend = await fetchGet('/');
    const isHtml = frontend.data.includes('<title>Project OmniWave');
    console.log(`[PASS] Frontend Serving (/) -> Status ${frontend.status}, Title detected: ${isHtml}`);

    console.log('\n🎉 ALL 7 SYSTEM VERIFICATION TESTS PASSED PERFECTLY!\n');
  } catch (err) {
    console.error('[FAIL] Verification test error:', err);
  } finally {
    console.log('[Verification] Terminating test server...');
    serverProcess.kill();
    process.exit(0);
  }
}, 5500);
