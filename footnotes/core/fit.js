// FIT (the binary activity file most watches write) -> Track. Our own small decoder for the
// published layout: a 12- or 14-byte header, then records, each a definition (which fields a local
// message type carries, in which byte order) or data for one. We read `record` (20) for points and
// `session` (18) or `sport` (12) for the sport. Developer fields are skipped; the CRC isn't checked.
// Chained files (several FIT files back to back) are read one after another.

const FIT_EPOCH = 631065600;            // 1989-12-31T00:00:00Z, in Unix seconds
const SEMI = 180 / 2 ** 31;             // semicircles -> degrees
const MSG = { sport: 12, session: 18, record: 20 };
// FIT sport enum -> ours (running, cycling, walking, hiking, e-biking)
const SPORT = { 1: 'run', 2: 'ride', 11: 'walk', 17: 'walk', 21: 'ride' };

// Base types by their number (low 5 bits): [bytes, reader name, invalid value]
const BASE = {
  0: [1, 'Uint8', 0xFF], 1: [1, 'Int8', 0x7F], 2: [1, 'Uint8', 0xFF], 3: [2, 'Int16', 0x7FFF], 4: [2, 'Uint16', 0xFFFF],
  5: [4, 'Int32', 0x7FFFFFFF], 6: [4, 'Uint32', 0xFFFFFFFF], 7: [1, null, null], 8: [4, 'Float32', null], 9: [8, 'Float64', null],
  10: [1, 'Uint8', 0], 11: [2, 'Uint16', 0], 12: [4, 'Uint32', 0], 13: [1, 'Uint8', 0xFF],
  14: [8, null, null], 15: [8, null, null], 16: [8, null, null],
};

export function isFit(bytes) {
  return bytes.length >= 12 && bytes[8] === 0x2E && bytes[9] === 0x46 && bytes[10] === 0x49 && bytes[11] === 0x54;   // ".FIT"
}

export function parseFit(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (!isFit(bytes)) throw new Error('Not a FIT file');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const points = [];
  let sport = null;
  let pos = 0;
  while (pos + 12 <= bytes.length && isFit(bytes.subarray(pos))) {
    const headerSize = bytes[pos];
    const dataSize = view.getUint32(pos + 4, true);
    const endAt = Math.min(bytes.length, pos + headerSize + dataSize);
    const defs = [];
    let i = pos + headerSize, last = 0;
    while (i < endAt) {
      const h = bytes[i++];
      if (h & 0x80) {                         // compressed timestamp header: a data message
        const local = (h >> 5) & 3, off = h & 0x1F;
        let ts = (last & ~0x1F) + off;
        if (off < (last & 0x1F)) ts += 0x20;
        last = ts;
        i = data(defs[local], i, ts);
      } else if (h & 0x40) {                  // definition
        const little = bytes[i + 1] === 0;
        const global = view.getUint16(i + 2, little);
        const n = bytes[i + 4];
        i += 5;
        const fields = [];
        for (let f = 0; f < n; f++, i += 3) fields.push({ num: bytes[i], size: bytes[i + 1], type: bytes[i + 2] & 0x1F });
        let devBytes = 0;
        if (h & 0x20) {
          const nd = bytes[i++];
          for (let f = 0; f < nd; f++, i += 3) devBytes += bytes[i + 1];
        }
        defs[h & 0x0F] = { global, little, fields, devBytes };
      } else {
        i = data(defs[h & 0x0F], i, null);
      }
    }
    pos = endAt + 2;   // past the CRC

    // Reads one data message, keeps what we want, returns where the next record starts.
    function data(def, at, ts) {
      if (!def) throw new Error('FIT: data before its definition');
      const v = {};
      for (const f of def.fields) {
        const [size, reader, invalid] = BASE[f.type] ?? [f.size, null, null];
        if (reader && f.size >= size) {
          const x = view['get' + reader](at, def.little);
          if (x !== invalid && !Number.isNaN(x)) v[f.num] = x;
        }
        at += f.size;
      }
      at += def.devBytes;
      if (v[253] != null) last = v[253];
      const t = v[253] ?? ts;
      if (def.global === MSG.record && v[0] != null && v[1] != null) {
        const alt = v[78] ?? v[2];
        points.push({
          t: t != null ? (t + FIT_EPOCH) * 1000 : null,
          lat: v[0] * SEMI, lon: v[1] * SEMI,
          ele: alt != null ? alt / 5 - 500 : null,
          hr: v[3] ?? null,
        });
      } else if ((def.global === MSG.session && v[5] != null) || (def.global === MSG.sport && v[0] != null)) {
        sport ??= SPORT[def.global === MSG.session ? v[5] : v[0]] ?? null;
      }
      return at;
    }
  }
  return { sport, name: null, points };
}
