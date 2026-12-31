// The 400, drawn: its cards on Today and Seasons, and its three pages (home with your progress, the
// clock, one attempt). HTML strings only; app.js does the logging and the taps (data-four="…").
// x: { esc, fmtDay, C (charts.js), thisYear }.
import * as F from '../core/fourhundred.js';
import { fmtTime } from '../core/tracking.js';

const HOW = '100 push-ups, 100 inverted rows, 100 squats and 100 sit-ups, on the clock.';
const day = (x, d) => x.fmtDay(d, d.slice(0, 4) === x.thisYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
const head = (x, title, back) => '<div class="sheet-head"><h2 id="sheetTitle">' + x.esc(title) + '</h2>' +
  (back ? '<button class="iconbtn four-back" data-four="home" aria-label="Back to the 400">←</button>' : '<button class="iconbtn" data-close aria-label="Close">✕</button>') + '</div>';
const splitText = m => m.sets.join(' / ');
const clock = (start, now) => '<span data-four-clock="' + start + '">' + fmtTime((now - start) / 1000) + '</span>';

// ---------- cards ----------
export function todayCard(x, list) {
  const b = F.best(list), last = list[0];
  return '<section class="card four-card"><button class="four-line" data-four="open"><span><b>The 400</b><small>' +
    (b ? 'Best <span class="num">' + fmtTime(b.sec) + '</span> · last go ' + x.esc(day(x, last.day)) : last ? 'Last go ' + x.esc(day(x, last.day)) + ', ' + last.reps + ' of 400' : HOW) +
    '</small></span><span class="sf-chev" aria-hidden="true">›</span></button></section>';
}
export function runningCard(x, run, a, now) {
  return '<section class="card four-card four-live"><div><b class="card-title">The 400</b><p><b class="num" role="timer" aria-live="off">' + clock(run.start, now) + '</b> · ' + F.toGo(a) + ' to go</p></div>' +
    '<button class="btn primary" data-four="open">Keep going</button></section>';
}
export function joinCard(x, joined, list) {
  const n = F.full(list).length;
  return '<h3 class="section-title">Challenges</h3><div class="season-grid"><section class="card pack-card four-join"><div class="date">Any time · as often as you like</div><h2>The 400</h2>' +
    '<p class="muted">' + HOW + ' Any order, split however you like, and watch your time come down.</p>' +
    (joined ? '<p class="hint-line">Joined' + (n ? ' · done ' + n + (n === 1 ? ' time' : ' times') : '') + '</p>' : '') +
    '<div class="actions">' + (joined ? '<button class="btn primary" data-four="open">Open</button>' : '<button class="btn primary" data-four="join">Join</button>') + '</div></section></div>';
}

// ---------- home: start, and how it's going ----------
export function homePage(x, list, o) {
  const b = F.best(list), n = F.full(list).length, names = o.missing.map(m => m.add).join(' and ');
  const stat = (v, name) => '<div><b class="num">' + v + '</b><small>' + name + '</small></div>';
  const need = !o.missing.length ? '' : '<section class="card four-need"><p>' + (o.admin ? x.esc(names) + (o.missing.length > 1 ? ' aren’t' : ' isn’t') + ' in the exercise library yet. Add ' + (o.missing.length > 1 ? 'them' : 'it') + ' once and everyone can do the 400.</p><button class="btn primary" data-four="add">Add ' + x.esc(names) + '</button>'
    : 'The exercise library doesn’t have ' + x.esc(names) + ' yet. Ask whoever looks after it to open the 400 and add ' + (o.missing.length > 1 ? 'them' : 'it') + '.</p>') + '</section>';
  return head(x, 'The 400') + '<div class="sheet-body four-home">' +
    (list.length ? '<div class="four-stats">' + stat(b ? fmtTime(b.sec) : '–', 'best time') + stat(n && list.find(a => a.done) ? fmtTime(list.find(a => a.done).sec) : '–', 'latest') + stat(n, n === 1 ? 'time done' : 'times done') + '</div>'
      : '<p class="four-how">' + HOW + '</p><p class="muted">Do them in any order and split them however you like. The clock runs from start to finish, rest included. Tap in each set as you go.</p>') +
    need + (n > 1 ? trends(x, list, o.measure) : list.length ? '<p class="hint-line">' + (n ? 'Do it once more' : 'Finish two') + ' and your progress shows up here.</p>' : '') +
    (list.length ? '<h3 class="section-title">Every go</h3><ul class="four-list">' + list.map(a => '<li><button data-four="see" data-id="' + x.esc(a.id) + '"><span>' + x.esc(day(x, a.day)) +
      (b && a.id === b.id ? ' <span class="tag four-best">Best</span>' : '') + '</span><b class="num">' + (a.done ? fmtTime(a.sec) : a.reps + ' of 400') + '</b><span class="sf-chev" aria-hidden="true">›</span></button></li>').join('') + '</ul>' : '') +
    (o.running ? '' : '<p class="four-leave"><button class="linkbtn" data-four="leave">Leave the challenge</button></p>') +
    '</div><div class="four-foot"><button class="btn primary block" data-four="start"' + (o.missing.length ? ' disabled' : '') + '>' + (o.running ? 'Keep going' : 'Start the clock') + '</button></div>';
}
function trends(x, list, k) {
  const t = F.trend(list), labels = t.days.map(d => x.fmtDay(d, { month: 'short', day: 'numeric' })), M = F.MEASURES[k];
  const mins = v => fmtTime(v * 60), wide = window.innerWidth >= 960;
  const chart = (name, values, time, o) => x.C.lines({ labels, series: [{ name, values: time ? values.map(v => v / 60) : values }], fmt: time ? mins : v => String(Math.round(v * 10) / 10), zero: !time, ...o });
  return '<section class="card"><div class="card-head"><h3 class="card-title">Total time</h3><small class="muted">lower is faster</small></div>' + chart('Total time', t.total, true, { height: 170, label: 'Total time of each full 400' }) + '</section>' +
    '<section class="card"><div class="card-head"><h3 class="card-title">Each lift</h3><span class="seg" role="group" aria-label="Show">' +
      Object.entries(F.MEASURES).map(([id, m]) => '<button data-four="measure" data-k="' + id + '" aria-pressed="' + (id === k) + '">' + m.name + '</button>').join('') + '</span></div>' +
      '<p class="hint-line">' + { sec: 'Time spent on each hundred, with the rest before each set.', sets: 'How many sets each hundred took.', big: 'The most reps in one set.' }[k] + '</p>' +
      '<div class="four-grid">' + F.MOVES.map(m => '<figure><figcaption>' + m.name + '</figcaption>' + chart(m.name, t.moves[m.key][k], k === 'sec', { height: 120, width: wide ? 370 : 0, label: m.name + ', ' + M.name.toLowerCase() + ' in each full 400' }) + '</figure>').join('') + '</div></section>';
}

// ---------- the clock ----------
export function runPage(x, run, a, st, now) {
  const left = F.leftOf(a, st.key), cur = F.MOVES.find(m => m.key === st.key), last = a && a.sets[a.sets.length - 1];
  const since = last ? run.start + last.to * 1000 : run.start;
  return head(x, 'The 400') + '<div class="sheet-body four-run">' +
    '<div class="four-top"><b class="four-clock num" role="timer" aria-live="off">' + clock(run.start, now) + '</b><span><b class="num" id="fourToGo">' + F.toGo(a) + '</b> to go' +
      '<small class="num">' + (last ? clock(since, now) + ' since your last set' : 'Go!') + '</small></span></div>' +
    '<div class="four-moves" role="group" aria-label="What you’re doing">' + F.MOVES.map(m => {
      const l = F.leftOf(a, m.key), sets = a ? a.moves[m.key] : null;
      return '<button class="four-move' + (l ? '' : ' done') + '" data-four="pick" data-k="' + m.key + '" aria-pressed="' + (m.key === st.key) + '"' + (l ? '' : ' disabled') + ' style="--p:' + (100 - l) + '%" aria-label="' + m.name + ', ' + (l ? l + ' left' : 'done') + '">' +
        '<span><b>' + m.name + '</b><small class="num">' + (sets && sets.sets.length ? splitText(sets) : 'not started') + '</small></span><span class="four-left num">' + (l || '✓') + '</span></button>';
    }).join('') + '</div></div>' +
    '<div class="four-foot"><div class="four-taps" role="group" aria-label="Log ' + cur.name.toLowerCase() + ' in one tap">' + F.TAPS.map(n => '<button data-four="log" data-n="' + n + '"' + (n > left ? ' disabled' : '') + ' aria-label="Log ' + n + '">+' + n + '</button>').join('') + '</div>' +
      '<div class="four-log"><div class="stepper sm"><button data-four="step" data-n="-1" aria-label="One less">−</button><input id="fourN" inputmode="numeric" enterkeyhint="done" autocomplete="off" aria-label="Reps" value="' + st.n + '"><button data-four="step" data-n="1" aria-label="One more">＋</button></div>' +
        '<button class="btn primary" id="fourLog" data-four="log"></button></div>' +
      '<div class="four-quiet"><button class="linkbtn" data-four="undo"' + (last ? '' : ' disabled') + '>' + (last ? 'Undo ' + last.reps + ' ' + F.MOVES.find(m => m.key === last.key).name.toLowerCase() : 'Undo') + '</button><button class="linkbtn" data-four="stop">Stop here</button></div></div>';
}

// ---------- one attempt ----------
export function resultPage(x, a, list) {
  const b = F.best(list), r = F.rival(a, list), isBest = !!b && b.id === a.id;
  const diff = (v, u) => (v === u ? 'the same' : fmtTime(Math.abs(v - u)) + (v < u ? ' faster' : ' slower'));
  const against = r && 'your ' + (isBest ? 'next best' : 'best') + ' (' + x.esc(day(x, r.day)) + ')';
  const line = !a.done ? 'Stopped at ' + a.reps + ' of 400' : !r ? 'Your first full 400' : a.sec === r.sec ? 'The same as ' + against : diff(a.sec, r.sec) + ' than ' + against;
  const what = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
  return head(x, day(x, a.day), true) + '<div class="sheet-body four-result">' +
    '<div class="four-time">' + (a.done && isBest ? '<span class="tag four-best">Best</span>' : '') + '<b class="num">' + fmtTime(a.sec) + '</b><p>' + line + '</p></div>' +
    '<section class="card"><div class="card-head"><h3 class="card-title">How it went</h3><small class="muted">each block is a set, with the rest before it</small></div>' +
      x.C.lanes({ total: a.sec, fmt: fmtTime, label: 'Every set of this 400 along the clock',
        rows: F.MOVES.map(m => ({ name: m.name, blocks: a.sets.filter(s => s.key === m.key).map(s => ({ from: s.from, to: s.to, text: s.reps, tip: '<b>' + s.reps + ' ' + m.name.toLowerCase() + '</b><br>' + fmtTime(s.from) + ' to ' + fmtTime(s.to) })) })) }) + '</section>' +
    '<section class="card four-each">' + F.MOVES.map(m => { const q = a.moves[m.key], p = r && r.moves[m.key];
      return '<div><div class="row"><h3>' + m.name + '</h3><b class="num">' + (q.sets.length ? fmtTime(q.sec) : '–') + '</b></div><p class="four-split num">' + (q.sets.length ? splitText(q) : 'None') + '</p>' +
        '<small class="muted">' + (q.sets.length ? what(q.sets.length, 'set') + ' · biggest ' + q.big + (q.reps < F.EACH ? ' · ' + q.reps + ' of 100' : a.done && p ? ' · ' + diff(q.sec, p.sec) : '') : '') + '</small></div>'; }).join('') +
      (a.done && r ? '<p class="hint-line">Compared with ' + against + '.</p>' : '') + '</section>' +
    '<p class="four-leave"><button class="linkbtn" data-four="del" data-id="' + x.esc(a.id) + '">Delete this go</button></p></div>' +
    '<div class="four-foot"><button class="btn primary block" data-four="home">Done</button></div>';
}
