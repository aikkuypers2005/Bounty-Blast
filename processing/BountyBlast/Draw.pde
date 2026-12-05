// Drawing for Bounty Blast: 480x270 native pixel canvas rendered to a BufferedImage
// via Graphics2D and scaled with nearest-neighbor to the Processing window.
// Built-in 5x7 pixel font (FONT5 with g/p/q/y descenders) + Press Start 2P headlines.
// Works both in windowed mode and headlessly (test/shots/sheets). Port of src/draw.js.

import java.awt.AlphaComposite;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.Polygon;
import java.awt.RenderingHints;
import java.awt.font.FontRenderContext;
import java.awt.image.BufferedImage;
import java.awt.image.DataBufferInt;
import javax.imageio.ImageIO;

BufferedImage frameImg = null;
int[] framePixels = null;
Graphics2D ctx = null;
final ArrayList<Graphics2D> ctxStack = new ArrayList<Graphics2D>();
final HashMap<String, BufferedImage> BG = new HashMap<String, BufferedImage>();
boolean drawReady = false;

void initDraw() {
  if (drawReady) return;
  loadData();
  frameImg = new BufferedImage(W, H, BufferedImage.TYPE_INT_RGB);
  framePixels = ((DataBufferInt) frameImg.getRaster().getDataBuffer()).getData();
  initFonts();
  loadBackdrops();
  buildSprites();
  beginFrame();
  drawReady = true;
}

void beginFrame() {
  for (Graphics2D old : ctxStack) old.dispose();
  ctxStack.clear();
  if (ctx != null) ctx.dispose();
  ctx = frameImg.createGraphics();
  ctx.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_NEAREST_NEIGHBOR);
  ctx.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_OFF);
  ctx.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_SPEED);
}

void ctxSave() {
  ctxStack.add(ctx);
  ctx = (Graphics2D) ctx.create();
}

void ctxRestore() {
  if (ctxStack.isEmpty()) return;
  ctx.dispose();
  ctx = ctxStack.remove(ctxStack.size() - 1);
}

void setAlpha(double a) {
  ctx.setComposite(a >= 1.0d ? AlphaComposite.SrcOver : AlphaComposite.getInstance(AlphaComposite.SRC_OVER, (float) Math.max(0.0d, a)));
}

// ---------------------------------------------------------------- colours & rectangles
final HashMap<String, Integer> colCache = new HashMap<String, Integer>();
final HashMap<String, Color> awtColCache = new HashMap<String, Color>();

int parseCol(String col) {
  Integer cached = colCache.get(col);
  if (cached != null) return cached;
  int res = 0xFFFFFFFF;
  if (col != null && col.startsWith("#")) {
    int n = Integer.parseInt(col.substring(1), 16);
    if (col.length() == 4) {
      res = 0xFF000000 | ((((n >> 8) & 15) * 17) << 16) | ((((n >> 4) & 15) * 17) << 8) | ((n & 15) * 17);
    } else {
      res = 0xFF000000 | (n & 0xFFFFFF);
    }
  } else if (col != null && col.startsWith("rgba(")) {
    String[] p = col.substring(5, col.length() - 1).split(",");
    int a = (int) Math.round(Double.parseDouble(p[3].trim()) * 255.0d);
    res = (clampI(a, 0, 255) << 24) | (Integer.parseInt(p[0].trim()) << 16) | (Integer.parseInt(p[1].trim()) << 8) | Integer.parseInt(p[2].trim());
  }
  colCache.put(col, res);
  return res;
}

Color awtCol(String col) {
  Color c = awtColCache.get(col);
  if (c == null) {
    c = new Color(parseCol(col), true);
    awtColCache.put(col, c);
  }
  return c;
}

void R(double x, double y, double w, double h, String col) {
  ctx.setColor(awtCol(col));
  ctx.fillRect((int) Math.round(x), (int) Math.round(y), (int) Math.round(w), (int) Math.round(h));
}

void fillRgba(int x, int y, int w, int h, int r, int gr, int b, double a) {
  ctx.setColor(new Color(r, gr, b, clampI((int) Math.round(a * 255.0d), 0, 255)));
  ctx.fillRect(x, y, w, h);
}

// ---------------------------------------------------------------- text (FONT5 + Press Start 2P)
final int VT_H = 16, VT_TOP = 5, VT_ADV = 6;
final int PS_H = 10, PS_BASE = 9, PS_Z = 8;

