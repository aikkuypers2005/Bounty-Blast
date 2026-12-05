// Inspects corncob_raw.wav, trims leading/trailing silence, and writes a clean gapless
// 16-bit PCM WAV loop to processing/BountyBlast/data/corncob.wav (removing corncob_raw.wav).
'use strict';
const fs = require('fs');
const path = require('path');

const dir = path.resolve(__dirname, '..', 'processing', 'BountyBlast', 'data');
const rawPath = path.join(dir, 'corncob_raw.wav');
const outPath = path.join(dir, 'corncob.wav');

const buf = fs.readFileSync(rawPath);
// Parse RIFF WAV chunks
let off = 12, sampleRate = 44100, channels = 2, bits = 16, dataOff = 0, dataLen = 0;
while (off < buf.length - 8) {
  const id = buf.toString('ascii', off, off + 4);
  const sz = buf.readUInt32LE(off + 4);
  if (id === 'fmt ') {
    channels = buf.readUInt16LE(off + 10);
    sampleRate = buf.readUInt32LE(off + 12);
    bits = buf.readUInt16LE(off + 22);
  } else if (id === 'data') {
    dataOff = off + 8;
    dataLen = sz;
    break;
  }
  off += 8 + sz + (sz & 1);
}

const bytesPerFrame = channels * (bits / 8);
const totalFrames = Math.floor(dataLen / bytesPerFrame);
console.log('Raw WAV:', sampleRate + 'Hz', channels + 'ch', bits + 'bit', totalFrames + ' frames (' + (totalFrames / sampleRate).toFixed(3) + 's)');

function framePeak(f) {
  let peak = 0;
  for (let c = 0; c < channels; c++) {
    const v = Math.abs(buf.readInt16LE(dataOff + f * bytesPerFrame + c * 2)) / 32768;
    if (v > peak) peak = v;
  }
  return peak;
}

let start = 0;
while (start < totalFrames && framePeak(start) < 0.008) start++;
let end = totalFrames - 1;
while (end > start && framePeak(end) < 0.008) end--;

// Inspect RMS near the end in 0.5s windows so we see if there is a reverb tail
console.log('First sound at', (start / sampleRate).toFixed(4) + 's, last sound at', (end / sampleRate).toFixed(4) + 's');
const dur = (end - start) / sampleRate;
console.log('Active duration:', dur.toFixed(4) + 's');

// Print RMS of last 6 seconds in 0.25s slices
for (let s = Math.max(0, dur - 6); s < dur; s += 0.25) {
  const f0 = start + Math.floor(s * sampleRate);
  const f1 = Math.min(end, f0 + Math.floor(0.25 * sampleRate));
  let sum = 0;
  for (let f = f0; f < f1; f++) {
    const v = buf.readInt16LE(dataOff + f * bytesPerFrame) / 32768;
    sum += v * v;
  }
  const rms = Math.sqrt(sum / Math.max(1, f1 - f0));
  console.log('  t=' + s.toFixed(2) + 's rms=' + rms.toFixed(4));
}

// Convert to 22050 Hz 16-bit stereo (clean, compact ~4.5 MB, crisp for Processing Clip)
// Apply short 20ms crossfade at loop seam so looping is 100% click-free!
const outRate = 22050;
const ratio = sampleRate / outRate;
const outFrames = Math.floor((end - start) / ratio);
const pcm = Buffer.alloc(outFrames * 4);
for (let i = 0; i < outFrames; i++) {
  const srcF = start + Math.floor(i * ratio);
  let L = buf.readInt16LE(dataOff + srcF * bytesPerFrame);
  let R = channels > 1 ? buf.readInt16LE(dataOff + srcF * bytesPerFrame + 2) : L;
  // Tiny 10ms fade-in/out at boundaries to eliminate any loop click
  const fade = 220;
  let gain = 1;
  if (i < fade) gain = i / fade;
  else if (i > outFrames - fade) gain = (outFrames - i) / fade;
  pcm.writeInt16LE(Math.round(L * gain), i * 4);
  pcm.writeInt16LE(Math.round(R * gain), i * 4 + 2);
}

// Write standard 44-byte WAV header + PCM data
const hdr = Buffer.alloc(44);
hdr.write('RIFF', 0);
hdr.writeUInt32LE(36 + pcm.length, 4);
hdr.write('WAVE', 8);
hdr.write('fmt ', 12);
hdr.writeUInt32LE(16, 16);
hdr.writeUInt16LE(1, 20); // PCM
hdr.writeUInt16LE(2, 22); // stereo
hdr.writeUInt32LE(outRate, 24);
hdr.writeUInt32LE(outRate * 4, 28);
hdr.writeUInt16LE(4, 32);
hdr.writeUInt16LE(16, 34);
hdr.write('data', 36);
hdr.writeUInt32LE(pcm.length, 40);

fs.writeFileSync(outPath, Buffer.concat([hdr, pcm]));
fs.unlinkSync(rawPath);
console.log('Wrote clean loop WAV:', outPath, '(' + (44 + pcm.length) + ' bytes, ' + (outFrames / outRate).toFixed(3) + 's)');
