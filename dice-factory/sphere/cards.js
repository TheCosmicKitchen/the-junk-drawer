// The Diceon Sphere: the cards. Machine cards install onto a line slot (the card leaves your
// deck while the machine stands); one-shot cards do something once and go to the discard pile.
// cost is energy (3 a shift). kind is the sim's machine kind. target: 'line' asks you to pick a line.

export const CARDS = {
  // ---------------------------------------------------------------- weapons
  rail:      {type: 'machine', kind: 'cannon', name: 'Rail Cannon', cost: 1, text: 'Fires each die at the enemy: pips damage. Quick.'},
  driver:    {type: 'machine', kind: 'pult', name: 'Mass Driver', cost: 2, text: 'Lobs a die: pips ×2. Slow to reload.'},
  flak:      {type: 'machine', kind: 'gatling', name: 'Flak Array', cost: 2, text: 'Holds 8 dice and sprays them. Good on drones.'},
  ricochet:  {type: 'machine', kind: 'rico', name: 'Ricochet Coil', cost: 2, text: 'Hits three times: full, half, a quarter.'},
  missiles:  {type: 'machine', kind: 'rocket', name: 'Missile Rack', cost: 3, text: 'Packs up to 10 dice; launches them all ×1.25 at the end of the shift.'},
  combo:     {type: 'machine', kind: 'combo', name: 'Combo Battery', cost: 2, text: 'Loads 3. Pair ×1.5, straight ×2.5, three of a kind ×4.'},
  limpet:    {type: 'machine', kind: 'sticky', name: 'Limpet Mine', cost: 2, text: 'Sticks to the mothership; blows up after its turn for pips ×4.'},
  tesla:     {type: 'machine', kind: 'tesla', name: 'Tesla Arc', cost: 2, text: 'Arcs to every drone for the pips. No drones: half to the mothership.'},
  lance:     {type: 'machine', kind: 'lance', name: 'Plasma Lance', cost: 3, text: 'Pierces drones and 3 armor: pips ×1.5 to the mothership.'},
  meteor:    {type: 'machine', kind: 'meteor', name: 'Meteor Hammer', cost: 3, text: 'Pips² ÷ 8, splashing drones. Under 8 pips it fizzles.'},
  pipgat:    {type: 'machine', kind: 'pipgat', name: 'Pip Gatling', cost: 2, text: 'Grinds dice into pips and sprays them: 2 to drones, 1 to the ship.'},
  sandblast: {type: 'machine', kind: 'sandblast', name: 'Hull Stripper', cost: 1, text: 'A 1 or 2 strips 1 armor off the ship. Bigger dice just hit.'},
  catalyst:  {type: 'machine', kind: 'catalyst', name: 'Catalyst Cannon', cost: 2, text: 'Hits for the pips and multiplies the venom on the ship ×1.5.'},
  rampart:   {type: 'machine', kind: 'rampart', name: 'Rampart Gun', cost: 2, text: 'Spends up to 10 block: hits for 3× that + the die. Ignores armor.'},
  // ---------------------------------------------------------------- dice work
  forge:     {type: 'machine', kind: 'forge', name: 'Plasma Forge', cost: 1, text: '+2 pips (+1 per level). Hot dice set the ship burning.'},
  press:     {type: 'machine', kind: 'doubler', name: 'Doubling Press', cost: 1, text: 'Doubles a 1, 2 or 3.'},
  tumbler:   {type: 'machine', kind: 'drum', name: 'Tumbler', cost: 0, text: 'Rerolls the die.'},
  flipgate:  {type: 'machine', kind: 'flipper', name: 'Flip Gate', cost: 1, text: 'Turns the die over: a 1 becomes a 6.'},
  cryo:      {type: 'machine', kind: 'frost', name: 'Cryo Coil', cost: 1, text: '−1 pip, icy: icy dice hit double in a meltdown.'},
  lathe:     {type: 'machine', kind: 'spiker', name: 'Spike Lathe', cost: 2, text: 'Spiky dice hit 25% harder and ignore 3 armor.'},
  inflator:  {type: 'machine', kind: 'inflate', name: 'Inflator', cost: 1, text: '+1 pip (+1 per level), up to 12.'},
  fusion:    {type: 'machine', kind: 'compressor', name: 'Fusion Press', cost: 2, text: 'Squeezes 3 dice into one: their total +2. 15+ is a Mega die.'},
  grinder:   {type: 'machine', kind: 'grinder', name: 'Pip Grinder', cost: 1, text: 'Grinds a die into pips for the tank; lets a 1 go on.'},
  pipforge:  {type: 'machine', kind: 'pipforge', name: 'Pip Forge', cost: 2, text: 'Pours up to 4 pips from the tank into the die.'},
  venom:     {type: 'machine', kind: 'venomvat', name: 'Venom Vat', cost: 2, text: 'Coats the die: hits stack venom that ticks every turn.'},
  siphon:    {type: 'machine', kind: 'siphon', name: 'Void Siphon', cost: 1, text: 'Each die that passes gives 1 flux.'},
  mint:      {type: 'machine', kind: 'mint', name: 'Flux Mint', cost: 1, text: 'Turns the die into flux: a quarter of its pips.'},
  // ---------------------------------------------------------------- routing
  sorter:    {type: 'machine', kind: 'sorter', name: 'Sorting Gate', cost: 1, text: '4–6 carry on; 1–3 change line. Tap to swap.'},
  switch:    {type: 'machine', kind: 'switch', name: 'Track Switch', cost: 0, text: 'Every die changes line, or none do. Tap to flip.'},
  parity:    {type: 'machine', kind: 'oddeven', name: 'Parity Gate', cost: 1, text: 'Odd dice carry on; even dice change line.'},
  pingpong:  {type: 'machine', kind: 'alt', name: 'Ping-Pong', cost: 0, text: 'Alternates: carry on, change line, carry on…'},
  prism:     {type: 'machine', kind: 'prism', name: 'Prism Splitter', cost: 1, text: 'Splits a die: half its pips carry on, the rest change line.'},
  trisplit:  {type: 'machine', kind: 'trisplit', name: 'Tri-Splitter', cost: 2, text: 'A die becomes three, a third of its pips each: one per line.'},
  echo:      {type: 'machine', kind: 'echo', name: 'Echo Chamber', cost: 2, text: 'A 5 or 6 is copied into the next line.'},
  crusher:   {type: 'machine', kind: 'crusher', name: 'Crusher', cost: 1, text: 'Smashes a die into that many 1s. A swarm.'},
  overflow:  {type: 'machine', kind: 'overflow', name: 'Overflow Valve', cost: 0, text: 'Carries on, unless the line ahead is jammed.'},
  // ---------------------------------------------------------------- defense
  aegis:     {type: 'machine', kind: 'bulwark', name: 'Aegis Wall', cost: 1, text: 'Block = the pips. Block soaks hits on your hull.'},
  thorns:    {type: 'machine', kind: 'thorns', name: 'Thorn Grid', cost: 1, text: 'Thorns = the pips. When the ship hits you, thorns hit back.'},
  parry:     {type: 'machine', kind: 'parry', name: 'Parry Field', cost: 2, text: 'Each die is a charge; at 3 it blocks the next slam and stuns.'},
  drones:    {type: 'machine', kind: 'patch', name: 'Repair Drones', cost: 1, text: 'Repairs the hull for half the pips.'},

  // ---------------------------------------------------------------- one-shots
  voidtap:   {type: 'action', name: 'Void Tap', cost: 1, target: 'line', icon: 'dice_out', text: 'Pull 4 extra dice from the void into a line this shift.'},
  overclock: {type: 'action', name: 'Overclock', cost: 1, target: 'line', icon: 'hourglass_bottom', text: 'A line’s machines work twice as fast this shift.'},
  loaded:    {type: 'action', name: 'Loaded Roll', cost: 1, icon: 'exploding_6', text: 'The 3 lowest dice in this shift’s roll become 6s.'},
  reforge:   {type: 'action', name: 'Reforge', cost: 2, icon: 'fire', text: 'Every die in this shift’s roll gets +2 and comes out hot.'},
  surge:     {type: 'action', name: 'Dice Surge', cost: 2, icon: 'dice_3D', text: 'Copy every die in this shift’s roll.'},
  shield:    {type: 'action', name: 'Emergency Shield', cost: 1, icon: 'shield', text: '+12 block.'},
  patch:     {type: 'action', name: 'Hull Patch', cost: 1, icon: 'hand_hexagon', text: 'Repair 8 hull.'},
  grant:     {type: 'action', name: 'Flux Grant', cost: 0, icon: 'dollar', text: '+6 flux.'},
  purge:     {type: 'action', name: 'Drone Purge', cost: 2, icon: 'skull', text: 'Destroy every drone.'},
  strike:    {type: 'action', name: 'Orbital Strike', cost: 2, icon: 'exploding', text: '20 damage to the mothership.'},
  supply:    {type: 'action', name: 'Supply Drop', cost: 0, icon: 'cards_take', text: 'Draw 2 cards.'},
  stasis:    {type: 'action', name: 'Stasis Field', cost: 1, icon: 'hourglass', text: 'The mothership’s next action waits a turn.'},
  refit:     {type: 'action', name: 'Field Refit', cost: 1, target: 'line', icon: 'arrow_rotate', text: 'Every machine on a line gains a level.'},
  burnout:   {type: 'action', name: 'Burnout', cost: 0, icon: 'campfire', text: '+2 energy now. Lose 4 hull.'},
};
for (const [id, c] of Object.entries(CARDS)) c.id = id;

export const STARTER_DECK = ['rail', 'rail', 'forge', 'sorter', 'aegis', 'mint', 'tumbler', 'voidtap', 'overclock', 'shield', 'supply', 'loaded'];
// already standing on the deck when a run starts: [line, slot, card id]
export const STARTER_BOARD = [[0, 5, 'rail'], [2, 3, 'aegis']];

// rewards: commoner cards show up more
const RARE = new Set(['lance', 'meteor', 'missiles', 'trisplit', 'fusion', 'surge', 'strike', 'purge', 'parry', 'echo', 'reforge']);
export function draftChoices(rand, n = 3) {
  const pool = Object.keys(CARDS).flatMap(id => RARE.has(id) ? [id] : [id, id, id]);
  const out = [];
  while (out.length < n) { const id = pool[Math.floor(rand() * pool.length)]; if (!out.includes(id)) out.push(id); }
  return out;
}