final String FONT5 =
  "0000000000" + "00005F0000" + "0007000700" + "147F147F14" + "242A7F2A12" + "2313086462" + "3649552250" + "0005030000" +
  "001C224100" + "0041221C00" + "14083E0814" + "08083E0808" + "0050300000" + "0808080808" + "0060600000" + "2010080402" +
  "3E5149453E" + "00427F4000" + "4261514946" + "2141454B31" + "1814127F10" + "2745454539" + "3C4A494930" + "0171090503" +
  "3649494936" + "064949291E" + "0036360000" + "0056360000" + "0814224100" + "1414141414" + "0041221408" + "0201510906" +
  "324979413E" + "7E1111117E" + "7F49494936" + "3E41414122" + "7F4141221C" + "7F49494941" + "7F09090901" + "3E4149497A" +
  "7F0808087F" + "00417F4100" + "2040413F01" + "7F08142241" + "7F40404040" + "7F020C027F" + "7F0408107F" + "3E4141413E" +
  "7F09090906" + "3E4151215E" + "7F09192946" + "4649494931" + "01017F0101" + "3F4040403F" + "1F2040201F" + "3F4038403F" +
  "6314081463" + "0708700807" + "6151494543" + "007F414100" + "0204081020" + "0041417F00" + "0402010204" + "4040404040" +
  "0001020400" + "2054545478" + "7F48444438" + "3844444420" + "384444487F" + "3854545418" + "087E090102" + "0E5151513E" +
  "7F08040478" + "00447D4000" + "2040443D00" + "7F10284400" + "00417F4000" + "7C04180478" + "7C08040478" + "3844444438" +
  "7F1111110E" + "0E1111117F" + "7C08040408" + "4854545420" + "043F444020" + "3C4040207C" + "1C2040201C" + "3C4030403C" +
  "4428102844" + "0F5050503F" + "4464544C44" + "0008364100" + "00007F0000" + "0041360800" + "0804081008";

Font fontPsBig = null;
final FontRenderContext textFrc = new FontRenderContext(null, false, true);
HashMap<String, BufferedImage> tcache = new HashMap<String, BufferedImage>();

void initFonts() {
  if (fontPsBig != null) return;
  try {
    fontPsBig = Font.createFont(Font.TRUETYPE_FONT, new File(dataPath("PressStart2P-Regular.ttf"))).deriveFont(Font.PLAIN, 8.0f * PS_Z);
  } catch (Exception e) {
    System.err.println("Could not load PressStart2P-Regular.ttf from data folder: " + e);
    fontPsBig = new Font(Font.MONOSPACED, Font.BOLD, 8 * PS_Z);
  }
}

int measureText(String str, String font) {
  if (str == null || str.isEmpty()) return 0;
  if (eq(font, "vt")) return str.length() * VT_ADV;
  double w = fontPsBig.getStringBounds(str, textFrc).getWidth() / PS_Z;
  return (int) Math.ceil(w - 0.01d);
}

BufferedImage textImg(String str, String font, String col) {
  String key = font + col + str;
  BufferedImage cv = tcache.get(key);
  if (cv != null) return cv;
  if (tcache.size() > 900) tcache = new HashMap<String, BufferedImage>();
  boolean vt = eq(font, "vt");
  int fh = vt ? VT_H : PS_H;
  int w = Math.max(1, measureText(str, font) + 2);
  int[] out = new int[w * fh];
  int solid = 0xFF000000 | (parseCol(col) & 0xFFFFFF);
  if (vt) {
    for (int n = 0; n < str.length(); n++) {
      int ch = str.charAt(n);
      if (ch < 32 || ch > 126) ch = 63;
      for (int gx = 0; gx < 5; gx++) {
        int at = (ch - 32) * 10 + gx * 2;
        int bits = Integer.parseInt(FONT5.substring(at, at + 2), 16);
        int drop = (ch == 103 || ch == 112 || ch == 113 || ch == 121) ? 2 : 0;
        for (int gy = 0; gy < 7; gy++) {
          if (((bits >> gy) & 1) == 0) continue;
          int py = VT_TOP + drop + gy;
          int px = 1 + n * VT_ADV + gx;
          if (py >= 0 && py < fh && px >= 0 && px < w) out[py * w + px] = solid;
        }
      }
    }
  } else {
    int z = PS_Z, half = z >> 1;
    BufferedImage big = new BufferedImage(w * z, fh * z, BufferedImage.TYPE_INT_ARGB);
    Graphics2D b = big.createGraphics();
    b.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_OFF);
    b.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON);
    b.setColor(Color.WHITE);
    b.setFont(fontPsBig);
    b.drawString(str, z, PS_BASE * z);
    b.dispose();
    int bw = big.getWidth();
    int[] src = ((DataBufferInt) big.getRaster().getDataBuffer()).getData();
    for (int y = 0; y < fh; y++) {
      for (int x = 0; x < w; x++) {
        if ((src[(y * z + half) * bw + x * z + half] >>> 24) >= 128) out[y * w + x] = solid;
      }
    }
  }
  cv = imageOf(out, w, fh);
  tcache.put(key, cv);
  return cv;
}

