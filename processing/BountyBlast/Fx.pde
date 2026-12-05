// Visual juice & particle effects driven by simulation events. Port of src/fx.js.

import java.awt.BasicStroke;

class FxParticle {
  double x, y, vx, vy, g;
  int life, maxLife, sz;
  String col;
}

class FxRing {
  double x, y, r, maxR;
  String col;
  int life;
}

class FxPopup {
  double x, y;
  String text, col;
  int life;
}

ArrayList<FxParticle> fxParticles = new ArrayList<FxParticle>();
ArrayList<FxRing> fxRings = new ArrayList<FxRing>();
ArrayList<FxPopup> fxPopups = new ArrayList<FxPopup>();
double fxShake = 0.0d;
int fxFlash = 0;
int fxLastEv = 0;
long fxRng = 98765L;

double fxRand() {
  fxRng = (fxRng * 1664525L + 1013904223L) & 0xffffffffL;
  return fxRng / 4294967296.0d;
}

void fxReset() {
  fxParticles.clear();
  fxRings.clear();
  fxPopups.clear();
  fxShake = 0.0d;
  fxFlash = 0;
  fxLastEv = 0;
}

String[] fxCols(String... c) { return c; }

void fxSpawnParts(double x, double y, int count, String[] col, double spd, double grav, int life, int size) {
  for (int i = 0; i < count; i++) {
    double ang = fxRand() * Math.PI * 2.0d;
    double sp = spd * (0.4d + fxRand() * 0.8d);
    FxParticle p = new FxParticle();
    p.x = x; p.y = y;
    p.vx = Math.cos(ang) * sp;
    p.vy = Math.sin(ang) * sp - (grav > 0.0d ? 1.2d : 0.0d);
    p.g = grav;
    p.life = (int) Math.round(life * (0.6d + fxRand() * 0.6d));
    p.maxLife = life;
    p.col = col[(int) (fxRand() * col.length)];
    p.sz = size > 0 ? size : 2;
    fxParticles.add(p);
  }
}

void fxSpawnShell(double x, double y, int dir) {
  FxParticle p = new FxParticle();
  p.x = x; p.y = y;
  p.vx = -dir * (0.8d + fxRand() * 1.1d);
  p.vy = -2.2d - fxRand() * 1.2d;
  p.g = 0.22d;
  p.life = 28; p.maxLife = 28;
  p.col = "#ffe860"; p.sz = 2;
  fxParticles.add(p);
}

void fxAddRing(double x, double y, double r, double maxR, String col, int life) {
  FxRing rg = new FxRing();
  rg.x = x; rg.y = y; rg.r = r; rg.maxR = maxR; rg.col = col; rg.life = life;
  fxRings.add(rg);
}

void fxAddPopup(double x, double y, String text, String col, int life) {
  FxPopup pp = new FxPopup();
  pp.x = x; pp.y = y; pp.text = text; pp.col = col; pp.life = life;
  fxPopups.add(pp);
}

