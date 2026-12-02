// Moved to data/ (index.js picks a store; store.js is Supabase, demo.js the demo, outbox.js the
// queue). This file only forwards, for anything still importing the old path.
export * from './data/index.js';
