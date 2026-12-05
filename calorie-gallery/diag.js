// Diagnostics for testing: a short log of what the app did (start-ups, updates, the camera and scanner,
// lookups, errors), kept on this device so a tester can copy it and send it to the developer.
// Nothing is sent automatically. No food names or amounts go in it: only barcode numbers and app events.
const KEY = 'cg-diag';
const MAX = 400;

let lines = [];
try { lines = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { lines = []; }
let saveTimer = null;
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* full or blocked */ } }, 200); };

const show = v => v instanceof Error || v?.name && v?.message !== undefined ? `${v.name}: ${v.message}`
  : typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v);

export function log(...parts) {
  const t = new Date();
  const stamp = `${t.toISOString().slice(5, 10)} ${t.toTimeString().slice(0, 8)}.${String(t.getMilliseconds()).padStart(3, '0')}`;
  lines.push(`${stamp} ${parts.map(show).join(' ')}`.slice(0, 500));
  if (lines.length > MAX) lines.splice(0, lines.length - MAX);
  save();
}

export function clearLog() { lines = []; try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

// Diagnostics show in Settings while there are only a few testers. Later: set ON_FOR_EVERYONE to false,
// and testers open the app once with ?debug to switch them on (it is remembered on that device).
const ON_FOR_EVERYONE = true;
export function diagOn() {
  try {
    if (new URLSearchParams(location.search).has('debug')) localStorage.setItem('cg-debug', '1');
    return ON_FOR_EVERYONE || localStorage.getItem('cg-debug') === '1';
  } catch { return ON_FOR_EVERYONE; }
}

// The version is the name of the offline copy the service worker keeps (calorie-gallery-<version>).
export async function appVersion() {
  const ks = await caches?.keys?.().catch(() => []) || [];
  return ks.filter(k => k.startsWith('calorie-gallery-')).map(k => k.slice(16)).join(', ') || 'not installed';
}

// Everything about this device that tends to matter, then the log.
export async function report() {
  const nav = navigator, sw = nav.serviceWorker;
  const reg = await sw?.getRegistration?.().catch(() => null);
  const swState = w => (w ? w.state : '-');
  const perm = async name => { try { return (await nav.permissions.query({ name })).state; } catch { return 'unknown'; } };
  const est = await nav.storage?.estimate?.().catch(() => null);
  const rows = [
    ['Version', await appVersion()],
    ['Page', location.pathname + location.search],
    ['Browser', nav.userAgent],
    ['Home-screen app', matchMedia('(display-mode: standalone)').matches || nav.standalone === true ? 'yes' : 'no (browser tab)'],
    ['Online', nav.onLine],
    ['Screen', `${innerWidth}x${innerHeight} @${devicePixelRatio}x`],
    ['Service worker', sw ? `controller ${sw.controller ? 'yes' : 'no'}; active ${swState(reg?.active)}, waiting ${swState(reg?.waiting)}, installing ${swState(reg?.installing)}` : 'not supported'],
    ['Storage kept', await nav.storage?.persisted?.().catch(() => 'unknown') ?? 'unknown'],
    ['Storage used', est ? `${Math.round(est.usage / 1024)} KB of ${Math.round(est.quota / 1048576)} MB` : 'unknown'],
    ['Camera API', nav.mediaDevices?.getUserMedia ? 'yes' : 'NO'],
    ['Camera permission', await perm('camera')],
    ['Built-in barcode reader', 'BarcodeDetector' in window ? 'yes' : 'no (downloads one)'],
    ['WebAssembly', typeof WebAssembly === 'object' ? 'yes' : 'NO'],
    ['Report made', new Date().toString()],
  ];
  return `CalorieGallery diagnostics\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nLog (newest last, ${lines.length} lines)\n${lines.join('\n') || '(empty)'}`;
}

addEventListener('error', e => log('ERROR', e.message, `${(e.filename || '').split('/').pop()}:${e.lineno}:${e.colno}`));
addEventListener('unhandledrejection', e => log('ERROR (promise)', e.reason));
log('--- app start', location.pathname + location.search, matchMedia('(display-mode: standalone)').matches ? 'home-screen' : 'tab');
