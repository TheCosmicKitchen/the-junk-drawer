// The UI stack in one import: Preact for components, signals for state, htm for templates.
// Every new screen imports from here, never from the files next to it, so a version bump is one
// place. Versions and licences: README.md in this folder.
//
//   import { html, render, signal, computed } from '../vendor/index.js';
//   const n = signal(0);
//   const Counter = () => html`<button onClick=${() => n.value++}>${n}</button>`;
//   render(html`<${Counter} />`, el);
import { h, render, Fragment, createContext } from './preact.module.js';
import htm from './htm.module.js';

export const html = htm.bind(h);
export { h, render, Fragment, createContext };
export { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useContext, useId } from './hooks.module.js';
export { signal, computed, effect, batch, untracked, useSignal, useComputed, useSignalEffect } from './signals.module.js';
