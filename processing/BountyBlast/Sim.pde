// Deterministic 60 Hz simulation for Bounty Blast.
// Port of src/sim.js: uses double precision + unsigned 32-bit LCG so JS and Java match bit-for-bit.
// Every decimal literal ends in d so Processing's preprocessor never narrows constants to float.

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.LinkedHashMap;

final int W = 480;
final int H = 270;
final double PW = 12.0d;
final double PH_STAND = 20.0d;
final double PH_CROUCH = 12.0d;
final double GRAV = 0.34d;
final double MAX_FALL = 7.5d;
final int HIGH_NOON_TICK = 2100;       // 35 seconds
final int BOUNTY_DURATION = 7200;      // 2 minutes

// ---------------------------------------------------------------- JSON reader (preserves key order)
class JsonReader {
  final String s;
  int i = 0;

  JsonReader(String s) { this.s = s; }

  void ws() { while (i < s.length() && s.charAt(i) <= ' ') i++; }

  Object value() {
    ws();
    char c = s.charAt(i);
    if (c == '{') {
      LinkedHashMap<String, Object> m = new LinkedHashMap<String, Object>();
      i++; ws();
      if (s.charAt(i) == '}') { i++; return m; }
      while (true) {
        ws();
        String k = quoted();
        ws(); i++; // ':'
        m.put(k, value());
        ws();
        if (s.charAt(i++) == '}') return m;
      }
    }
    if (c == '[') {
      ArrayList<Object> a = new ArrayList<Object>();
      i++; ws();
      if (s.charAt(i) == ']') { i++; return a; }
      while (true) {
        a.add(value());
        ws();
        if (s.charAt(i++) == ']') return a;
      }
    }
    if (c == '"') return quoted();
    if (s.startsWith("true", i)) { i += 4; return Boolean.TRUE; }
    if (s.startsWith("false", i)) { i += 5; return Boolean.FALSE; }
    if (s.startsWith("null", i)) { i += 4; return null; }
    int j = i;
    while (j < s.length() && "+-0123456789.eE".indexOf(s.charAt(j)) >= 0) j++;
    double v = Double.parseDouble(s.substring(i, j));
    i = j;
    return Double.valueOf(v);
  }

  String quoted() {
    StringBuilder b = new StringBuilder();
    i++; // opening quote
    while (s.charAt(i) != '"') {
      char c = s.charAt(i++);
      if (c == '\\') {
        char e = s.charAt(i++);
        if (e == 'n') b.append('\n');
        else if (e == 't') b.append('\t');
        else if (e == 'r') b.append('\r');
        else if (e == 'b') b.append('\b');
        else if (e == 'f') b.append('\f');
        else if (e == 'u') { b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; }
        else b.append(e);
      } else b.append(c);
    }
    i++; // closing quote
    return b.toString();
  }
}

Object readJson(String fileName) {
  try {
    String text = new String(Files.readAllBytes(new File(dataPath(fileName)).toPath()), StandardCharsets.UTF_8);
    return new JsonReader(text).value();
  } catch (Exception e) {
    throw new RuntimeException("Could not read data/" + fileName + ": " + e);
  }
}

@SuppressWarnings("unchecked")
LinkedHashMap<String, Object> jObj(Object o) { return (LinkedHashMap<String, Object>) o; }
@SuppressWarnings("unchecked")
ArrayList<Object> jArr(Object o) { return (ArrayList<Object>) o; }
double jNum(Object o) { return o == null ? 0.0d : ((Double) o).doubleValue(); }
int jInt(Object o) { return o == null ? 0 : (int) Math.round(((Double) o).doubleValue()); }
boolean jBool(Object o) { return Boolean.TRUE.equals(o); }
String jStr(Object o) { return o == null ? null : (String) o; }

boolean eq(String a, String b) { return a == null ? b == null : a.equals(b); }
int clampI(int v, int lo, int hi) { return v < lo ? lo : (v > hi ? hi : v); }
double jsSign(double v) { return v > 0.0d ? 1.0d : (v < 0.0d ? -1.0d : 0.0d); }
int jsSignI(double v) { return v > 0.0d ? 1 : (v < 0.0d ? -1 : 0); }

// ---------------------------------------------------------------- data definitions
class SolidDef {
  double x, y, w, h;
  String mat;
}

class PlankDef {
  double x, y, w;
}

class PropSpawnDef {
  String kind;
  double x, y;
}

class VentDef {
  double x, y;
}

class BridgeDef {
  double x, y, w;
  int segs;
}

class BumperDef {
  double x, y, w, h, nx, ny;
}

class GimmickDef {
  String type = "none";
  double x, y, ropeTop, r, minX, maxX, speed, dividerX;
  ArrayList<VentDef> vents = new ArrayList<VentDef>();
  BridgeDef bridge = null;
  ArrayList<BumperDef> bumpers = new ArrayList<BumperDef>();
}

class SpawnDef {
  double x, y;
  int dir;
}

class ArenaDef {
  String id, name, bg, sky, floorColor, trimColor, desc;
  boolean lethalBottom;
  ArrayList<SolidDef> solids = new ArrayList<SolidDef>();
  ArrayList<PlankDef> planks = new ArrayList<PlankDef>();
  ArrayList<PropSpawnDef> props = new ArrayList<PropSpawnDef>();
  GimmickDef gimmick = new GimmickDef();
  ArrayList<SpawnDef> spawns = new ArrayList<SpawnDef>();
  int[] crateZones;
}

class WeaponDef {
  String id, name, shortName, col, snd;
  int ammo, dmg, rate, reload, pellets, bounces, woodDmg, weight, fuse;
  boolean infinite, pierceWood, lob;
  double speed, spread, knockback, blastR;
}

class CowboyDef {
  String id, name, col, accent, traitName, traitDesc, bio;
}

final ArrayList<ArenaDef> ARENAS = new ArrayList<ArenaDef>();
final ArrayList<WeaponDef> WEAPONS = new ArrayList<WeaponDef>();
final ArrayList<CowboyDef> COWBOYS = new ArrayList<CowboyDef>();
final HashMap<String, WeaponDef> WPN_BY_ID = new HashMap<String, WeaponDef>();
final HashMap<String, CowboyDef> CBY_BY_ID = new HashMap<String, CowboyDef>();
boolean dataLoaded = false;

WeaponDef weaponById(String id) {
  WeaponDef w = WPN_BY_ID.get(id);
  return w != null ? w : WEAPONS.get(0);
}

CowboyDef cowboyById(String id) {
  CowboyDef c = CBY_BY_ID.get(id);
  return c != null ? c : COWBOYS.get(0);
}

