// Files in -> activity files out. A .gz is unzipped, a .zip is opened (stored or deflated entries),
// and anything inside is unpacked again, so a zip of .fit.gz files works. Uses the browser's (and
// Node's) DecompressionStream: no library.
//
// unpack(name, bytes) -> [{ name, bytes }]   readTrack(name, bytes) -> { source, track }
import { parseGpx } from './gpx.js';
import { parseTcx } from './tcx.js';
import { parseFit, isFit } from './fit.js';

export const ACCEPT = '.gpx,.tcx,.fit,.gz,.zip,.json';   // .json: an export's outings.json (settings)

async function inflate(bytes, format) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const isGzip = b => b[0] === 0x1F && b[1] === 0x8B;
const isZip = b => b[0] === 0x50 && b[1] === 0x4B && b[2] === 0x03 && b[3] === 0x04;

export async function unpack(name, bytes, depth = 0) {
  if (depth > 3) return [];
  if (isGzip(bytes)) return unpack(name.replace(/\.gz$/i, ''), await inflate(bytes, 'gzip'), depth + 1);
  if (isZip(bytes)) {
    const out = [];
    for (const e of zipEntries(bytes)) {
      if (e.name.endsWith('/') || /(^|\/)(__MACOSX|\.)/.test(e.name)) continue;
      const raw = bytes.subarray(e.at, e.at + e.size);
      const body = e.method === 0 ? raw : e.method === 8 ? await inflate(raw, 'deflate-raw') : null;
      if (body) out.push(...await unpack(e.name.split('/').pop(), body, depth + 1));
    }
    return out;
  }
  return [{ name, bytes }];
}

// Entries from the zip's central directory (sizes there are right even when the local headers
// leave them out).
function zipEntries(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (v.getUint32(i, true) === 0x06054B50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Damaged zip');
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const out = [];
  const dec = new TextDecoder();
  for (let k = 0; k < count && v.getUint32(p, true) === 0x02014B50; k++) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true), extra = v.getUint16(p + 30, true), comment = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nameLen));
    const at = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    out.push({ name, method, size, at });
    p += 46 + nameLen + extra + comment;
  }
  return out;
}

// One activity file -> its Track, by what's inside (the name is only a hint).
export function readTrack(name, bytes) {
  if (isFit(bytes)) return { source: 'fit', track: parseFit(bytes) };
  const text = new TextDecoder().decode(bytes).replace(/^﻿/, '');
  if (/<gpx[\s>]/.test(text)) return { source: 'gpx', track: parseGpx(text) };
  if (/<TrainingCenterDatabase[\s>]/.test(text)) return { source: 'tcx', track: parseTcx(text) };
  throw new Error(/\.(gpx|tcx|fit)$/i.test(name) ? "Couldn't read this file" : 'Not a GPX, TCX or FIT file');
}
