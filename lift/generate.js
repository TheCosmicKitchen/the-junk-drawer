// Moved to core/generate.js (the rebuild keeps pure logic in lift/core/). This file only forwards, so
// anything still importing the old path keeps working; new code imports from core/.
export * from './core/generate.js';