int T(String str, double x, double y, String col, String font, int align, int scale, boolean shadow) {
  if (str == null || str.isEmpty()) return 0;
  if (font == null) font = "vt";
  if (col == null) col = "#ffffff";
  if (scale <= 0) scale = 1;
  BufferedImage img = textImg(str, font, col);
  int w = img.getWidth() * scale;
  int dx = (int) Math.round(align == 1 ? x - w / 2.0d : align == 2 ? x - w : x);
  int dy = (int) Math.round(y);
  if (shadow) {
    BufferedImage sh = textImg(str, font, "#0c0a16");
    ctx.drawImage(sh, dx + scale, dy + scale, w, sh.getHeight() * scale, null);
  }
  ctx.drawImage(img, dx, dy, w, img.getHeight() * scale, null);
  return w;
}

// ---------------------------------------------------------------- backdrops
void loadBackdrops() {
  String[] names = { "saloon", "mainstreet", "train", "canyon", "mine", "border" };
  for (String name : names) {
    try {
      BufferedImage src = ImageIO.read(new File(dataPath("bg/" + name + ".png")));
      if (src == null) continue;
      int sw = src.getWidth(), sh = src.getHeight();
      int[] a = src.getRGB(0, 0, sw, sh, null, 0, sw);
      int[] b = new int[W * H];
      for (int y = 0; y < H; y++) {
        int sy = Math.min(sh - 1, (int) ((y + 0.5d) * sh / H));
        for (int x = 0; x < W; x++) {
          int sx = Math.min(sw - 1, (int) ((x + 0.5d) * sw / W));
          b[y * W + x] = a[sy * sw + sx];
        }
      }
      BufferedImage img = new BufferedImage(W, H, BufferedImage.TYPE_INT_RGB);
      img.setRGB(0, 0, W, H, b, 0, W);
      BG.put(name, img);
    } catch (Exception e) {
      System.err.println("Could not load backdrop bg/" + name + ".png: " + e);
    }
  }
}

// ---------------------------------------------------------------- arena drawing
void drawSolid(SolidDef s, ArenaDef ar) {
  String fillCol = eq(s.mat, "stone") ? "#63534b" : eq(s.mat, "metal") ? "#525b66" : eq(s.mat, "wood") ? "#6b3e22" : ar.floorColor;
  String topCol = eq(s.mat, "stone") ? "#8f7d72" : eq(s.mat, "metal") ? "#8a96a3" : eq(s.mat, "wood") ? "#a66838" : ar.trimColor;
  String dark = "#1a1216";
  R(s.x, s.y, s.w, s.h, fillCol);
  R(s.x, s.y, s.w, 3, topCol);
  R(s.x, s.y, s.w, 1, dark);
  R(s.x, s.y + s.h - 1, s.w, 1, dark);
  R(s.x, s.y, 1, s.h, dark);
  R(s.x + s.w - 1, s.y, 1, s.h, dark);

  if (eq(s.mat, "metal") && eq(ar.id, "train")) {
    for (double rx = s.x + 8; rx < s.x + s.w - 6; rx += 20) {
      R(rx, s.y + 5, 1, s.h - 10, "#3a424d");
      R(rx + 2, s.y + 6, 2, 2, "#9ba8b5");
    }
    R(s.x + 16, s.y + s.h - 4, 14, 10, "#22262b");
    R(s.x + s.w - 30, s.y + s.h - 4, 14, 10, "#22262b");
    R(s.x + 21, s.y + s.h - 1, 4, 4, "#9ba8b5");
    R(s.x + s.w - 25, s.y + s.h - 1, 4, 4, "#9ba8b5");
  } else if (eq(s.mat, "stone")) {
    for (double bx = s.x + 12; bx < s.x + s.w - 4; bx += 22) {
      R(bx, s.y + 6, 1, Math.min(10.0d, s.h - 8.0d), "#473a34");
    }
  }
}

void drawPlank(PlankDef pl) {
  R(pl.x, pl.y, pl.w, 6, "#7a4926");
  R(pl.x, pl.y, pl.w, 2, "#b87a42");
  R(pl.x, pl.y + 5, pl.w, 1, "#24140c");
  for (double x = pl.x + 16; x < pl.x + pl.w - 4; x += 24) {
    R(x, pl.y + 1, 1, 4, "#4a2b16");
  }
}

