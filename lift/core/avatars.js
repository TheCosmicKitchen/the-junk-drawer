// Avatars: a fixed set to pick from (Settings → Account), shown to the crew next to your name.
// No uploads, so nothing rude can get in. The database only takes these keys (supabase/sql/39_avatars.sql
// lists the same ones): add a key in both places. No avatar = your initials, as before.
export const AVATARS = [
  ['gorilla', '🦍'], ['bear', '🐻'], ['lion', '🦁'], ['tiger', '🐯'], ['wolf', '🐺'], ['fox', '🦊'],
  ['bison', '🦬'], ['ox', '🐂'], ['goat', '🐐'], ['rhino', '🦏'], ['elephant', '🐘'], ['shark', '🦈'],
  ['octopus', '🐙'], ['eagle', '🦅'], ['owl', '🦉'], ['frog', '🐸'], ['turtle', '🐢'], ['otter', '🦦'],
  ['panda', '🐼'], ['koala', '🐨'], ['sloth', '🦥'], ['trex', '🦖'], ['dragon', '🐉'], ['unicorn', '🦄'],
  ['muscle', '💪'], ['lifter', '🏋️'], ['fire', '🔥'], ['bolt', '⚡'], ['star', '⭐'], ['moon', '🌙'],
  ['rocket', '🚀'], ['crown', '👑'], ['cactus', '🌵'], ['broccoli', '🥦'], ['donut', '🍩'], ['coffee', '☕'],
];
const BY = new Map(AVATARS);
export const avatarOf = key => BY.get(key) || null;
export const isAvatar = key => BY.has(key);