void loadData() {
  if (dataLoaded) return;
  ARENAS.clear();
  WEAPONS.clear();
  COWBOYS.clear();
  WPN_BY_ID.clear();
  CBY_BY_ID.clear();

  ArrayList<Object> arenasJson = jArr(readJson("arenas.json"));
  for (Object ao : arenasJson) {
    LinkedHashMap<String, Object> o = jObj(ao);
    ArenaDef ar = new ArenaDef();
    ar.id = jStr(o.get("id"));
    ar.name = jStr(o.get("name"));
    ar.bg = jStr(o.get("bg"));
    ar.sky = jStr(o.get("sky"));
    ar.floorColor = jStr(o.get("floorColor"));
    ar.trimColor = jStr(o.get("trimColor"));
    ar.desc = jStr(o.get("desc"));
    ar.lethalBottom = jBool(o.get("lethalBottom"));
    for (Object so : jArr(o.get("solids"))) {
      LinkedHashMap<String, Object> sm = jObj(so);
      SolidDef s = new SolidDef();
      s.x = jNum(sm.get("x")); s.y = jNum(sm.get("y")); s.w = jNum(sm.get("w")); s.h = jNum(sm.get("h"));
      s.mat = jStr(sm.get("mat"));
      ar.solids.add(s);
    }
    for (Object po : jArr(o.get("planks"))) {
      LinkedHashMap<String, Object> pm = jObj(po);
      PlankDef pl = new PlankDef();
      pl.x = jNum(pm.get("x")); pl.y = jNum(pm.get("y")); pl.w = jNum(pm.get("w"));
      ar.planks.add(pl);
    }
    for (Object pro : jArr(o.get("props"))) {
      LinkedHashMap<String, Object> prm = jObj(pro);
      PropSpawnDef pr = new PropSpawnDef();
      pr.kind = jStr(prm.get("kind")); pr.x = jNum(prm.get("x")); pr.y = jNum(prm.get("y"));
      ar.props.add(pr);
    }
    if (o.get("gimmick") != null) {
      LinkedHashMap<String, Object> gm = jObj(o.get("gimmick"));
      GimmickDef gd = new GimmickDef();
      gd.type = jStr(gm.get("type"));
      gd.x = jNum(gm.get("x")); gd.y = jNum(gm.get("y"));
      gd.ropeTop = jNum(gm.get("ropeTop")); gd.r = jNum(gm.get("r"));
      gd.minX = jNum(gm.get("minX")); gd.maxX = jNum(gm.get("maxX"));
      gd.speed = jNum(gm.get("speed")); gd.dividerX = jNum(gm.get("dividerX"));
      if (gm.get("vents") != null) {
        for (Object vo : jArr(gm.get("vents"))) {
          LinkedHashMap<String, Object> vm = jObj(vo);
          VentDef v = new VentDef();
          v.x = jNum(vm.get("x")); v.y = jNum(vm.get("y"));
          gd.vents.add(v);
        }
      }
      if (gm.get("bridge") != null) {
        LinkedHashMap<String, Object> bm = jObj(gm.get("bridge"));
        gd.bridge = new BridgeDef();
        gd.bridge.x = jNum(bm.get("x")); gd.bridge.y = jNum(bm.get("y"));
        gd.bridge.w = jNum(bm.get("w")); gd.bridge.segs = jInt(bm.get("segs"));
      }
      if (gm.get("bumpers") != null) {
        for (Object bo : jArr(gm.get("bumpers"))) {
          LinkedHashMap<String, Object> bmm = jObj(bo);
          BumperDef bd = new BumperDef();
          bd.x = jNum(bmm.get("x")); bd.y = jNum(bmm.get("y"));
          bd.w = jNum(bmm.get("w")); bd.h = jNum(bmm.get("h"));
          bd.nx = jNum(bmm.get("nx")); bd.ny = jNum(bmm.get("ny"));
          gd.bumpers.add(bd);
        }
      }
      ar.gimmick = gd;
    }
    for (Object spo : jArr(o.get("spawns"))) {
      LinkedHashMap<String, Object> spm = jObj(spo);
      SpawnDef sp = new SpawnDef();
      sp.x = jNum(spm.get("x")); sp.y = jNum(spm.get("y")); sp.dir = jInt(spm.get("dir"));
      ar.spawns.add(sp);
    }
    if (o.get("crateZones") != null) {
      ArrayList<Object> cz = jArr(o.get("crateZones"));
      ar.crateZones = new int[cz.size()];
      for (int k = 0; k < cz.size(); k++) ar.crateZones[k] = jInt(cz.get(k));
    } else {
      ar.crateZones = new int[] { 120, 240, 360 };
    }
    ARENAS.add(ar);
  }

  ArrayList<Object> weaponsJson = jArr(readJson("weapons.json"));
  for (Object wo : weaponsJson) {
    LinkedHashMap<String, Object> o = jObj(wo);
    WeaponDef w = new WeaponDef();
    w.id = jStr(o.get("id"));
    w.name = jStr(o.get("name"));
    w.shortName = jStr(o.get("short"));
    w.ammo = jInt(o.get("ammo"));
    w.infinite = jBool(o.get("infinite"));
    w.dmg = jInt(o.get("dmg"));
    w.rate = jInt(o.get("rate"));
    w.reload = jInt(o.get("reload"));
    w.speed = jNum(o.get("speed"));
    w.pellets = jInt(o.get("pellets"));
    w.spread = jNum(o.get("spread"));
    w.bounces = jInt(o.get("bounces"));
    w.pierceWood = jBool(o.get("pierceWood"));
    w.woodDmg = jInt(o.get("woodDmg"));
    w.knockback = jNum(o.get("knockback"));
    w.weight = jInt(o.get("weight"));
    w.col = jStr(o.get("color"));
    w.snd = jStr(o.get("snd"));
    w.lob = jBool(o.get("lob"));
    w.fuse = jInt(o.get("fuse"));
    w.blastR = jNum(o.get("blastR"));
    WEAPONS.add(w);
    WPN_BY_ID.put(w.id, w);
  }

  ArrayList<Object> cowboysJson = jArr(readJson("cowboys.json"));
  for (Object co : cowboysJson) {
    LinkedHashMap<String, Object> o = jObj(co);
    CowboyDef c = new CowboyDef();
    c.id = jStr(o.get("id"));
    c.name = jStr(o.get("name"));
    c.col = jStr(o.get("color"));
    c.accent = jStr(o.get("accent"));
    c.traitName = jStr(o.get("traitName"));
    c.traitDesc = jStr(o.get("traitDesc"));
    c.bio = jStr(o.get("bio"));
    COWBOYS.add(c);
    CBY_BY_ID.put(c.id, c);
  }
  dataLoaded = true;
}

// ---------------------------------------------------------------- simulation structs
class SimInput {
  int mx;
  boolean jump, crouch, shoot, roll;
  SimInput() {}
  SimInput(int mx, boolean jump, boolean crouch, boolean shoot, boolean roll) {
    this.mx = mx; this.jump = jump; this.crouch = crouch; this.shoot = shoot; this.roll = roll;
  }
}

class SimEvent {
  int n, x, y, d;
  String s;
}

class PlayerDef {
  String cowboyId, name;
  boolean bot;
  PlayerDef(String cowboyId, boolean bot, String name) {
    this.cowboyId = cowboyId; this.bot = bot; this.name = name;
  }
}

class CreateOpts {
  String mode = "showdown";
  int winStars = 5;
  boolean wildTraits = false;
  int arenaIdx = 0;
  long seed = 202605L;
  ArrayList<PlayerDef> players = new ArrayList<PlayerDef>();
}

class TraitMult {
  int maxHp, rollLen, rollCd;
  double speed, jump, airAccel, rateM, reloadM, blastM, kbM;
}

class Box {
  double x, y, w, h;
  Box(double x, double y, double w, double h) { this.x = x; this.y = y; this.w = w; this.h = h; }
}

class Player {
  int id, team, dir, hp, maxHp;
  String cowboyId, name, weapon, anim;
  boolean bot, alive, hasHat, onGround, onPlank, crouch;
  boolean prevJump, prevRoll, prevShoot;
  double x, y, vx, vy;
  int coyote, jumpBuf, dropTimer, rollTimer, rollCd, invuln, hurtTimer, shootTimer;
  int fireCd, ammo, reloadTimer, respawnTimer, cactusCd, cartCd;
  int stars, gold, kills, deaths;
  double aiGoalX = 240.0d;
  int aiTimer = 0, aiJumpCd = 0;
}

class Prop {
  int id, hp, maxHp, flash;
  String kind;
  double x, y, w, h;
  boolean solid, wood, tnt, cactus, alive;
}

class Bullet {
  int id, owner, dmg, woodDmg, bouncesLeft, life;
  String weapon, col;
  double x, y, vx, vy, kb;
  boolean pierceWood, bounced;
}

class Dynamite {
  int id, owner, fuse, bounces;
  double x, y, vx, vy, blastR, kbM, angle;
}

class Crate {
  int id, life;
  double x, y, vy;
  String weapon;
  boolean chute, alive;
}

class Bounty {
  int id, value, life;
  double x, y, vx, vy;
}

class FlyingHat {
  int id, life;
  String cowboyId;
  double x, y, vx, vy, angle, vAngle;
}

class Tumbleweed {
  double x, y, vx, angle;
}

class BridgeSeg {
  double x, y, w, h;
  int hp;
  boolean alive;
}

class GimmickState {
  String type = "none";
  double x, y, ropeTop, vy, r, minX, maxX, speed, w, h, dividerX;
  String state = "";
  int swing, timer, dir;
  boolean active, warn;
  ArrayList<VentDef> vents = new ArrayList<VentDef>();
  ArrayList<BridgeSeg> bridge = new ArrayList<BridgeSeg>();
  ArrayList<BumperDef> bumpers = new ArrayList<BumperDef>();
}