void drawGimmick(SimState S) {
  GimmickState gm = S.gimmick;
  if (gm == null) return;

  if (eq(gm.type, "chandelier") && !eq(gm.state, "broken")) {
    if (eq(gm.state, "hanging")) {
      R(gm.x - 1, gm.ropeTop, 2, gm.y - gm.ropeTop, "#d9b16e");
      R(gm.x - 3, gm.ropeTop, 6, 3, "#47362b");
    }
    blitPart("prop_chandelier", gm.x, gm.y, false, 0.0d);
  } else if (eq(gm.type, "bell")) {
    R(gm.x - 2, 16, 4, gm.y - 22, "#4a2b18");
    R(gm.x - 18, 16, 36, 4, "#6b3e22");
    double ang = gm.swing > 0 ? Math.sin(gm.swing * 0.9d) * 0.35d : 0.0d;
    blitPart("prop_bell", gm.x, gm.y, false, ang);
  } else if (eq(gm.type, "steam")) {
    for (VentDef v : gm.vents) {
      R(v.x - 8, v.y - 4, 16, 6, "#3a424d");
      if (gm.warn) {
        R(v.x - 4, v.y - 14 - (S.tick % 6), 8, 8, "rgba(255,255,255,0.45)");
      } else if (gm.active) {
        for (int k = 0; k < 7; k++) {
          double sy = v.y - 12 - k * 18 - ((S.tick * 3 + k * 7) % 14);
          R(v.x - 10 + (k % 2) * 2, sy, 18, 14, "rgba(245,250,255,0.72)");
        }
      }
    }
  } else if (eq(gm.type, "canyon")) {
    for (BridgeSeg seg : gm.bridge) {
      if (!seg.alive) continue;
      R(seg.x, seg.y, seg.w - 1, 5, "#8c5628");
      R(seg.x, seg.y, seg.w - 1, 2, "#c98e4b");
    }
    java.awt.Stroke prev = ctx.getStroke();
    ctx.setStroke(new BasicStroke(1.0f));
    for (BumperDef bm : gm.bumpers) {
      int bx = (int) Math.round(bm.x), by = (int) Math.round(bm.y);
      int bw = (int) Math.round(bm.w), bh = (int) Math.round(bm.h);
      Polygon poly = new Polygon();
      if (bm.nx > 0.0d) {
        poly.addPoint(bx, by);
        poly.addPoint(bx + bw, by);
        poly.addPoint(bx, by + bh);
      } else {
        poly.addPoint(bx, by);
        poly.addPoint(bx + bw, by);
        poly.addPoint(bx + bw, by + bh);
      }
      ctx.setColor(awtCol("#c46a3b"));
      ctx.fillPolygon(poly);
      ctx.setColor(awtCol("#ffe860"));
      ctx.drawPolygon(poly);
    }
    ctx.setStroke(prev);
  } else if (eq(gm.type, "minecart")) {
    R(gm.minX - 10, gm.y - 2, gm.maxX - gm.minX + 20, 2, "#8a96a3");
    blitPart("prop_minecart", gm.x, gm.y - 6, gm.dir < 0, 0.0d);
  } else if (eq(gm.type, "border")) {
    double dx = gm.dividerX;
    R(dx - 3, 24, 6, 220, "#8c5628");
    R(dx - 2, 24, 2, 220, "#c98e4b");
    R(dx - 3, 24, 6, 1, "#24140c");
    for (int y = 40; y < 240; y += 28) R(dx - 5, y, 10, 3, "#5c3618");
    for (Tumbleweed tw : S.tumbleweeds) {
      ctxSave();
      ctx.translate((int) Math.round(tw.x), (int) Math.round(tw.y));
      ctx.rotate(tw.angle);
      R(-5, -5, 10, 10, "#a67b3c");
      R(-3, -3, 6, 6, "#735124");
      ctxRestore();
    }
  }
}

