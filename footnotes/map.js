// The optional map under a route: Leaflet (vendored, loaded on first use) with OpenStreetMap tiles.
// Only ever shown when asked for. It's the one thing in Footnotes that talks to a server: the tile
// server learns roughly where the route is, which is why the app asks the first time.
// Light use only, as the OSM tile policy asks: tiles on demand, no prefetching, no offline copies.

export const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';   // change here to use another provider
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const BASE = new URL('./vendor/leaflet/', import.meta.url);

let loading = null;
function leaflet() {
  // The stylesheet has to be in before the map measures itself, so wait for both.
  const add = (tag, attrs) => new Promise((ok, no) => {
    const el = Object.assign(document.createElement(tag), attrs);
    el.onload = ok;
    el.onerror = () => no(new Error("The map couldn't load"));
    document.head.append(el);
  });
  loading ??= Promise.all([
    add('link', { rel: 'stylesheet', href: new URL('leaflet.css', BASE).href }),
    add('script', { src: new URL('leaflet.js', BASE).href }),
  ]).then(() => window.L, e => { loading = null; throw e; });
  return loading;
}

// Draws `pieces` (lists of {lat, lon}, already trimmed for privacy) on a map in `el`.
// Returns a function that removes the map.
export async function showMap(el, pieces, color) {
  const L = await leaflet();
  const map = L.map(el, { scrollWheelZoom: false });
  // A view first, so the layers have somewhere to be drawn.
  const bounds = L.latLngBounds(pieces.flat().map(p => [p.lat, p.lon]));
  map.fitBounds(bounds, { padding: [24, 24] });
  L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
  for (const pc of pieces) L.polyline(pc.map(p => [p.lat, p.lon]), { color, weight: 4, opacity: 0.9 }).addTo(map);
  const first = pieces[0][0], last = pieces.at(-1).at(-1);
  L.circleMarker([first.lat, first.lon], { radius: 6, color: '#1f2a2e', weight: 2, fillColor: '#fffbf2', fillOpacity: 1 }).addTo(map);
  L.circleMarker([last.lat, last.lon], { radius: 6, color: '#1f2a2e', weight: 2, fillColor: '#1f2a2e', fillOpacity: 1 }).addTo(map);
  let gone = false;
  requestAnimationFrame(() => { if (!gone) { map.invalidateSize(); map.fitBounds(bounds, { padding: [24, 24] }); } });   // after layout settles
  return () => { gone = true; map.remove(); };
}
