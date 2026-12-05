// Barcode scanning (v1). The camera picture is read on the phone; only the barcode number is sent,
// once per scan, to Open Food Facts. Phones whose browser has no built-in barcode reader (iPhone Safari)
// load an open-source reader (barcode-detector, MIT, ZXing under the hood) the first time they scan.
import { foodFromOff } from './logic.js';
import { log } from './diag.js';

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
const POLYFILL = 'https://cdn.jsdelivr.net/npm/barcode-detector@3.2.5/dist/es/ponyfill.js/+esm';

// Development and tests use Open Food Facts' staging server, as they ask; the live site uses production.
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const OFF = local ? 'https://world.openfoodfacts.net' : 'https://world.openfoodfacts.org';
const HEADERS = { 'X-User-Agent': 'CalorieGallery/0.2 (https://github.com/TheCosmicKitchen/the-junk-drawer)',
  ...(local ? { Authorization: 'Basic ' + btoa('off:off') } : {}) };

let detectorPromise = null;
async function detector() {
  if (!detectorPromise) detectorPromise = (async () => {
    if ('BarcodeDetector' in window) {
      const have = await window.BarcodeDetector.getSupportedFormats().catch(() => []);
      log('reader: built-in, formats', have.join(',') || 'none');
      if (FORMATS.some(f => have.includes(f))) return new window.BarcodeDetector({ formats: FORMATS.filter(f => have.includes(f)) });
    }
    const t0 = performance.now();
    log('reader: downloading');
    const { BarcodeDetector } = await import(POLYFILL);
    log('reader: downloaded in', Math.round(performance.now() - t0), 'ms');
    return new BarcodeDetector({ formats: FORMATS });
  })().catch(e => { log('reader: FAILED', e); detectorPromise = null; throw e; });
  return detectorPromise;
}

// Starts the back camera in `video` and calls onCode(code) once, on the first barcode seen.
// Returns stop(). Throws if there is no camera or permission is refused.
export async function startScanner(video, onCode) {
  const t0 = performance.now(), ms = () => Math.round(performance.now() - t0);
  log('camera: asking');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
  } catch (e) { log('camera: FAILED', e, 'after', ms(), 'ms'); throw e; }
  const track = stream.getVideoTracks()[0];
  const ts = track?.getSettings?.() || {};
  log('camera: got stream in', ms(), 'ms; track', track?.readyState, track?.muted ? 'MUTED' : 'unmuted', `${ts.width}x${ts.height}`, ts.facingMode || '');
  track?.addEventListener('mute', () => log('camera: track muted at', ms(), 'ms'));
  track?.addEventListener('unmute', () => log('camera: track unmuted at', ms(), 'ms'));
  track?.addEventListener('ended', () => live && log('camera: track ENDED by the phone at', ms(), 'ms'));
  video.srcObject = stream;
  video.setAttribute('playsinline', '');
  video.muted = true;
  for (const ev of ['loadedmetadata', 'playing', 'stalled', 'suspend', 'emptied']) video.addEventListener(ev, () => log('video:', ev, 'at', ms(), 'ms, readyState', video.readyState), { once: true });
  await video.play().then(() => log('video: play ok'), e => log('video: play FAILED', e));
  let live = true, timer, watch, reads = 0, errors = 0, firstErr = null;
  const stop = () => {
    if (live) log('camera: stopped after', ms(), 'ms;', reads, 'reads,', errors, 'read errors');
    live = false; clearTimeout(timer); clearInterval(watch); stream.getTracks().forEach(t => t.stop()); video.srcObject = null;
  };
  // Every 2 s while the camera is open: is the picture actually moving?
  let lastTime = -1, checks = 0;
  watch = setInterval(() => {
    if (!live) return;
    const moving = video.currentTime !== lastTime;
    lastTime = video.currentTime;
    if (++checks <= 5 || !moving) log('camera: check', `readyState ${video.readyState}, ${video.videoWidth}x${video.videoHeight}, time ${video.currentTime.toFixed(2)}${moving ? '' : ' NOT MOVING'}, track ${track?.readyState}${track?.muted ? ' MUTED' : ''}, ${reads} reads, ${errors} errors`);
  }, 2000);
  const det = await detector().catch(e => { stop(); throw e; });
  const tick = async () => {
    if (!live) return;
    try {
      if (video.readyState >= 2) {
        reads++;
        const found = await det.detect(video);
        const hit = found.find(b => b.rawValue);
        if (hit && live) { log('camera: read barcode', hit.rawValue, hit.format || '', 'after', ms(), 'ms'); stop(); onCode(hit.rawValue); return; }
      }
    } catch (e) {   // a frame that couldn't be read; try the next one
      errors++;
      if (!firstErr || errors % 50 === 0) { firstErr = firstErr || e; log('reader: read error #' + errors, e); }
    }
    timer = setTimeout(tick, 180);
  };
  tick();
  return stop;
}

// One request per scan. Returns a food, or null when Open Food Facts doesn't know it (or has no calories).
// Throws { busy: true } when they ask us to slow down.
export async function lookupBarcode(code) {
  const url = `${OFF}/api/v3/product/${encodeURIComponent(code)}?fields=product_name,brands,nutriments,serving_size,serving_quantity`;
  const t0 = performance.now();
  const res = await fetch(url, { headers: HEADERS }).catch(e => { log('lookup', code, 'FAILED', e); throw e; });
  log('lookup', code, 'status', res.status, 'in', Math.round(performance.now() - t0), 'ms');
  if (res.status === 429 || res.status === 503) throw Object.assign(new Error('busy'), { busy: true });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('lookup ' + res.status);
  return foodFromOff(await res.json(), code);
}