void drawWorld(SimState S) {
  ArenaDef ar = S.arena;

  R(0, 0, W, H, "#120e18");
  ctxSave();
  if (fxShake > 0.2d) {
    int sx = (int) Math.round(Math.sin(S.tick * 1.9d) * fxShake);
    int sy = (int) Math.round(Math.cos(S.tick * 2.3d) * fxShake);
    ctx.translate(sx, sy);
  }

  // Backdrop
  BufferedImage bg = BG.get(ar.bg);
  if (bg != null) {
    if (eq(ar.id, "train")) {
      int off = (S.tick * 2) % W;
      ctx.drawImage(bg, -off, 0, W, H, null);
      ctx.drawImage(bg, W - off, 0, W, H, null);
    } else {
      ctx.drawImage(bg, 0, 0, W, H, null);
    }
  } else {
    R(0, 0, W, H, ar.sky != null ? ar.sky : "#2a1812");
  }

  // High Noon blazing orange sky tint
  if (S.highNoon) {
    fillRgba(0, 0, W, H, 255, 90, 20, 0.26d);
  }

  // Solids & planks
  for (SolidDef s : ar.solids) drawSolid(s, ar);
  for (PlankDef pl : ar.planks) drawPlank(pl);

  // Arena gimmick
  drawGimmick(S);

  // Destructible props
  for (Prop pr : S.props) {
    if (!pr.alive) continue;
    String key = eq(pr.kind, "tnt") ? "prop_tnt" : eq(pr.kind, "table") ? "prop_table" : eq(pr.kind, "hay") ? "prop_hay" : eq(pr.kind, "cactus") ? "prop_cactus" : "prop_crate";
    blitPart(key, pr.x + pr.w / 2.0d, pr.y + pr.h / 2.0d, false, 0.0d);
    if (pr.flash > 0) {
      R(pr.x, pr.y, pr.w, pr.h, "rgba(255,255,255,0.5)");
    }
  }

  // Weapon crates (with parachute)
  for (Crate cr : S.crates) {
    if (!cr.alive) continue;
    if (cr.chute) {
      ctx.setColor(awtCol("#d9ccb8"));
      java.awt.Stroke prev = ctx.getStroke();
      ctx.setStroke(new BasicStroke(1.0f));
      int cx = (int) Math.round(cr.x), cy = (int) Math.round(cr.y);
      ctx.drawLine(cx - 5, cy - 9, cx - 10, cy - 20);
      ctx.drawLine(cx + 5, cy - 9, cx + 10, cy - 20);
      ctx.setStroke(prev);
      R(cr.x - 12, cr.y - 26, 24, 6, "#f2e8d5");
      R(cr.x - 10, cr.y - 28, 20, 3, "#d93829");
    }
    blitPart("prop_weapon_crate", cr.x, cr.y - 5.0d, false, 0.0d);
    WeaponDef w = weaponById(cr.weapon);
    T(w.shortName, cr.x, cr.y - 20.0d, "#fff064", "vt", 1, 1, true);
  }

  // Gold Bounty Bags
  for (Bounty b : S.bounties) {
    double bob = Math.sin(S.tick * 0.16d + b.id) * 2.0d;
    blitPart("prop_bounty", b.x, b.y - 5.0d + bob, false, 0.0d);
    if (b.value >= 250) {
      T("250G", b.x, b.y - 22.0d + bob, "#fff064", "vt", 1, 1, true);
    }
  }

  // Flying hats
  for (FlyingHat fh : S.hats) {
    blitPart(fh.cowboyId + "_hat", fh.x, fh.y, false, fh.angle);
  }

  // Cowboys
  for (Player p : S.players) {
    if (!p.alive && eq(S.mode, "bounty")) continue;
    boolean blink = p.invuln > 0 && (((S.tick >> 1) & 1) == 1);
    if (blink) setAlpha(0.55d);
    blitCowboy(p.cowboyId, p.anim, S.tick + p.id * 7, p.x, p.y, p.dir < 0, p.hasHat, p.hurtTimer > 6);
    if (blink) setAlpha(1.0d);

    if (p.alive) {
      double wy = p.crouch ? p.y - 7.0d : p.y - 11.0d;
      double wx = p.x + p.dir * 8.0d;
      blitPart("wpn_" + p.weapon, wx, wy, p.dir < 0, 0.0d);

      if (p.reloadTimer > 0) {
        R(p.x - 9, p.y - 27, 18, 3, "#1a1216");
        double frac = Math.max(0.0d, Math.min(1.0d, 1.0d - p.reloadTimer / 45.0d));
        R(p.x - 8, p.y - 26, Math.max(1, (int) Math.round(16.0d * frac)), 1, "#ffe860");
      }

      if (isWantedLeader(S, p.id)) {
        blitPart("prop_star", p.x, p.y - 29.0d + Math.sin(S.tick * 0.15d) * 2.0d, false, 0.0d);
      }

      CowboyDef cb = cowboyById(p.cowboyId);
      T(p.name, p.x, p.y - 34.0d, cb.col, "vt", 1, 1, true);
    }
  }

  // Bullets
  if (!S.bullets.isEmpty()) {
    java.awt.Stroke prev = ctx.getStroke();
    for (Bullet b : S.bullets) {
      int len = (eq(b.weapon, "rifle") || eq(b.weapon, "golden")) ? 8 : 5;
      ctx.setColor(awtCol(b.col != null ? b.col : "#ffe878"));
      ctx.setStroke(new BasicStroke(eq(b.weapon, "golden") ? 3.0f : 2.0f));
      ctx.drawLine((int) Math.round(b.x), (int) Math.round(b.y), (int) Math.round(b.x - b.vx * 0.9d), (int) Math.round(b.y - b.vy * 0.9d));
      R(b.x - 1, b.y - 1, len > 5 ? 3 : 2, 2, "#ffffff");
    }
    ctx.setStroke(prev);
  }

  // Dynamites
  for (Dynamite d : S.dynamites) {
    blitPart("wpn_dynamite", d.x, d.y, false, d.angle);
    if (((S.tick >> 1) & 1) == 1) R(d.x - 1, d.y - 6, 3, 3, "#fff064");
  }

  // Particles & FX
  fxDraw();
  ctxRestore();

  // HUD
  drawHUD(S);

  // Countdown / Round Over banners
  if (S.countdown > 0) {
    String lbl = S.countdown > 30 ? "READY..." : "DRAW!";
    T(lbl, 240, 114, S.countdown > 30 ? "#ffe860" : "#ff5244", "ps", 1, 2, true);
  } else if (S.roundOver > 0 && !S.matchOver) {
    String msg = "DRAW ROUND!";
    if (S.roundWinner >= 0) {
      if (eq(S.mode, "duel")) msg = (S.roundWinner == 0 ? "LEFT TEAM" : "RIGHT TEAM") + " WINS ROUND!";
      else if (S.roundWinner < S.players.size()) msg = S.players.get(S.roundWinner).name + " WINS ROUND!";
    }
    R(100, 108, 280, 32, "rgba(12,10,22,0.82)");
    T(msg, 240, 118, "#ffe860", "ps", 1, 1, true);
  }
}

