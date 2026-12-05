# footnotes/vendor/leaflet

A pinned copy of [Leaflet](https://leafletjs.com) for the optional map on an outing's page, so it
runs from GitHub Pages with no CDN and no build step. `map.js` loads it only when a map is asked for.

| File | Package | Version | Licence | From |
|---|---|---|---|---|
| `leaflet.js` | leaflet | 1.9.4 | BSD-2-Clause (`LICENSE`) | `dist/leaflet.js` |
| `leaflet.css` | leaflet | 1.9.4 | BSD-2-Clause (`LICENSE`) | `dist/leaflet.css` |

Fetched with `npm pack leaflet@1.9.4` from the npm registry on 2026-12-05 (tarball shasum
`23fae724e282fa25745aff82ca4d394748db7d8d`). One change: the `sourceMappingURL` comment is removed
(the map isn't shipped). The marker and layer-switcher images aren't copied: Footnotes draws its own
start and end dots and has one tile layer.

Map data © OpenStreetMap contributors, under the ODbL; the attribution shows on every map.
