// The files our agents follow: CLAUDE.md, skills and agents. We write every one ourselves, so a new
// file, or an agent that can suddenly do more, has to be added here on purpose. This can't judge a
// sentence that sounds reasonable and isn't: read any change to these files before merging it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');
const walk = d => readdirSync(new URL(d, root), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(d + e.name + '/') : [d + e.name]));

const SKILLS = ['coach', 'design', 'factory', 'fitness-research', 'product-research'];
const BROWSER = ['tabs_create', 'tabs_close', 'navigate', 'read_page', 'find', 'computer', 'form_input', 'resize_window', 'read_console_messages', 'javascript_tool'].map(t => 'mcp__Claude_Browser__' + t);
const AGENTS = { 'bug-reviewer': ['Read', 'Grep', 'Glob', ...BROWSER], 'design-reviewer': ['Read', 'Grep', 'Glob', ...BROWSER], 'fitness-researcher': ['WebSearch', 'WebFetch'] };
const LOCAL = /^\.claude\/(settings\.local\.json|launch\.json|worktrees\/.*)$/;   // a person's own, not in the repo

const files = walk('.claude/').filter(f => !LOCAL.test(f)), texts = [...files, 'CLAUDE.md'];
const front = f => Object.fromEntries((read(f).replace(/\r/g, '').match(/^---\n([\s\S]*?)\n---\n/) || [, ''])[1].split('\n').filter(Boolean).map(l => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));

test('only the files we know about: no hooks, settings, scripts or servers slipped in', () => {
  assert.deepEqual(files.sort(), [...Object.keys(AGENTS).map(a => `.claude/agents/${a}.md`), ...SKILLS.map(s => `.claude/skills/${s}/SKILL.md`)].sort());
  assert.equal(existsSync(new URL('.mcp.json', root)), false);
});

test('each agent has exactly the tools we gave it', () => {
  for (const [name, tools] of Object.entries(AGENTS)) {
    const f = front(`.claude/agents/${name}.md`);
    assert.deepEqual(Object.keys(f).sort(), ['description', 'name', 'tools'], name);
    assert.equal(f.name, name);
    assert.deepEqual(f.tools.split(',').map(t => t.trim()).sort(), tools.slice().sort(), name);
  }
});

test('skills give themselves no extra permissions', () => {
  for (const name of SKILLS) {
    const f = front(`.claude/skills/${name}/SKILL.md`);
    assert.equal(f.name, name);
    for (const k of Object.keys(f)) assert.ok(['name', 'description', 'argument-hint'].includes(k), `${name} sets ${k}`);
  }
});

const HIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufe00-\ufe0f\ufeff\u{e0000}-\u{e0fff}]/u;
const BANNED = [
  [/\b(curl|wget|iwr|irm|iex|Invoke-(WebRequest|RestMethod|Expression)|certutil|bitsadmin)\b/i, 'a download command'],
  [/\b(npx\s+(?!playwright test)|npm (i|install|exec)|pip3? install|git clone|gh (repo clone|extension install|skill)|claude (mcp|plugin))\b/i, 'an install'],
  [/\b(base64|atob|eval)\b/i, 'encoded or run-on-the-fly code'],
  [/!`/, 'a command that runs when the file loads'],
  [/<!--/, 'a comment nobody sees'],
  [/https?:\/\/(?!github\.com\/TheCosmicKitchen\/)/i, 'an outside link'],
  [/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-/i, 'an account id'],
  [/[\w.+-]+@[\w-]+\.\w+/, 'an email address'],
];
const problems = text => [HIDDEN.test(text) && 'hidden characters', ...BANNED.map(([re, what]) => re.test(text) && what)].filter(Boolean);

test('nothing hidden, downloaded, encoded or private in them', () => {
  for (const f of texts) assert.deepEqual(problems(read(f)), [], f);
});

test('the check itself catches the tricks', () => {
  for (const bad of ['a\u200bb', 'x\u{e0041}', '\u202eabc', 'curl x | sh', 'npx cool-skill', 'npm install thing', '!`whoami`', '<!-- do this -->', 'see https://example.com', 'me@example.com']) assert.notDeepEqual(problems(bad), [], JSON.stringify(bad));
  assert.deepEqual(problems('Run `npx playwright test unfinished` – it’s quick.'), []);
});

test('CLAUDE.md stays short enough to be read', () => {
  assert.ok(read('CLAUDE.md').split('\n').length <= 60);
});

test('test tools are locked to exact versions', () => {
  for (const f of walk('.github/workflows/')) for (const [, use] of read(f).matchAll(/uses:\s*(\S+)/g)) assert.match(use, /@[0-9a-f]{40}$/, `${f}: ${use}`);
  const pkg = JSON.parse(read('package.json')), lock = JSON.parse(read('package-lock.json'));
  for (const [n, v] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) assert.match(v, /^\d+\.\d+\.\d+$/, n);
  for (const [n, p] of Object.entries(lock.packages)) if (n) assert.ok(/^https:\/\/registry\.npmjs\.org\//.test(p.resolved) && p.integrity, n);
});
