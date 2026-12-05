// Deterministic simulation fingerprints shared by JS (this file) and Processing (Test.pde).
// Both versions must print identical lines for all 4 scripted games!
'use strict';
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

const CASES = [
  {
    name: 'showdown_2p',
    steps: 4000,
    opts: {
      mode: 'showdown', winStars: 5, wildTraits: false, arenaIdx: 0, seed: 1001,
      players: [
        { cowboyId: 'kid', bot: true, name: 'P1' },
        { cowboyId: 'redvest', bot: true, name: 'P2' }
      ]
    }
  },
  {
    name: 'showdown_4p_traits',
    steps: 4500,
    opts: {
      mode: 'showdown', winStars: 5, wildTraits: true, arenaIdx: 2, seed: 2002,
      players: [
        { cowboyId: 'kid', bot: true, name: 'P1' },
        { cowboyId: 'sheriff', bot: true, name: 'P2' },
        { cowboyId: 'bandito', bot: true, name: 'P3' },
        { cowboyId: 'calamity', bot: true, name: 'P4' }
      ]
    }
  },
  {
    name: 'bounty_4p',
    steps: 5000,
    opts: {
      mode: 'bounty', winStars: 5, wildTraits: false, arenaIdx: 4, seed: 3003,
      players: [
        { cowboyId: 'prospector', bot: true, name: 'P1' },
        { cowboyId: 'redvest', bot: true, name: 'P2' },
        { cowboyId: 'sheriff', bot: true, name: 'P3' },
        { cowboyId: 'bandito', bot: true, name: 'P4' }
      ]
    }
  },
  {
    name: 'duel_2p',
    steps: 4000,
    opts: {
      mode: 'duel', winStars: 5, wildTraits: false, arenaIdx: 5, seed: 4004,
      players: [
        { cowboyId: 'kid', bot: true, name: 'P1' },
        { cowboyId: 'sheriff', bot: true, name: 'P2' }
      ]
    }
  }
];

function digest(S) {
  let h = 2166136261 >>> 0;
  const mix = v => {
    h ^= (v >>> 0);
    h = Math.imul(h, 16777619) >>> 0;
  };
  mix(S.tick);
  mix(S.round);
  mix(S.arenaIdx);
  mix(S.rng);
  mix(S.evN);
  mix(S.matchOver ? 1 : 0);
  mix(S.matchWinner + 10);
  for (const p of S.players) {
    mix(Math.round(p.x * 10) + 10000);
    mix(Math.round(p.y * 10) + 10000);
    mix(p.hp + 10);
    mix(p.stars);
    mix(p.gold);
    mix(p.kills);
    mix(p.deaths);
    mix(p.hasHat ? 1 : 0);
  }
  return ('00000000' + h.toString(16)).slice(-8);
}

for (const c of CASES) {
  const S = SIM.create(c.opts);
  for (let i = 0; i < c.steps; i++) {
    if (S.matchOver) break;
    SIM.step(S, null);
  }
  console.log(
    'FP ' + c.name +
    ' tick=' + S.tick +
    ' round=' + S.round +
    ' arena=' + S.arenaIdx +
    ' rng=' + S.rng +
    ' evN=' + S.evN +
    ' win=' + S.matchWinner +
    ' hash=' + digest(S)
  );
}
