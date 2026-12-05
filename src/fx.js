// Visual juice & particle effects driven by simulation events (identical on host & online guests).
(function () {
  const BB = window.BB = window.BB || {};
  const FX = BB.fx = {
    particles: [],
    rings: [],
    popups: [],
    shake: 0,
    flash: 0
  };

  let lastEv = 0;
  let rng = 98765;
  function r() {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    return rng / 4294967296;
  }

  FX.reset = function () {
    FX.particles = [];
    FX.rings = [];
    FX.popups = [];
    FX.shake = 0;
    FX.flash = 0;
    lastEv = 0;
  };

  function spawnParts(x, y, count, col, spd, grav, life, size) {
    for (let i = 0; i < count; i++) {
      const ang = r() * Math.PI * 2;
      const sp = spd * (0.4 + r() * 0.8);
      FX.particles.push({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - (grav > 0 ? 1.2 : 0),
        g: grav,
        life: Math.round(life * (0.6 + r() * 0.6)),
        maxLife: life,
        col: Array.isArray(col) ? col[(r() * col.length) | 0] : col,
        sz: size || 2
      });
    }
  }

  function spawnShell(x, y, dir) {
    FX.particles.push({
      x, y,
      vx: -dir * (0.8 + r() * 1.1),
      vy: -2.2 - r() * 1.2,
      g: 0.22,
      life: 28,
      maxLife: 28,
      col: '#ffe860',
      sz: 2
    });
  }

  FX.consume = function (S) {
    if (!S || !S.evs) return;
    if (S.evN < lastEv) lastEv = 0;
    for (let i = 0; i < S.evs.length; i++) {
      const e = S.evs[i];
      if (e.n <= lastEv) continue;
      lastEv = e.n;
      const x = e.x, y = e.y;

      if (e.s.startsWith('shoot_')) {
        const p = S.players[e.d];
        const dir = p ? p.dir : 1;
        const gold = e.s === 'shoot_gold';
        spawnParts(x, y, gold ? 10 : 5, gold ? ['#fff064', '#ffffff'] : ['#fff088', '#ff9838', '#d8d4cc'], 2.2, 0.03, 14, 2);
        spawnShell(x - dir * 5, y - 1, dir);
        if (e.s === 'shoot_shotgun' || gold) FX.shake = Math.max(FX.shake, 4);
        else FX.shake = Math.max(FX.shake, 1.5);
      } else if (e.s === 'ricochet' || e.s === 'bell_clang') {
        spawnParts(x, y, 8, ['#ffffff', '#ffe860', '#ff9838'], 2.8, 0.08, 16, 2);
        if (e.s === 'bell_clang') {
          FX.rings.push({ x, y, r: 4, maxR: 28, col: '#ffe860', life: 14 });
          FX.shake = Math.max(FX.shake, 3);
        }
      } else if (e.s === 'explosion') {
        const rad = e.d || 44;
        FX.rings.push({ x, y, r: 6, maxR: rad, col: '#ff9838', life: 16 });
        FX.rings.push({ x, y, r: 2, maxR: rad * 0.7, col: '#fff5b8', life: 11 });
        spawnParts(x, y, 22, ['#fff064', '#ff7828', '#d93829', '#4a3d38'], 4.2, 0.14, 28, 3);
        FX.shake = Math.max(FX.shake, 7);
        FX.flash = 4;
      } else if (e.s === 'crate_break' || e.s === 'chandelier') {
        spawnParts(x, y, 12, ['#b87a42', '#8c5628', '#ffe860'], 3.0, 0.18, 24, 2);
        FX.shake = Math.max(FX.shake, 3);
      } else if (e.s === 'hit') {
        spawnParts(x, y, 8, ['#ff4838', '#ffe860', '#ffffff'], 2.6, 0.12, 16, 2);
        FX.shake = Math.max(FX.shake, 3);
      } else if (e.s === 'ko') {
        spawnParts(x, y, 18, ['#ff4838', '#ffe860', '#ffffff', '#ff9838'], 3.8, 0.14, 26, 3);
        FX.rings.push({ x, y, r: 4, maxR: 26, col: '#ffffff', life: 12 });
        FX.shake = Math.max(FX.shake, 6);
        FX.popups.push({ x, y: y - 10, text: 'KO!', col: '#ff5244', life: 36 });
      } else if (e.s === 'hat_pop') {
        FX.popups.push({ x, y: y - 8, text: 'HAT OFF!', col: '#ffe860', life: 32 });
      } else if (e.s === 'bounty_pick') {
        spawnParts(x, y, 10, ['#fff064', '#ffffff'], 2.4, 0.08, 18, 2);
        FX.popups.push({ x, y: y - 8, text: '+' + (e.d || 100) + 'G', col: '#fff064', life: 42 });
      } else if (e.s === 'pickup') {
        spawnParts(x, y, 8, ['#fff064', '#a8ecff'], 2.2, 0.05, 16, 2);
      } else if (e.s === 'jump' || e.s === 'roll') {
        spawnParts(x, y, 5, ['#d4b48c', '#a6825c'], 1.4, 0.05, 14, 2);
      } else if (e.s === 'high_noon') {
        FX.shake = Math.max(FX.shake, 8);
        FX.flash = 8;
        FX.popups.push({ x: 240, y: 76, text: 'HIGH NOON!', col: '#ff5244', life: 90 });
      }
    }
  };

  FX.update = function () {
    if (FX.shake > 0) FX.shake = Math.max(0, FX.shake - 0.45);
    if (FX.flash > 0) FX.flash--;

    for (let i = FX.particles.length - 1; i >= 0; i--) {
      const p = FX.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.g;
      if (--p.life <= 0) FX.particles.splice(i, 1);
    }
    for (let i = FX.rings.length - 1; i >= 0; i--) {
      const rg = FX.rings[i];
      rg.r += (rg.maxR - rg.r) * 0.28;
      if (--rg.life <= 0) FX.rings.splice(i, 1);
    }
    for (let i = FX.popups.length - 1; i >= 0; i--) {
      const pp = FX.popups[i];
      pp.y -= 0.45;
      if (--pp.life <= 0) FX.popups.splice(i, 1);
    }
  };

  FX.draw = function (ctx, drawText) {
    for (const rg of FX.rings) {
      ctx.strokeStyle = rg.col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Math.round(rg.x), Math.round(rg.y), Math.round(rg.r), 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const p of FX.particles) {
      ctx.fillStyle = p.col;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
    }
    for (const pp of FX.popups) {
      if (drawText) drawText(pp.text, pp.x, pp.y, pp.col, 'vt', 1, 1, true);
    }
    if (FX.flash > 0) {
      ctx.fillStyle = 'rgba(255, 240, 180, ' + (FX.flash * 0.05) + ')';
      ctx.fillRect(0, 0, 480, 270);
    }
  };
})();
