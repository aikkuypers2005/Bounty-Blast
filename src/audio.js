// Sound: procedural SFX (identical renderer in JS & Processing Audio.pde) + Western music loop.
// Music: "Corncob" Kevin MacLeod (incompetech.com), CC BY 4.0. See assets/audio/CREDITS.txt.
(function () {
  const root = typeof window !== 'undefined' ? window : global;
  const BB = root.BB = root.BB || {};
  const A = BB.audio = { on: true };
  const MUSIC_URL = 'assets/audio/corncob.mp3';
  const SFX_VOLUME = 0.6, MUSIC_VOLUME = 0.28;

  let table = null;
  let ac = null, master = null, sfxGain = null, musicGain = null, musicAsked = false;
  const bufs = {}, lastPlay = {};
  let lastEv = 0, fresh = true;

  try { A.on = root.localStorage.getItem('bountyblast.sound') !== 'off'; } catch (e) {}

  A.load = function (data) { table = data; };

  // Deterministic procedural SFX synthesizer (matches Audio.pde sample-for-sample)
  A.render = function (parts, rate) {
    let total = 0;
    for (const p of parts) total = Math.max(total, Math.round((p.t + p.d) * rate));
    const out = new Float32Array(total + 1);
    parts.forEach((p, pi) => {
      const n = Math.max(1, Math.round(p.d * rate)), at = Math.round(p.t * rate);
      if (p.w === 'noise') {
        const lp0 = Array.isArray(p.lp) ? p.lp[0] : p.lp, lp1 = Array.isArray(p.lp) ? p.lp[1] : p.lp;
        let seed = 12345 + pi * 977, y = 0;
        for (let i = 0; i < n; i++) {
          const tt = i / n;
          seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
          const white = seed / 0x40000000 - 1;
          const cut = lp0 * Math.pow(lp1 / lp0, tt);
          y += (1 - Math.exp(-2 * Math.PI * cut / rate)) * (white - y);
          out[at + i] += y * p.v * (1 - tt) * Math.min(1, i / 44);
        }
      } else {
        let phase = 0;
        for (let i = 0; i < n; i++) {
          const tt = i / n;
          phase += p.f[0] * Math.pow(p.f[1] / p.f[0], tt) / rate;
          const ph = phase - Math.floor(phase);
          const w = p.w === 'sq' ? (ph < 0.5 ? 1 : -1) : p.w === 'saw' ? 2 * ph - 1 : p.w === 'tri' ? 1 - 4 * Math.abs(ph - 0.5) : Math.sin(2 * Math.PI * ph);
          out[at + i] += w * p.v * (1 - tt) * (1 - tt) * Math.min(1, i / 44);
        }
      }
    });
    for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, out[i]));
    return out;
  };

  A.unlock = function () {
    if (typeof window === 'undefined') return;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain(); master.gain.value = A.on ? 1 : 0; master.connect(ac.destination);
      sfxGain = ac.createGain(); sfxGain.gain.value = SFX_VOLUME; sfxGain.connect(master);
      musicGain = ac.createGain(); musicGain.gain.value = MUSIC_VOLUME; musicGain.connect(master);
    }
    if (ac.state === 'suspended' && !document.hidden) { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); }
    startMusic();
  };

  function startMusic() {
    if (musicAsked || !ac) return;
    musicAsked = true;
    fetch(MUSIC_URL).then(r => { if (!r.ok) throw new Error('music ' + r.status); return r.arrayBuffer(); })
      .then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
      .then(buf => {
        const d = buf.getChannelData(0);
        let a = 0, bEnd = d.length - 1;
        while (a < d.length && Math.abs(d[a]) < 0.004) a++;
        while (bEnd > a && Math.abs(d[bEnd]) < 0.004) bEnd--;
        const start = a < d.length ? a / buf.sampleRate : 0;
        const end = bEnd > a ? Math.min(buf.duration, (bEnd + 1) / buf.sampleRate) : buf.duration;
        const src = ac.createBufferSource();
        src.buffer = buf; src.loop = true; src.loopStart = start; src.loopEnd = end;
        src.connect(musicGain);
        src.start(0, start);
        A.music = { start, end, length: buf.duration };
      })
      .catch(() => { musicAsked = false; });
  }

  A.state = () => (ac ? ac.state : 'none');

  A.setOn = function (on) {
    A.on = !!on;
    try { root.localStorage.setItem('bountyblast.sound', A.on ? 'on' : 'off'); } catch (e) {}
    if (master) master.gain.value = A.on ? 1 : 0;
  };

  A.play = function (name, vol) {
    if (!ac || !table || ac.state !== 'running' || !A.on) return;
    const now = ac.currentTime;
    if (lastPlay[name] !== undefined && now - lastPlay[name] < 0.04) return;
    lastPlay[name] = now;
    let b = bufs[name];
    if (!b) {
      if (!table.sounds[name]) return;
      const data = A.render(table.sounds[name], table.rate);
      b = ac.createBuffer(1, data.length, table.rate);
      b.getChannelData(0).set(data);
      bufs[name] = b;
    }
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = b;
    g.gain.value = Math.max(0, Math.min(1, vol === undefined ? 1 : vol));
    s.connect(g); g.connect(sfxGain);
    s.start();
    A.played = (A.played || 0) + 1;
    A.lastSound = name;
  };

  A.reset = function () { lastEv = 0; fresh = true; };
  A.events = function (S) {
    if (!S || !S.evs || !table) return;
    if (fresh) { fresh = false; lastEv = S.tick > 30 ? S.evN : 0; }
    if (S.evN < lastEv) lastEv = 0;
    for (let i = 0; i < S.evs.length; i++) {
      const e = S.evs[i];
      if (e.n <= lastEv) continue;
      lastEv = e.n;
      const m = table.events[e.s];
      if (m) A.play(m.snd, 1);
    }
  };

  if (typeof window !== 'undefined') {
    ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(n => window.addEventListener(n, A.unlock, { passive: true }));
    document.addEventListener('visibilitychange', () => {
      if (!ac) return;
      const p = document.hidden ? ac.suspend() : ac.resume();
      if (p && p.catch) p.catch(() => {});
    });
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = BB;
})();