String arenaShortName(String id) {
  if (eq(id, "saloon")) return "SALOON";
  if (eq(id, "mainstreet")) return "MAIN ST";
  if (eq(id, "train")) return "TRAIN";
  if (eq(id, "canyon")) return "CANYON";
  if (eq(id, "mine")) return "MINE";
  if (eq(id, "border")) return "BORDER";
  return id != null ? id.toUpperCase() : "";
}

void drawHUD(SimState S) {
  R(0, 0, W, 22, "rgba(12, 10, 22, 0.78)");
  R(0, 22, W, 1, "#5c3c24");

  int n = S.players.size();
  int slotW = 380 / Math.max(2, n);
  for (int i = 0; i < n; i++) {
    Player p = S.players.get(i);
    CowboyDef cb = cowboyById(p.cowboyId);
    int sx = 6 + i * slotW;
    String score = eq(S.mode, "bounty") ? (p.gold + "G") : ("*" + p.stars);
    T(p.name, sx, 1, cb.col, "vt", 0, 1, true);
    T(score, sx + slotW - 10, 1, "#fff064", "vt", 2, 1, true);

    for (int h = 0; h < p.maxHp; h++) {
      R(sx + h * 7, 15, 5, 4, h < p.hp ? "#e84133" : "#36282a");
    }
    WeaponDef w = weaponById(p.weapon);
    T(w.shortName + " " + p.ammo, sx + p.maxHp * 7 + 4, 9, "#d8e4f0", "vt", 0, 1, true);
  }

  if (eq(S.mode, "bounty")) {
    int sec = (int) Math.ceil(S.timeLeft / 60.0d);
    int mm = sec / 60;
    int ss = sec % 60;
    String timeStr = mm + ":" + (ss < 10 ? "0" : "") + ss;
    T(timeStr, 474, 5, sec <= 15 ? "#ff5244" : "#ffffff", "ps", 2, 1, true);
  } else if (S.highNoon) {
    T("HIGH NOON", 474, 5, "#ff5244", "vt", 2, 1, true);
  } else {
    T("R" + S.round + " " + arenaShortName(S.arena.id), 474, 3, "#ffe860", "vt", 2, 1, true);
  }
}

// ---------------------------------------------------------------- Menus & Screens
void drawTitle(int menuIdx, boolean soundOn, int tick) {
  BufferedImage bg = BG.get("mainstreet");
  if (bg == null) bg = BG.get("saloon");
  if (bg != null) ctx.drawImage(bg, 0, 0, W, H, null);
  else R(0, 0, W, H, "#2a1812");
  R(0, 0, W, H, "rgba(12, 8, 16, 0.56)");

  if (spritesReady) {
    blitCowboy("kid", "idle", tick, 72, 224, false, true, false);
    blitPart("wpn_revolver", 80, 213, false, 0.0d);
    blitCowboy("redvest", "idle", tick + 9, 408, 224, true, true, false);
    blitPart("wpn_dual", 400, 213, true, 0.0d);
    blitCowboy("sheriff", "idle", tick + 15, 118, 232, false, true, false);
    blitCowboy("calamity", "idle", tick + 4, 362, 232, true, true, false);
  }

  T(TXT_TITLE, 240, 28, "#ffe860", "ps", 1, 2, true);
  T(TXT_SUBTITLE, 240, 56, "#f5d8b0", "vt", 1, 1, true);
  T(TXT_TAGLINE, 240, 70, "#c9a078", "vt", 1, 1, true);

  for (int i = 0; i < TXT_MENU_IDS.length; i++) {
    boolean sel = (i == menuIdx);
    int y = 108 + i * 26;
    if (sel) {
      R(138, y - 2, 204, 18, "rgba(255, 232, 96, 0.22)");
      R(138, y - 2, 3, 18, "#ffe860");
    }
    T((sel ? "> " : "  ") + menuLabel(i, soundOn), 240, y + 2, sel ? "#ffe860" : "#ffffff", "ps", 1, 1, true);
  }

  T("Up/Down: Move   Enter/Space: Select", 240, 246, "#c9c0b8", "vt", 1, 1, true);
}