class SimState {
  int tick, round, roundTick, countdown, hitStop;
  String mode;
  int winStars, timeLeft, matchWinner, roundOver, roundWinner;
  boolean wildTraits, matchOver, highNoon;
  long rng;
  int arenaIdx;
  ArenaDef arena;
  GimmickState gimmick;
  ArrayList<Player> players = new ArrayList<Player>();
  ArrayList<Prop> props = new ArrayList<Prop>();
  ArrayList<Bullet> bullets = new ArrayList<Bullet>();
  ArrayList<Dynamite> dynamites = new ArrayList<Dynamite>();
  ArrayList<Crate> crates = new ArrayList<Crate>();
  ArrayList<Bounty> bounties = new ArrayList<Bounty>();
  ArrayList<FlyingHat> hats = new ArrayList<FlyingHat>();
  ArrayList<Tumbleweed> tumbleweeds = new ArrayList<Tumbleweed>();
  ArrayList<SimEvent> evs = new ArrayList<SimEvent>();
  int evN, nextId, nextCrateTick, nextTntDrop;
}

// ---------------------------------------------------------------- deterministic RNG & events
long nextU32(SimState S) {
  S.rng = (S.rng * 1664525L + 1013904223L) & 0xffffffffL;
  return S.rng;
}

double randf(SimState S) {
  return nextU32(S) / 4294967296.0d;
}

int randInt(SimState S, int n) {
  return n <= 1 ? 0 : (int) (nextU32(S) % n);
}

void emit(SimState S, String name, double x, double y, int extra) {
  S.evN++;
  SimEvent ev = new SimEvent();
  ev.n = S.evN;
  ev.s = name;
  ev.x = (int) Math.round(x);
  ev.y = (int) Math.round(y);
  ev.d = extra;
  S.evs.add(ev);
  if (S.evs.size() > 48) S.evs.remove(0);
}

void emit(SimState S, String name, double x, double y) {
  emit(S, name, x, y, 0);
}

String weaponPoolPick(SimState S) {
  int total = 0;
  for (WeaponDef w : WEAPONS) total += w.weight;
  int r = randInt(S, total);
  for (WeaponDef w : WEAPONS) {
    if (w.weight <= 0) continue;
    if (r < w.weight) return w.id;
    r -= w.weight;
  }
  return "dual";
}

Prop makeProp(String kind, double px, double py, int id) {
  Prop pr = new Prop();
  pr.id = id;
  pr.kind = kind;
  if (eq(kind, "tnt")) {
    pr.w = 14.0d; pr.h = 14.0d; pr.hp = 1; pr.solid = true; pr.wood = false; pr.tnt = true; pr.cactus = false;
  } else if (eq(kind, "table")) {
    pr.w = 22.0d; pr.h = 10.0d; pr.hp = 3; pr.solid = true; pr.wood = true; pr.tnt = false; pr.cactus = false;
  } else if (eq(kind, "hay")) {
    pr.w = 16.0d; pr.h = 10.0d; pr.hp = 2; pr.solid = true; pr.wood = true; pr.tnt = false; pr.cactus = false;
  } else if (eq(kind, "cactus")) {
    pr.w = 14.0d; pr.h = 14.0d; pr.hp = 99; pr.solid = false; pr.wood = false; pr.tnt = false; pr.cactus = true;
  } else {
    pr.w = 16.0d; pr.h = 16.0d; pr.hp = 3; pr.solid = true; pr.wood = true; pr.tnt = false; pr.cactus = false;
  }
  pr.x = px - pr.w / 2.0d;
  pr.y = py - pr.h;
  pr.maxHp = pr.hp;
  pr.alive = true;
  pr.flash = 0;
  return pr;
}

TraitMult traitMult(Player p, boolean traitsOn) {
  TraitMult tm = new TraitMult();
  if (!traitsOn) {
    tm.maxHp = 3; tm.speed = 2.45d; tm.jump = 6.35d; tm.airAccel = 0.38d;
    tm.rateM = 1.0d; tm.reloadM = 1.0d; tm.rollLen = 16; tm.rollCd = 54;
    tm.blastM = 1.0d; tm.kbM = 1.0d;
    return tm;
  }
  String id = p.cowboyId;
  tm.maxHp = eq(id, "sheriff") ? 4 : 3;
  tm.speed = eq(id, "bandito") ? 2.84d : eq(id, "sheriff") ? 2.22d : 2.45d;
  tm.jump = eq(id, "calamity") ? 6.72d : 6.35d;
  tm.airAccel = eq(id, "calamity") ? 0.50d : 0.38d;
  tm.rateM = eq(id, "kid") ? 0.65d : 1.0d;
  tm.reloadM = eq(id, "kid") ? 0.65d : 1.0d;
  tm.rollLen = eq(id, "redvest") ? 21 : 16;
  tm.rollCd = eq(id, "redvest") ? 38 : 54;
  tm.blastM = eq(id, "prospector") ? 1.3d : 1.0d;
  tm.kbM = eq(id, "prospector") ? 1.3d : 1.0d;
  return tm;
}

void loadRound(SimState S, int arenaIdx) {
  ArenaDef ar = ARENAS.get(arenaIdx % ARENAS.size());
  S.arenaIdx = arenaIdx % ARENAS.size();
  S.arena = ar;
  S.roundTick = 0;
  S.countdown = 60;
  S.roundOver = 0;
  S.roundWinner = -1;
  S.highNoon = false;
  S.nextCrateTick = 420;
  S.nextTntDrop = HIGH_NOON_TICK + 180;
  S.bullets.clear();
  S.dynamites.clear();
  S.crates.clear();
  S.bounties.clear();
  S.hats.clear();
  S.tumbleweeds.clear();
  S.nextId = 1;

  S.props.clear();
  for (int idx = 0; idx < ar.props.size(); idx++) {
    PropSpawnDef ps = ar.props.get(idx);
    S.props.add(makeProp(ps.kind, ps.x, ps.y, idx + 1));
  }
  S.nextId = S.props.size() + 10;

  GimmickDef gd = ar.gimmick != null ? ar.gimmick : new GimmickDef();
  GimmickState gs = new GimmickState();
  gs.type = gd.type;
  if (eq(gd.type, "chandelier")) {
    gs.x = gd.x; gs.y = gd.y; gs.ropeTop = gd.ropeTop;
    gs.vy = 0.0d; gs.state = "hanging";
  } else if (eq(gd.type, "bell")) {
    gs.x = gd.x; gs.y = gd.y; gs.r = gd.r; gs.swing = 0;
  } else if (eq(gd.type, "steam")) {
    for (VentDef v : gd.vents) {
      VentDef nv = new VentDef(); nv.x = v.x; nv.y = v.y;
      gs.vents.add(nv);
    }
    gs.timer = 0; gs.active = false; gs.warn = false;
  } else if (eq(gd.type, "canyon")) {
    BridgeDef b = gd.bridge;
    double sw = b.w / (double) b.segs;
    for (int i = 0; i < b.segs; i++) {
      BridgeSeg seg = new BridgeSeg();
      seg.x = b.x + i * sw; seg.y = b.y; seg.w = sw; seg.h = 6.0d; seg.hp = 3; seg.alive = true;
      gs.bridge.add(seg);
    }
    for (BumperDef bm : gd.bumpers) {
      BumperDef nbm = new BumperDef();
      nbm.x = bm.x; nbm.y = bm.y; nbm.w = bm.w; nbm.h = bm.h; nbm.nx = bm.nx; nbm.ny = bm.ny;
      gs.bumpers.add(nbm);
    }
  } else if (eq(gd.type, "minecart")) {
    gs.x = (gd.minX + gd.maxX) / 2.0d;
    gs.y = gd.y; gs.dir = 1;
    gs.minX = gd.minX; gs.maxX = gd.maxX; gs.speed = gd.speed;
    gs.w = 24.0d; gs.h = 16.0d;
  } else if (eq(gd.type, "border")) {
    gs.dividerX = gd.dividerX;
  }
  S.gimmick = gs;

  for (int i = 0; i < S.players.size(); i++) {
    spawnPlayer(S, S.players.get(i), i);
  }
}

void spawnPlayer(SimState S, Player p, int spawnIdx) {
  ArenaDef ar = S.arena;
  SpawnDef sp = ar.spawns.get(spawnIdx % ar.spawns.size());
  TraitMult tm = traitMult(p, S.wildTraits);
  p.x = sp.x; p.y = sp.y;
  p.vx = 0.0d; p.vy = 0.0d;
  p.dir = sp.dir;
  p.hp = tm.maxHp; p.maxHp = tm.maxHp;
  p.alive = true;
  p.hasHat = true;
  p.onGround = false; p.onPlank = false;
  p.coyote = 0; p.jumpBuf = 0; p.dropTimer = 0;
  p.crouch = false;
  p.rollTimer = 0; p.rollCd = 0;
  p.invuln = 30; p.hurtTimer = 0; p.shootTimer = 0;
  p.fireCd = 0;
  p.weapon = "revolver"; p.ammo = 6; p.reloadTimer = 0;
  p.respawnTimer = 0; p.cactusCd = 0; p.cartCd = 0;
  p.prevJump = false; p.prevRoll = false; p.prevShoot = false;
  p.anim = "idle";
}

