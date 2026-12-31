// The factory's rules, as plain functions (tests/unit/factory.test.mjs). tools/factory.mjs runs them on GitHub.
export const STAGES = ['intake', 'research', 'design', 'decide', 'ready', 'building', 'review', 'merge'];
const BUSY = ['building', 'review', 'merge'], CREW = ['OWNER', 'MEMBER', 'COLLABORATOR'];

// Text from anyone else is never shown to an agent: on a public repo, anybody can write an issue.
export const trusted = x => CREW.includes(x.authorAssociation);
const labelOf = (issue, kind) => (issue.labels.find(l => l.startsWith(kind + ':')) || '').slice(kind.length + 1) || null;
export const stageOf = issue => (s => (STAGES.includes(s) ? s : null))(labelOf(issue, 'stage'));
export const typeOf = issue => labelOf(issue, 'type');
export const openBlockers = issue => issue.blockedBy.filter(b => b.state === 'OPEN').map(b => b.number);

// The files an issue says it will touch: the backticked names on its **Files:** line. Null if it doesn't say.
export function filesOf(issue) {
  const line = String(issue.body || '').match(/^\*\*Files:\*\*(.*)$/m);
  const files = line ? [...line[1].matchAll(/`([^`]+)`/g)].map(m => m[1].trim().replace(/^\.?\//, '')) : [];
  return files.length ? files : null;
}
// Same file, or one is a folder the other is in. An issue that doesn't say clashes with everything.
export function clash(a, b) {
  if (!a || !b) return ['files not listed'];
  const inside = (x, y) => x === y || x.startsWith(y.replace(/\/?$/, '/'));
  return a.filter(x => b.some(y => inside(x, y) || inside(y, x)));
}

// Sorts the open issues into what waits on the owner, what's under way, what can start, and what can't yet and why.
export function board(all) {
  const issues = all.filter(trusted), out = { owner: [], busy: [], start: [], waiting: [], unsorted: [], outside: all.filter(i => !trusted(i)).map(i => i.number) };
  const busy = issues.filter(i => BUSY.includes(stageOf(i)));
  for (const i of issues) {
    const stage = stageOf(i), blockers = openBlockers(i);
    if (!stage) out.unsorted.push(i);
    else if (stage === 'merge' || (stage === 'decide' && !blockers.length)) out.owner.push(i);
    else if (BUSY.includes(stage)) out.busy.push(i);
    else if (blockers.length) out.waiting.push({ issue: i, why: 'after #' + blockers.join(', #') });
    else if (stage === 'ready') {
      const hit = busy.map(b => [b.number, clash(filesOf(i), filesOf(b))]).find(([, f]) => f.length);
      if (hit) out.waiting.push({ issue: i, why: '#' + hit[0] + ' is using ' + hit[1].join(', ') });
      else out.start.push(i);
    } else out.start.push(i);
  }
  // Furthest along first, so work gets finished before more is begun.
  const far = i => STAGES.indexOf(stageOf(i));
  for (const k of ['owner', 'busy', 'start']) out[k].sort((a, b) => far(b) - far(a) || a.number - b.number);
  out.waiting.sort((a, b) => a.issue.number - b.issue.number);
  return out;
}
