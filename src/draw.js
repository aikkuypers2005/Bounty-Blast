// Drawing for Bounty Blast: 480x270 native pixel canvas.
// Uses built-in 5x7 pixel font (FONT5 with g/p/q/y descenders) + Press Start 2P headlines.
(function () {
  const BB = window.BB = window.BB || {};
  const D = BB.draw = { touch: false };

  let ctx = null;
  const BG = {};

  function mkCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, w);
    c.height = Math.max(1, h);
    return c;
  }

  function R(x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  D.R = R;

  // ---------------------------------------------------------------- text (FONT5 + Press Start 2P)
  const FONTS = {
    ps: { css: "8px 'Press Start 2P'", h: 10, base: 9, big: "64px 'Press Start 2P'" },
    vt: { h: 16, top: 5, adv: 6 }
  };
  const FONT5 =
    '0000000000' + '00005F0000' + '0007000700' + '147F147F14' + '242A7F2A12' + '2313086462' + '3649552250' + '0005030000' +
    '001C224100' + '0041221C00' + '14083E0814' + '08083E0808' + '0050300000' + '0808080808' + '0060600000' + '2010080402' +
    '3E5149453E' + '00427F4000' + '4261514946' + '2141454B31' + '1814127F10' + '2745454539' + '3C4A494930' + '0171090503' +
    '3649494936' + '064949291E' + '0036360000' + '0056360000' + '0814224100' + '1414141414' + '0041221408' + '0201510906' +
    '324979413E' + '7E1111117E' + '7F49494936' + '3E41414122' + '7F4141221C' + '7F49494941' + '7F09090901' + '3E4149497A' +
    '7F0808087F' + '00417F4100' + '2040413F01' + '7F08142241' + '7F40404040' + '7F020C027F' + '7F0408107F' + '3E4141413E' +
    '7F09090906' + '3E4151215E' + '7F09192946' + '4649494931' + '01017F0101' + '3F4040403F' + '1F2040201F' + '3F4038403F' +
    '6314081463' + '0708700807' + '6151494543' + '007F414100' + '0204081020' + '0041417F00' + '0402010204' + '4040404040' +
    '0001020400' + '2054545478' + '7F48444438' + '3844444420' + '384444487F' + '3854545418' + '087E090102' + '0E5151513E' +
    '7F08040478' + '00447D4000' + '2040443D00' + '7F10284400' + '00417F4000' + '7C04180478' + '7C08040478' + '3844444438' +
    '7F1111110E' + '0E1111117F' + '7C08040408' + '4854545420' + '043F444020' + '3C4040207C' + '1C2040201C' + '3C4030403C' +
    '4428102844' + '0F5050503F' + '4464544C44' + '0008364100' + '00007F0000' + '0041360800' + '0804081008';
  D.FONT5 = FONT5;
  const mcv = mkCanvas(4, 4), mctx = mcv.getContext('2d');
  let tcache = new Map();

  function rgb(col) {
    const n = parseInt(col.slice(1), 16);
    return col.length === 4 ? [((n >> 8) & 15) * 17, ((n >> 4) & 15) * 17, (n & 15) * 17] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function measure(str, font) {
    if (font === 'vt') return String(str).length * FONTS.vt.adv;
    mctx.font = FONTS[font].css;
    return Math.ceil(mctx.measureText(str).width);
  }
  function textImg(str, font, col) {
    const key = font + col + str;
    let cv = tcache.get(key);
    if (cv) return cv;
    if (tcache.size > 900) tcache = new Map();
    const f = FONTS[font], w = measure(str, font) + 2;
    cv = mkCanvas(Math.max(1, w), f.h);
    const c = cv.getContext('2d'), k = rgb(col);
    const id = c.createImageData(cv.width, cv.height), d = id.data;
    if (font === 'vt') {
      for (let n = 0; n < str.length; n++) {
        let ch = str.charCodeAt(n);
        if (ch < 32 || ch > 126) ch = 63;
        for (let gx = 0; gx < 5; gx++) {
          const bits = parseInt(FONT5.substr((ch - 32) * 10 + gx * 2, 2), 16);
          const drop = (ch === 103 || ch === 112 || ch === 113 || ch === 121) ? 2 : 0;
          for (let gy = 0; gy < 7; gy++) {
            if (!((bits >> gy) & 1)) continue;
            const i = ((f.top + drop + gy) * cv.width + 1 + n * f.adv + gx) * 4;
            d[i] = k[0]; d[i + 1] = k[1]; d[i + 2] = k[2]; d[i + 3] = 255;
          }
        }
      }
      c.putImageData(id, 0, 0);
      tcache.set(key, cv);
      return cv;
    }
    const z = f.big ? 8 : 1, bc = mkCanvas(cv.width * z, cv.height * z), b = bc.getContext('2d');
    b.font = f.big || f.css;
    b.textBaseline = 'alphabetic';
    b.fillStyle = '#fff';
    b.fillText(str, z, f.base * z);
    const src = b.getImageData(0, 0, bc.width, bc.height).data, half = z >> 1;
    for (let y = 0; y < cv.height; y++) {
      for (let x = 0; x < cv.width; x++) {
        if (src[((y * z + half) * bc.width + x * z + half) * 4 + 3] >= 128) {
          const i = (y * cv.width + x) * 4;
          d[i] = k[0]; d[i + 1] = k[1]; d[i + 2] = k[2]; d[i + 3] = 255;
        }
      }
    }
    c.putImageData(id, 0, 0);
    tcache.set(key, cv);
    return cv;
  }
  D.clearText = function () { tcache = new Map(); };

  function T(str, x, y, col, font, align, scale, shadow) {
    if (!str) return 0;
    font = font || 'vt';
    scale = scale || 1;
    const img = textImg(String(str), font, col || '#ffffff');
    const w = img.width * scale;
    const dx = Math.round(align === 1 ? x - w / 2 : align === 2 ? x - w : x);
    if (shadow !== false) {
      const sh = textImg(String(str), font, '#0c0a16');
      ctx.drawImage(sh, dx + scale, Math.round(y) + scale, w, sh.height * scale);
    }
    ctx.drawImage(img, dx, Math.round(y), w, img.height * scale);
    return w;
  }
  D.T = T;

  D.init = function (drawingCtx) {
    ctx = drawingCtx;
    ctx.imageSmoothingEnabled = false;
  };

  D.loadBackdrops = function () {
    const names = ['saloon', 'mainstreet', 'train', 'canyon', 'mine', 'border'];
    return Promise.all(names.map(name => new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        const cv = mkCanvas(480, 270);
        const c = cv.getContext('2d');
        c.imageSmoothingEnabled = false;
        c.drawImage(img, 0, 0, 480, 270);
        BG[name] = cv;
        resolve();
      };
      img.onerror = () => resolve();
      img.src = 'assets/bg/' + name + '.png';
    })));
  };

  // ---------------------------------------------------------------- Arena Drawing
  function drawSolid(s, ar) {
    const fill = s.mat === 'stone' ? '#63534b' : s.mat === 'metal' ? '#525b66' : s.mat === 'wood' ? '#6b3e22' : ar.floorColor;
    const top = s.mat === 'stone' ? '#8f7d72' : s.mat === 'metal' ? '#8a96a3' : s.mat === 'wood' ? '#a66838' : ar.trimColor;
    const dark = '#1a1216';
    R(s.x, s.y, s.w, s.h, fill);
    R(s.x, s.y, s.w, 3, top);
    R(s.x, s.y, s.w, 1, dark);
    R(s.x, s.y + s.h - 1, s.w, 1, dark);
    R(s.x, s.y, 1, s.h, dark);
    R(s.x + s.w - 1, s.y, 1, s.h, dark);

    // Subtle tile detail
    if (s.mat === 'metal' && ar.id === 'train') {
      // Boxcar panels & rivets
      for (let rx = s.x + 8; rx < s.x + s.w - 6; rx += 20) {
        R(rx, s.y + 5, 1, s.h - 10, '#3a424d');
        R(rx + 2, s.y + 6, 2, 2, '#9ba8b5');
      }
      // Train wheels underneath
      R(s.x + 16, s.y + s.h - 4, 14, 10, '#22262b');
      R(s.x + s.w - 30, s.y + s.h - 4, 14, 10, '#22262b');
      R(s.x + 21, s.y + s.h - 1, 4, 4, '#9ba8b5');
      R(s.x + s.w - 25, s.y + s.h - 1, 4, 4, '#9ba8b5');
    } else if (s.mat === 'stone') {
      for (let bx = s.x + 12; bx < s.x + s.w - 4; bx += 22) {
        R(bx, s.y + 6, 1, Math.min(10, s.h - 8), '#473a34');
      }
    }
  }

  function drawPlank(pl) {
    R(pl.x, pl.y, pl.w, 6, '#7a4926');
    R(pl.x, pl.y, pl.w, 2, '#b87a42');
    R(pl.x, pl.y + 5, pl.w, 1, '#24140c');
    for (let x = pl.x + 16; x < pl.x + pl.w - 4; x += 24) {
      R(x, pl.y + 1, 1, 4, '#4a2b16');
    }
  }

  function drawGimmick(S) {
    const g = S.gimmick;
    if (!g) return;
    const SP = BB.sprites;

    if (g.type === 'chandelier' && g.state !== 'broken') {
      if (g.state === 'hanging') {
        R(g.x - 1, g.ropeTop, 2, g.y - g.ropeTop, '#d9b16e');
        R(g.x - 3, g.ropeTop, 6, 3, '#47362b');
      }
      SP.blitPart(ctx, 'prop_chandelier', g.x, g.y, false, 0);
    } else if (g.type === 'bell') {
      R(g.x - 2, 16, 4, g.y - 22, '#4a2b18');
      R(g.x - 18, 16, 36, 4, '#6b3e22');
      const ang = g.swing > 0 ? Math.sin(g.swing * 0.9) * 0.35 : 0;
      SP.blitPart(ctx, 'prop_bell', g.x, g.y, false, ang);
    } else if (g.type === 'steam') {
      for (const v of g.vents) {
        R(v.x - 8, v.y - 4, 16, 6, '#3a424d');
        if (g.warn) {
          R(v.x - 4, v.y - 14 - (S.tick % 6), 8, 8, 'rgba(255,255,255,0.45)');
        } else if (g.active) {
          for (let k = 0; k < 7; k++) {
            const sy = v.y - 12 - k * 18 - ((S.tick * 3 + k * 7) % 14);
            R(v.x - 10 + (k % 2) * 2, sy, 18, 14, 'rgba(245,250,255,0.72)');
          }
        }
      }
    } else if (g.type === 'canyon') {
      // Rope bridge
      for (const seg of g.bridge) {
        if (!seg.alive) continue;
        R(seg.x, seg.y, seg.w - 1, 5, '#8c5628');
        R(seg.x, seg.y, seg.w - 1, 2, '#c98e4b');
      }
      // Angled rock bumpers (visual triangle)
      for (const bm of g.bumpers) {
        ctx.fillStyle = '#c46a3b';
        ctx.beginPath();
        if (bm.nx > 0) {
          ctx.moveTo(bm.x, bm.y);
          ctx.lineTo(bm.x + bm.w, bm.y);
          ctx.lineTo(bm.x, bm.y + bm.h);
        } else {
          ctx.moveTo(bm.x, bm.y);
          ctx.lineTo(bm.x + bm.w, bm.y);
          ctx.lineTo(bm.x + bm.w, bm.y + bm.h);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffe860';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else if (g.type === 'minecart') {
      // Rail line
      R(g.minX - 10, g.y - 2, g.maxX - g.minX + 20, 2, '#8a96a3');
      SP.blitPart(ctx, 'prop_minecart', g.x, g.y - 6, g.dir < 0, 0);
    } else if (g.type === 'border') {
      // Homage to Job-SJ/Cowboyspel centre divider!
      const dx = g.dividerX;
      R(dx - 3, 24, 6, 220, '#8c5628');
      R(dx - 2, 24, 2, 220, '#c98e4b');
      R(dx - 3, 24, 6, 1, '#24140c');
      for (let y = 40; y < 240; y += 28) R(dx - 5, y, 10, 3, '#5c3618');
      // Rolling tumbleweeds
      for (const t of S.tumbleweeds) {
        ctx.save();
        ctx.translate(Math.round(t.x), Math.round(t.y));
        ctx.rotate(t.angle);
        R(-5, -5, 10, 10, '#a67b3c');
        R(-3, -3, 6, 6, '#735124');
        ctx.restore();
      }
    }
  }

  D.drawWorld = function (S) {
    const ar = S.arena;
    const SP = BB.sprites;
    const FX = BB.fx;

    R(0, 0, 480, 270, '#120e18');
    ctx.save();
    if (FX.shake > 0.2) {
      const sx = Math.round((Math.sin(S.tick * 1.9) * FX.shake));
      const sy = Math.round((Math.cos(S.tick * 2.3) * FX.shake));
      ctx.translate(sx, sy);
    }

    // Backdrop
    const bg = BG[ar.bg];
    if (bg) {
      if (ar.id === 'train') {
        const off = (S.tick * 2) % 480;
        ctx.drawImage(bg, -off, 0, 480, 270);
        ctx.drawImage(bg, 480 - off, 0, 480, 270);
      } else {
        ctx.drawImage(bg, 0, 0, 480, 270);
      }
    } else {
      R(0, 0, 480, 270, ar.sky || '#2a1812');
    }

    // High Noon blazing orange sky tint
    if (S.highNoon) {
      ctx.fillStyle = 'rgba(255, 90, 20, 0.26)';
      ctx.fillRect(0, 0, 480, 270);
    }

    // Solids & planks
    for (const s of ar.solids) drawSolid(s, ar);
    for (const pl of ar.planks) drawPlank(pl);

    // Arena gimmick
    drawGimmick(S);

    // Destructible props
    for (const pr of S.props) {
      if (!pr.alive) continue;
      const key = pr.kind === 'tnt' ? 'prop_tnt' : pr.kind === 'table' ? 'prop_table' : pr.kind === 'hay' ? 'prop_hay' : pr.kind === 'cactus' ? 'prop_cactus' : 'prop_crate';
      SP.blitPart(ctx, key, pr.x + pr.w / 2, pr.y + pr.h / 2, false, 0);
      if (pr.flash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(Math.round(pr.x), Math.round(pr.y), pr.w, pr.h);
      }
    }

    // Weapon crates (with parachute!)
    for (const cr of S.crates) {
      if (!cr.alive) continue;
      if (cr.chute) {
        // Parachute canopy & strings
        ctx.strokeStyle = '#d9ccb8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cr.x - 5, cr.y - 9); ctx.lineTo(cr.x - 10, cr.y - 20);
        ctx.moveTo(cr.x + 5, cr.y - 9); ctx.lineTo(cr.x + 10, cr.y - 20);
        ctx.stroke();
        R(cr.x - 12, cr.y - 26, 24, 6, '#f2e8d5');
        R(cr.x - 10, cr.y - 28, 20, 3, '#d93829');
      }
      SP.blitPart(ctx, 'prop_weapon_crate', cr.x, cr.y - 5, false, 0);
      const w = BB.sim.weaponById(cr.weapon);
      T(w.short, cr.x, cr.y - 20, '#fff064', 'vt', 1, 1, true);
    }

    // Gold Bounty Bags
    for (const b of S.bounties) {
      const bob = Math.sin(S.tick * 0.16 + b.id) * 2;
      SP.blitPart(ctx, 'prop_bounty', b.x, b.y - 5 + bob, false, 0);
      if (b.value >= 250) {
        T('250G', b.x, b.y - 22 + bob, '#fff064', 'vt', 1, 1, true);
      }
    }

    // Flying hats
    for (const h of S.hats) {
      SP.blitPart(ctx, h.cowboyId + '_hat', h.x, h.y, false, h.angle);
    }

    // Cowboys
    for (const p of S.players) {
      if (!p.alive && S.mode === 'bounty') continue;
      const blink = p.invuln > 0 && ((S.tick >> 1) & 1) === 1;
      if (blink) ctx.globalAlpha = 0.55;
      SP.blitCowboy(ctx, p.cowboyId, p.anim, S.tick + p.id * 7, p.x, p.y, p.dir < 0, p.hasHat, p.hurtTimer > 6);
      ctx.globalAlpha = 1;

      if (p.alive) {
        // Held weapon
        const wy = p.crouch ? p.y - 7 : p.y - 11;
        const wx = p.x + p.dir * 8;
        SP.blitPart(ctx, 'wpn_' + p.weapon, wx, wy, p.dir < 0, 0);

        // Reload progress bar
        if (p.reloadTimer > 0) {
          R(p.x - 9, p.y - 27, 18, 3, '#1a1216');
          const frac = 1 - p.reloadTimer / 45;
          R(p.x - 8, p.y - 26, Math.max(1, Math.round(16 * frac)), 1, '#ffe860');
        }

        // Most Wanted leader star in Bounty Hunt
        if (BB.sim.isWantedLeader(S, p.id)) {
          SP.blitPart(ctx, 'prop_star', p.x, p.y - 29 + Math.sin(S.tick * 0.15) * 2, false, 0);
        }

        // Tiny player label P1..P4
        const cb = BB.sim.cowboyById(p.cowboyId);
        T(p.name, p.x, p.y - 34, cb.color, 'vt', 1, 1, true);
      }
    }

    // Bullets
    for (const b of S.bullets) {
      const len = b.weapon === 'rifle' || b.weapon === 'golden' ? 8 : 5;
      ctx.strokeStyle = b.color || '#ffe878';
      ctx.lineWidth = b.weapon === 'golden' ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * 0.9, b.y - b.vy * 0.9);
      ctx.stroke();
      R(b.x - 1, b.y - 1, len > 5 ? 3 : 2, 2, '#ffffff');
    }

    // Dynamites
    for (const d of S.dynamites) {
      SP.blitPart(ctx, 'wpn_dynamite', d.x, d.y, false, d.angle);
      if ((S.tick >> 1) & 1) R(d.x - 1, d.y - 6, 3, 3, '#fff064');
    }

    // Particles & FX
    FX.draw(ctx, T);
    ctx.restore();

    // HUD
    drawHUD(S);

    // Countdown / Round Over banners
    if (S.countdown > 0) {
      const lbl = S.countdown > 30 ? 'READY...' : 'DRAW!';
      T(lbl, 240, 114, S.countdown > 30 ? '#ffe860' : '#ff5244', 'ps', 1, 2, true);
    } else if (S.roundOver > 0 && !S.matchOver) {
      let msg = 'DRAW ROUND!';
      if (S.roundWinner >= 0) {
        if (S.mode === 'duel') msg = (S.roundWinner === 0 ? 'LEFT TEAM' : 'RIGHT TEAM') + ' WINS ROUND!';
        else msg = S.players[S.roundWinner].name + ' WINS ROUND!';
      }
      R(100, 108, 280, 32, 'rgba(12,10,22,0.82)');
      T(msg, 240, 118, '#ffe860', 'ps', 1, 1, true);
    }
  };

  function drawHUD(S) {
    // Top bar
    R(0, 0, 480, 22, 'rgba(12, 10, 22, 0.78)');
    R(0, 22, 480, 1, '#5c3c24');

    const n = S.players.length;
    const slotW = Math.floor(380 / Math.max(2, n));
    for (let i = 0; i < n; i++) {
      const p = S.players[i];
      const cb = BB.sim.cowboyById(p.cowboyId);
      const sx = 6 + i * slotW;
      // Player name & score
      const score = S.mode === 'bounty' ? (p.gold + 'G') : ('*' + p.stars);
      T(p.name, sx, 1, cb.color, 'vt', 0, 1, true);
      T(score, sx + slotW - 10, 1, '#fff064', 'vt', 2, 1, true);

      // HP pips
      for (let h = 0; h < p.maxHp; h++) {
        R(sx + h * 7, 15, 5, 4, h < p.hp ? '#e84133' : '#36282a');
      }
      // Weapon & ammo
      const w = BB.sim.weaponById(p.weapon);
      T(w.short + ' ' + p.ammo, sx + p.maxHp * 7 + 4, 9, '#d8e4f0', 'vt', 0, 1, true);
    }

    // Right info box: Arena / Timer / High Noon
    if (S.mode === 'bounty') {
      const sec = Math.ceil(S.timeLeft / 60);
      const mm = Math.floor(sec / 60), ss = String(sec % 60).padStart(2, '0');
      T(mm + ':' + ss, 474, 5, sec <= 15 ? '#ff5244' : '#ffffff', 'ps', 2, 1, true);
    } else if (S.highNoon) {
      T('HIGH NOON', 474, 5, '#ff5244', 'vt', 2, 1, true);
    } else {
      const shorts = { saloon: 'SALOON', mainstreet: 'MAIN ST', train: 'TRAIN', canyon: 'CANYON', mine: 'MINE', border: 'BORDER' };
      T('R' + S.round + ' ' + (shorts[S.arena.id] || S.arena.id.toUpperCase()), 474, 3, '#ffe860', 'vt', 2, 1, true);
    }
  }

  // ---------------------------------------------------------------- Menus & Screens
  D.drawTitle = function (menuIdx, soundOn, tick) {
    const bg = BG.mainstreet || BG.saloon;
    if (bg) ctx.drawImage(bg, 0, 0, 480, 270);
    else R(0, 0, 480, 270, '#2a1812');
    R(0, 0, 480, 270, 'rgba(12, 8, 16, 0.56)');

    // Decorative cowboys on left & right
    if (BB.sprites.ready) {
      BB.sprites.blitCowboy(ctx, 'kid', 'idle', tick, 72, 224, false, true, false);
      BB.sprites.blitPart(ctx, 'wpn_revolver', 80, 213, false, 0);
      BB.sprites.blitCowboy(ctx, 'redvest', 'idle', tick + 9, 408, 224, true, true, false);
      BB.sprites.blitPart(ctx, 'wpn_dual', 400, 213, true, 0);
      BB.sprites.blitCowboy(ctx, 'sheriff', 'idle', tick + 15, 118, 232, false, true, false);
      BB.sprites.blitCowboy(ctx, 'calamity', 'idle', tick + 4, 362, 232, true, true, false);
    }

    T('BOUNTY BLAST', 240, 28, '#ffe860', 'ps', 1, 2, true);
    T(BB.text.subtitle, 240, 56, '#f5d8b0', 'vt', 1, 1, true);
    T(BB.text.tagline, 240, 70, '#c9a078', 'vt', 1, 1, true);

    const items = BB.text.menu.slice();
    items[4] = 'SOUND: ' + (soundOn ? 'ON' : 'OFF');
    for (let i = 0; i < items.length; i++) {
      const sel = i === menuIdx;
      const y = 104 + i * 24;
      if (sel) {
        R(138, y - 2, 204, 18, 'rgba(255, 232, 96, 0.22)');
        R(138, y - 2, 3, 18, '#ffe860');
      }
      T((sel ? '> ' : '  ') + items[i], 240, y + 2, sel ? '#ffe860' : '#ffffff', 'ps', 1, 1, true);
    }

    T(D.touch ? 'Tap an option to start' : 'Up/Down: Move   Enter/Space: Select', 240, 246, '#c9c0b8', 'vt', 1, 1, true);
  };

  D.drawLobby = function (L, tick) {
    const bg = BG.saloon;
    if (bg) ctx.drawImage(bg, 0, 0, 480, 270);
    else R(0, 0, 480, 270, '#201410');
    R(0, 0, 480, 270, 'rgba(12, 8, 16, 0.72)');

    T('LOCAL SHOWDOWN LOBBY', 240, 12, '#ffe860', 'ps', 1, 1, true);

    // Settings bar
    const modeObj = BB.text.modes[L.modeIdx];
    const arName = L.modeIdx === 2 ? 'The Original Border' : BB.sim.getData().arenas[L.arenaIdx].name;
    const rows = [
      'MODE: ' + modeObj.name,
      L.modeIdx === 1 ? 'TIME: 2:00' : ('STARS TO WIN: ' + L.winStars),
      'WILD TRAITS: ' + (L.wildTraits ? 'ON' : 'OFF'),
      'ARENA: ' + arName,
      'BOTS: ' + L.bots
    ];
    for (let i = 0; i < rows.length; i++) {
      const sel = L.row === i;
      const col = i < 3 ? 0 : 1;
      const rInCol = i < 3 ? i : i - 3;
      const rx = 24 + col * 224;
      const ry = 32 + rInCol * 18;
      if (sel) R(rx - 4, ry, 214, 15, 'rgba(255, 232, 96, 0.22)');
      T((sel ? '> ' : '  ') + rows[i], rx, ry + 1, sel ? '#ffe860' : '#ffffff', 'vt', 0, 1, true);
    }

    // 4 Player cards
    const cowboys = BB.sim.getData().cowboys;
    for (let i = 0; i < 4; i++) {
      const cx = 18 + i * 114;
      const cy = 96;
      const slot = L.slots[i];
      R(cx, cy, 106, 118, 'rgba(24, 18, 28, 0.88)');
      R(cx, cy, 106, 2, slot ? cowboys[slot.cowboyIdx].color : '#554a5c');
      T('P' + (i + 1), cx + 53, cy + 4, '#ffe860', 'vt', 1, 1, true);

      if (slot) {
        const cb = cowboys[slot.cowboyIdx];
        if (BB.sprites.ready) {
          BB.sprites.blitCowboy(ctx, cb.id, 'idle', tick + i * 11, cx + 53, cy + 56, false, true, false);
        }
        T(cb.name, cx + 53, cy + 62, cb.color, 'vt', 1, 1, true);
        T(slot.devLabel, cx + 53, cy + 78, '#d0c8dc', 'vt', 1, 1, true);
        if (L.wildTraits) T(cb.traitName, cx + 53, cy + 94, '#ffe860', 'vt', 1, 1, true);
      } else if (i < L.slots.length + L.bots) {
        const cb = cowboys[i % cowboys.length];
        if (BB.sprites.ready) {
          BB.sprites.blitCowboy(ctx, cb.id, 'idle', tick + i * 7, cx + 53, cy + 56, false, true, false);
        }
        T('AI BOT', cx + 53, cy + 62, '#a8ecff', 'vt', 1, 1, true);
        T(cb.name, cx + 53, cy + 78, '#c0b8cc', 'vt', 1, 1, true);
      } else {
        T('PRESS SHOOT', cx + 53, cy + 48, '#968c9e', 'vt', 1, 1, true);
        T('TO JOIN', cx + 53, cy + 64, '#968c9e', 'vt', 1, 1, true);
      }
    }

    // Start button
    const canStart = (L.slots.length + L.bots) >= 2;
    R(156, 224, 168, 22, canStart ? '#d93829' : '#4a3d42');
    T('ENTER: START MATCH!', 240, 231, canStart ? '#ffffff' : '#968c9e', 'ps', 1, 1, true);
    T('Up/Down: Option  Left/Right: Change  Shoot: Join/Swap  Esc: Back', 240, 250, '#c9c0b8', 'vt', 1, 1, true);
  };

  D.drawOnlineHost = function (net, L, tick) {
    R(0, 0, 480, 270, '#18121e');
    T('ONLINE ROOM - HOST', 240, 20, '#ffe860', 'ps', 1, 1, true);
    T('SHARE THIS 4-LETTER ROOM CODE:', 240, 52, '#d8d0e0', 'vt', 1, 1, true);
    R(160, 74, 160, 36, '#2a2033');
    T(net.code || '....', 240, 84, '#ffe860', 'ps', 1, 2, true);
    const st = net.status === 'opening' ? 'Connecting to room server...' :
      net.status === 'error' ? 'Connection error. Press Esc to retry.' :
      'Players connected: ' + (1 + net.count) + ' / 4';
    T(st, 240, 126, net.status === 'error' ? '#ff5244' : '#a8ecff', 'vt', 1, 1, true);
    T('Mode: ' + BB.text.modes[L.modeIdx].name + '   Wild Traits: ' + (L.wildTraits ? 'ON' : 'OFF'), 240, 150, '#ffffff', 'vt', 1, 1, true);

    if (BB.sprites.ready) {
      const cbs = BB.sim.getData().cowboys;
      for (let i = 0; i < Math.min(4, 1 + net.count); i++) {
        BB.sprites.blitCowboy(ctx, cbs[i].id, 'idle', tick + i * 9, 150 + i * 60, 206, false, true, false);
        T('P' + (i + 1), 150 + i * 60, 210, cbs[i].color, 'vt', 1, 1, true);
      }
    }
    const ready = net.status === 'ready';
    R(146, 228, 188, 22, ready ? '#4c9e59' : '#3a3242');
    T(ready ? 'ENTER: START GAME' : 'WAITING FOR PLAYERS', 240, 235, '#ffffff', 'ps', 1, 1, true);
  };

  D.drawOnlineJoin = function (net, codeBuf) {
    R(0, 0, 480, 270, '#18121e');
    T('JOIN ONLINE ROOM', 240, 16, '#ffe860', 'ps', 1, 1, true);
    R(160, 40, 160, 30, '#2a2033');
    const disp = (codeBuf + '____').slice(0, 4).split('').join(' ');
    T(disp, 240, 48, '#ffe860', 'ps', 1, 2, true);

    const st = net.status === 'opening' ? 'Connecting to ' + codeBuf + '...' :
      net.status === 'ready' ? 'Connected! Waiting for host to start... (' + (1 + net.count) + ' players)' :
      net.status === 'error' || net.status === 'lost' ? 'Room not found or lost. Try again.' :
      'Type or tap the 4-letter room code';
    T(st, 240, 78, net.status === 'ready' ? '#76e078' : '#d8d0e0', 'vt', 1, 1, true);

    // 3x8 on-screen letter keypad (matches ABCDEFGHJKLMNPRSTUVWXYZ + DEL)
    const keys = 'ABCDEFGHJKLMNPRSTUVWXYZ<';
    for (let i = 0; i < 24; i++) {
      const col = i % 8, row = Math.floor(i / 8);
      const kx = 64 + col * 44, ky = 104 + row * 38;
      R(kx, ky, 38, 30, '#2e2438');
      R(kx, ky, 38, 2, '#5c4b6e');
      T(keys[i] === '<' ? 'DEL' : keys[i], kx + 19, ky + 8, keys[i] === '<' ? '#ff7868' : '#ffffff', 'vt', 1, 1, true);
    }
    R(164, 224, 152, 22, codeBuf.length === 4 ? '#4c9e59' : '#3a3242');
    T('CONNECT', 240, 231, '#ffffff', 'ps', 1, 1, true);
    T('Esc: Back', 240, 252, '#a8a0b2', 'vt', 1, 1, true);
  };

  D.drawControls = function () {
    R(0, 0, 480, 270, '#18121e');
    T('CONTROLS & CREDITS', 240, 12, '#ffe860', 'ps', 1, 1, true);
    for (let i = 0; i < BB.text.controls.length; i++) {
      const [k, v] = BB.text.controls[i];
      T(k + ':', 26, 36 + i * 16, '#ffe860', 'vt', 0, 1, true);
      T(v, 96, 36 + i * 16, '#ffffff', 'vt', 0, 1, true);
    }
    R(24, 138, 432, 1, '#5c4b6e');
    T('CREDITS & MUSIC LICENSE (CC BY 4.0)', 240, 146, '#a8ecff', 'vt', 1, 1, true);
    for (let i = 0; i < BB.text.credits.length; i++) {
      T(BB.text.credits[i], 240, 166 + i * 15, i >= 2 ? '#ffe860' : '#d8d0e0', 'vt', 1, 1, true);
    }
    T('Press Esc or Enter to return', 240, 248, '#a8a0b2', 'vt', 1, 1, true);
  };

  D.drawPause = function (pauseIdx, soundOn, isGuest) {
    R(0, 0, 480, 270, 'rgba(8, 6, 14, 0.72)');
    R(130, 68, 220, 132, '#1f1826');
    R(130, 68, 220, 2, '#ffe860');
    T(isGuest ? 'LEAVE THE GAME?' : 'PAUSED', 240, 82, '#ffe860', 'ps', 1, 1, true);
    const opts = isGuest ? ['KEEP PLAYING', 'SOUND: ' + (soundOn ? 'ON' : 'OFF'), 'LEAVE ROOM'] :
      ['RESUME', 'SOUND: ' + (soundOn ? 'ON' : 'OFF'), 'QUIT TO TITLE'];
    for (let i = 0; i < opts.length; i++) {
      const sel = i === pauseIdx;
      const y = 114 + i * 24;
      if (sel) R(146, y - 2, 188, 18, 'rgba(255,232,96,0.22)');
      T((sel ? '> ' : '  ') + opts[i], 240, y + 2, sel ? '#ffe860' : '#ffffff', 'ps', 1, 1, true);
    }
  };

  D.drawMatchOver = function (S, tick) {
    R(0, 0, 480, 270, 'rgba(12, 8, 18, 0.86)');
    T('MOST WANTED CHAMPION!', 240, 24, '#ffe860', 'ps', 1, 1, true);
    let winLabel = 'DRAW!';
    let winCowboy = 'kid';
    if (S.matchWinner >= 0) {
      if (S.mode === 'duel') {
        winLabel = S.matchWinner === 0 ? 'LEFT TEAM WINS!' : 'RIGHT TEAM WINS!';
        const p = S.players.find(pl => pl.team === S.matchWinner);
        if (p) winCowboy = p.cowboyId;
      } else {
        const p = S.players[S.matchWinner];
        winLabel = p.name + ' (' + BB.sim.cowboyById(p.cowboyId).name + ')';
        winCowboy = p.cowboyId;
      }
    }
    T(winLabel, 240, 50, '#ffffff', 'ps', 1, 1, true);
    if (BB.sprites.ready) {
      BB.sprites.blitCowboy(ctx, winCowboy, 'idle', tick, 240, 114, false, true, false);
      BB.sprites.blitPart(ctx, 'prop_star', 240, 76, false, 0);
    }
    // Scoreboard
    for (let i = 0; i < S.players.length; i++) {
      const p = S.players[i];
      const y = 132 + i * 20;
      const stat = S.mode === 'bounty' ? (p.gold + 'G') : (p.stars + ' STARS');
      T(p.name + '  ' + BB.sim.cowboyById(p.cowboyId).name + '   ' + stat + '   K:' + p.kills + ' D:' + p.deaths, 240, y, '#f0e8d8', 'vt', 1, 1, true);
    }
    T('Enter: Rematch    Esc: Title', 240, 236, '#ffe860', 'ps', 1, 1, true);
  };

  // Sprite & Font Review Sheet (?sheet=1..2)
  D.drawSheet = function (num, tick) {
    R(0, 0, 480, 270, '#1e1926');
    const SP = BB.sprites;
    if (num === 1) {
      T('SPRITE SHEET 1: 6 COWBOYS (HAT ON / HAT OFF) & WEAPONS', 240, 8, '#ffe860', 'vt', 1, 1, true);
      const cbs = BB.sim.getData().cowboys;
      for (let i = 0; i < cbs.length; i++) {
        const x = 42 + i * 78;
        SP.blitCowboy(ctx, cbs[i].id, 'idle', tick, x, 72, false, true, false);
        SP.blitCowboy(ctx, cbs[i].id, 'run', tick, x, 116, false, false, false);
        SP.blitPart(ctx, cbs[i].id + '_hat', x, 134, false, 0);
        T(cbs[i].name, x, 146, cbs[i].color, 'vt', 1, 1, true);
      }
      const wpns = BB.sim.getData().weapons;
      for (let i = 0; i < wpns.length; i++) {
        const x = 42 + i * 78;
        SP.blitPart(ctx, 'wpn_' + wpns[i].id, x, 194, false, 0);
        T(wpns[i].short, x, 210, '#ffffff', 'vt', 1, 1, true);
      }
    } else {
      T('SPRITE SHEET 2: PROPS & FONT5 DESCENDER CHECK', 240, 8, '#ffe860', 'vt', 1, 1, true);
      const pkeys = ['prop_crate', 'prop_weapon_crate', 'prop_tnt', 'prop_table', 'prop_hay', 'prop_cactus', 'prop_bounty', 'prop_star', 'prop_bell', 'prop_chandelier', 'prop_minecart'];
      for (let i = 0; i < pkeys.length; i++) {
        const x = 40 + (i % 6) * 76, y = 64 + Math.floor(i / 6) * 56;
        SP.blitPart(ctx, pkeys[i], x, y, false, 0);
        T(pkeys[i].replace('prop_', ''), x, y + 14, '#d8d0e0', 'vt', 1, 1, true);
      }
      T('FONT5: ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789', 240, 176, '#ffffff', 'vt', 1, 1, true);
      T('Descenders: jumping gypsy quips quickly by pygmy!', 240, 198, '#ffe860', 'vt', 1, 1, true);
      T('PRESS START 2P HEADLINE', 240, 224, '#a8ecff', 'ps', 1, 1, true);
    }
  };
})();