SimState simCreate(CreateOpts opts) {
  loadData();
  if (opts == null) opts = new CreateOpts();
  String mode = (opts.mode != null && !opts.mode.isEmpty()) ? opts.mode : "showdown";
  int winStars = opts.winStars != 0 ? opts.winStars : 5;
  boolean wildTraits = opts.wildTraits;
  int startArena = eq(mode, "duel") ? 5 : opts.arenaIdx;

  ArrayList<PlayerDef> pDefs = opts.players;
  if (pDefs == null || pDefs.isEmpty()) {
    pDefs = new ArrayList<PlayerDef>();
    pDefs.add(new PlayerDef("kid", false, "P1"));
    pDefs.add(new PlayerDef("redvest", true, "BOT 2"));
  }

  SimState S = new SimState();
  S.tick = 0;
  S.round = 1;
  S.roundTick = 0;
  S.countdown = 60;
  S.hitStop = 0;
  S.mode = mode;
  S.winStars = winStars;
  S.wildTraits = wildTraits;
  S.timeLeft = eq(mode, "bounty") ? BOUNTY_DURATION : 0;
  S.matchOver = false;
  S.matchWinner = -1;
  S.roundOver = 0;
  S.roundWinner = -1;
  S.highNoon = false;
  S.rng = (opts.seed != 0 ? opts.seed : 202605L) & 0xffffffffL;
  S.arenaIdx = startArena;
  S.evN = 0;
  S.nextId = 1;
  S.nextCrateTick = 420;
  S.nextTntDrop = HIGH_NOON_TICK + 180;

  for (int i = 0; i < pDefs.size(); i++) {
    PlayerDef d = pDefs.get(i);
    Player p = new Player();
    p.id = i;
    p.cowboyId = (d.cowboyId != null && !d.cowboyId.isEmpty()) ? d.cowboyId : COWBOYS.get(i % COWBOYS.size()).id;
    p.bot = d.bot;
    p.name = (d.name != null && !d.name.isEmpty()) ? d.name : ("P" + (i + 1));
    p.team = eq(mode, "duel") ? (i % 2) : i;
    p.stars = 0; p.gold = 0; p.kills = 0; p.deaths = 0;
    S.players.add(p);
  }

  loadRound(S, startArena);
  return S;
}

