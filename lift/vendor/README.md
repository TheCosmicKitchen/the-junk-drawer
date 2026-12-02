# lift/vendor

Pinned copies of the libraries the app uses, so it runs from GitHub Pages and offline with no CDN
and no build step. Import them through `index.js`, not one by one.

| File | Package | Version | Licence | From |
|---|---|---|---|---|
| `preact.module.js` | preact | 10.29.8 | MIT (`licenses/preact.txt`) | `dist/preact.module.js` |
| `hooks.module.js` | preact/hooks | 10.29.8 | MIT (`licenses/preact.txt`) | `hooks/dist/hooks.module.js` |
| `signals-core.module.js` | @preact/signals-core | 1.14.5 | MIT (`licenses/preact-signals-core.txt`) | `dist/signals-core.module.js` |
| `signals.module.js` | @preact/signals | 2.11.4 | MIT (`licenses/preact-signals.txt`) | `dist/signals.module.js` |
| `htm.module.js` | htm | 3.1.1 | Apache-2.0 (`licenses/htm.txt`) | `dist/htm.module.js` |

Fetched with `npm pack` from the npm registry on 2026-12-01. Two changes from the published
files, nothing else:
- the `sourceMappingURL` comment is removed (the maps aren't shipped);
- bare imports (`"preact"`, `"preact/hooks"`, `"@preact/signals-core"`) are rewritten to the
  relative files here, so the browser needs no import map and every file shares one Preact.

## Updating

1. `npm pack preact@<v> @preact/signals@<v> @preact/signals-core@<v> htm@<v>` in a scratch folder
   and unpack each.
2. Copy the files in the table, make the two changes above, and copy each `LICENSE`.
3. Update the versions here, bump `CACHE` in `../sw.js`, and run `npm test`
   (`tests/unit/vendor.test.mjs` checks they load and work together).
