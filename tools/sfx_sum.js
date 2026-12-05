// Computes deterministic 16-bit PCM checksums of every SFX in data/sfx.json.
// Processing's Test.pde must print the exact same SFXSUM line!
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const sfx = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sfx.json'), 'utf8'));
const BB = require(path.join(ROOT, 'src/audio.js'));

let totalSamples = 0;
let h = 2166136261 >>> 0;
const names = Object.keys(sfx.sounds).sort();
for (const name of names) {
  const arr = BB.audio.render(sfx.sounds[name], sfx.rate);
  totalSamples += arr.length;
  for (let i = 0; i < arr.length; i++) {
    const s16 = Math.max(-32767, Math.min(32767, Math.round(arr[i] * 32767))) & 0xffff;
    h ^= s16;
    h = Math.imul(h, 16777619) >>> 0;
  }
}
console.log('SFXSUM count=' + names.length + ' samples=' + totalSamples + ' hash=' + ('00000000' + h.toString(16)).slice(-8));
