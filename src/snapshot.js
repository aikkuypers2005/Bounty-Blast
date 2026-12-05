// Compact 20 Hz network snapshots for online play (host -> guests).
(function () {
  const BB = window.BB = window.BB || {};
  const SN = BB.snapshot = {};
  const r1 = v => Math.round(v * 10) / 10;

  SN.pack = function (S) {
    return {
      t: S.tick,
      r: S.round,
      rt: S.roundTick,
      cd: S.countdown,
      m: S.mode,
      ws: S.winStars,
      wt: S.wildTraits ? 1 : 0,
      tl: S.timeLeft,
      mo: S.matchOver ? 1 : 0,
      mw: S.matchWinner,
      ro: S.roundOver,
      rw: S.roundWinner,
      hn: S.highNoon ? 1 : 0,
      ai: S.arenaIdx,
      evN: S.evN,
      evs: S.evs.slice(-16),
      g: S.gimmick,
      ps: S.players.map(p => [
        p.id, p.cowboyId, p.name, p.team, r1(p.x), r1(p.y), p.dir, p.hp, p.maxHp,
        p.alive ? 1 : 0, p.hasHat ? 1 : 0, p.crouch ? 1 : 0, p.invuln, p.hurtTimer,
        p.weapon, p.ammo, p.reloadTimer, p.stars, p.gold, p.kills, p.deaths, p.anim
      ]),
      pr: S.props.filter(x => x.alive).map(x => [x.id, x.kind, Math.round(x.x), Math.round(x.y), x.w, x.h, x.hp, x.flash]),
      bu: S.bullets.map(b => [r1(b.x), r1(b.y), r1(b.vx), r1(b.vy), b.weapon, b.color]),
      dy: S.dynamites.map(d => [r1(d.x), r1(d.y), r1(d.angle)]),
      cr: S.crates.filter(c => c.alive).map(c => [r1(c.x), r1(c.y), c.weapon, c.chute ? 1 : 0]),
      bo: S.bounties.map(b => [b.id, r1(b.x), r1(b.y), b.value]),
      ha: S.hats.map(h => [h.cowboyId, r1(h.x), r1(h.y), r1(h.angle)]),
      tw: S.tumbleweeds.map(t => [r1(t.x), r1(t.y), r1(t.angle)])
    };
  };

  SN.unpack = function (c) {
    const arenas = BB.sim.getData().arenas;
    const S = {
      tick: c.t,
      round: c.r,
      roundTick: c.rt,
      countdown: c.cd,
      mode: c.m,
      winStars: c.ws,
      wildTraits: !!c.wt,
      timeLeft: c.tl,
      matchOver: !!c.mo,
      matchWinner: c.mw,
      roundOver: c.ro,
      roundWinner: c.rw,
      highNoon: !!c.hn,
      arenaIdx: c.ai,
      arena: arenas[c.ai % arenas.length],
      evN: c.evN,
      evs: c.evs || [],
      gimmick: c.g,
      players: c.ps.map(a => ({
        id: a[0], cowboyId: a[1], name: a[2], team: a[3], x: a[4], y: a[5], dir: a[6],
        hp: a[7], maxHp: a[8], alive: !!a[9], hasHat: !!a[10], crouch: !!a[11],
        invuln: a[12], hurtTimer: a[13], weapon: a[14], ammo: a[15], reloadTimer: a[16],
        stars: a[17], gold: a[18], kills: a[19], deaths: a[20], anim: a[21]
      })),
      props: c.pr.map(a => ({ id: a[0], kind: a[1], x: a[2], y: a[3], w: a[4], h: a[5], hp: a[6], flash: a[7], alive: true })),
      bullets: c.bu.map(a => ({ x: a[0], y: a[1], vx: a[2], vy: a[3], weapon: a[4], color: a[5] })),
      dynamites: c.dy.map(a => ({ x: a[0], y: a[1], angle: a[2] })),
      crates: c.cr.map(a => ({ x: a[0], y: a[1], weapon: a[2], chute: !!a[3], alive: true })),
      bounties: c.bo.map(a => ({ id: a[0], x: a[1], y: a[2], value: a[3] })),
      hats: c.ha.map(a => ({ cowboyId: a[0], x: a[1], y: a[2], angle: a[3] })),
      tumbleweeds: c.tw.map(a => ({ x: a[0], y: a[1], angle: a[2] }))
    };
    return S;
  };
})();
