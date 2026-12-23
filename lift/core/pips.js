// Pips: the little squares in a folded crew-feed workout, one a set, one row a lift (like a Wordle
// share). Plain squares by default. Something special can give the lifts it adds its own pips: set
// `pips:` on a season pack (core/seasons.js) to a key here. Liftsmas does: a lift added through a
// gift is a row of presents, gold for a PR. Add a style here to give something else its own look.
//
// The style travels with each lift in the post (item[7]), so the crew sees the same pips whatever
// theme they wear.
//
//   shape   square | dot | present (a box with a ribbon cross) | target (rings, for Unfinished Business)
//   box     the set's colour; a list cycles set by set (red, green, blue gifts)
//   ribbon  the ribbon (present only)
//   prBox, prRibbon   the same for a PR set
// Colours left out use the theme: accent for a set, gold for a PR.
export const PIPS = {
  square: { shape: 'square' },
  dot: { shape: 'dot' },
  present: { shape: 'present', box: ['#b3261e', '#1f6b45', '#2a5fd3'], ribbon: '#d9a520', prBox: '#d9a520', prRibbon: '#fff4d6' },
  target: { shape: 'target', box: ['#a62b22'], ribbon: '#fff4e6', prBox: '#a62b22', prRibbon: '#f0c04a' },
};
export const pipStyle = key => PIPS[key] || PIPS.square;

// A row's class and CSS variables for a style (the CSS is in styles/phone.css).
export function pipAttrs(key) {
  const p = pipStyle(key), box = [].concat(p.box || []), vars = [];
  box.slice(0, 3).forEach((c, i) => vars.push('--pip-box' + (i ? i + 1 : '') + ':' + c));
  if (p.ribbon) vars.push('--pip-ribbon:' + p.ribbon);
  if (p.prBox) vars.push('--pip-pr-box:' + p.prBox);
  if (p.prRibbon) vars.push('--pip-pr-ribbon:' + p.prRibbon);
  return { cls: 'pip-' + p.shape, style: vars.join(';') };
}
