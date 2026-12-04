// Barcode scanning (v1). The camera picture is read on the phone; only the barcode number is sent,
// once per scan, to Open Food Facts. Phones whose browser has no built-in barcode reader (iPhone Safari)
// load an open-source reader (barcode-detector, MIT, ZXing under the hood) the first time they scan.
import { foodFromOff } from './logic.js';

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
      if (FORMATS.some(f => have.includes(f))) return new window.BarcodeDetector({ formats: FORMATS.filter(f => have.includes(f)) });
    }
    const { BarcodeDetector } = await import(POLYFILL);
    return new BarcodeDetector({ formats: FORMATS });
  })().catch(e => { detectorPromise = null; throw e; });
  return detectorPromise;
}

// Starts the back camera in `video` and calls onCode(code) once, on the first barcode seen.
// Returns stop(). Throws if there is no camera or permission is refused.
export async function startScanner(video, onCode) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
  video.srcObject = stream;
  video.setAttribute('playsinline', '');
  video.muted = true;
  await video.play().catch(() => {});
  let live = true, timer;
  const stop = () => { live = false; clearTimeout(timer); stream.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  const det = await detector().catch(e => { stop(); throw e; });
  const tick = async () => {
    if (!live) return;
    try {
      if (video.readyState >= 2) {
        const found = await det.detect(video);
        const hit = found.find(b => b.rawValue);
        if (hit && live) { stop(); onCode(hit.rawValue); return; }
      }
    } catch { /* a frame that couldn't be read; try the next one */ }
    timer = setTimeout(tick, 180);
  };
  tick();
  return stop;
}

// One request per scan. Returns a food, or null when Open Food Facts doesn't know it (or has no calories).
// Throws { busy: true } when they ask us to slow down.
export async function lookupBarcode(code) {
  const url = `${OFF}/api/v3/product/${encodeURIComponent(code)}?fields=product_name,brands,nutriments,serving_size,serving_quantity`;
  const res = await fetch(url, { headers: HEADERS });
  if (res.status === 429 || res.status === 503) throw Object.assign(new Error('busy'), { busy: true });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('lookup ' + res.status);
  return foodFromOff(await res.json(), code);
}
