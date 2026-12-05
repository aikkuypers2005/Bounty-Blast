// Keyboard and controller input for Bounty Blast (up to 4 players locally).
// Actions: mx (-1..1), jump, crouch, shoot, roll.
(function () {
  const BB = window.BB = window.BB || {};
  const I = BB.input = {};
  const keys = {};
  let taps = {}, tapNow = {};
  let typed = [], clicks = [], prevMenu = {}, prevJoin = {};
  const held = code => !!(keys[code] || tapNow[code]);

  const BLOCK = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Tab', 'Backspace'];

  function normCode(e) {
    if (e.code && e.code !== 'Unidentified') return e.code;
    const k = e.key || '';
    if (k === ' ') return 'Space';
    if (k.startsWith('Arrow') || k === 'Enter' || k === 'Escape' || k === 'Backspace' || k === 'Tab') return k;
    if (k.length === 1 && /^[a-zA-Z]$/.test(k)) return 'Key' + k.toUpperCase();
    return k;
  }

  window.addEventListener('keydown', e => {
    const code = normCode(e);
    if (!keys[code] && e.key && (e.key.length === 1 || e.key === 'Backspace')) typed.push(e.key);
    if (!keys[code]) taps[code] = true;
    keys[code] = true;
    if (BLOCK.includes(code) || e.key === ' ') e.preventDefault();
  });
  window.addEventListener('keyup', e => { keys[normCode(e)] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  I.rotated = false;
  window.addEventListener('pointerdown', e => {
    const el = document.getElementById('game');
    if (!el || (e.target && e.target.closest && e.target.closest('.tc'))) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const gx = I.rotated ? ((e.clientY - rect.top) / rect.height) * 480 : ((e.clientX - rect.left) / rect.width) * 480;
    const gy = I.rotated ? ((rect.right - e.clientX) / rect.width) * 270 : ((e.clientY - rect.top) / rect.height) * 270;
    if (gx >= 0 && gx <= 480 && gy >= 0 && gy <= 270) clicks.push({ x: gx, y: gy });
  });

  I.press = function (code, down) {
    if (down && !keys[code]) taps[code] = true;
    keys[code] = !!down;
  };

  // Keyboard layouts: [left, right, jump, crouch, shoot, roll, altRoll]
  const KB = {
    kb1: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'ShiftRight', 'Slash'],
    kb2: ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'ShiftLeft'],
    kb3: ['KeyJ', 'KeyL', 'KeyI', 'KeyK', 'KeyH', 'KeyU', 'KeyU'],
    kb4: ['Numpad4', 'Numpad6', 'Numpad8', 'Numpad5', 'Numpad0', 'NumpadDecimal', 'NumpadAdd']
  };
  I.DEVICES = ['kb1', 'kb2', 'kb3', 'kb4', 'pad0', 'pad1', 'pad2', 'pad3'];
  I.NAMES = {
    kb1: 'Arrows+Space',
    kb2: 'WASD+F',
    kb3: 'IJKL+H',
    kb4: 'Numpad',
    pad0: 'Pad 1',
    pad1: 'Pad 2',
    pad2: 'Pad 3',
    pad3: 'Pad 4'
  };

  function pads() {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    const out = [];
    for (let i = 0; i < list.length; i++) out.push(list[i] && list[i].connected ? list[i] : null);
    return out;
  }
  function btn(g, i) { return !!(g && g.buttons[i] && g.buttons[i].pressed); }
  function padState(g) {
    if (!g) return { mx: 0, jump: false, crouch: false, shoot: false, roll: false };
    const ax = g.axes[0] || 0, ay = g.axes[1] || 0;
    return {
      mx: btn(g, 14) ? -1 : btn(g, 15) ? 1 : Math.abs(ax) > 0.35 ? Math.sign(ax) : 0,
      jump: btn(g, 0) || btn(g, 12),
      crouch: btn(g, 3) || btn(g, 13) || ay > 0.55,
      shoot: btn(g, 2) || btn(g, 7),
      roll: btn(g, 1) || btn(g, 5)
    };
  }

  I.poll = function (dev) {
    const k = KB[dev];
    if (k) {
      return {
        mx: (held(k[1]) ? 1 : 0) - (held(k[0]) ? 1 : 0),
        jump: held(k[2]),
        crouch: held(k[3]),
        shoot: held(k[4]),
        roll: held(k[5]) || held(k[6])
      };
    }
    return padState(pads()[Number(dev.slice(3))]);
  };

  // Solo or online: Keys 1, Keys 2, and Controller 1 all work.
  I.pollAll = function () {
    const a = I.poll('kb1'), b = I.poll('kb2'), c = I.poll('pad0');
    return {
      mx: a.mx || b.mx || c.mx,
      jump: a.jump || b.jump || c.jump,
      crouch: a.crouch || b.crouch || c.crouch,
      shoot: a.shoot || b.shoot || c.shoot,
      roll: a.roll || b.roll || c.roll
    };
  };

  I.joinPresses = function () {
    const out = [];
    for (const dev of I.DEVICES) {
      const down = I.poll(dev).shoot;
      if (down && !prevJoin[dev]) out.push(dev);
      prevJoin[dev] = down;
    }
    return out;
  };

  I.tick = function () {
    const ps = pads().filter(Boolean);
    const any = f => ps.some(f);
    tapNow = taps; taps = {};
    const now = {
      up: held('ArrowUp') || held('KeyW') || any(g => btn(g, 12) || (g.axes[1] || 0) < -0.6),
      down: held('ArrowDown') || held('KeyS') || any(g => btn(g, 13) || (g.axes[1] || 0) > 0.6),
      left: held('ArrowLeft') || held('KeyA') || any(g => btn(g, 14) || (g.axes[0] || 0) < -0.6),
      right: held('ArrowRight') || held('KeyD') || any(g => btn(g, 15) || (g.axes[0] || 0) > 0.6),
      ok: held('Enter') || held('NumpadEnter') || held('Space') || any(g => btn(g, 0)),
      start: held('Enter') || held('NumpadEnter') || any(g => btn(g, 9)),
      back: held('Escape') || any(g => btn(g, 8)),
      pause: held('Escape') || any(g => btn(g, 9))
    };
    const tapped = {
      up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
      ok: ['Enter', 'NumpadEnter', 'Space'], start: ['Enter', 'NumpadEnter'], back: ['Escape'], pause: ['Escape']
    };
    const m = {};
    for (const k in now) m[k] = now[k] && (!prevMenu[k] || tapped[k].some(c => tapNow[c]));
    prevMenu = now;
    m.typed = typed; typed = [];
    m.click = clicks.length ? clicks.shift() : null;
    return m;
  };
})();