boolean aabb(double ax, double ay, double aw, double ah, double bx, double by, double bw, double bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

Box playerBox(Player p) {
  double h = (p.crouch || p.rollTimer > 0) ? PH_CROUCH : PH_STAND;
  return new Box(p.x - PW / 2.0d, p.y - h, PW, h);
}

boolean isWantedLeader(SimState S, int pid) {
  if (!eq(S.mode, "bounty")) return false;
  int best = 0, bestId = -1;
  for (Player p : S.players) {
    if (p.gold > best) { best = p.gold; bestId = p.id; }
  }
  return best > 0 && bestId == pid;
}

void popHat(SimState S, Player p, double dir) {
  if (!p.hasHat) return;
  p.hasHat = false;
  FlyingHat fh = new FlyingHat();
  fh.id = S.nextId++;
  fh.cowboyId = p.cowboyId;
  fh.x = p.x;
  fh.y = p.y - 19.0d;
  double d1 = (dir != 0.0d) ? dir : -p.dir;
  double d2 = (dir != 0.0d) ? dir : 1.0d;
  fh.vx = d1 * (1.6d + randf(S) * 1.4d);
  fh.vy = -3.8d - randf(S) * 1.4d;
  fh.angle = 0.0d;
  fh.vAngle = d2 * 0.28d;
  fh.life = 240;
  S.hats.add(fh);
  emit(S, "hat_pop", p.x, p.y - 18.0d, p.id);
}

void damagePlayer(SimState S, Player p, int dmg, int attackerId, double kbX, double kbY) {
  if (!p.alive) return;
  if (p.invuln > 0 && dmg < 99) return;
  if (S.highNoon && dmg > 0) dmg = 99;

  p.hp = Math.max(0, p.hp - dmg);
  p.hurtTimer = 10;
  p.vx += kbX;
  p.vy += (kbY != 0.0d ? kbY : -1.4d);

  if (p.hp <= 1 && p.hasHat) {
    popHat(S, p, kbX != 0.0d ? jsSign(kbX) : -p.dir);
  }

  if (p.hp <= 0) {
    p.alive = false;
    p.deaths++;
    p.anim = "ko";
    S.hitStop = 3;
    emit(S, "ko", p.x, p.y - 10.0d, p.id);
    if (attackerId >= 0 && attackerId != p.id && attackerId < S.players.size()) {
      Player atk = S.players.get(attackerId);
      if (atk.team != p.team || !eq(S.mode, "duel")) atk.kills++;
    }
    if (eq(S.mode, "bounty")) {
      p.respawnTimer = 120;
      int val = isWantedLeader(S, p.id) ? 250 : 100;
      Bounty b = new Bounty();
      b.id = S.nextId++;
      b.x = Math.max(24.0d, Math.min(W - 24.0d, p.x));
      b.y = Math.min(H - 36.0d, p.y - 8.0d);
      b.vx = (randf(S) - 0.5d) * 2.2d;
      b.vy = -3.2d;
      b.value = val;
      b.life = 600;
      S.bounties.add(b);
    }
  } else {
    emit(S, "hit", p.x, p.y - 10.0d, p.id);
  }
}

void explode(SimState S, double cx, double cy, double radius, int dmg, int ownerId, double kbMult) {
  emit(S, "explosion", cx, cy, (int) Math.round(radius));
  double km = (kbMult != 0.0d) ? kbMult : 1.0d;
  for (Player p : S.players) {
    if (!p.alive) continue;
    double dx = p.x - cx, dy = (p.y - 10.0d) - cy;
    double dist = Math.hypot(dx, dy);
    if (dist <= radius) {
      double k = (1.0d - dist / (radius + 10.0d)) * 5.5d * km;
      double nx = dist > 0.1d ? dx / dist : 0.0d;
      double ny = dist > 0.1d ? dy / dist : -1.0d;
      damagePlayer(S, p, dmg, ownerId, nx * k, Math.min(-2.2d, ny * k));
    }
  }
  for (Prop pr : S.props) {
    if (!pr.alive || pr.cactus) continue;
    double px = pr.x + pr.w / 2.0d, py = pr.y + pr.h / 2.0d;
    if (Math.hypot(px - cx, py - cy) <= radius + 8.0d) {
      damageProp(S, pr, 99, ownerId);
    }
  }
  if (S.gimmick != null && eq(S.gimmick.type, "canyon")) {
    for (BridgeSeg seg : S.gimmick.bridge) {
      if (!seg.alive) continue;
      if (Math.hypot(seg.x + seg.w / 2.0d - cx, seg.y - cy) <= radius + 8.0d) {
        seg.alive = false;
        emit(S, "crate_break", seg.x + seg.w / 2.0d, seg.y);
      }
    }
  }
}

void damageProp(SimState S, Prop pr, int dmg, int ownerId) {
  if (!pr.alive || pr.cactus) return;
  pr.hp -= dmg;
  pr.flash = 5;
  if (pr.hp <= 0) {
    pr.alive = false;
    if (pr.tnt) {
      double kbM = (ownerId >= 0 && ownerId < S.players.size()) ? traitMult(S.players.get(ownerId), S.wildTraits).blastM : 1.0d;
      explode(S, pr.x + pr.w / 2.0d, pr.y + pr.h / 2.0d, 50.0d * kbM, 3, ownerId, kbM);
    } else {
      emit(S, "crate_break", pr.x + pr.w / 2.0d, pr.y + pr.h / 2.0d);
    }
  }
}

void fireWeapon(SimState S, Player p) {
  WeaponDef w = weaponById(p.weapon);
  TraitMult tm = traitMult(p, S.wildTraits);

  if (p.ammo <= 0) {
    if (w.infinite && p.reloadTimer <= 0) {
      p.reloadTimer = Math.max(12, (int) Math.round(w.reload * tm.reloadM));
      emit(S, "empty_click", p.x, p.y - 12.0d, p.id);
    }
    return;
  }

  p.ammo--;
  p.fireCd = Math.max(4, (int) Math.round(w.rate * tm.rateM));
  p.shootTimer = 8;
  emit(S, w.snd, p.x + p.dir * 8.0d, p.y - 12.0d, p.id);

  double mx = p.x + p.dir * 9.0d;
  double my = p.crouch ? p.y - 7.0d : p.y - 12.0d;

  if (w.lob) {
    Dynamite d = new Dynamite();
    d.id = S.nextId++;
    d.owner = p.id;
    d.x = mx;
    d.y = my - 2.0d;
    d.vx = p.dir * w.speed + p.vx * 0.35d;
    d.vy = -4.4d;
    d.fuse = w.fuse;
    d.bounces = w.bounces;
    d.blastR = w.blastR * tm.blastM;
    d.kbM = tm.kbM;
    d.angle = 0.0d;
    S.dynamites.add(d);
  } else {
    int n = w.pellets != 0 ? w.pellets : 1;
    for (int i = 0; i < n; i++) {
      double ang = p.dir > 0 ? 0.0d : Math.PI;
      if (n > 1) {
        double tPel = (i / (double) (n - 1)) - 0.5d;
        ang += tPel * w.spread * 2.0d;
      } else if (w.spread > 0.0d) {
        ang += (randf(S) - 0.5d) * w.spread * 2.0d;
      }
      Bullet b = new Bullet();
      b.id = S.nextId++;
      b.owner = p.id;
      b.weapon = w.id;
      b.x = mx;
      b.y = my;
      b.vx = Math.cos(ang) * w.speed;
      b.vy = Math.sin(ang) * w.speed;
      b.dmg = w.dmg;
      b.woodDmg = w.woodDmg;
      b.pierceWood = w.pierceWood;
      b.kb = w.knockback * tm.kbM;
      b.bouncesLeft = w.bounces;
      b.bounced = false;
      b.col = w.col;
      b.life = 110;
      S.bullets.add(b);
    }
  }

  if (eq(w.id, "shotgun") || eq(w.id, "golden")) p.vx -= p.dir * 1.1d;

  if (p.ammo <= 0 && !w.infinite) {
    p.weapon = "revolver";
    p.ammo = 6;
    p.reloadTimer = 0;
  }
}

void updatePlayer(SimState S, Player p, SimInput inp) {
  if (!p.alive) {
    if (eq(S.mode, "bounty") && p.respawnTimer > 0) {
      p.respawnTimer--;
      if (p.respawnTimer == 0) {
        spawnPlayer(S, p, (p.id + S.tick) % S.arena.spawns.size());
      }
    }
    return;
  }

  TraitMult tm = traitMult(p, S.wildTraits);
  if (p.invuln > 0) p.invuln--;
  if (p.hurtTimer > 0) p.hurtTimer--;
  if (p.shootTimer > 0) p.shootTimer--;
  if (p.fireCd > 0) p.fireCd--;
  if (p.rollCd > 0) p.rollCd--;
  if (p.dropTimer > 0) p.dropTimer--;
  if (p.cactusCd > 0) p.cactusCd--;
  if (p.cartCd > 0) p.cartCd--;

  if (p.reloadTimer > 0) {
    p.reloadTimer--;
    if (p.reloadTimer == 0 && eq(p.weapon, "revolver")) {
      p.ammo = 6;
      emit(S, "reload", p.x, p.y - 12.0d, p.id);
    }
  }

  boolean canAct = S.countdown <= 0 && !S.matchOver && S.roundOver == 0;
  int mx = (canAct && inp != null) ? inp.mx : 0;
  boolean wantJump = canAct && inp != null && inp.jump;
  boolean wantCrouch = canAct && inp != null && inp.crouch;
  boolean wantShoot = canAct && inp != null && inp.shoot;
  boolean wantRoll = canAct && inp != null && inp.roll;

  boolean jumpEdge = wantJump && !p.prevJump;
  boolean rollEdge = wantRoll && !p.prevRoll;
  p.prevJump = wantJump;
  p.prevRoll = wantRoll;
  p.prevShoot = wantShoot;

  if (mx != 0 && p.rollTimer <= 0) p.dir = mx > 0 ? 1 : -1;

  // Dive-roll start
  if (rollEdge && p.rollCd <= 0 && p.rollTimer <= 0) {
    p.rollTimer = tm.rollLen;
    p.rollCd = tm.rollCd;
    p.invuln = Math.max(p.invuln, 12);
    p.vx = p.dir * 4.4d;
    if (eq(p.weapon, "revolver") && p.ammo < 6) {
      p.ammo = Math.min(6, p.ammo + 2);
      p.reloadTimer = 0;
    }
    emit(S, "roll", p.x, p.y - 6.0d, p.id);
  }

  // Horizontal movement
  if (p.rollTimer > 0) {
    p.rollTimer--;
    p.crouch = true;
    p.vx = p.dir * 4.0d;
  } else {
    p.crouch = wantCrouch && p.onGround;
    double accel = p.onGround ? 0.62d : tm.airAccel;
    double fric = p.onGround ? 0.78d : 0.90d;
    if (mx != 0 && !p.crouch) {
      p.vx += mx * accel;
      if (Math.abs(p.vx) > tm.speed) p.vx = jsSign(p.vx) * tm.speed;
    } else {
      p.vx *= fric;
      if (Math.abs(p.vx) < 0.08d) p.vx = 0.0d;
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
      p.y += 2.0d;
      p.jumpBuf = 0;
      p.coyote = 0;
    } else if (p.coyote > 0) {
      p.vy = -tm.jump;
      p.onGround = false;
      p.onPlank = false;
      p.coyote = 0;
      p.jumpBuf = 0;
      emit(S, "jump", p.x, p.y, p.id);
    }
  }
  if (!wantJump && p.vy < -2.6d) p.vy *= 0.65d;

  // Gravity
  p.vy = Math.min(MAX_FALL, p.vy + GRAV);

  // Move X & resolve solid collisions
  p.x += p.vx;
  double hNow = (p.crouch || p.rollTimer > 0) ? PH_CROUCH : PH_STAND;

  if (S.gimmick != null && eq(S.gimmick.type, "border")) {
    double dx = S.gimmick.dividerX;
    if (p.team == 0 && p.x + PW / 2.0d > dx - 3.0d) { p.x = dx - 3.0d - PW / 2.0d; p.vx = 0.0d; }
    if (p.team == 1 && p.x - PW / 2.0d < dx + 3.0d) { p.x = dx + 3.0d + PW / 2.0d; p.vx = 0.0d; }
  }

  for (SolidDef s : S.arena.solids) {
    if (aabb(p.x - PW / 2.0d, p.y - hNow, PW, hNow, s.x, s.y, s.w, s.h)) {
      if (p.vx > 0.0d) p.x = s.x - PW / 2.0d;
      else if (p.vx < 0.0d) p.x = s.x + s.w + PW / 2.0d;
      p.vx = 0.0d;
    }
  }
  for (Prop pr : S.props) {
    if (!pr.alive || !pr.solid) continue;
    if (aabb(p.x - PW / 2.0d, p.y - hNow, PW, hNow, pr.x, pr.y, pr.w, pr.h)) {
      if (p.vx > 0.0d) p.x = pr.x - PW / 2.0d;
      else if (p.vx < 0.0d) p.x = pr.x + pr.w + PW / 2.0d;
      p.vx = 0.0d;
    }
  }

  if (!S.arena.lethalBottom) {
    if (p.x < 10.0d) { p.x = 10.0d; p.vx = 0.0d; }
    if (p.x > W - 10.0d) { p.x = W - 10.0d; p.vx = 0.0d; }
  }

  // Move Y & resolve solid + one-way plank collisions
  double prevY = p.y;
  p.y += p.vy;
  p.onGround = false;
  p.onPlank = false;

  for (SolidDef s : S.arena.solids) {
    if (aabb(p.x - PW / 2.0d, p.y - hNow, PW, hNow, s.x, s.y, s.w, s.h)) {
      if (p.vy >= 0.0d) {
        p.y = s.y; p.vy = 0.0d; p.onGround = true;
      } else {
        p.y = s.y + s.h + hNow; p.vy = 0.0d;
      }
    }
  }
  for (Prop pr : S.props) {
    if (!pr.alive || !pr.solid) continue;
    if (aabb(p.x - PW / 2.0d, p.y - hNow, PW, hNow, pr.x, pr.y, pr.w, pr.h)) {
      if (p.vy >= 0.0d && prevY <= pr.y + 4.0d) {
        p.y = pr.y; p.vy = 0.0d; p.onGround = true;
      } else if (p.vy < 0.0d) {
        p.y = pr.y + pr.h + hNow; p.vy = 0.0d;
      }
    }
  }
  if (p.vy >= 0.0d && p.dropTimer <= 0) {
    for (PlankDef pl : S.arena.planks) {
      if (p.x + PW / 2.0d > pl.x && p.x - PW / 2.0d < pl.x + pl.w && prevY <= pl.y + 2.0d && p.y >= pl.y) {
        p.y = pl.y; p.vy = 0.0d; p.onGround = true; p.onPlank = true;
      }
    }
    if (S.gimmick != null && eq(S.gimmick.type, "canyon")) {
      for (BridgeSeg seg : S.gimmick.bridge) {
        if (!seg.alive) continue;
        if (p.x + PW / 2.0d > seg.x && p.x - PW / 2.0d < seg.x + seg.w && prevY <= seg.y + 3.0d && p.y >= seg.y) {
          p.y = seg.y; p.vy = 0.0d; p.onGround = true; p.onPlank = true;
        }
      }
    }
  }

  // Lethal bottom
  if (p.y > H + 24.0d) {
    damagePlayer(S, p, 99, -1, 0.0d, 0.0d);
    return;
  }

  // Cactus prick
  for (Prop pr : S.props) {
    if (!pr.alive || !pr.cactus) continue;
    if (p.cactusCd <= 0 && aabb(p.x - PW / 2.0d, p.y - hNow, PW, hNow, pr.x + 2.0d, pr.y + 2.0d, pr.w - 4.0d, pr.h - 2.0d)) {
      p.cactusCd = 36;
      double push = p.x < pr.x + pr.w / 2.0d ? -3.4d : 3.4d;
      damagePlayer(S, p, 1, -1, push, -3.4d);
    }
  }

  // Shooting
  if (wantShoot && p.fireCd <= 0 && p.rollTimer <= 0 && p.reloadTimer <= 0) {
    fireWeapon(S, p);
  }

  // Weapon crate pickup
  Box pb = playerBox(p);
  for (Crate cr : S.crates) {
    if (!cr.alive) continue;
    if (aabb(pb.x, pb.y, pb.w, pb.h, cr.x - 7.0d, cr.y - 10.0d, 14.0d, 10.0d)) {
      if (eq(p.weapon, "revolver") || wantCrouch) {
        WeaponDef w = weaponById(cr.weapon);
        p.weapon = w.id;
        p.ammo = w.ammo;
        p.reloadTimer = 0;
        cr.alive = false;
        emit(S, "pickup", p.x, p.y - 12.0d, p.id);
      }
    }
  }

  // Bounty bag pickup
  for (Bounty b : S.bounties) {
    if (b.life <= 0) continue;
    if (aabb(pb.x, pb.y, pb.w, pb.h, b.x - 7.0d, b.y - 10.0d, 14.0d, 10.0d)) {
      p.gold += b.value;
      b.life = 0;
      emit(S, "bounty_pick", b.x, b.y, b.value);
    }
  }

  // Animation state
  if (!p.alive) p.anim = "ko";
  else if (p.rollTimer > 0) p.anim = "roll";
  else if (p.hurtTimer > 0) p.anim = "hurt";
  else if (p.shootTimer > 0) p.anim = "shoot";
  else if (!p.onGround) p.anim = "jump";
  else if (p.crouch) p.anim = "crouch";
  else if (Math.abs(p.vx) > 0.35d) p.anim = "run";
  else p.anim = "idle";
}

void updateBullets(SimState S) {
  for (int i = S.bullets.size() - 1; i >= 0; i--) {
    Bullet b = S.bullets.get(i);
    b.life--;
    if (b.life <= 0 || b.x < -12.0d || b.x > W + 12.0d || b.y < -12.0d || b.y > H + 12.0d) {
      S.bullets.remove(i);
      continue;
    }

    double ox = b.x, oy = b.y;
    b.x += b.vx;
    b.y += b.vy;

    // Saloon chandelier rope
    if (S.gimmick != null && eq(S.gimmick.type, "chandelier") && eq(S.gimmick.state, "hanging")) {
      if (b.x >= S.gimmick.x - 6.0d && b.x <= S.gimmick.x + 6.0d && b.y >= S.gimmick.ropeTop && b.y <= S.gimmick.y) {
        S.gimmick.state = "falling";
        S.gimmick.vy = 0.5d;
        emit(S, "ricochet", S.gimmick.x, b.y);
        S.bullets.remove(i);
        continue;
      }
    }

    // Main Street brass bell ricochet
    if (S.gimmick != null && eq(S.gimmick.type, "bell")) {
      double dx = b.x - S.gimmick.x, dy = b.y - S.gimmick.y;
      if (dx * dx + dy * dy <= S.gimmick.r * S.gimmick.r) {
        b.vx = -b.vx * 0.55d + (dx > 0.0d ? 1.5d : -1.5d);
        b.vy = Math.abs(b.vy) + 4.0d;
        b.bounced = true;
        b.y = S.gimmick.y + S.gimmick.r + 2.0d;
        S.gimmick.swing = 22;
        emit(S, "bell_clang", S.gimmick.x, S.gimmick.y);
      }
    }

    // Canyon angled rock bumpers & rope bridge
    if (S.gimmick != null && eq(S.gimmick.type, "canyon")) {
      for (BumperDef bm : S.gimmick.bumpers) {
        if (b.x >= bm.x && b.x <= bm.x + bm.w && b.y >= bm.y && b.y <= bm.y + bm.h) {
          if (b.bouncesLeft > 0) {
            double dot = b.vx * bm.nx + b.vy * bm.ny;
            b.vx -= 2.0d * dot * bm.nx;
            b.vy -= 2.0d * dot * bm.ny;
            b.x = ox + b.vx * 0.5d;
            b.y = oy + b.vy * 0.5d;
            b.bouncesLeft--;
            b.bounced = true;
            emit(S, "ricochet", b.x, b.y);
          } else {
            b.life = 0;
          }
        }
      }
      for (BridgeSeg seg : S.gimmick.bridge) {
        if (!seg.alive) continue;
        if (b.x >= seg.x && b.x <= seg.x + seg.w && b.y >= seg.y - 2.0d && b.y <= seg.y + seg.h) {
          seg.hp -= b.woodDmg;
          if (seg.hp <= 0) {
            seg.alive = false;
            emit(S, "crate_break", seg.x + seg.w / 2.0d, seg.y);
          }
          if (!b.pierceWood) b.life = 0;
        }
      }
    }

    // Gold Mine iron minecart ricochet
    if (S.gimmick != null && eq(S.gimmick.type, "minecart")) {
      GimmickState mc = S.gimmick;
      if (b.x >= mc.x - mc.w / 2.0d && b.x <= mc.x + mc.w / 2.0d && b.y >= mc.y - mc.h && b.y <= mc.y) {
        if (b.bouncesLeft > 0) {
          b.vx = -b.vx;
          b.vy = -1.6d;
          b.bouncesLeft--;
          b.bounced = true;
          emit(S, "ricochet", b.x, b.y);
        } else {
          b.life = 0;
        }
      }
    }

    // Solid walls/floors
    boolean hitSolid = false;
    for (SolidDef s : S.arena.solids) {
      if (b.x >= s.x && b.x <= s.x + s.w && b.y >= s.y && b.y <= s.y + s.h) {
        if (b.bouncesLeft > 0 && (eq(s.mat, "stone") || eq(s.mat, "metal"))) {
          boolean fromLeftOrRight = oy >= s.y && oy <= s.y + s.h;
          if (fromLeftOrRight) b.vx = -b.vx;
          else b.vy = -b.vy;
          b.x = ox; b.y = oy;
          b.bouncesLeft--;
          b.bounced = true;
          emit(S, "ricochet", b.x, b.y);
        } else {
          hitSolid = true;
        }
        break;
      }
    }
    if (hitSolid || b.life <= 0) {
      S.bullets.remove(i);
      continue;
    }

    // Destructible props
    boolean hitProp = false;
    for (Prop pr : S.props) {
      if (!pr.alive || pr.cactus) continue;
      if (b.x >= pr.x && b.x <= pr.x + pr.w && b.y >= pr.y && b.y <= pr.y + pr.h) {
        damageProp(S, pr, b.woodDmg, b.owner);
        if (!(b.pierceWood && pr.wood)) {
          hitProp = true;
          break;
        }
      }
    }
    if (hitProp) {
      S.bullets.remove(i);
      continue;
    }

    // Players
    boolean hitPlayer = false;
    for (Player p : S.players) {
      if (!p.alive) continue;
      if (!b.bounced && p.id == b.owner) continue;
      if (eq(S.mode, "duel") && !b.bounced && b.owner >= 0 && b.owner < S.players.size() && p.team == S.players.get(b.owner).team) continue;
      Box pb = playerBox(p);
      if (b.x >= pb.x && b.x <= pb.x + pb.w && b.y >= pb.y && b.y <= pb.y + pb.h) {
        if (p.invuln > 0) continue;
        damagePlayer(S, p, b.dmg, b.owner, jsSign(b.vx) * b.kb, -1.2d);
        hitPlayer = true;
        break;
      }
    }
    if (hitPlayer) {
      S.bullets.remove(i);
      continue;
    }
  }
}

void updateDynamites(SimState S) {
  for (int i = S.dynamites.size() - 1; i >= 0; i--) {
    Dynamite d = S.dynamites.get(i);
    d.fuse--;
    d.vy = Math.min(MAX_FALL, d.vy + 0.24d);
    d.x += d.vx;
    d.y += d.vy;
    d.angle += d.vx * 0.08d;

    if (d.fuse == 36) emit(S, "fuse", d.x, d.y);

    for (SolidDef s : S.arena.solids) {
      if (d.x >= s.x && d.x <= s.x + s.w && d.y >= s.y && d.y <= s.y + s.h) {
        if (d.bounces > 0) {
          d.y = s.y - 2.0d;
          d.vy = -Math.abs(d.vy) * 0.5d;
          d.vx *= 0.6d;
          d.bounces--;
        } else {
          d.vx = 0.0d; d.vy = 0.0d; d.y = s.y - 2.0d;
        }
      }
    }

    if (d.fuse <= 0 || d.y > H + 30.0d) {
      if (d.y <= H + 30.0d) explode(S, d.x, d.y, d.blastR, 3, d.owner, d.kbM);
      S.dynamites.remove(i);
    }
  }
}

void updateGimmicks(SimState S) {
  GimmickState gm = S.gimmick;
  if (gm == null) return;

  if (eq(gm.type, "chandelier") && eq(gm.state, "falling")) {
    gm.vy = Math.min(MAX_FALL, gm.vy + 0.36d);
    gm.y += gm.vy;
    for (Player p : S.players) {
      if (!p.alive) continue;
      Box pb = playerBox(p);
      if (aabb(gm.x - 12.0d, gm.y - 6.0d, 24.0d, 12.0d, pb.x, pb.y, pb.w, pb.h)) {
        damagePlayer(S, p, 3, -1, 0.0d, 2.0d);
      }
    }
    if (gm.y >= 238.0d) {
      gm.state = "broken";
      emit(S, "chandelier", gm.x, gm.y);
      explode(S, gm.x, gm.y, 38.0d, 3, -1, 1.0d);
    }
  } else if (eq(gm.type, "bell")) {
    if (gm.swing > 0) gm.swing--;
  } else if (eq(gm.type, "steam")) {
    gm.timer = (gm.timer + 1) % 150;
    gm.warn = gm.timer >= 95 && gm.timer < 114;
    boolean wasActive = gm.active;
    gm.active = gm.timer >= 114;
    if (gm.active && !wasActive) emit(S, "steam", 240.0d, 200.0d);
    if (gm.active) {
      for (VentDef v : gm.vents) {
        for (Player p : S.players) {
          if (!p.alive) continue;
          if (Math.abs(p.x - v.x) < 16.0d && p.y <= v.y + 16.0d && p.y >= v.y - 120.0d) {
            p.vy = -9.0d;
            p.onGround = false;
          }
        }
      }
    }
  } else if (eq(gm.type, "minecart")) {
    gm.x += gm.dir * gm.speed;
    if (gm.x >= gm.maxX) { gm.x = gm.maxX; gm.dir = -1; }
    if (gm.x <= gm.minX) { gm.x = gm.minX; gm.dir = 1; }
    for (Player p : S.players) {
      if (!p.alive || p.cartCd > 0) continue;
      Box pb = playerBox(p);
      if (aabb(gm.x - gm.w / 2.0d, gm.y - gm.h, gm.w, gm.h, pb.x, pb.y, pb.w, pb.h)) {
        p.cartCd = 36;
        damagePlayer(S, p, 1, -1, gm.dir * 4.5d, -3.6d);
      }
    }
  } else if (eq(gm.type, "border")) {
    if (S.roundTick % 260 == 90 && S.tumbleweeds.size() < 2) {
      boolean left = randInt(S, 2) == 0;
      Tumbleweed tw = new Tumbleweed();
      tw.x = left ? -10.0d : W + 10.0d;
      tw.y = 238.0d;
      tw.vx = left ? 1.1d : -1.1d;
      tw.angle = 0.0d;
      S.tumbleweeds.add(tw);
    }
    for (int i = S.tumbleweeds.size() - 1; i >= 0; i--) {
      Tumbleweed tw = S.tumbleweeds.get(i);
      tw.x += tw.vx;
      tw.angle += tw.vx * 0.12d;
      tw.y = 238.0d - Math.abs(Math.sin(tw.x * 0.06d)) * 5.0d;
      if (tw.x < -20.0d || tw.x > W + 20.0d) S.tumbleweeds.remove(i);
    }
  }
}

void updateCratesAndProps(SimState S) {
  int aliveCrates = 0;
  for (Crate c : S.crates) if (c.alive) aliveCrates++;
  if (S.roundTick >= S.nextCrateTick && aliveCrates < 2) {
    int[] zones = S.arena.crateZones;
    int cx = zones[randInt(S, zones.length)];
    Crate cr = new Crate();
    cr.id = S.nextId++;
    cr.x = cx;
    cr.y = -14.0d;
    cr.vy = 0.9d;
    cr.weapon = weaponPoolPick(S);
    cr.chute = true;
    cr.alive = true;
    cr.life = 900;
    S.crates.add(cr);
    emit(S, "crate_drop", cx, 10.0d);
    S.nextCrateTick = S.roundTick + 540 + randInt(S, 180);
  }

  if (S.highNoon && S.roundTick >= S.nextTntDrop) {
    double side = randInt(S, 2) == 0 ? 52.0d : (W - 52.0d);
    S.props.add(makeProp("tnt", side, 40.0d, S.nextId++));
    S.nextTntDrop = S.roundTick + 240;
  }

  for (int i = S.crates.size() - 1; i >= 0; i--) {
    Crate cr = S.crates.get(i);
    if (!cr.alive || --cr.life <= 0) { S.crates.remove(i); continue; }
    if (cr.chute) {
      cr.y += 0.9d;
    } else {
      cr.vy = Math.min(MAX_FALL, cr.vy + GRAV);
      cr.y += cr.vy;
    }
    for (SolidDef s : S.arena.solids) {
      if (cr.x >= s.x && cr.x <= s.x + s.w && cr.y >= s.y && cr.y <= s.y + 14.0d) {
        cr.y = s.y; cr.vy = 0.0d; cr.chute = false;
      }
    }
    for (PlankDef pl : S.arena.planks) {
      if (cr.x >= pl.x && cr.x <= pl.x + pl.w && cr.y >= pl.y && cr.y <= pl.y + 8.0d) {
        cr.y = pl.y; cr.vy = 0.0d; cr.chute = false;
      }
    }
    if (cr.y > H + 20.0d) S.crates.remove(i);
  }

  for (int i = S.bounties.size() - 1; i >= 0; i--) {
    Bounty b = S.bounties.get(i);
    if (--b.life <= 0) { S.bounties.remove(i); continue; }
    b.vy = Math.min(MAX_FALL, b.vy + 0.25d);
    b.x += b.vx;
    b.y += b.vy;
    b.vx *= 0.92d;
    for (SolidDef s : S.arena.solids) {
      if (b.x >= s.x && b.x <= s.x + s.w && b.y >= s.y && b.y <= s.y + 14.0d) {
        b.y = s.y; b.vy = 0.0d;
      }
    }
    if (b.y > H + 20.0d) S.bounties.remove(i);
  }

  for (int i = S.hats.size() - 1; i >= 0; i--) {
    FlyingHat h = S.hats.get(i);
    if (--h.life <= 0) { S.hats.remove(i); continue; }
    h.vy = Math.min(MAX_FALL, h.vy + 0.22d);
    h.x += h.vx;
    h.y += h.vy;
    h.angle += h.vAngle;
    for (SolidDef s : S.arena.solids) {
      if (h.x >= s.x && h.x <= s.x + s.w && h.y >= s.y - 3.0d && h.y <= s.y + 10.0d && h.vy > 0.0d) {
        h.y = s.y - 3.0d;
        h.vy = -h.vy * 0.45d;
        h.vx *= 0.72d;
        h.vAngle *= 0.6d;
        if (Math.abs(h.vy) < 0.4d) { h.vy = 0.0d; h.vAngle = 0.0d; }
      }
    }
    if (h.y > H + 30.0d) S.hats.remove(i);
  }

  for (Prop pr : S.props) {
    if (!pr.alive) continue;
    if (pr.flash > 0) pr.flash--;
  }
}

// Smart deterministic bot AI (matches src/sim.js SIM.botInput)
SimInput botInput(SimState S, Player p) {
  SimInput out = new SimInput();
  if (!p.alive || S.countdown > 0) return out;

  // Avoid lethal gaps on Train / Canyon
  if (S.arena.lethalBottom) {
    double aheadX = p.x + p.dir * 16.0d;
    boolean groundAhead = false;
    for (SolidDef s : S.arena.solids) {
      if (aheadX >= s.x + 2.0d && aheadX <= s.x + s.w - 2.0d && s.y >= p.y - 6.0d) {
        groundAhead = true;
        break;
      }
    }
    if (!groundAhead && S.gimmick != null && eq(S.gimmick.type, "canyon")) {
      for (BridgeSeg seg : S.gimmick.bridge) {
        if (seg.alive && aheadX >= seg.x && aheadX <= seg.x + seg.w) {
          groundAhead = true;
          break;
        }
      }
    }
    if (!groundAhead && p.onGround) {
      out.jump = true;
    }
  }

  // Dodge incoming bullets
  for (Bullet b : S.bullets) {
    if (b.owner == p.id && !b.bounced) continue;
    double dx = p.x - b.x, dy = (p.y - 10.0d) - b.y;
    if (Math.abs(dy) < 16.0d && Math.abs(dx) < 62.0d && jsSign(b.vx) == jsSign(dx)) {
      if (p.rollCd <= 0) { out.roll = true; return out; }
      if (p.onGround) { out.crouch = true; return out; }
    }
  }

  // Find nearest enemy
  Player target = null;
  double bestD = 9999.0d;
  for (Player o : S.players) {
    if (!o.alive || o.id == p.id) continue;
    if (eq(S.mode, "duel") && o.team == p.team) continue;
    double d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d < bestD) { bestD = d; target = o; }
  }

  double goalX = target != null ? target.x : 240.0d;
  double goalY = target != null ? target.y : 200.0d;
  if (eq(S.mode, "bounty") && !S.bounties.isEmpty()) {
    Bounty bestB = null;
    double bd = 140.0d;
    for (Bounty b : S.bounties) {
      double d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < bd) { bd = d; bestB = b; }
    }
    if (bestB != null) { goalX = bestB.x; goalY = bestB.y; }
  } else if (eq(p.weapon, "revolver") && !S.crates.isEmpty()) {
    for (Crate cr : S.crates) {
      if (!cr.chute && Math.hypot(cr.x - p.x, cr.y - p.y) < 110.0d) {
        goalX = cr.x; goalY = cr.y; break;
      }
    }
  }

  if (S.gimmick != null && eq(S.gimmick.type, "border")) {
    goalX = p.team == 0 ? Math.min(200.0d, Math.max(40.0d, goalX)) : Math.max(280.0d, Math.min(440.0d, goalX));
  }

  double dx = goalX - p.x;
  double dy = goalY - p.y;
  if (Math.abs(dx) > 28.0d) out.mx = jsSignI(dx);
  else if (target != null && Math.abs(target.x - p.x) < 40.0d && !eq(S.mode, "duel")) out.mx = -jsSignI(target.x - p.x);

  if (dy < -24.0d && p.onGround && (S.tick + p.id * 17) % 28 == 0) out.jump = true;
  if (dy > 30.0d && p.onPlank && (S.tick + p.id * 13) % 40 == 0) { out.crouch = true; out.jump = true; }

  if (target != null) {
    double tdx = target.x - p.x, tdy = target.y - p.y;
    if (Math.abs(tdy) < 22.0d || (eq(p.weapon, "dynamite") && Math.abs(tdx) < 160.0d)) {
      int sgn = jsSignI(tdx);
      if (sgn != 0 && sgn != p.dir) {
        out.mx = sgn;
      } else if (p.fireCd <= 0) {
        out.shoot = true;
      }
    }
  }
  return out;
}

