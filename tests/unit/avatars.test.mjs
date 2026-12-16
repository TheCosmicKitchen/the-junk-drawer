import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AVATARS, avatarOf } from '../../lift/core/avatars.js';

test('the avatar list matches what the database accepts', () => {
  const sql = readFileSync(new URL('../../supabase/sql/39_avatars.sql', import.meta.url), 'utf8');
  const allowed = sql.match(/array\[([^\]]+)\]/)[1].split(',').map(s => s.trim().replace(/'/g, ''));
  assert.deepEqual(AVATARS.map(a => a[0]), allowed);
  assert.equal(new Set(allowed).size, allowed.length);
  assert.equal(avatarOf('bear'), '🐻');
  assert.equal(avatarOf('nope'), null);
});
