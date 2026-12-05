// Builds every cowboy animation frame (hat-on & hatless) and standalone part sprites
// from data/sprites.json once with a crisp 1px dark outline. Port of src/sprites.js.

final int OUT_ARGB = 0xFF120C16;       // outline colour: [18, 12, 22]
final int SPRITE_PAD = 6;

class SpriteFrame {
  BufferedImage cv, flipped, white, whiteFlipped;
  int ox, oy;
}

class PartImg {
  BufferedImage cv, flipped;
  int w, h, ox, oy;
}

class RigBank {
  HashMap<String, SpriteFrame[]> hat = new HashMap<String, SpriteFrame[]>();
  HashMap<String, SpriteFrame[]> nohat = new HashMap<String, SpriteFrame[]>();
}

final HashMap<String, PartImg> SPRITE_PARTS = new HashMap<String, PartImg>();
final HashMap<String, RigBank> SPRITE_FRAMES = new HashMap<String, RigBank>();
boolean spritesReady = false;

void drawPartPixels(int[] px, int cw, int ch, LinkedHashMap<String, Object> partDef, int dx, int dy) {
  if (partDef == null) return;
  ArrayList<Object> rows = jArr(partDef.get("rows"));
  LinkedHashMap<String, Object> pal = jObj(partDef.get("palette"));
  for (int y = 0; y < rows.size(); y++) {
    String row = jStr(rows.get(y));
    for (int x = 0; x < row.length(); x++) {
      char c = row.charAt(x);
      if (c == '.') continue;
      Object col = pal.get(String.valueOf(c));
      if (col == null) continue;
      int qx = dx + x, qy = dy + y;
      if (qx >= 0 && qy >= 0 && qx < cw && qy < ch) {
        px[qy * cw + qx] = parseCol(jStr(col)) | 0xFF000000;
      }
    }
  }
}

void outlinePixels(int[] px, int cw, int ch) {
  int[] src = px.clone();
  for (int y = 0; y < ch; y++) {
    for (int x = 0; x < cw; x++) {
      if ((src[y * cw + x] >>> 24) != 0) continue;
      boolean near = (x > 0 && (src[y * cw + x - 1] >>> 24) != 0)
                  || (x + 1 < cw && (src[y * cw + x + 1] >>> 24) != 0)
                  || (y > 0 && (src[(y - 1) * cw + x] >>> 24) != 0)
                  || (y + 1 < ch && (src[(y + 1) * cw + x] >>> 24) != 0);
      if (near) px[y * cw + x] = OUT_ARGB;
    }
  }
}

BufferedImage imageOf(int[] px, int w, int h) {
  BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
  img.setRGB(0, 0, w, h, px, 0, w);
  return img;
}

BufferedImage mirroredImg(BufferedImage src) {
  int w = src.getWidth(), h = src.getHeight();
  int[] a = src.getRGB(0, 0, w, h, null, 0, w);
  int[] b = new int[w * h];
  for (int y = 0; y < h; y++) {
    for (int x = 0; x < w; x++) b[y * w + (w - 1 - x)] = a[y * w + x];
  }
  return imageOf(b, w, h);
}

BufferedImage whitenedImg(BufferedImage src) {
  int w = src.getWidth(), h = src.getHeight();
  int[] a = src.getRGB(0, 0, w, h, null, 0, w);
  for (int i = 0; i < a.length; i++) {
    a[i] = (a[i] & 0xFF000000) | 0xFFFFFF;
  }
  return imageOf(a, w, h);
}

SpriteFrame buildCowboyFrame(LinkedHashMap<String, Object> rig, LinkedHashMap<String, Object> pose, LinkedHashMap<String, Object> parts, boolean includeHat) {
  int rw = jInt(rig.get("w")), rh = jInt(rig.get("h"));
  int cw = Math.max(1, rw + SPRITE_PAD * 2);
  int ch = Math.max(1, rh + SPRITE_PAD * 2);
  int[] px = new int[cw * ch];
  ArrayList<Object> rigParts = jArr(rig.get("parts"));
  String legsPart = jStr(pose.get("legsPart"));
  for (int i = 0; i < rigParts.size(); i++) {
    LinkedHashMap<String, Object> rp = jObj(rigParts.get(i));
    if (jBool(rp.get("isHat")) && !includeHat) continue;
    String rpId = jStr(rp.get("id"));
    Object offObj = pose.get(rpId);
    int offX = offObj != null ? jInt(jArr(offObj).get(0)) : 0;
    int offY = offObj != null ? jInt(jArr(offObj).get(1)) : 0;
    String partKey = (eq(rpId, "legs") && legsPart != null) ? legsPart : jStr(rp.get("part"));
    drawPartPixels(px, cw, ch, jObj(parts.get(partKey)), SPRITE_PAD + jInt(rp.get("x")) + offX, SPRITE_PAD + jInt(rp.get("y")) + offY);
  }
  outlinePixels(px, cw, ch);
  SpriteFrame f = new SpriteFrame();
  f.cv = imageOf(px, cw, ch);
  f.ox = SPRITE_PAD + jInt(rig.get("ox"));
  f.oy = SPRITE_PAD + jInt(rig.get("oy"));
  return f;
}