void drawLobby(LobbyState L, int tick) {
  BufferedImage bg = BG.get("saloon");
  if (bg != null) ctx.drawImage(bg, 0, 0, W, H, null);
  else R(0, 0, W, H, "#201410");
  R(0, 0, W, H, "rgba(12, 8, 16, 0.72)");

  T("LOCAL SHOWDOWN LOBBY", 240, 12, "#ffe860", "ps", 1, 1, true);

  ModeInfo modeObj = TXT_MODES[L.modeIdx];
  String arName = L.modeIdx == 2 ? "The Original Border" : ARENAS.get(L.arenaIdx).name;
  String[] rows = {
    "MODE: " + modeObj.name,
    L.modeIdx == 1 ? "TIME: 2:00" : ("STARS TO WIN: " + L.winStars),
    "WILD TRAITS: " + (L.wildTraits ? "ON" : "OFF"),
    "ARENA: " + arName,
    "BOTS: " + L.bots
  };
  for (int i = 0; i < rows.length; i++) {
    boolean sel = (L.row == i);
    int col = i < 3 ? 0 : 1;
    int rInCol = i < 3 ? i : i - 3;
    int rx = 24 + col * 224;
    int ry = 32 + rInCol * 18;
    if (sel) R(rx - 4, ry, 214, 15, "rgba(255, 232, 96, 0.22)");
    T((sel ? "> " : "  ") + rows[i], rx, ry + 1, sel ? "#ffe860" : "#ffffff", "vt", 0, 1, true);
  }

  for (int i = 0; i < 4; i++) {
    int cx = 18 + i * 114;
    int cy = 96;
    LobbySlot slot = i < L.slots.size() ? L.slots.get(i) : null;
    R(cx, cy, 106, 118, "rgba(24, 18, 28, 0.88)");
    R(cx, cy, 106, 2, slot != null ? COWBOYS.get(slot.cowboyIdx).col : "#554a5c");
    T("P" + (i + 1), cx + 53, cy + 4, "#ffe860", "vt", 1, 1, true);

    if (slot != null) {
      CowboyDef cb = COWBOYS.get(slot.cowboyIdx);
      if (spritesReady) blitCowboy(cb.id, "idle", tick + i * 11, cx + 53, cy + 56, false, true, false);
      T(cb.name, cx + 53, cy + 62, cb.col, "vt", 1, 1, true);
      T(slot.devLabel, cx + 53, cy + 78, "#d0c8dc", "vt", 1, 1, true);
      if (L.wildTraits) T(cb.traitName, cx + 53, cy + 94, "#ffe860", "vt", 1, 1, true);
    } else if (i < L.slots.size() + L.bots) {
      CowboyDef cb = COWBOYS.get(i % COWBOYS.size());
      if (spritesReady) blitCowboy(cb.id, "idle", tick + i * 7, cx + 53, cy + 56, false, true, false);
      T("AI BOT", cx + 53, cy + 62, "#a8ecff", "vt", 1, 1, true);
      T(cb.name, cx + 53, cy + 78, "#c0b8cc", "vt", 1, 1, true);
    } else {
      T("PRESS SHOOT", cx + 53, cy + 48, "#968c9e", "vt", 1, 1, true);
      T("TO JOIN", cx + 53, cy + 64, "#968c9e", "vt", 1, 1, true);
    }
  }

  boolean canStart = (L.slots.size() + L.bots) >= 2;
  R(156, 224, 168, 22, canStart ? "#d93829" : "#4a3d42");
  T("ENTER: START MATCH!", 240, 231, canStart ? "#ffffff" : "#968c9e", "ps", 1, 1, true);
  T("Up/Down: Option  Left/Right: Change  Shoot: Join/Swap  Esc: Back", 240, 250, "#c9c0b8", "vt", 1, 1, true);
}

void drawControls() {
  R(0, 0, W, H, "#18121e");
  T("CONTROLS & CREDITS", 240, 12, "#ffe860", "ps", 1, 1, true);
  for (int i = 0; i < TXT_CONTROLS.length; i++) {
    T(TXT_CONTROLS[i][0] + ":", 26, 36 + i * 16, "#ffe860", "vt", 0, 1, true);
    T(TXT_CONTROLS[i][1], 96, 36 + i * 16, "#ffffff", "vt", 0, 1, true);
  }
  R(24, 138, 432, 1, "#5c4b6e");
  T("CREDITS & MUSIC LICENSE (CC BY 4.0)", 240, 146, "#a8ecff", "vt", 1, 1, true);
  for (int i = 0; i < TXT_CREDITS.length; i++) {
    T(TXT_CREDITS[i], 240, 166 + i * 15, i >= 2 ? "#ffe860" : "#d8d0e0", "vt", 1, 1, true);
  }
  T("Press Esc or Enter to return", 240, 248, "#a8a0b2", "vt", 1, 1, true);
}

