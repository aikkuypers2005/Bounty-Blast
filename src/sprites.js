// Builds every cowboy animation frame (with hat & hatless) and standalone part sprites
// from data/sprites.json once with a crisp 1px dark outline.
(function () {
  const BB = window.BB = window.BB || {};
  const SP = BB.sprites = { frames: {}, parts: {}, ready: false };
  const OUT = [18, 12, 22];
  const PAD = 6;

  function mkCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, w);
    c.height = Math.max(1, h);
    return c;
  }

  function drawPart(ctx, partDef, dx, dy) {
    if (!partDef) return;
    const rows = partDef.rows, pal = partDef.palette;
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || !pal[ch]) continue;
        ctx.fillStyle = pal[ch];
        ctx.fillRect(dx + x, dy + y, 1, 1);
      }
    }
  }

  function outlineCanvas(cv) {
    const ctx = cv.getContext('2d');
    const cw = cv.width, ch = cv.height;
    const id = ctx.getImageData(0, 0, cw, ch);
    const d = id.data, src = new Uint8ClampedArray(d);
    const alphaAt = (x, y) => x >= 0 && y >= 0 && x < cw && y < ch && src[(y * cw + x) * 4 + 3] > 0;
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        if (!alphaAt(x, y) && (alphaAt(x - 1, y) || alphaAt(x + 1, y) || alphaAt(x, y - 1) || alphaAt(x, y + 1))) {
          const i = (y * cw + x) * 4;
          d[i] = OUT[0]; d[i + 1] = OUT[1]; d[i + 2] = OUT[2]; d[i + 3] = 255;
        }
      }
    }
    ctx.putImageData(id, 0, 0);
  }

  function buildFrame(rig, pose, parts, includeHat) {
    const cv = mkCanvas(rig.w + PAD * 2, rig.h + PAD * 2);
    const ctx = cv.getContext('2d');
    for (let i = 0; i < rig.parts.length; i++) {
      const rp = rig.parts[i];
      if (rp.isHat && !includeHat) continue;
      const off = pose[rp.id] || [0, 0];
      const partKey = (rp.id === 'legs' && pose.legsPart) ? pose.legsPart : rp.part;
      drawPart(ctx, parts[partKey], PAD + rp.x + off[0], PAD + rp.y + off[1]);
    }
    outlineCanvas(cv);
    return { cv, white: null, ox: PAD + rig.ox, oy: PAD + rig.oy };
  }

  SP.build = function (spritesData) {
    SP.data = spritesData;
    const parts = spritesData.parts, rigs = spritesData.rigs;

    // Build standalone outlined parts (weapons, props, hats)
    for (const key of Object.keys(parts)) {
      const p = parts[key];
      const w = p.rows[0] ? p.rows[0].length : 1;
      const h = p.rows.length;
      const cv = mkCanvas(w + 2, h + 2);
      drawPart(cv.getContext('2d'), p, 1, 1);
      outlineCanvas(cv);
      SP.parts[key] = { cv, w: w + 2, h: h + 2, ox: Math.floor((w + 2) / 2), oy: Math.floor((h + 2) / 2) };
    }

    // Build cowboy rigs (hatOn & hatOff)
    const anims = ['idle', 'run', 'jump', 'crouch', 'roll', 'shoot', 'hurt', 'ko'];
    for (const rigId of Object.keys(rigs)) {
      const rig = rigs[rigId];
      SP.frames[rigId] = { hat: {}, nohat: {} };
      for (const a of anims) {
        const list = rig.anims[a] || rig.anims.idle;
        SP.frames[rigId].hat[a] = list.map(pose => buildFrame(rig, pose, parts, true));
        SP.frames[rigId].nohat[a] = list.map(pose => buildFrame(rig, pose, parts, false));
      }
    }
    SP.ready = true;
  };

  SP.getFrame = function (rigId, anim, tick, hasHat) {
    const r = SP.frames[rigId];
    if (!r) return null;
    const bank = hasHat === false ? r.nohat : r.hat;
    const list = bank[anim] || bank.idle;
    if (!list || !list.length) return null;
    const rate = anim === 'run' ? 6 : anim === 'roll' ? 5 : anim === 'shoot' ? 4 : 20;
    return list[Math.floor(tick / rate) % list.length];
  };

  SP.blitCowboy = function (ctx, rigId, anim, tick, x, y, flip, hasHat, flashWhite) {
    const f = SP.getFrame(rigId, anim, tick, hasHat);
    if (!f) return;
    let img = f.cv;
    if (flashWhite) {
      if (!f.white) {
        f.white = mkCanvas(f.cv.width, f.cv.height);
        const wc = f.white.getContext('2d');
        wc.drawImage(f.cv, 0, 0);
        wc.globalCompositeOperation = 'source-in';
        wc.fillStyle = '#ffffff';
        wc.fillRect(0, 0, f.white.width, f.white.height);
      }
      img = f.white;
    }
    const rx = Math.round(x), ry = Math.round(y);
    if (flip) {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.scale(-1, 1);
      ctx.drawImage(img, -f.ox, -f.oy);
      ctx.restore();
    } else {
      ctx.drawImage(img, rx - f.ox, ry - f.oy);
    }
  };

  SP.blitPart = function (ctx, partKey, x, y, flip, angle) {
    const p = SP.parts[partKey];
    if (!p) return;
    const rx = Math.round(x), ry = Math.round(y);
    if (flip || angle) {
      ctx.save();
      ctx.translate(rx, ry);
      if (angle) ctx.rotate(angle);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(p.cv, -p.ox, -p.oy);
      ctx.restore();
    } else {
      ctx.drawImage(p.cv, rx - p.ox, ry - p.oy);
    }
  };
})();