void buildSprites() {
  if (spritesReady) return;
  LinkedHashMap<String, Object> data = jObj(readJson("sprites.json"));
  LinkedHashMap<String, Object> parts = jObj(data.get("parts"));
  LinkedHashMap<String, Object> rigs = jObj(data.get("rigs"));

  // Build standalone outlined parts (weapons, props, hats)
  for (String key : parts.keySet()) {
    LinkedHashMap<String, Object> p = jObj(parts.get(key));
    ArrayList<Object> rows = jArr(p.get("rows"));
    int w = !rows.isEmpty() ? jStr(rows.get(0)).length() : 1;
    int h = rows.size();
    int cw = w + 2, ch = h + 2;
    int[] px = new int[cw * ch];
    drawPartPixels(px, cw, ch, p, 1, 1);
    outlinePixels(px, cw, ch);
    PartImg pi = new PartImg();
    pi.cv = imageOf(px, cw, ch);
    pi.w = cw; pi.h = ch;
    pi.ox = cw / 2; pi.oy = ch / 2;
    SPRITE_PARTS.put(key, pi);
  }

  // Build cowboy rigs (hatOn & hatOff)
  String[] animNames = { "idle", "run", "jump", "crouch", "roll", "shoot", "hurt", "ko" };
  for (String rigId : rigs.keySet()) {
    LinkedHashMap<String, Object> rig = jObj(rigs.get(rigId));
    LinkedHashMap<String, Object> anims = jObj(rig.get("anims"));
    RigBank bank = new RigBank();
    for (String a : animNames) {
      Object lo = anims.get(a);
      ArrayList<Object> list = jArr(lo != null ? lo : anims.get("idle"));
      SpriteFrame[] hatArr = new SpriteFrame[list.size()];
      SpriteFrame[] nohatArr = new SpriteFrame[list.size()];
      for (int fi = 0; fi < list.size(); fi++) {
        LinkedHashMap<String, Object> pose = jObj(list.get(fi));
        hatArr[fi] = buildCowboyFrame(rig, pose, parts, true);
        nohatArr[fi] = buildCowboyFrame(rig, pose, parts, false);
      }
      bank.hat.put(a, hatArr);
      bank.nohat.put(a, nohatArr);
    }
    SPRITE_FRAMES.put(rigId, bank);
  }
  spritesReady = true;
}

SpriteFrame getCowboyFrame(String rigId, String anim, int tick, boolean hasHat) {
  RigBank r = SPRITE_FRAMES.get(rigId);
  if (r == null) return null;
  HashMap<String, SpriteFrame[]> bank = hasHat ? r.hat : r.nohat;
  SpriteFrame[] list = bank.get(anim);
  if (list == null) list = bank.get("idle");
  if (list == null || list.length == 0) return null;
  int rate = eq(anim, "run") ? 6 : eq(anim, "roll") ? 5 : eq(anim, "shoot") ? 4 : 20;
  int idx = Math.floorMod(tick / rate, list.length);
  return list[idx];
}

void blitCowboy(String rigId, String anim, int tick, double x, double y, boolean flip, boolean hasHat, boolean flashWhite) {
  SpriteFrame f = getCowboyFrame(rigId, anim, tick, hasHat);
  if (f == null) return;
  if (flashWhite && f.white == null) f.white = whitenedImg(f.cv);
  BufferedImage img = flashWhite ? f.white : f.cv;
  int rx = (int) Math.round(x), ry = (int) Math.round(y);
  if (flip) {
    if (flashWhite) {
      if (f.whiteFlipped == null) f.whiteFlipped = mirroredImg(f.white);
      img = f.whiteFlipped;
    } else {
      if (f.flipped == null) f.flipped = mirroredImg(f.cv);
      img = f.flipped;
    }
    ctx.drawImage(img, rx + f.ox - img.getWidth(), ry - f.oy, null);
  } else {
    ctx.drawImage(img, rx - f.ox, ry - f.oy, null);
  }
}

void blitPart(String partKey, double x, double y, boolean flip, double angle) {
  PartImg p = SPRITE_PARTS.get(partKey);
  if (p == null) return;
  int rx = (int) Math.round(x), ry = (int) Math.round(y);
  if (angle != 0.0d) {
    ctxSave();
    ctx.translate(rx, ry);
    ctx.rotate(angle);
    if (flip) ctx.scale(-1.0d, 1.0d);
    ctx.drawImage(p.cv, -p.ox, -p.oy, null);
    ctxRestore();
  } else if (flip) {
    if (p.flipped == null) p.flipped = mirroredImg(p.cv);
    ctx.drawImage(p.flipped, rx + p.ox - p.w, ry - p.oy, null);
  } else {
    ctx.drawImage(p.cv, rx - p.ox, ry - p.oy, null);
  }
}