void drawPause(int pauseIdx, boolean soundOn) {
  R(0, 0, W, H, "rgba(8, 6, 14, 0.72)");
  R(130, 68, 220, 132, "#1f1826");
  R(130, 68, 220, 2, "#ffe860");
  T("PAUSED", 240, 82, "#ffe860", "ps", 1, 1, true);
  String[] opts = { "RESUME", "SOUND: " + (soundOn ? "ON" : "OFF"), "QUIT TO TITLE" };
  for (int i = 0; i < opts.length; i++) {
    boolean sel = (i == pauseIdx);
    int y = 114 + i * 24;
    if (sel) R(146, y - 2, 188, 18, "rgba(255,232,96,0.22)");
    T((sel ? "> " : "  ") + opts[i], 240, y + 2, sel ? "#ffe860" : "#ffffff", "ps", 1, 1, true);
  }
}

void drawMatchOver(SimState S, int tick) {
  R(0, 0, W, H, "rgba(12, 8, 18, 0.86)");
  T("MOST WANTED CHAMPION!", 240, 24, "#ffe860", "ps", 1, 1, true);
  String winLabel = "DRAW!";
  String winCowboy = "kid";
  if (S.matchWinner >= 0) {
    if (eq(S.mode, "duel")) {
      winLabel = S.matchWinner == 0 ? "LEFT TEAM WINS!" : "RIGHT TEAM WINS!";
      for (Player pl : S.players) {
        if (pl.team == S.matchWinner) { winCowboy = pl.cowboyId; break; }
      }
    } else if (S.matchWinner < S.players.size()) {
      Player p = S.players.get(S.matchWinner);
      winLabel = p.name + " (" + cowboyById(p.cowboyId).name + ")";
      winCowboy = p.cowboyId;
    }
  }
  T(winLabel, 240, 50, "#ffffff", "ps", 1, 1, true);
  if (spritesReady) {
    blitCowboy(winCowboy, "idle", tick, 240, 114, false, true, false);
    blitPart("prop_star", 240, 76, false, 0.0d);
  }
  for (int i = 0; i < S.players.size(); i++) {
    Player p = S.players.get(i);
    int y = 132 + i * 20;
    String stat = eq(S.mode, "bounty") ? (p.gold + "G") : (p.stars + " STARS");
    T(p.name + "  " + cowboyById(p.cowboyId).name + "   " + stat + "   K:" + p.kills + " D:" + p.deaths, 240, y, "#f0e8d8", "vt", 1, 1, true);
  }
  T("Enter: Rematch    Esc: Title", 240, 236, "#ffe860", "ps", 1, 1, true);
}

void drawSheet(int num, int tick) {
  R(0, 0, W, H, "#1e1926");
  if (num == 1) {
    T("SPRITE SHEET 1: 6 COWBOYS (HAT ON / HAT OFF) & WEAPONS", 240, 8, "#ffe860", "vt", 1, 1, true);
    for (int i = 0; i < COWBOYS.size(); i++) {
      CowboyDef cb = COWBOYS.get(i);
      int x = 42 + i * 78;
      blitCowboy(cb.id, "idle", tick, x, 72, false, true, false);
      blitCowboy(cb.id, "run", tick, x, 116, false, false, false);
      blitPart(cb.id + "_hat", x, 134, false, 0.0d);
      T(cb.name, x, 146, cb.col, "vt", 1, 1, true);
    }
    for (int i = 0; i < WEAPONS.size(); i++) {
      WeaponDef w = WEAPONS.get(i);
      int x = 42 + i * 78;
      blitPart("wpn_" + w.id, x, 194, false, 0.0d);
      T(w.shortName, x, 210, "#ffffff", "vt", 1, 1, true);
    }
  } else {
    T("SPRITE SHEET 2: PROPS & FONT5 DESCENDER CHECK", 240, 8, "#ffe860", "vt", 1, 1, true);
    String[] pkeys = { "prop_crate", "prop_weapon_crate", "prop_tnt", "prop_table", "prop_hay", "prop_cactus", "prop_bounty", "prop_star", "prop_bell", "prop_chandelier", "prop_minecart" };
    for (int i = 0; i < pkeys.length; i++) {
      int x = 40 + (i % 6) * 76;
      int y = 64 + (i / 6) * 56;
      blitPart(pkeys[i], x, y, false, 0.0d);
      T(pkeys[i].replace("prop_", ""), x, y + 14, "#d8d0e0", "vt", 1, 1, true);
    }
    T("FONT5: ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789", 240, 176, "#ffffff", "vt", 1, 1, true);
    T("Descenders: jumping gypsy quips quickly by pygmy!", 240, 198, "#ffe860", "vt", 1, 1, true);
    T("PRESS START 2P HEADLINE", 240, 224, "#a8ecff", "ps", 1, 1, true);
  }
}
