/**
 * DIALLO HRMS — DESKTOP ATTENDANCE AGENT CORE
 * 100% Hostinger MySQL & PHP Backend (Zero Firebase Dependencies)
 */

let employeeId, companyId, deviceId, employeeName, apiEndpoint, token;
let timer, state = 'ACTIVE', lastState = null;
const IDLE_THRESHOLD = Number(process.env.HRMS_IDLE_THRESHOLD_SECONDS || 300);

function init() {
  employeeId = process.env.HRMS_AGENT_EMPLOYEE_ID;
  companyId = process.env.HRMS_COMPANY_ID || 'comp_diallo_india';
  deviceId = process.env.HRMS_DEVICE_ID || 'desktop_agent';
  employeeName = process.env.HRMS_AGENT_NAME || employeeId;
  apiEndpoint = process.env.HRMS_API_URL || 'https://hrmstfw.com/hostinger_backend/attendance.php';
  token = process.env.HRMS_BEARER_TOKEN || '';
}

async function auth() {
  if (token) return;
  const email = process.env.HRMS_AGENT_EMAIL;
  const password = process.env.HRMS_AGENT_PASSWORD;
  if (!email || !password) return;

  try {
    const authUrl = apiEndpoint.replace('attendance.php', 'auth.php?action=login');
    const resp = await fetch(authUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await resp.json();
    if (data && data.token) {
      token = data.token;
    }
  } catch (err) {
    console.warn('[DesktopAgent] Auth warning:', err.message);
  }
}

async function writePresence(idleSeconds = 0) {
  try {
    const payload = {
      action: 'presence_heartbeat',
      employeeId,
      companyId,
      employeeName,
      deviceId,
      agentStatus: state,
      idleSeconds,
      timestamp: new Date().toISOString()
    };
    await auth();
    const send = () => fetch(apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });
    if ((await send()).status === 401) { // the sign-in ended, so sign in again
      token = '';
      await auth();
      await send();
    }
    lastState = state;
  } catch (err) {
    // Non-blocking background heartbeat
  }
}

async function heartbeat(powerMonitor) {
  let idle = 0;
  try { idle = powerMonitor.getSystemIdleTime(); } catch (_) {}
  if (state === 'ACTIVE' && idle >= IDLE_THRESHOLD) state = 'IDLE';
  if (state === 'IDLE' && idle < IDLE_THRESHOLD) state = 'ACTIVE';
  await writePresence(idle);
}

function setState(next) {
  state = next;
  return writePresence(0);
}

async function start(powerMonitor) {
  init();
  await auth();
  await heartbeat(powerMonitor);
  timer = setInterval(() => heartbeat(powerMonitor).catch(console.error), 30000);
}

function stop() {
  clearInterval(timer);
}

module.exports = { start, stop, setState };
