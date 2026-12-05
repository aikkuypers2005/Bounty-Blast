// Main p5.js game loop, menus, local/online play, and test URL hooks for Bounty Blast.
(function () {
  const BB = window.BB = window.BB || {};
  const q = new URLSearchParams(location.search);
  const SHEET = Number(q.get('sheet') || 0);
  const DEBUG_AUDIO = q.get('debug') === 'audio';
  const AUTO_ROLE = q.get('role') || '';
  const AUTO_ROOM = (q.get('room') || '').toUpperCase();
  const AUTO_GUESTS = Math.max(1, Number(q.get('guests') || 1));
  const AUTO_PLAY = q.get('autoplay') === '1';
  const AUTO_ARENA = q.has('arena') ? Number(q.get('arena')) : 0;
  const AUTO_MODE = q.get('mode') || 'showdown';

  let ready = false;
  let screen = 'title'; // title | lobby | host | join | controls | play | pause | over
  let menuIdx = 0;
  let pauseIdx = 0;
  let codeBuf = AUTO_ROOM || '';
  let tick = 0;
  let S = null;
  let isOnline = false;
  let isHost = false;
  let remoteInputs = {};
  let localDevs = [];

  const lobby = {
    row: 0,
    modeIdx: 0,
    winStars: 5,
    wildTraits: false,
    arenaIdx: 0,
    bots: 1,
    slots: [] // { dev, devLabel, cowboyIdx }
  };

  function defaultLobby() {
    lobby.row = 0;
    lobby.slots = [{ dev: 'kb1', devLabel: BB.input.NAMES.kb1, cowboyIdx: 0 }];
    lobby.bots = 1;
  }

  function startLocalMatch() {
    const mode = BB.text.modes[lobby.modeIdx].id;
    const cowboys = BB.sim.getData().cowboys;
    const pDefs = [];
    localDevs = [];
    for (let i = 0; i < lobby.slots.length; i++) {
      const sl = lobby.slots[i];
      pDefs.push({ cowboyId: cowboys[sl.cowboyIdx].id, bot: false, name: 'P' + (i + 1) });
      localDevs.push(sl.dev);
    }
    const maxBots = Math.max(0, 4 - pDefs.length);
    const botCount = Math.min(maxBots, lobby.bots);
    for (let i = 0; i < botCount; i++) {
      const idx = pDefs.length;
      pDefs.push({ cowboyId: cowboys[idx % cowboys.length].id, bot: true, name: 'BOT' + (idx + 1) });
      localDevs.push(null);
    }
    if (pDefs.length < 2) {
      pDefs.push({ cowboyId: cowboys[1].id, bot: true, name: 'BOT2' });
      localDevs.push(null);
    }
    isOnline = false;
    isHost = false;
    S = BB.sim.create({
      mode,
      winStars: lobby.winStars,
      wildTraits: lobby.wildTraits,
      arenaIdx: mode === 'duel' ? 5 : lobby.arenaIdx,
      seed: (Date.now() & 0xfffffff) || 12345,
      players: pDefs
    });
    BB.fx.reset();
    BB.audio.reset();
    screen = 'play';
  }

  function startOnlineHostMatch() {
    const mode = BB.text.modes[lobby.modeIdx].id;
    const cowboys = BB.sim.getData().cowboys;
    const total = Math.max(2, Math.min(4, 1 + BB.net.count));
    const pDefs = [];
    for (let i = 0; i < total; i++) {
      pDefs.push({ cowboyId: cowboys[i % cowboys.length].id, bot: false, name: 'P' + (i + 1) });
    }
    isOnline = true;
    isHost = true;
    remoteInputs = {};
    BB.net.begin();
    S = BB.sim.create({
      mode,
      winStars: lobby.winStars,
      wildTraits: lobby.wildTraits,
      arenaIdx: mode === 'duel' ? 5 : lobby.arenaIdx,
      seed: 424242,
      players: pDefs
    });
    BB.fx.reset();
    BB.audio.reset();
    BB.net.send({ k: 's', c: BB.snapshot.pack(S) });
    screen = 'play';
  }

  function bindNet() {
    BB.net.onInput = (slot, d) => {
      remoteInputs[slot] = { mx: d.mx || 0, jump: !!d.jump, crouch: !!d.crouch, shoot: !!d.shoot, roll: !!d.roll };
    };
    BB.net.onLeave = (slot) => {
      if (S && S.players[slot]) S.players[slot].bot = true;
    };
    BB.net.onState = (compact) => {
      S = BB.snapshot.unpack(compact);
      if (screen === 'join' || screen === 'host') {
        isOnline = true;
        isHost = false;
        BB.fx.reset();
        BB.audio.reset();
        screen = 'play';
      }
      if (S.matchOver) screen = 'over';
    };
    BB.net.onBye = () => {
      BB.net.close();
      isOnline = false;
      screen = 'title';
    };
  }

  function loadAll() {
    const fontWait = (document.fonts && document.fonts.load)
      ? document.fonts.load("8px 'Press Start 2P'").then(() => document.fonts.load("64px 'Press Start 2P'")).catch(() => {})
      : Promise.resolve();
    return Promise.all([
      fetch('data/arenas.json').then(r => r.json()),
      fetch('data/weapons.json').then(r => r.json()),
      fetch('data/cowboys.json').then(r => r.json()),
      fetch('data/sprites.json').then(r => r.json()),
      fetch('data/sfx.json').then(r => r.json()),
      BB.draw.loadBackdrops(),
      fontWait
    ]).then(([arenas, weapons, cowboys, sprites, sfx]) => {
      BB.draw.clearText();
      BB.sim.initData(arenas, weapons, cowboys);
      BB.sprites.build(sprites);
      BB.audio.load(sfx);
      defaultLobby();
      bindNet();
      ready = true;

      if (AUTO_PLAY) {
        const cbs = cowboys;
        S = BB.sim.create({
          mode: AUTO_MODE,
          winStars: 5,
          wildTraits: q.get('traits') === '1',
          arenaIdx: AUTO_ARENA,
          seed: Number(q.get('seed') || 2026),
          players: [
            { cowboyId: cbs[0].id, bot: true, name: 'P1' },
            { cowboyId: cbs[1].id, bot: true, name: 'P2' },
            { cowboyId: cbs[2].id, bot: true, name: 'P3' },
            { cowboyId: cbs[5].id, bot: true, name: 'P4' }
          ]
        });
        S.countdown = 0;
        screen = 'play';
      } else if (AUTO_ROLE === 'host' && AUTO_ROOM) {
        screen = 'host';
        BB.net.host(AUTO_ROOM);
      } else if (AUTO_ROLE === 'guest' && AUTO_ROOM) {
        screen = 'join';
        codeBuf = AUTO_ROOM;
        BB.net.join(AUTO_ROOM);
      }
    });
  }

  function handleTitle(m) {
    if (m.up) { menuIdx = (menuIdx + 4) % 5; BB.audio.play('ui_move'); }
    if (m.down) { menuIdx = (menuIdx + 1) % 5; BB.audio.play('ui_move'); }
    let activate = m.ok;
    if (m.click && m.click.x >= 130 && m.click.x <= 350) {
      const idx = Math.floor((m.click.y - 100) / 24);
      if (idx >= 0 && idx < 5) { menuIdx = idx; activate = true; }
    }
    if (activate) {
      BB.audio.play('ui_ok');
      if (menuIdx === 0) { screen = 'lobby'; }
      else if (menuIdx === 1) { screen = 'host'; BB.net.host(); }
      else if (menuIdx === 2) { screen = 'join'; codeBuf = ''; BB.net.close(); }
      else if (menuIdx === 3) { screen = 'controls'; }
      else if (menuIdx === 4) { BB.audio.setOn(!BB.audio.on); }
    }
  }

  function handleLobby(m) {
    if (m.back) { BB.audio.play('ui_back'); screen = 'title'; return; }
    if (m.up) { lobby.row = (lobby.row + 4) % 5; BB.audio.play('ui_move'); }
    if (m.down) { lobby.row = (lobby.row + 1) % 5; BB.audio.play('ui_move'); }
    const dir = m.right ? 1 : m.left ? -1 : 0;
    if (dir !== 0) {
      BB.audio.play('ui_move');
      if (lobby.row === 0) lobby.modeIdx = (lobby.modeIdx + dir + 3) % 3;
      else if (lobby.row === 1) {
        const opts = [3, 5, 7];
        lobby.winStars = opts[(opts.indexOf(lobby.winStars) + dir + 3) % 3];
      } else if (lobby.row === 2) lobby.wildTraits = !lobby.wildTraits;
      else if (lobby.row === 3) lobby.arenaIdx = (lobby.arenaIdx + dir + 6) % 6;
      else if (lobby.row === 4) lobby.bots = Math.max(0, Math.min(3, lobby.bots + dir));
    }

    // Shoot button joins or cycles cowboy
    const joins = BB.input.joinPresses();
    const cowboys = BB.sim.getData().cowboys;
    for (const dev of joins) {
      const existing = lobby.slots.find(s => s.dev === dev);
      if (existing) {
        existing.cowboyIdx = (existing.cowboyIdx + 1) % cowboys.length;
        BB.audio.play('ui_move');
      } else if (lobby.slots.length < 4) {
        lobby.slots.push({ dev, devLabel: BB.input.NAMES[dev], cowboyIdx: lobby.slots.length % cowboys.length });
        BB.audio.play('ui_ok');
      }
    }

    if (m.click) {
      if (m.click.y >= 220 && m.click.y <= 248 && m.click.x >= 150 && m.click.x <= 330) {
        BB.audio.play('ui_ok');
        startLocalMatch();
        return;
      }
      // Click on settings rows
      if (m.click.y >= 30 && m.click.y <= 88) {
        const col = m.click.x >= 240 ? 1 : 0;
        const rInCol = Math.floor((m.click.y - 32) / 18);
        const r = col === 0 ? rInCol : 3 + rInCol;
        if (r >= 0 && r < 5 && (col === 0 ? rInCol < 3 : rInCol < 2)) {
          lobby.row = r;
          if (r === 0) lobby.modeIdx = (lobby.modeIdx + 1) % 3;
          else if (r === 1) lobby.winStars = lobby.winStars === 3 ? 5 : lobby.winStars === 5 ? 7 : 3;
          else if (r === 2) lobby.wildTraits = !lobby.wildTraits;
          else if (r === 3) lobby.arenaIdx = (lobby.arenaIdx + 1) % 6;
          else if (r === 4) lobby.bots = (lobby.bots + 1) % 4;
          BB.audio.play('ui_move');
        }
      }
    }

    if (m.start) {
      BB.audio.play('ui_ok');
      startLocalMatch();
    }
  }

  function handleHost(m) {
    if (m.back) { BB.net.close(); BB.audio.play('ui_back'); screen = 'title'; return; }
    if (m.left || m.right) { lobby.modeIdx = (lobby.modeIdx + 1) % 3; BB.audio.play('ui_move'); }
    if (AUTO_ROLE === 'host' && BB.net.status === 'ready' && BB.net.count >= AUTO_GUESTS && !BB.net.started) {
      startOnlineHostMatch();
      return;
    }
    if ((m.start || (m.click && m.click.y >= 224)) && BB.net.status === 'ready') {
      BB.audio.play('ui_ok');
      startOnlineHostMatch();
    }
  }

  function handleJoin(m) {
    if (m.back) { BB.net.close(); BB.audio.play('ui_back'); screen = 'title'; return; }
    const allowed = 'ABCDEFGHJKLMNPRSTUVWXYZ';
    for (const ch of m.typed) {
      if (ch === 'Backspace') codeBuf = codeBuf.slice(0, -1);
      else if (allowed.includes(ch.toUpperCase()) && codeBuf.length < 4) codeBuf += ch.toUpperCase();
    }
    if (m.click) {
      // 3x8 keypad hit-test
      const keys = 'ABCDEFGHJKLMNPRSTUVWXYZ<';
      for (let i = 0; i < 24; i++) {
        const col = i % 8, row = Math.floor(i / 8);
        const kx = 64 + col * 44, ky = 104 + row * 38;
        if (m.click.x >= kx && m.click.x <= kx + 38 && m.click.y >= ky && m.click.y <= ky + 30) {
          if (keys[i] === '<') codeBuf = codeBuf.slice(0, -1);
          else if (codeBuf.length < 4) codeBuf += keys[i];
          BB.audio.play('ui_move');
        }
      }
      if (m.click.y >= 220 && m.click.y <= 248 && codeBuf.length === 4) {
        BB.audio.play('ui_ok');
        BB.net.join(codeBuf);
      }
    }
    if (m.start && codeBuf.length === 4 && BB.net.status !== 'opening' && BB.net.status !== 'ready') {
      BB.audio.play('ui_ok');
      BB.net.join(codeBuf);
    }
  }

  function handlePause(m) {
    if (m.up) { pauseIdx = (pauseIdx + 2) % 3; BB.audio.play('ui_move'); }
    if (m.down) { pauseIdx = (pauseIdx + 1) % 3; BB.audio.play('ui_move'); }
    let act = m.ok;
    if (m.click && m.click.x >= 130 && m.click.x <= 350) {
      const idx = Math.floor((m.click.y - 110) / 24);
      if (idx >= 0 && idx < 3) { pauseIdx = idx; act = true; }
    }
    if (m.back) { screen = 'play'; return; }
    if (act) {
      BB.audio.play('ui_ok');
      if (pauseIdx === 0) screen = 'play';
      else if (pauseIdx === 1) BB.audio.setOn(!BB.audio.on);
      else {
        if (isOnline) {
          if (isHost) BB.net.send({ k: 'bye' });
          BB.net.close();
          isOnline = false;
        }
        screen = 'title';
      }
    }
  }

  // Expose state for tests (nettest.html, browser verification)
  BB.getState = () => ({ screen, tick, ready, S, net: BB.net, audio: BB.audio });

  window.setup = function () {
    const cv = createCanvas(480, 270);
    cv.id('game');
    cv.parent('stage');
    pixelDensity(1);
    frameRate(60);
    noSmooth();
    BB.draw.init(cv.elt.getContext('2d'));
    BB.touch.layout();
    loadAll();
  };

  window.draw = function () {
    tick++;
    if (!ready) {
      BB.draw.R(0, 0, 480, 270, '#120e18');
      BB.draw.T('LOADING BOUNTY BLAST...', 240, 128, '#ffe860', 'vt', 1, 1, true);
      return;
    }

    if (SHEET > 0) {
      BB.draw.drawSheet(SHEET, tick);
      return;
    }

    const m = BB.input.tick();

    if (screen === 'title') {
      BB.touch.setScreen('menu');
      handleTitle(m);
      BB.draw.drawTitle(menuIdx, BB.audio.on, tick);
    } else if (screen === 'lobby') {
      BB.touch.setScreen('lobby');
      handleLobby(m);
      BB.draw.drawLobby(lobby, tick);
    } else if (screen === 'host') {
      BB.touch.setScreen('menu');
      handleHost(m);
      BB.draw.drawOnlineHost(BB.net, lobby, tick);
    } else if (screen === 'join') {
      BB.touch.setScreen('menu');
      handleJoin(m);
      BB.draw.drawOnlineJoin(BB.net, codeBuf);
    } else if (screen === 'controls') {
      BB.touch.setScreen('menu');
      if (m.back || m.ok || m.click) { BB.audio.play('ui_back'); screen = 'title'; }
      BB.draw.drawControls();
    } else if (screen === 'play') {
      BB.touch.setScreen('play');
      if (m.pause) { pauseIdx = 0; screen = 'pause'; }
      if (!isOnline) {
        const inputs = [];
        for (let i = 0; i < S.players.length; i++) {
          const dev = localDevs[i];
          if (S.players[i].bot || !dev) inputs.push({});
          else inputs.push(lobby.slots.length === 1 ? BB.input.pollAll() : BB.input.poll(dev));
        }
        BB.sim.step(S, inputs);
        if (S.matchOver) screen = 'over';
      } else if (isHost) {
        const inputs = [BB.input.pollAll()];
        for (let i = 1; i < S.players.length; i++) inputs.push(remoteInputs[i] || {});
        BB.sim.step(S, inputs);
        if (S.tick % 3 === 0 || S.matchOver) BB.net.send({ k: 's', c: BB.snapshot.pack(S) });
        if (S.matchOver) screen = 'over';
      } else {
        // Online guest
        const inp = BB.input.pollAll();
        BB.net.send({ k: 'i', mx: inp.mx, jump: inp.jump, crouch: inp.crouch, shoot: inp.shoot, roll: inp.roll });
      }
      BB.fx.consume(S);
      BB.fx.update();
      BB.audio.events(S);
      BB.draw.drawWorld(S);
    } else if (screen === 'pause') {
      BB.touch.setScreen('menu');
      if (isOnline && isHost) {
        // Keep host simulation paused only in local play; online keeps stepping so guests don't freeze
        const inputs = [{}];
        for (let i = 1; i < S.players.length; i++) inputs.push(remoteInputs[i] || {});
        BB.sim.step(S, inputs);
        if (S.tick % 3 === 0) BB.net.send({ k: 's', c: BB.snapshot.pack(S) });
      }
      handlePause(m);
      if (S) BB.draw.drawWorld(S);
      BB.draw.drawPause(pauseIdx, BB.audio.on, isOnline && !isHost);
    } else if (screen === 'over') {
      BB.touch.setScreen('menu');
      if (S) BB.draw.drawWorld(S);
      BB.draw.drawMatchOver(S, tick);
      if (m.back) {
        if (isOnline) { if (isHost) BB.net.send({ k: 'bye' }); BB.net.close(); isOnline = false; }
        screen = 'title';
      } else if (m.start || m.click) {
        if (!isOnline) startLocalMatch();
        else if (isHost) startOnlineHostMatch();
      }
    }

    if (DEBUG_AUDIO) {
      const dy = screen === 'play' || screen === 'pause' ? 248 : 2;
      BB.draw.R(4, dy, 360, 18, 'rgba(0,0,0,0.78)');
      const ms = BB.audio.music ? ('M:' + BB.audio.music.start.toFixed(2) + '-' + BB.audio.music.end.toFixed(2)) : 'M:wait';
      BB.draw.T('AUD:' + BB.audio.state() + ' on=' + BB.audio.on + ' ' + ms + ' n=' + (BB.audio.played || 0) + ' ' + (BB.audio.lastSound || ''), 8, dy + 1, '#76e078', 'vt', 0, 1, false);
    }
  };
})();
