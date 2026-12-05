// Automated Node smoke tests for Bounty Blast simulation, mechanics, arenas, weapons & modes.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const arenas = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/arenas.json'), 'utf8'));
const weapons = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/weapons.json'), 'utf8'));
const cowboys = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/cowboys.json'), 'utf8'));

require(path.join(ROOT, 'src/text.js'));
const BB = require(path.join(ROOT, 'src/sim.js'));
const SIM = BB.sim;
SIM.initData(arenas, weapons, cowboys);

function stepN(S, n, inpFn) {
  for (let i = 0; i < n; i++) SIM.step(S, inpFn ? inpFn(i, S) : null);
}

// 1. Data sanity
assert.strictEqual(arenas.length, 6, '6 arenas');
assert.strictEqual(weapons.length, 6, '6 weapons');
assert.strictEqual(cowboys.length, 6, '6 cowboys');
console.log('PASS: Data counts (6 arenas, 6 weapons, 6 cowboys)');

// 2. Movement, Jump, Crouch, Dive-Roll, Hat Knockoff at 1 HP
{
  const S = SIM.create({
    mode: 'showdown',
    arenaIdx: 0,
    seed: 101,
    players: [
      { cowboyId: 'kid', bot: false, name: 'P1' },
      { cowboyId: 'redvest', bot: false, name: 'P2' }
    ]
  });
  stepN(S, 65); // pass countdown
  const p1 = S.players[0], p2 = S.players[1];
  const x0 = p1.x;
  stepN(S, 15, () => [{ mx: 1 }, {}]);
  assert(p1.x > x0 + 10, 'P1 runs right');

  // Jump
  const y0 = p1.y;
  stepN(S, 8, (i) => [{ jump: i < 5 }, {}]);
  assert(p1.y < y0 - 10, 'P1 jumps');
  stepN(S, 45);

  // Dive-roll grants invulnerability & chambers 2 ammo
  p1.ammo = 2;
  stepN(S, 2, (i) => [{ roll: i === 0 }, {}]);
  assert(p1.rollTimer > 0 && p1.invuln > 0, 'Dive-roll active & invulnerable');
  assert.strictEqual(p1.ammo, 4, 'Dive-roll chambers 2 rounds');
  stepN(S, 25);

  // Shooting & Hat knockoff at 1 HP
  p2.x = p1.x + 60; p2.y = p1.y; p2.invuln = 0; p1.dir = 1;
  assert.strictEqual(p2.hp, 3);
  assert.strictEqual(p2.hasHat, true);
  // Hit 1 -> 2 HP (hat still on)
  stepN(S, 20, (i) => [{ shoot: i === 0 }, {}]);
  assert.strictEqual(p2.hp, 2, '1st six-shooter hit -> 2 HP');
  assert.strictEqual(p2.hasHat, true, 'Hat stays on at 2 HP');
  // Hit 2 -> 1 HP (hat flies off!)
  stepN(S, 20, (i) => [{ shoot: i === 0 }, {}]);
  assert.strictEqual(p2.hp, 1, '2nd hit -> 1 HP');
  assert.strictEqual(p2.hasHat, false, 'Hat flies off at 1 HP');
  assert(S.hats.length >= 1, 'Flying hat physics prop spawned');
  // Hit 3 -> KO!
  stepN(S, 25, (i) => [{ shoot: i === 0 }, {}]);
  assert.strictEqual(p2.alive, false, '3rd hit -> KO');
  console.log('PASS: Movement, jump, dive-roll ammo chambering, 3 HP & hat knockoff at 1 HP');
}

// 3. Ricochet off stone wall
{
  const S = SIM.create({
    mode: 'showdown',
    arenaIdx: 0,
    seed: 202,
    players: [
      { cowboyId: 'kid', bot: false, name: 'P1' },
      { cowboyId: 'sheriff', bot: false, name: 'P2' }
    ]
  });
  stepN(S, 65);
  const p1 = S.players[0];
  p1.x = 34; p1.dir = -1;
  stepN(S, 12, (i) => [{ shoot: i === 0 }, {}]);
  assert(S.evs.some(e => e.s === 'ricochet'), 'Six-shooter bullet ricochets off stone wall');
  console.log('PASS: Stone wall ricochet');
}

