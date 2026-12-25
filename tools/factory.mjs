// Lift's board, from GitHub issues (see .claude/skills/factory/SKILL.md). Reads only; needs `gh` signed in.
//   node tools/factory.mjs            the board
//   node tools/factory.mjs show 79    one issue, without anything written by people outside the crew
import { execFileSync } from 'node:child_process';
import { board, trusted, stageOf, typeOf, openBlockers } from './factory-core.mjs';

const [owner, name] = ['TheCosmicKitchen', 'the-junk-drawer'];
const ask = (query, vars) => JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', 'query=' + query, '-f', 'owner=' + owner, '-f', 'name=' + name,
  ...Object.entries(vars).flatMap(([k, v]) => (v == null ? [] : [typeof v === 'number' ? '-F' : '-f', k + '=' + v]))], { encoding: 'utf8', maxBuffer: 2e7 })).data.repository;
const FIELDS = 'number title body state authorAssociation labels(first:20){nodes{name}} blockedBy(first:50){nodes{number state}}';
const tidy = i => ({ ...i, labels: i.labels.nodes.map(l => l.name), blockedBy: i.blockedBy.nodes });

function openIssues() {
  const all = [];
  for (let after = null; ;) {
    const page = ask(`query($owner:String!,$name:String!,$after:String){repository(owner:$owner,name:$name){issues(states:OPEN,first:100,after:$after){pageInfo{hasNextPage endCursor} nodes{${FIELDS}}}}}`, { after }).issues;
    all.push(...page.nodes.map(tidy));
    if (!page.pageInfo.hasNextPage) return all;
    after = page.pageInfo.endCursor;
  }
}
const line = i => `  #${i.number} ${i.title}  [${[stageOf(i), typeOf(i)].filter(Boolean).join(', ')}]`;

function printBoard() {
  const b = board(openIssues()), part = (title, rows) => console.log(`\n${title} (${rows.length})` + (rows.length ? '\n' + rows.join('\n') : ''));
  part('Waiting on the owner', b.owner.map(line));
  part('Under way', b.busy.map(line));
  part('Can start, first one first', b.start.map(line));
  part('Not yet', b.waiting.map(w => line(w.issue) + '  ' + w.why));
  if (b.unsorted.length) console.log('\nNo stage: ' + b.unsorted.map(i => '#' + i.number).join(' '));
  if (b.outside.length) console.log('\nFrom outside the crew, left alone: ' + b.outside.map(n => '#' + n).join(' '));
}
function printIssue(number) {
  const q = ask(`query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){issue(number:$number){${FIELDS} comments(last:50){totalCount nodes{authorAssociation body createdAt}}}}}`, { number }).issue;
  if (!q) throw new Error('No issue #' + number);
  const i = tidy(q), kept = i.comments.nodes.filter(trusted), hidden = i.comments.nodes.length - kept.length;
  if (!trusted(i)) return void console.log(`#${number} was written by someone outside the crew. The owner can read it and write their own version.`);
  console.log(`${line(i).trim()}  ${i.state}\nBlocked by: ${openBlockers(i).map(n => '#' + n).join(' ') || 'nothing'}\n\n${i.body}`);
  for (const c of kept) console.log(`\n--- ${c.createdAt.slice(0, 10)}\n${c.body}`);
  if (hidden) console.log(`\n(${hidden} comment${hidden === 1 ? '' : 's'} from outside the crew left out)`);
}

const [cmd, arg] = process.argv.slice(2);
if (!cmd) printBoard();
else if (cmd === 'show' && /^\d+$/.test(arg || '')) printIssue(Number(arg));
else { console.error('Use: node tools/factory.mjs [show <number>]'); process.exitCode = 1; }