void fxConsume(SimState S) {
  if (S == null || S.evs == null) return;
  if (S.evN < fxLastEv) fxLastEv = 0;
  for (int i = 0; i < S.evs.size(); i++) {
    SimEvent e = S.evs.get(i);
    if (e.n <= fxLastEv) continue;
    fxLastEv = e.n;
    double x = e.x, y = e.y;

    if (e.s.startsWith("shoot_")) {
      Player p = (e.d >= 0 && e.d < S.players.size()) ? S.players.get(e.d) : null;
      int dir = p != null ? p.dir : 1;
      boolean gold = eq(e.s, "shoot_gold");
      fxSpawnParts(x, y, gold ? 10 : 5, gold ? fxCols("#fff064", "#ffffff") : fxCols("#fff088", "#ff9838", "#d8d4cc"), 2.2d, 0.03d, 14, 2);
      fxSpawnShell(x - dir * 5.0d, y - 1.0d, dir);
      if (eq(e.s, "shoot_shotgun") || gold) fxShake = Math.max(fxShake, 4.0d);
      else fxShake = Math.max(fxShake, 1.5d);
    } else if (eq(e.s, "ricochet") || eq(e.s, "bell_clang")) {
      fxSpawnParts(x, y, 8, fxCols("#ffffff", "#ffe860", "#ff9838"), 2.8d, 0.08d, 16, 2);
      if (eq(e.s, "bell_clang")) {
        fxAddRing(x, y, 4.0d, 28.0d, "#ffe860", 14);
        fxShake = Math.max(fxShake, 3.0d);
      }
    } else if (eq(e.s, "explosion")) {
      double rad = e.d > 0 ? e.d : 44.0d;
      fxAddRing(x, y, 6.0d, rad, "#ff9838", 16);
      fxAddRing(x, y, 2.0d, rad * 0.7d, "#fff5b8", 11);
      fxSpawnParts(x, y, 22, fxCols("#fff064", "#ff7828", "#d93829", "#4a3d38"), 4.2d, 0.14d, 28, 3);
      fxShake = Math.max(fxShake, 7.0d);
      fxFlash = 4;
    } else if (eq(e.s, "crate_break") || eq(e.s, "chandelier")) {
      fxSpawnParts(x, y, 12, fxCols("#b87a42", "#8c5628", "#ffe860"), 3.0d, 0.18d, 24, 2);
      fxShake = Math.max(fxShake, 3.0d);
    } else if (eq(e.s, "hit")) {
      fxSpawnParts(x, y, 8, fxCols("#ff4838", "#ffe860", "#ffffff"), 2.6d, 0.12d, 16, 2);
      fxShake = Math.max(fxShake, 3.0d);
    } else if (eq(e.s, "ko")) {
      fxSpawnParts(x, y, 18, fxCols("#ff4838", "#ffe860", "#ffffff", "#ff9838"), 3.8d, 0.14d, 26, 3);
      fxAddRing(x, y, 4.0d, 26.0d, "#ffffff", 12);
      fxShake = Math.max(fxShake, 6.0d);
      fxAddPopup(x, y - 10.0d, "KO!", "#ff5244", 36);
    } else if (eq(e.s, "hat_pop")) {
      fxAddPopup(x, y - 8.0d, "HAT OFF!", "#ffe860", 32);
    } else if (eq(e.s, "bounty_pick")) {
      fxSpawnParts(x, y, 10, fxCols("#fff064", "#ffffff"), 2.4d, 0.08d, 18, 2);
      fxAddPopup(x, y - 8.0d, "+" + (e.d > 0 ? e.d : 100) + "G", "#fff064", 42);
    } else if (eq(e.s, "pickup")) {
      fxSpawnParts(x, y, 8, fxCols("#fff064", "#a8ecff"), 2.2d, 0.05d, 16, 2);
    } else if (eq(e.s, "jump") || eq(e.s, "roll")) {
      fxSpawnParts(x, y, 5, fxCols("#d4b48c", "#a6825c"), 1.4d, 0.05d, 14, 2);
    } else if (eq(e.s, "high_noon")) {
      fxShake = Math.max(fxShake, 8.0d);
      fxFlash = 8;
      fxAddPopup(240.0d, 76.0d, "HIGH NOON!", "#ff5244", 90);
    }
  }
}

void fxUpdate() {
  if (fxShake > 0.0d) fxShake = Math.max(0.0d, fxShake - 0.45d);
  if (fxFlash > 0) fxFlash--;

  for (int i = fxParticles.size() - 1; i >= 0; i--) {
    FxParticle p = fxParticles.get(i);
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.g;
    if (--p.life <= 0) fxParticles.remove(i);
  }
  for (int i = fxRings.size() - 1; i >= 0; i--) {
    FxRing rg = fxRings.get(i);
    rg.r += (rg.maxR - rg.r) * 0.28d;
    if (--rg.life <= 0) fxRings.remove(i);
  }
  for (int i = fxPopups.size() - 1; i >= 0; i--) {
    FxPopup pp = fxPopups.get(i);
    pp.y -= 0.45d;
    if (--pp.life <= 0) fxPopups.remove(i);
  }
}

void fxDraw() {
  if (!fxRings.isEmpty()) {
    java.awt.Stroke prev = ctx.getStroke();
    ctx.setStroke(new BasicStroke(2.0f));
    for (int i = 0; i < fxRings.size(); i++) {
      FxRing rg = fxRings.get(i);
      int rad = (int) Math.round(rg.r);
      ctx.setColor(awtCol(rg.col));
      ctx.drawOval((int) Math.round(rg.x) - rad, (int) Math.round(rg.y) - rad, rad * 2, rad * 2);
    }
    ctx.setStroke(prev);
  }
  for (int i = 0; i < fxParticles.size(); i++) {
    FxParticle p = fxParticles.get(i);
    ctx.setColor(awtCol(p.col));
    ctx.fillRect((int) Math.round(p.x), (int) Math.round(p.y), p.sz, p.sz);
  }
  for (int i = 0; i < fxPopups.size(); i++) {
    FxPopup pp = fxPopups.get(i);
    T(pp.text, pp.x, pp.y, pp.col, "vt", 1, 1, true);
  }
  if (fxFlash > 0) {
    fillRgba(0, 0, W, H, 255, 240, 180, fxFlash * 0.05d);
  }
}
