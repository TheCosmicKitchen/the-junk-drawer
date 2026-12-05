// The three sports Footnotes knows, from whatever a file calls them. Anything else is null, and the
// app guesses from speed (core/track.js).
export const SPORTS = ['run', 'ride', 'walk'];

export function sportFrom(word) {
  const w = String(word ?? '').toLowerCase();
  if (/run|jog|trail/.test(w)) return 'run';
  if (/cycl|bik|ride|bicycle/.test(w)) return 'ride';
  if (/walk|hik/.test(w)) return 'walk';
  return null;
}
