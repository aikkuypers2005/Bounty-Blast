// Deterministic 60 Hz simulation for Bounty Blast.
// Zero Math.random(): uses a 32-bit LCG so JS and Processing Java match bit-for-bit.
(function () {
  const root = typeof window !== 'undefined' ? window : global;
  const BB = root.BB = root.BB || {};
  const SIM = BB.sim = {};

  const W = 480, H = 270;
  const PW = 12, PH_STAND = 20, PH_CROUCH = 12;
  const GRAV = 0.34, MAX_FALL = 7.5;
  const HIGH_NOON_TICK = 2100; // 35 seconds
  const BOUNTY_DURATION = 7200; // 2 minutes

  SIM.W = W;
  SIM.H = H;

  let DATA = { arenas: [], weapons: [], cowboys: [] };
  const WPN_BY_ID = {};
  const CBY_BY_ID = {};

  SIM.initData = function (arenas, weapons, cowboys) {
    DATA.arenas = arenas;
    DATA.weapons = weapons;
    DATA.cowboys = cowboys;
    for (const w of weapons) WPN_BY_ID[w.id] = w;
    for (const c of cowboys) CBY_BY_ID[c.id] = c;
  };
  SIM.getData = () => DATA;
  SIM.weaponById = id => WPN_BY_ID[id] || DATA.weapons[0];
  SIM.cowboyById = id => CBY_BY_ID[id] || DATA.cowboys[0];

  // Deterministic 32-bit LCG (identical in JS and Processing Java)
  function nextU32(S) {
    S.rng = (Math.imul(S.rng, 1664525) + 1013904223) >>> 0;
    return S.rng;
  }
  function randf(S) {
    return nextU32(S) / 4294967296.0;
  }
  function randInt(S, n) {
    return n <= 1 ? 0 : (nextU32(S) % n);
  }

  function emit(S, name, x, y, extra) {
    S.evN++;
    S.evs.push({ n: S.evN, s: name, x: Math.round(x || 0), y: Math.round(y || 0), d: extra || 0 });
    if (S.evs.length > 48) S.evs.shift();
  }

  function weaponPoolPick(S) {
    let total = 0;
    for (const w of DATA.weapons) total += w.weight;
    let r = randInt(S, total);
    for (const w of DATA.weapons) {
      if (w.weight <= 0) continue;
      if (r < w.weight) return w.id;
      r -= w.weight;
    }
    return 'dual';
  }

  function makeProp(p, id) {
    const dims = {
      crate: { w: 16, h: 16, hp: 3, solid: true, wood: true },
      tnt: { w: 14, h: 14, hp: 1, solid: true, wood: false, tnt: true },
      table: { w: 22, h: 10, hp: 3, solid: true, wood: true },
      hay: { w: 16, h: 10, hp: 2, solid: true, wood: true },
      cactus: { w: 14, h: 14, hp: 99, solid: false, cactus: true }
    }[p.kind] || { w: 16, h: 16, hp: 3, solid: true, wood: true };
    return {
      id,
      kind: p.kind,
      x: p.x - dims.w / 2,
      y: p.y - dims.h,
      w: dims.w,
      h: dims.h,
      hp: dims.hp,
      maxHp: dims.hp,
      solid: dims.solid,
      wood: !!dims.wood,
      tnt: !!dims.tnt,
      cactus: !!dims.cactus,
      alive: true,
      flash: 0
    };
  }

  function traitMult(p, traitsOn) {
    if (!traitsOn) return { maxHp: 3, speed: 2.45, jump: 6.35, airAccel: 0.38, rateM: 1.0, reloadM: 1.0, rollLen: 16, rollCd: 54, blastM: 1.0, kbM: 1.0 };
    const id = p.cowboyId;
    return {
      maxHp: id === 'sheriff' ? 4 : 3,
      speed: id === 'bandito' ? 2.84 : id === 'sheriff' ? 2.22 : 2.45,
      jump: id === 'calamity' ? 6.72 : 6.35,
      airAccel: id === 'calamity' ? 0.50 : 0.38,
      rateM: id === 'kid' ? 0.65 : 1.0,
      reloadM: id === 'kid' ? 0.65 : 1.0,
      rollLen: id === 'redvest' ? 21 : 16,
      rollCd: id === 'redvest' ? 38 : 54,
      blastM: id === 'prospector' ? 1.3 : 1.0,
      kbM: id === 'prospector' ? 1.3 : 1.0
    };
  }

  function loadRound(S, arenaIdx) {
    const ar = DATA.arenas[arenaIdx % DATA.arenas.length];
    S.arenaIdx = arenaIdx % DATA.arenas.length;
    S.arena = ar;
    S.roundTick = 0;
    S.countdown = 60; // 1s "DRAW!" countdown
    S.roundOver = 0;
    S.roundWinner = -1;
    S.highNoon = false;
    S.nextCrateTick = 420; // first crate after 7s
    S.nextTntDrop = HIGH_NOON_TICK + 180;
    S.bullets = [];
    S.dynamites = [];
    S.crates = [];
    S.bounties = [];
    S.hats = [];
    S.tumbleweeds = [];
    S.nextId = 1;

    S.props = ar.props.map((p, idx) => makeProp(p, idx + 1));
    S.nextId = S.props.length + 10;

    // Arena gimmick state
    const g = ar.gimmick || { type: 'none' };
    S.gimmick = { type: g.type };
    if (g.type === 'chandelier') {
      S.gimmick.x = g.x;
      S.gimmick.y = g.y;
      S.gimmick.ropeTop = g.ropeTop;
      S.gimmick.vy = 0;
      S.gimmick.state = 'hanging'; // hanging | falling | broken
    } else if (g.type === 'bell') {
      S.gimmick.x = g.x;
      S.gimmick.y = g.y;
      S.gimmick.r = g.r;
      S.gimmick.swing = 0;
    } else if (g.type === 'steam') {
      S.gimmick.vents = g.vents.map(v => ({ x: v.x, y: v.y }));
      S.gimmick.timer = 0;
      S.gimmick.active = false;
      S.gimmick.warn = false;
    } else if (g.type === 'canyon') {
      const b = g.bridge;
      const sw = b.w / b.segs;
      S.gimmick.bridge = [];
      for (let i = 0; i < b.segs; i++) {
        S.gimmick.bridge.push({ x: b.x + i * sw, y: b.y, w: sw, h: 6, hp: 3, alive: true });
      }
      S.gimmick.bumpers = g.bumpers.map(bm => ({ x: bm.x, y: bm.y, w: bm.w, h: bm.h, nx: bm.nx, ny: bm.ny }));
    } else if (g.type === 'minecart') {
      S.gimmick.x = (g.minX + g.maxX) / 2;
      S.gimmick.y = g.y;
      S.gimmick.dir = 1;
      S.gimmick.minX = g.minX;
      S.gimmick.maxX = g.maxX;
      S.gimmick.speed = g.speed;
      S.gimmick.w = 24;
      S.gimmick.h = 16;
    } else if (g.type === 'border') {
      S.gimmick.dividerX = g.dividerX;
    }

    // Spawn players
    for (let i = 0; i < S.players.length; i++) {
      const p = S.players[i];
      spawnPlayer(S, p, i);
    }
  }

  function spawnPlayer(S, p, spawnIdx) {
    const ar = S.arena;
    const sp = ar.spawns[spawnIdx % ar.spawns.length];
    const tm = traitMult(p, S.wildTraits);
    p.x = sp.x;
    p.y = sp.y;
    p.vx = 0;
    p.vy = 0;
    p.dir = sp.dir;
    p.hp = tm.maxHp;
    p.maxHp = tm.maxHp;
    p.alive = true;
    p.hasHat = true;
    p.onGround = false;
    p.onPlank = false;
    p.coyote = 0;
    p.jumpBuf = 0;
    p.dropTimer = 0;
    p.crouch = false;
    p.rollTimer = 0;
    p.rollCd = 0;
    p.invuln = 30;
    p.hurtTimer = 0;
    p.shootTimer = 0;
    p.fireCd = 0;
    p.weapon = 'revolver';
    p.ammo = 6;
    p.reloadTimer = 0;
    p.respawnTimer = 0;
    p.cactusCd = 0;
    p.cartCd = 0;
    p.prevJump = false;
    p.prevRoll = false;
    p.prevShoot = false;
    p.anim = 'idle';
  }

  // Create a new match state
  // opts: { mode: 'showdown'|'bounty'|'duel', winStars: 5, wildTraits: false, arenaIdx: 0, seed: 12345, players: [{ cowboyId, bot, name, team }] }
  SIM.create = function (opts) {
    opts = opts || {};
    const mode = opts.mode || 'showdown';
    const winStars = opts.winStars || 5;
    const wildTraits = !!opts.wildTraits;
    const startArena = mode === 'duel' ? 5 : (opts.arenaIdx || 0);
    const pDefs = opts.players || [
      { cowboyId: 'kid', bot: false, name: 'P1' },
      { cowboyId: 'redvest', bot: true, name: 'BOT 2' }
    ];

    const S = {
      tick: 0,
      round: 1,
      roundTick: 0,
      countdown: 60,
      hitStop: 0,
      mode,
      winStars,
      wildTraits,
      timeLeft: mode === 'bounty' ? BOUNTY_DURATION : 0,
      matchOver: false,
      matchWinner: -1,
      roundOver: 0,
      roundWinner: -1,
      highNoon: false,
      rng: (opts.seed || 202605) >>> 0,
      arenaIdx: startArena,
      arena: null,
      gimmick: null,
      players: pDefs.map((d, i) => ({
        id: i,
        cowboyId: d.cowboyId || DATA.cowboys[i % DATA.cowboys.length].id,
        bot: !!d.bot,
        name: d.name || ('P' + (i + 1)),
        team: mode === 'duel' ? (i % 2) : i,
        stars: 0,
        gold: 0,
        kills: 0,
        deaths: 0,
        // bot memory
        aiGoalX: 240,
        aiTimer: 0,
        aiJumpCd: 0
      })),
      props: [],
      bullets: [],
      dynamites: [],
      crates: [],
      bounties: [],
      hats: [],
      tumbleweeds: [],
      evs: [],
      evN: 0,
      nextId: 1,
      nextCrateTick: 420,
      nextTntDrop: HIGH_NOON_TICK + 180
    };

    loadRound(S, startArena);
    return S;
  };

  function aabb(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function playerBox(p) {
    const h = (p.crouch || p.rollTimer > 0) ? PH_CROUCH : PH_STAND;
    return { x: p.x - PW / 2, y: p.y - h, w: PW, h };
  }

  function isWantedLeader(S, pid) {
    if (S.mode !== 'bounty') return false;
    let best = 0, bestId = -1;
    for (const p of S.players) {
      if (p.gold > best) { best = p.gold; bestId = p.id; }
    }
    return best > 0 && bestId === pid;
  }
  SIM.isWantedLeader = isWantedLeader;

  function popHat(S, p, dir) {
    if (!p.hasHat) return;
    p.hasHat = false;
    S.hats.push({
      id: S.nextId++,
      cowboyId: p.cowboyId,
      x: p.x,
      y: p.y - 19,
      vx: (dir || -p.dir) * (1.6 + randf(S) * 1.4),
      vy: -3.8 - randf(S) * 1.4,
      angle: 0,
      vAngle: (dir || 1) * 0.28,
      life: 240
    });
    emit(S, 'hat_pop', p.x, p.y - 18, p.id);
  }

  function damagePlayer(S, p, dmg, attackerId, kbX, kbY) {
    if (!p.alive) return;
    if (p.invuln > 0 && dmg < 99) return;
    if (S.highNoon && dmg > 0) dmg = 99;

    p.hp = Math.max(0, p.hp - dmg);
    p.hurtTimer = 10;
    p.vx += (kbX || 0);
    p.vy += (kbY || -1.4);

    if (p.hp <= 1 && p.hasHat) {
      popHat(S, p, kbX ? Math.sign(kbX) : -p.dir);
    }

    if (p.hp <= 0) {
      p.alive = false;
      p.deaths++;
      p.anim = 'ko';
      S.hitStop = 3;
      emit(S, 'ko', p.x, p.y - 10, p.id);
      if (attackerId >= 0 && attackerId !== p.id && S.players[attackerId]) {
        const atk = S.players[attackerId];
        if (atk.team !== p.team || S.mode !== 'duel') atk.kills++;
      }
      if (S.mode === 'bounty') {
        p.respawnTimer = 120;
        const val = isWantedLeader(S, p.id) ? 250 : 100;
        S.bounties.push({
          id: S.nextId++,
          x: Math.max(24, Math.min(W - 24, p.x)),
          y: Math.min(H - 36, p.y - 8),
          vx: (randf(S) - 0.5) * 2.2,
          vy: -3.2,
          value: val,
          life: 600
        });
      }
    } else {
      emit(S, 'hit', p.x, p.y - 10, p.id);
    }
  }

  function explode(S, cx, cy, radius, dmg, ownerId, kbMult) {
    emit(S, 'explosion', cx, cy, Math.round(radius));
    // Damage players
    for (const p of S.players) {
      if (!p.alive) continue;
      const dx = p.x - cx, dy = (p.y - 10) - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius) {
        const k = (1 - dist / (radius + 10)) * 5.5 * (kbMult || 1);
        const nx = dist > 0.1 ? dx / dist : 0;
        const ny = dist > 0.1 ? dy / dist : -1;
        damagePlayer(S, p, dmg, ownerId, nx * k, Math.min(-2.2, ny * k));
      }
    }
    // Damage props & chain TNT!
    for (const pr of S.props) {
      if (!pr.alive || pr.cactus) continue;
      const px = pr.x + pr.w / 2, py = pr.y + pr.h / 2;
      if (Math.hypot(px - cx, py - cy) <= radius + 8) {
        damageProp(S, pr, 99, ownerId);
      }
    }
    // Damage canyon bridge
    if (S.gimmick && S.gimmick.type === 'canyon') {
      for (const seg of S.gimmick.bridge) {
        if (!seg.alive) continue;
        if (Math.hypot(seg.x + seg.w / 2 - cx, seg.y - cy) <= radius + 8) {
          seg.alive = false;
          emit(S, 'crate_break', seg.x + seg.w / 2, seg.y);
        }
      }
    }
  }

  function damageProp(S, pr, dmg, ownerId) {
    if (!pr.alive || pr.cactus) return;
    pr.hp -= dmg;
    pr.flash = 5;
    if (pr.hp <= 0) {
      pr.alive = false;
      if (pr.tnt) {
        const kbM = ownerId >= 0 && S.players[ownerId] ? traitMult(S.players[ownerId], S.wildTraits).blastM : 1;
        explode(S, pr.x + pr.w / 2, pr.y + pr.h / 2, 50 * kbM, 3, ownerId, kbM);
      } else {
        emit(S, 'crate_break', pr.x + pr.w / 2, pr.y + pr.h / 2);
      }
    }
  }

  function fireWeapon(S, p) {
    const w = SIM.weaponById(p.weapon);
    const tm = traitMult(p, S.wildTraits);

    if (p.ammo <= 0) {
      if (w.infinite && p.reloadTimer <= 0) {
        p.reloadTimer = Math.max(12, Math.round(w.reload * tm.reloadM));
        emit(S, 'empty_click', p.x, p.y - 12, p.id);
      }
      return;
    }

    p.ammo--;
    p.fireCd = Math.max(4, Math.round(w.rate * tm.rateM));
    p.shootTimer = 8;
    emit(S, w.snd, p.x + p.dir * 8, p.y - 12, p.id);

    const mx = p.x + p.dir * 9;
    const my = p.crouch ? p.y - 7 : p.y - 12;

    if (w.lob) {
      S.dynamites.push({
        id: S.nextId++,
        owner: p.id,
        x: mx,
        y: my - 2,
        vx: p.dir * w.speed + p.vx * 0.35,
        vy: -4.4,
        fuse: w.fuse,
        bounces: w.bounces,
        blastR: w.blastR * tm.blastM,
        kbM: tm.kbM,
        angle: 0
      });
    } else {
      const n = w.pellets || 1;
      for (let i = 0; i < n; i++) {
        let ang = p.dir > 0 ? 0 : Math.PI;
        if (n > 1) {
          const t = (i / (n - 1)) - 0.5;
          ang += t * w.spread * 2;
        } else if (w.spread > 0) {
          ang += (randf(S) - 0.5) * w.spread * 2;
        }
        S.bullets.push({
          id: S.nextId++,
          owner: p.id,
          weapon: w.id,
          x: mx,
          y: my,
          vx: Math.cos(ang) * w.speed,
          vy: Math.sin(ang) * w.speed,
          dmg: w.dmg,
          woodDmg: w.woodDmg,
          pierceWood: w.pierceWood,
          kb: w.knockback * tm.kbM,
          bouncesLeft: w.bounces,
          bounced: false,
          color: w.color,
          life: 110
        });
      }
    }

    // Recoil nudge for heavy guns
    if (w.id === 'shotgun' || w.id === 'golden') p.vx -= p.dir * 1.1;

    // Auto-switch back to Six-Shooter if pickup ran dry
    if (p.ammo <= 0 && !w.infinite) {
      p.weapon = 'revolver';
      p.ammo = 6;
      p.reloadTimer = 0;
    }
  }

  function updatePlayer(S, p, inp) {
    if (!p.alive) {
      if (S.mode === 'bounty' && p.respawnTimer > 0) {
        p.respawnTimer--;
        if (p.respawnTimer === 0) {
          spawnPlayer(S, p, (p.id + S.tick) % S.arena.spawns.length);
        }
      }
      return;
    }

    const tm = traitMult(p, S.wildTraits);
    if (p.invuln > 0) p.invuln--;
    if (p.hurtTimer > 0) p.hurtTimer--;
    if (p.shootTimer > 0) p.shootTimer--;
    if (p.fireCd > 0) p.fireCd--;
    if (p.rollCd > 0) p.rollCd--;
    if (p.dropTimer > 0) p.dropTimer--;
    if (p.cactusCd > 0) p.cactusCd--;
    if (p.cartCd > 0) p.cartCd--;

    // Reload tick
    if (p.reloadTimer > 0) {
      p.reloadTimer--;
      if (p.reloadTimer === 0 && p.weapon === 'revolver') {
        p.ammo = 6;
        emit(S, 'reload', p.x, p.y - 12, p.id);
      }
    }

    const canAct = S.countdown <= 0 && !S.matchOver && S.roundOver === 0;
    const mx = canAct ? (inp.mx || 0) : 0;
    const wantJump = canAct && !!inp.jump;
    const wantCrouch = canAct && !!inp.crouch;
    const wantShoot = canAct && !!inp.shoot;
    const wantRoll = canAct && !!inp.roll;

    const jumpEdge = wantJump && !p.prevJump;
    const rollEdge = wantRoll && !p.prevRoll;
    p.prevJump = wantJump;
    p.prevRoll = wantRoll;
    p.prevShoot = wantShoot;

    if (mx !== 0 && p.rollTimer <= 0) p.dir = mx > 0 ? 1 : -1;

    // Dive-roll start
    if (rollEdge && p.rollCd <= 0 && p.rollTimer <= 0) {
      p.rollTimer = tm.rollLen;
      p.rollCd = tm.rollCd;
      p.invuln = Math.max(p.invuln, 12);
      p.vx = p.dir * 4.4;
      if (p.weapon === 'revolver' && p.ammo < 6) {
        p.ammo = Math.min(6, p.ammo + 2);
        p.reloadTimer = 0;
      }
      emit(S, 'roll', p.x, p.y - 6, p.id);
    }

    // Horizontal movement
    if (p.rollTimer > 0) {
      p.rollTimer--;
      p.crouch = true;
      p.vx = p.dir * 4.0;
    } else {
      p.crouch = wantCrouch && p.onGround;
      const accel = p.onGround ? 0.62 : tm.airAccel;
      const fric = p.onGround ? 0.78 : 0.90;
      if (mx !== 0 && !p.crouch) {
        p.vx += mx * accel;
        if (Math.abs(p.vx) > tm.speed) p.vx = Math.sign(p.vx) * tm.speed;
      } else {
        p.vx *= fric;
        if (Math.abs(p.vx) < 0.08) p.vx = 0;
      }
    }

    // Jump & drop-through
    if (jumpEdge) p.jumpBuf = 6;
    else if (p.jumpBuf > 0) p.jumpBuf--;

    if (p.onGround) p.coyote = 5;
    else if (p.coyote > 0) p.coyote--;

    if (p.jumpBuf > 0 && p.rollTimer <= 0) {
      if (wantCrouch && p.onPlank) {
        p.dropTimer = 10;
        p.onGround = false;
        p.onPlank = false;
        p.y += 2;
        p.jumpBuf = 0;
        p.coyote = 0;
      } else if (p.coyote > 0) {
        p.vy = -tm.jump;
        p.onGround = false;
        p.onPlank = false;
        p.coyote = 0;
        p.jumpBuf = 0;
        emit(S, 'jump', p.x, p.y, p.id);
      }
    }
    if (!wantJump && p.vy < -2.6) p.vy *= 0.65;

    // Gravity
    p.vy = Math.min(MAX_FALL, p.vy + GRAV);

    // Move X & resolve solid collisions
    p.x += p.vx;
    const hNow = (p.crouch || p.rollTimer > 0) ? PH_CROUCH : PH_STAND;

    // Classic Duel / Border centre divider
    if (S.gimmick && S.gimmick.type === 'border') {
      const dx = S.gimmick.dividerX;
      if (p.team === 0 && p.x + PW / 2 > dx - 3) { p.x = dx - 3 - PW / 2; p.vx = 0; }
      if (p.team === 1 && p.x - PW / 2 < dx + 3) { p.x = dx + 3 + PW / 2; p.vx = 0; }
    }

    for (const s of S.arena.solids) {
      if (aabb(p.x - PW / 2, p.y - hNow, PW, hNow, s.x, s.y, s.w, s.h)) {
        if (p.vx > 0) p.x = s.x - PW / 2;
        else if (p.vx < 0) p.x = s.x + s.w + PW / 2;
        p.vx = 0;
      }
    }
    for (const pr of S.props) {
      if (!pr.alive || !pr.solid) continue;
      if (aabb(p.x - PW / 2, p.y - hNow, PW, hNow, pr.x, pr.y, pr.w, pr.h)) {
        if (p.vx > 0) p.x = pr.x - PW / 2;
        else if (p.vx < 0) p.x = pr.x + pr.w + PW / 2;
        p.vx = 0;
      }
    }

    // Clamp screen edges (except Runaway Train where ends are lethal!)
    if (!S.arena.lethalBottom) {
      if (p.x < 10) { p.x = 10; p.vx = 0; }
      if (p.x > W - 10) { p.x = W - 10; p.vx = 0; }
    }

    // Move Y & resolve solid + one-way plank collisions
    const prevY = p.y;
    p.y += p.vy;
    p.onGround = false;
    p.onPlank = false;

    for (const s of S.arena.solids) {
      if (aabb(p.x - PW / 2, p.y - hNow, PW, hNow, s.x, s.y, s.w, s.h)) {
        if (p.vy >= 0) {
          p.y = s.y;
          p.vy = 0;
          p.onGround = true;
        } else {
          p.y = s.y + s.h + hNow;
          p.vy = 0;
        }
      }
    }
    for (const pr of S.props) {
      if (!pr.alive || !pr.solid) continue;
      if (aabb(p.x - PW / 2, p.y - hNow, PW, hNow, pr.x, pr.y, pr.w, pr.h)) {
        if (p.vy >= 0 && prevY <= pr.y + 4) {
          p.y = pr.y;
          p.vy = 0;
          p.onGround = true;
        } else if (p.vy < 0) {
          p.y = pr.y + pr.h + hNow;
          p.vy = 0;
        }
      }
    }
    // One-way planks
    if (p.vy >= 0 && p.dropTimer <= 0) {
      for (const pl of S.arena.planks) {
        if (p.x + PW / 2 > pl.x && p.x - PW / 2 < pl.x + pl.w && prevY <= pl.y + 2 && p.y >= pl.y) {
          p.y = pl.y;
          p.vy = 0;
          p.onGround = true;
          p.onPlank = true;
        }
      }
      // Canyon rope bridge segments
      if (S.gimmick && S.gimmick.type === 'canyon') {
        for (const seg of S.gimmick.bridge) {
          if (!seg.alive) continue;
          if (p.x + PW / 2 > seg.x && p.x - PW / 2 < seg.x + seg.w && prevY <= seg.y + 3 && p.y >= seg.y) {
            p.y = seg.y;
            p.vy = 0;
            p.onGround = true;
            p.onPlank = true;
          }
        }
      }
    }

    // Lethal bottom (Runaway Train / Cactus Canyon)
    if (p.y > H + 24) {
      damagePlayer(S, p, 99, -1, 0, 0);
      return;
    }

    // Cactus prick
    for (const pr of S.props) {
      if (!pr.alive || !pr.cactus) continue;
      if (p.cactusCd <= 0 && aabb(p.x - PW / 2, p.y - hNow, PW, hNow, pr.x + 2, pr.y + 2, pr.w - 4, pr.h - 2)) {
        p.cactusCd = 36;
        const push = p.x < pr.x + pr.w / 2 ? -3.4 : 3.4;
        damagePlayer(S, p, 1, -1, push, -3.4);
      }
    }

    // Shooting
    if (wantShoot && p.fireCd <= 0 && p.rollTimer <= 0 && p.reloadTimer <= 0) {
      fireWeapon(S, p);
    }

    // Weapon crate pickup
    const pb = playerBox(p);
    for (const cr of S.crates) {
      if (!cr.alive) continue;
      if (aabb(pb.x, pb.y, pb.w, pb.h, cr.x - 7, cr.y - 10, 14, 10)) {
        if (p.weapon === 'revolver' || wantCrouch) {
          const w = SIM.weaponById(cr.weapon);
          p.weapon = w.id;
          p.ammo = w.ammo;
          p.reloadTimer = 0;
          cr.alive = false;
          emit(S, 'pickup', p.x, p.y - 12, p.id);
        }
      }
    }

    // Bounty bag pickup
    for (const b of S.bounties) {
      if (b.life <= 0) continue;
      if (aabb(pb.x, pb.y, pb.w, pb.h, b.x - 7, b.y - 10, 14, 10)) {
        p.gold += b.value;
        b.life = 0;
        emit(S, 'bounty_pick', b.x, b.y, b.value);
      }
    }

    // Animation state
    if (!p.alive) p.anim = 'ko';
    else if (p.rollTimer > 0) p.anim = 'roll';
    else if (p.hurtTimer > 0) p.anim = 'hurt';
    else if (p.shootTimer > 0) p.anim = 'shoot';
    else if (!p.onGround) p.anim = 'jump';
    else if (p.crouch) p.anim = 'crouch';
    else if (Math.abs(p.vx) > 0.35) p.anim = 'run';
    else p.anim = 'idle';
  }

  function updateBullets(S) {
    for (let i = S.bullets.length - 1; i >= 0; i--) {
      const b = S.bullets[i];
      b.life--;
      if (b.life <= 0 || b.x < -12 || b.x > W + 12 || b.y < -12 || b.y > H + 12) {
        S.bullets.splice(i, 1);
        continue;
      }

      const ox = b.x, oy = b.y;
      b.x += b.vx;
      b.y += b.vy;

      // Check Saloon chandelier rope
      if (S.gimmick && S.gimmick.type === 'chandelier' && S.gimmick.state === 'hanging') {
        if (b.x >= S.gimmick.x - 6 && b.x <= S.gimmick.x + 6 && b.y >= S.gimmick.ropeTop && b.y <= S.gimmick.y) {
          S.gimmick.state = 'falling';
          S.gimmick.vy = 0.5;
          emit(S, 'ricochet', S.gimmick.x, b.y);
          S.bullets.splice(i, 1);
          continue;
        }
      }

      // Check Main Street brass bell ricochet
      if (S.gimmick && S.gimmick.type === 'bell') {
        const dx = b.x - S.gimmick.x, dy = b.y - S.gimmick.y;
        if (dx * dx + dy * dy <= S.gimmick.r * S.gimmick.r) {
          b.vx = -b.vx * 0.55 + (dx > 0 ? 1.5 : -1.5);
          b.vy = Math.abs(b.vy) + 4.0;
          b.bounced = true;
          b.y = S.gimmick.y + S.gimmick.r + 2;
          S.gimmick.swing = 22;
          emit(S, 'bell_clang', S.gimmick.x, S.gimmick.y);
        }
      }

      // Check Canyon angled rock bumpers
      if (S.gimmick && S.gimmick.type === 'canyon') {
        for (const bm of S.gimmick.bumpers) {
          if (b.x >= bm.x && b.x <= bm.x + bm.w && b.y >= bm.y && b.y <= bm.y + bm.h) {
            if (b.bouncesLeft > 0) {
              const dot = b.vx * bm.nx + b.vy * bm.ny;
              b.vx -= 2 * dot * bm.nx;
              b.vy -= 2 * dot * bm.ny;
              b.x = ox + b.vx * 0.5;
              b.y = oy + b.vy * 0.5;
              b.bouncesLeft--;
              b.bounced = true;
              emit(S, 'ricochet', b.x, b.y);
            } else {
              b.life = 0;
            }
          }
        }
        // Canyon rope bridge segments
        for (const seg of S.gimmick.bridge) {
          if (!seg.alive) continue;
          if (b.x >= seg.x && b.x <= seg.x + seg.w && b.y >= seg.y - 2 && b.y <= seg.y + seg.h) {
            seg.hp -= b.woodDmg;
            if (seg.hp <= 0) { seg.alive = false; emit(S, 'crate_break', seg.x + seg.w / 2, seg.y); }
            if (!b.pierceWood) b.life = 0;
          }
        }
      }

      // Check Gold Mine iron minecart ricochet
      if (S.gimmick && S.gimmick.type === 'minecart') {
        const mc = S.gimmick;
        if (b.x >= mc.x - mc.w / 2 && b.x <= mc.x + mc.w / 2 && b.y >= mc.y - mc.h && b.y <= mc.y) {
          if (b.bouncesLeft > 0) {
            b.vx = -b.vx;
            b.vy = -1.6;
            b.bouncesLeft--;
            b.bounced = true;
            emit(S, 'ricochet', b.x, b.y);
          } else {
            b.life = 0;
          }
        }
      }

      // Check solid walls/floors
      let hitSolid = false;
      for (const s of S.arena.solids) {
        if (b.x >= s.x && b.x <= s.x + s.w && b.y >= s.y && b.y <= s.y + s.h) {
          if (b.bouncesLeft > 0 && (s.mat === 'stone' || s.mat === 'metal')) {
            const fromLeftOrRight = oy >= s.y && oy <= s.y + s.h;
            if (fromLeftOrRight) b.vx = -b.vx;
            else b.vy = -b.vy;
            b.x = ox; b.y = oy;
            b.bouncesLeft--;
            b.bounced = true;
            emit(S, 'ricochet', b.x, b.y);
          } else {
            hitSolid = true;
          }
          break;
        }
      }
      if (hitSolid || b.life <= 0) { S.bullets.splice(i, 1); continue; }

      // Check destructible props
      let hitProp = false;
      for (const pr of S.props) {
        if (!pr.alive || pr.cactus) continue;
        if (b.x >= pr.x && b.x <= pr.x + pr.w && b.y >= pr.y && b.y <= pr.y + pr.h) {
          damageProp(S, pr, b.woodDmg, b.owner);
          if (!(b.pierceWood && pr.wood)) { hitProp = true; break; }
        }
      }
      if (hitProp) { S.bullets.splice(i, 1); continue; }

      // Check players (bounced bullets can hit anyone including shooter!)
      let hitPlayer = false;
      for (const p of S.players) {
        if (!p.alive) continue;
        if (!b.bounced && p.id === b.owner) continue;
        if (S.mode === 'duel' && !b.bounced && S.players[b.owner] && p.team === S.players[b.owner].team) continue;
        const pb = playerBox(p);
        if (b.x >= pb.x && b.x <= pb.x + pb.w && b.y >= pb.y && b.y <= pb.y + pb.h) {
          if (p.invuln > 0) continue; // dive-roll bullet dodge!
          damagePlayer(S, p, b.dmg, b.owner, Math.sign(b.vx) * b.kb, -1.2);
          hitPlayer = true;
          break;
        }
      }
      if (hitPlayer) { S.bullets.splice(i, 1); continue; }
    }
  }

  function updateDynamites(S) {
    for (let i = S.dynamites.length - 1; i >= 0; i--) {
      const d = S.dynamites[i];
      d.fuse--;
      d.vy = Math.min(MAX_FALL, d.vy + 0.24);
      d.x += d.vx;
      d.y += d.vy;
      d.angle += d.vx * 0.08;

      if (d.fuse === 36) emit(S, 'fuse', d.x, d.y);

      for (const s of S.arena.solids) {
        if (d.x >= s.x && d.x <= s.x + s.w && d.y >= s.y && d.y <= s.y + s.h) {
          if (d.bounces > 0) {
            d.y = s.y - 2;
            d.vy = -Math.abs(d.vy) * 0.5;
            d.vx *= 0.6;
            d.bounces--;
          } else {
            d.vx = 0; d.vy = 0; d.y = s.y - 2;
          }
        }
      }

      if (d.fuse <= 0 || d.y > H + 30) {
        if (d.y <= H + 30) explode(S, d.x, d.y, d.blastR, 3, d.owner, d.kbM);
        S.dynamites.splice(i, 1);
      }
    }
  }

  function updateGimmicks(S) {
    const g = S.gimmick;
    if (!g) return;

    if (g.type === 'chandelier' && g.state === 'falling') {
      g.vy = Math.min(MAX_FALL, g.vy + 0.36);
      g.y += g.vy;
      for (const p of S.players) {
        if (!p.alive) continue;
        const pb = playerBox(p);
        if (aabb(g.x - 12, g.y - 6, 24, 12, pb.x, pb.y, pb.w, pb.h)) {
          damagePlayer(S, p, 3, -1, 0, 2);
        }
      }
      if (g.y >= 238) {
        g.state = 'broken';
        emit(S, 'chandelier', g.x, g.y);
        explode(S, g.x, g.y, 38, 3, -1, 1);
      }
    } else if (g.type === 'bell') {
      if (g.swing > 0) g.swing--;
    } else if (g.type === 'steam') {
      g.timer = (g.timer + 1) % 150;
      g.warn = g.timer >= 95 && g.timer < 114;
      const wasActive = g.active;
      g.active = g.timer >= 114;
      if (g.active && !wasActive) emit(S, 'steam', 240, 200);
      if (g.active) {
        for (const v of g.vents) {
          for (const p of S.players) {
            if (!p.alive) continue;
            if (Math.abs(p.x - v.x) < 16 && p.y <= v.y + 16 && p.y >= v.y - 120) {
              p.vy = -9.0;
              p.onGround = false;
            }
          }
        }
      }
    } else if (g.type === 'minecart') {
      g.x += g.dir * g.speed;
      if (g.x >= g.maxX) { g.x = g.maxX; g.dir = -1; }
      if (g.x <= g.minX) { g.x = g.minX; g.dir = 1; }
      for (const p of S.players) {
        if (!p.alive || p.cartCd > 0) continue;
        const pb = playerBox(p);
        if (aabb(g.x - g.w / 2, g.y - g.h, g.w, g.h, pb.x, pb.y, pb.w, pb.h)) {
          p.cartCd = 36;
          damagePlayer(S, p, 1, -1, g.dir * 4.5, -3.6);
        }
      }
    } else if (g.type === 'border') {
      if (S.roundTick % 260 === 90 && S.tumbleweeds.length < 2) {
        const left = randInt(S, 2) === 0;
        S.tumbleweeds.push({ x: left ? -10 : W + 10, y: 238, vx: left ? 1.1 : -1.1, angle: 0 });
      }
      for (let i = S.tumbleweeds.length - 1; i >= 0; i--) {
        const t = S.tumbleweeds[i];
        t.x += t.vx;
        t.angle += t.vx * 0.12;
        t.y = 238 - Math.abs(Math.sin(t.x * 0.06)) * 5;
        if (t.x < -20 || t.x > W + 20) S.tumbleweeds.splice(i, 1);
      }
    }
  }

  function updateCratesAndProps(S) {
    // Periodic weapon crate drops
    if (S.roundTick >= S.nextCrateTick && S.crates.filter(c => c.alive).length < 2) {
      const zones = S.arena.crateZones || [120, 240, 360];
      const cx = zones[randInt(S, zones.length)];
      S.crates.push({
        id: S.nextId++,
        x: cx,
        y: -14,
        vy: 0.9,
        weapon: weaponPoolPick(S),
        chute: true,
        alive: true,
        life: 900
      });
      emit(S, 'crate_drop', cx, 10);
      S.nextCrateTick = S.roundTick + 540 + randInt(S, 180);
    }

    // High Noon TNT barrel drops
    if (S.highNoon && S.roundTick >= S.nextTntDrop) {
      const side = randInt(S, 2) === 0 ? 52 : W - 52;
      S.props.push(makeProp({ kind: 'tnt', x: side, y: 40 }, S.nextId++));
      S.nextTntDrop = S.roundTick + 240;
    }

    // Update falling crates
    for (let i = S.crates.length - 1; i >= 0; i--) {
      const cr = S.crates[i];
      if (!cr.alive || --cr.life <= 0) { S.crates.splice(i, 1); continue; }
      if (cr.chute) {
        cr.y += 0.9;
      } else {
        cr.vy = Math.min(MAX_FALL, cr.vy + GRAV);
        cr.y += cr.vy;
      }
      // Land on solids or planks
      for (const s of S.arena.solids) {
        if (cr.x >= s.x && cr.x <= s.x + s.w && cr.y >= s.y && cr.y <= s.y + 14) {
          cr.y = s.y; cr.vy = 0; cr.chute = false;
        }
      }
      for (const pl of S.arena.planks) {
        if (cr.x >= pl.x && cr.x <= pl.x + pl.w && cr.y >= pl.y && cr.y <= pl.y + 8) {
          cr.y = pl.y; cr.vy = 0; cr.chute = false;
        }
      }
      if (cr.y > H + 20) S.crates.splice(i, 1);
    }

    // Update bounty bags
    for (let i = S.bounties.length - 1; i >= 0; i--) {
      const b = S.bounties[i];
      if (--b.life <= 0) { S.bounties.splice(i, 1); continue; }
      b.vy = Math.min(MAX_FALL, b.vy + 0.25);
      b.x += b.vx;
      b.y += b.vy;
      b.vx *= 0.92;
      for (const s of S.arena.solids) {
        if (b.x >= s.x && b.x <= s.x + s.w && b.y >= s.y && b.y <= s.y + 14) {
          b.y = s.y; b.vy = 0;
        }
      }
      if (b.y > H + 20) S.bounties.splice(i, 1);
    }

    // Update flying hats
    for (let i = S.hats.length - 1; i >= 0; i--) {
      const h = S.hats[i];
      if (--h.life <= 0) { S.hats.splice(i, 1); continue; }
      h.vy = Math.min(MAX_FALL, h.vy + 0.22);
      h.x += h.vx;
      h.y += h.vy;
      h.angle += h.vAngle;
      for (const s of S.arena.solids) {
        if (h.x >= s.x && h.x <= s.x + s.w && h.y >= s.y - 3 && h.y <= s.y + 10 && h.vy > 0) {
          h.y = s.y - 3;
          h.vy = -h.vy * 0.45;
          h.vx *= 0.72;
          h.vAngle *= 0.6;
          if (Math.abs(h.vy) < 0.4) { h.vy = 0; h.vAngle = 0; }
        }
      }
      if (h.y > H + 30) S.hats.splice(i, 1);
    }

    // Prop flash decay & falling TNT
    for (const pr of S.props) {
      if (!pr.alive) continue;
      if (pr.flash > 0) pr.flash--;
    }
  }

  // Smart deterministic bot AI
  SIM.botInput = function (S, p) {
    const out = { mx: 0, jump: false, crouch: false, shoot: false, roll: false };
    if (!p.alive || S.countdown > 0) return out;

    // Avoid lethal gaps on Train/Canyon
    if (S.arena.lethalBottom) {
      const aheadX = p.x + p.dir * 16;
      let groundAhead = false;
      for (const s of S.arena.solids) {
        if (aheadX >= s.x + 2 && aheadX <= s.x + s.w - 2 && s.y >= p.y - 6) { groundAhead = true; break; }
      }
      if (!groundAhead && S.gimmick && S.gimmick.type === 'canyon') {
        for (const seg of S.gimmick.bridge) {
          if (seg.alive && aheadX >= seg.x && aheadX <= seg.x + seg.w) { groundAhead = true; break; }
        }
      }
      if (!groundAhead && p.onGround) {
        out.jump = true;
      }
    }

    // Dodge incoming bullets
    for (const b of S.bullets) {
      if (b.owner === p.id && !b.bounced) continue;
      const dx = p.x - b.x, dy = (p.y - 10) - b.y;
      if (Math.abs(dy) < 16 && Math.abs(dx) < 62 && Math.sign(b.vx) === Math.sign(dx)) {
        if (p.rollCd <= 0) { out.roll = true; return out; }
        if (p.onGround) { out.crouch = true; return out; }
      }
    }

    // Find nearest enemy
    let target = null, bestD = 9999;
    for (const o of S.players) {
      if (!o.alive || o.id === p.id) continue;
      if (S.mode === 'duel' && o.team === p.team) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d < bestD) { bestD = d; target = o; }
    }

    // Seek bounty bag in Bounty Hunt if close
    let goalX = target ? target.x : 240;
    let goalY = target ? target.y : 200;
    if (S.mode === 'bounty' && S.bounties.length) {
      let bestB = null, bd = 140;
      for (const b of S.bounties) {
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < bd) { bd = d; bestB = b; }
      }
      if (bestB) { goalX = bestB.x; goalY = bestB.y; }
    } else if (p.weapon === 'revolver' && S.crates.length) {
      for (const cr of S.crates) {
        if (!cr.chute && Math.hypot(cr.x - p.x, cr.y - p.y) < 110) {
          goalX = cr.x; goalY = cr.y; break;
        }
      }
    }

    // Respect Border divider
    if (S.gimmick && S.gimmick.type === 'border') {
      goalX = p.team === 0 ? Math.min(200, Math.max(40, goalX)) : Math.max(280, Math.min(440, goalX));
    }

    const dx = goalX - p.x;
    const dy = goalY - p.y;
    if (Math.abs(dx) > 28) out.mx = Math.sign(dx);
    else if (target && Math.abs(target.x - p.x) < 40 && S.mode !== 'duel') out.mx = -Math.sign(target.x - p.x);

    if (dy < -24 && p.onGround && (S.tick + p.id * 17) % 28 === 0) out.jump = true;
    if (dy > 30 && p.onPlank && (S.tick + p.id * 13) % 40 === 0) { out.crouch = true; out.jump = true; }

    // Shoot when roughly aligned horizontally with enemy
    if (target) {
      const tdx = target.x - p.x, tdy = target.y - p.y;
      if (Math.abs(tdy) < 22 || (p.weapon === 'dynamite' && Math.abs(tdx) < 160)) {
        if (Math.sign(tdx) !== 0 && Math.sign(tdx) !== p.dir) {
          out.mx = Math.sign(tdx);
        } else if (p.fireCd <= 0) {
          out.shoot = true;
        }
      }
    }
    return out;
  };

  function checkRoundAndMatch(S) {
    if (S.matchOver) return;

    if (S.mode === 'bounty') {
      if (S.countdown <= 0 && S.timeLeft > 0) {
        S.timeLeft--;
        if (S.timeLeft === 0) {
          let best = -1, winId = 0;
          for (const p of S.players) {
            if (p.gold > best) { best = p.gold; winId = p.id; }
          }
          S.matchOver = true;
          S.matchWinner = winId;
          emit(S, 'match_win', W / 2, H / 2, winId);
        }
      }
      return;
    }

    // High Noon Sudden Death in Showdown
    if (S.mode === 'showdown' && !S.highNoon && S.roundTick >= HIGH_NOON_TICK && S.roundOver === 0) {
      S.highNoon = true;
      emit(S, 'high_noon', W / 2, 40);
      for (const p of S.players) {
        if (p.alive) {
          p.hp = 1;
          popHat(S, p, -p.dir);
        }
      }
    }

    // Round end check (Showdown & Classic Duel)
    if (S.roundOver > 0) {
      S.roundOver--;
      if (S.roundOver === 0) {
        if (S.roundWinner >= 0) {
          if (S.mode === 'duel') {
            for (const p of S.players) {
              if (p.team === S.roundWinner) p.stars++;
            }
            const winnerP = S.players.find(p => p.team === S.roundWinner);
            if (winnerP && winnerP.stars >= S.winStars) {
              S.matchOver = true;
              S.matchWinner = S.roundWinner;
              emit(S, 'match_win', W / 2, H / 2, S.roundWinner);
              return;
            }
          } else {
            const wp = S.players[S.roundWinner];
            if (wp) {
              wp.stars++;
              if (wp.stars >= S.winStars) {
                S.matchOver = true;
                S.matchWinner = wp.id;
                emit(S, 'match_win', W / 2, H / 2, wp.id);
                return;
              }
            }
          }
        }
        S.round++;
        const nextArena = S.mode === 'duel' ? 5 : ((S.arenaIdx + 1) % DATA.arenas.length);
        loadRound(S, nextArena);
      }
      return;
    }

    const alive = S.players.filter(p => p.alive);
    if (S.mode === 'duel') {
      const teams = new Set(alive.map(p => p.team));
      if (teams.size <= 1) {
        S.roundOver = 75;
        S.roundWinner = alive.length ? alive[0].team : -1;
        emit(S, 'round_win', W / 2, H / 2, S.roundWinner);
      }
    } else {
      if (alive.length <= 1) {
        S.roundOver = 75;
        S.roundWinner = alive.length ? alive[0].id : -1;
        emit(S, 'round_win', W / 2, H / 2, S.roundWinner);
      }
    }
  }

  // Advance simulation by one 60 Hz step
  SIM.step = function (S, inputs) {
    if (!S || S.matchOver) return;
    S.tick++;

    if (S.hitStop > 0) {
      S.hitStop--;
      return;
    }

    if (S.countdown > 0) {
      if (S.countdown === 60 || S.countdown === 30) emit(S, 'draw_beep', W / 2, H / 2);
      S.countdown--;
      if (S.countdown === 0) emit(S, 'draw_go', W / 2, H / 2);
    } else {
      S.roundTick++;
    }

    for (let i = 0; i < S.players.length; i++) {
      const p = S.players[i];
      const inp = p.bot ? SIM.botInput(S, p) : ((inputs && inputs[i]) || {});
      updatePlayer(S, p, inp);
    }

    updateBullets(S);
    updateDynamites(S);
    updateGimmicks(S);
    updateCratesAndProps(S);
    checkRoundAndMatch(S);
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = BB;
})();