void checkRoundAndMatch(SimState S) {
  if (S.matchOver) return;

  if (eq(S.mode, "bounty")) {
    if (S.countdown <= 0 && S.timeLeft > 0) {
      S.timeLeft--;
      if (S.timeLeft == 0) {
        int best = -1, winId = 0;
        for (Player p : S.players) {
          if (p.gold > best) { best = p.gold; winId = p.id; }
        }
        S.matchOver = true;
        S.matchWinner = winId;
        emit(S, "match_win", W / 2.0d, H / 2.0d, winId);
      }
    }
    return;
  }

  // High Noon Sudden Death in Showdown
  if (eq(S.mode, "showdown") && !S.highNoon && S.roundTick >= HIGH_NOON_TICK && S.roundOver == 0) {
    S.highNoon = true;
    emit(S, "high_noon", W / 2.0d, 40.0d);
    for (Player p : S.players) {
      if (p.alive) {
        p.hp = 1;
        popHat(S, p, -p.dir);
      }
    }
  }

  if (S.roundOver > 0) {
    S.roundOver--;
    if (S.roundOver == 0) {
      if (S.roundWinner >= 0) {
        if (eq(S.mode, "duel")) {
          Player winnerP = null;
          for (Player p : S.players) {
            if (p.team == S.roundWinner) {
              p.stars++;
              if (winnerP == null) winnerP = p;
            }
          }
          if (winnerP != null && winnerP.stars >= S.winStars) {
            S.matchOver = true;
            S.matchWinner = S.roundWinner;
            emit(S, "match_win", W / 2.0d, H / 2.0d, S.roundWinner);
            return;
          }
        } else if (S.roundWinner < S.players.size()) {
          Player wp = S.players.get(S.roundWinner);
          wp.stars++;
          if (wp.stars >= S.winStars) {
            S.matchOver = true;
            S.matchWinner = wp.id;
            emit(S, "match_win", W / 2.0d, H / 2.0d, wp.id);
            return;
          }
        }
      }
      S.round++;
      int nextArena = eq(S.mode, "duel") ? 5 : ((S.arenaIdx + 1) % ARENAS.size());
      loadRound(S, nextArena);
    }
    return;
  }

  ArrayList<Player> alive = new ArrayList<Player>();
  for (Player p : S.players) if (p.alive) alive.add(p);

  if (eq(S.mode, "duel")) {
    HashSet<Integer> teams = new HashSet<Integer>();
    for (Player p : alive) teams.add(p.team);
    if (teams.size() <= 1) {
      S.roundOver = 75;
      S.roundWinner = alive.isEmpty() ? -1 : alive.get(0).team;
      emit(S, "round_win", W / 2.0d, H / 2.0d, S.roundWinner);
    }
  } else {
    if (alive.size() <= 1) {
      S.roundOver = 75;
      S.roundWinner = alive.isEmpty() ? -1 : alive.get(0).id;
      emit(S, "round_win", W / 2.0d, H / 2.0d, S.roundWinner);
    }
  }
}

void simStep(SimState S, SimInput[] inputs) {
  if (S == null || S.matchOver) return;
  S.tick++;

  if (S.hitStop > 0) {
    S.hitStop--;
    return;
  }

  if (S.countdown > 0) {
    if (S.countdown == 60 || S.countdown == 30) emit(S, "draw_beep", W / 2.0d, H / 2.0d);
    S.countdown--;
    if (S.countdown == 0) emit(S, "draw_go", W / 2.0d, H / 2.0d);
  } else {
    S.roundTick++;
  }

  for (int i = 0; i < S.players.size(); i++) {
    Player p = S.players.get(i);
    SimInput inp;
    if (p.bot) inp = botInput(S, p);
    else inp = (inputs != null && i < inputs.length && inputs[i] != null) ? inputs[i] : new SimInput();
    updatePlayer(S, p, inp);
  }

  updateBullets(S);
  updateDynamites(S);
  updateGimmicks(S);
  updateCratesAndProps(S);
  checkRoundAndMatch(S);
}