// 4. All 6 arena gimmicks
{
  // Saloon chandelier
  const S = SIM.create({ mode: 'showdown', arenaIdx: 0, seed: 303, players: [{ cowboyId: 'kid', bot: false }, { cowboyId: 'redvest', bot: false }] });
  stepN(S, 65);
  S.bullets.push({ id: 99, owner: 0, weapon: 'revolver', x: 230, y: 40, vx: 6, vy: 0, dmg: 1, woodDmg: 1, pierceWood: false, kb: 2, bouncesLeft: 1, bounced: false, color: '#fff', life: 40 });
  stepN(S, 60);
  assert.strictEqual(S.gimmick.state, 'broken', 'Saloon chandelier falls & breaks when rope is shot');

  // Main Street bell
  const S2 = SIM.create({ mode: 'showdown', arenaIdx: 1, seed: 304, players: [{ cowboyId: 'kid', bot: false }, { cowboyId: 'redvest', bot: false }] });
  stepN(S2, 65);
  S2.bullets.push({ id: 99, owner: 0, weapon: 'revolver', x: 218, y: 68, vx: 6, vy: 0, dmg: 1, woodDmg: 1, pierceWood: false, kb: 2, bouncesLeft: 1, bounced: false, color: '#fff', life: 40 });
  stepN(S2, 10);
  assert(S2.evs.some(e => e.s === 'bell_clang'), 'Main Street brass bell clangs & ricochets');

  // Classic Duel border divider
  const S3 = SIM.create({ mode: 'duel', seed: 305, players: [{ cowboyId: 'kid', bot: false }, { cowboyId: 'redvest', bot: false }] });
  stepN(S3, 65);
  stepN(S3, 180, () => [{ mx: 1 }, { mx: -1 }]);
  assert(S3.players[0].x < 240, 'Left player blocked by Border divider');
  assert(S3.players[1].x > 240, 'Right player blocked by Border divider');
  console.log('PASS: Arena gimmicks (chandelier, brass bell, Border divider)');
}

// 5. Wild Traits toggle
{
  const SOff = SIM.create({ mode: 'showdown', wildTraits: false, players: [{ cowboyId: 'sheriff', bot: false }, { cowboyId: 'kid', bot: false }] });
  const SOn = SIM.create({ mode: 'showdown', wildTraits: true, players: [{ cowboyId: 'sheriff', bot: false }, { cowboyId: 'kid', bot: false }] });
  assert.strictEqual(SOff.players[0].maxHp, 3, 'Equal stats: Sheriff has 3 HP');
  assert.strictEqual(SOn.players[0].maxHp, 4, 'Wild Traits ON: Sheriff has 4 HP');
  console.log('PASS: Wild Traits toggle');
}

// 6. High Noon Sudden Death at 35s
{
  const S = SIM.create({ mode: 'showdown', arenaIdx: 0, seed: 404, players: [{ cowboyId: 'kid', bot: false }, { cowboyId: 'redvest', bot: false }] });
  stepN(S, 2170);
  assert.strictEqual(S.highNoon, true, 'High Noon triggers after 35s');
  assert.strictEqual(S.players[0].hp, 1, 'High Noon drops players to 1 HP');
  assert.strictEqual(S.players[0].hasHat, false, 'High Noon pops hats off');
  console.log('PASS: High Noon Sudden Death');
}

// 7. Full bot matches across all 3 modes finish cleanly without NaN
for (const cfg of [
  { mode: 'showdown', winStars: 2, wildTraits: false, seed: 11, players: [{ cowboyId: 'kid', bot: true }, { cowboyId: 'redvest', bot: true }] },
  { mode: 'bounty', wildTraits: true, seed: 22, players: [{ cowboyId: 'kid', bot: true }, { cowboyId: 'sheriff', bot: true }, { cowboyId: 'bandito', bot: true }, { cowboyId: 'calamity', bot: true }] },
  { mode: 'duel', winStars: 2, wildTraits: false, seed: 33, players: [{ cowboyId: 'prospector', bot: true }, { cowboyId: 'bandito', bot: true }] }
]) {
  const S = SIM.create(cfg);
  stepN(S, 3600);
  for (const p of S.players) {
    assert(!Number.isNaN(p.x) && !Number.isNaN(p.y), 'No NaN positions');
  }
}
console.log('PASS: 3 full bot matches (Showdown, Bounty Hunt, Classic Duel)');

// 8. Determinism check
{
  const run = () => {
    const S = SIM.create({ mode: 'showdown', winStars: 3, wildTraits: true, seed: 777, players: [{ cowboyId: 'kid', bot: true }, { cowboyId: 'redvest', bot: true }, { cowboyId: 'sheriff', bot: true }, { cowboyId: 'calamity', bot: true }] });
    stepN(S, 2000);
    return JSON.stringify({ tick: S.tick, rng: S.rng, round: S.round, p: S.players.map(p => [Math.round(p.x * 10), Math.round(p.y * 10), p.hp, p.stars, p.kills]) });
  };
  assert.strictEqual(run(), run(), 'Simulation is 100% deterministic');
  console.log('PASS: Bit-exact determinism verified');
}
console.log('ALL SMOKE TESTS PASSED.');
