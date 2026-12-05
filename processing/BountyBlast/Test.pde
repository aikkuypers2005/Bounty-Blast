// Automated verification harness for Bounty Blast (headless & real-window modes):
//   test              headless bit-exact determinism (4 JS fingerprints), SFX checksum, audio & rule tests
//   shots <dir>       headless PNG screenshots of menus & all 6 arenas
//   sheets <dir>      headless PNG sprite & font5 descender review sheets
//   autoplay <dir>    real-window check: title -> controls -> lobby -> ~120+ frames play -> pause + log.txt

import java.lang.reflect.Constructor;

int testFailed = 0;

void check(String name, boolean ok, String extra) {
  println((ok ? "PASS  " : "FAIL  ") + name + (extra != null && !extra.isEmpty() ? "  (" + extra + ")" : ""));
  if (!ok) testFailed++;
}

void check(String name, boolean ok) { check(name, ok, ""); }

boolean isHeadlessMode(String a) {
  return eq(a, "test") || eq(a, "shots") || eq(a, "sheets");
}

void runHeadless(String[] a) {
  int code = 0;
  try {
    initText();
    loadData();
    if (eq(a[0], "test")) {
      runAllTests();
      code = testFailed > 0 ? 1 : 0;
    } else if (a.length < 2) {
      println("FAIL  " + a[0] + " needs a folder argument");
      code = 1;
    } else if (eq(a[0], "shots")) {
      runShots(new File(a[1]));
    } else {
      runSheets(new File(a[1]));
    }
  } catch (Throwable e) {
    e.printStackTrace();
    println("FAIL  uncaught error: " + e);
    code = 1;
  }
  System.out.flush();
  System.err.flush();
  System.exit(code);
}

// ---------------------------------------------------------------- JS parity fingerprints
final String[] FP_EXPECTED = {
  "FP showdown_2p tick=4000 round=17 arena=4 rng=2037647848 evN=482 win=-1 hash=6859c808",
  "FP showdown_4p_traits tick=4500 round=14 arena=3 rng=3547275650 evN=941 win=-1 hash=18bc6e13",
  "FP bounty_4p tick=5000 round=1 arena=4 rng=1914763906 evN=1125 win=-1 hash=f9b27d94",
  "FP duel_2p tick=4000 round=19 arena=5 rng=292738542 evN=542 win=-1 hash=8d02606c"
};

final String SFX_SUM_EXPECTED = "SFXSUM count=31 samples=143911 hash=3667fb0d";

long fnvMix(long h, long v) {
  h ^= (v & 0xffffffffL);
  return (h * 16777619L) & 0xffffffffL;
}

String simDigest(SimState S) {
  long h = 2166136261L;
  h = fnvMix(h, S.tick);
  h = fnvMix(h, S.round);
  h = fnvMix(h, S.arenaIdx);
  h = fnvMix(h, S.rng);
  h = fnvMix(h, S.evN);
  h = fnvMix(h, S.matchOver ? 1 : 0);
  h = fnvMix(h, S.matchWinner + 10);
  for (Player p : S.players) {
    h = fnvMix(h, Math.round(p.x * 10.0d) + 10000L);
    h = fnvMix(h, Math.round(p.y * 10.0d) + 10000L);
    h = fnvMix(h, p.hp + 10);
    h = fnvMix(h, p.stars);
    h = fnvMix(h, p.gold);
    h = fnvMix(h, p.kills);
    h = fnvMix(h, p.deaths);
    h = fnvMix(h, p.hasHat ? 1 : 0);
  }
  return String.format("%08x", h);
}

String runFpCase(String name, int steps, CreateOpts opts) {
  SimState st = simCreate(opts);
  for (int i = 0; i < steps; i++) {
    if (st.matchOver) break;
    simStep(st, null);
  }
  return "FP " + name
    + " tick=" + st.tick
    + " round=" + st.round
    + " arena=" + st.arenaIdx
    + " rng=" + st.rng
    + " evN=" + st.evN
    + " win=" + st.matchWinner
    + " hash=" + simDigest(st);
}

void runFingerprints() {
  // Case 1: showdown_2p
  CreateOpts o1 = new CreateOpts();
  o1.mode = "showdown"; o1.winStars = 5; o1.wildTraits = false; o1.arenaIdx = 0; o1.seed = 1001L;
  o1.players.add(new PlayerDef("kid", true, "P1"));
  o1.players.add(new PlayerDef("redvest", true, "P2"));
  String fp1 = runFpCase("showdown_2p", 4000, o1);
  println(fp1);
  check("fingerprint showdown_2p matches JS bit-for-bit", fp1.equals(FP_EXPECTED[0]), fp1.equals(FP_EXPECTED[0]) ? "" : "expected: " + FP_EXPECTED[0]);

  // Case 2: showdown_4p_traits
  CreateOpts o2 = new CreateOpts();
  o2.mode = "showdown"; o2.winStars = 5; o2.wildTraits = true; o2.arenaIdx = 2; o2.seed = 2002L;
  o2.players.add(new PlayerDef("kid", true, "P1"));
  o2.players.add(new PlayerDef("sheriff", true, "P2"));
  o2.players.add(new PlayerDef("bandito", true, "P3"));
  o2.players.add(new PlayerDef("calamity", true, "P4"));
  String fp2 = runFpCase("showdown_4p_traits", 4500, o2);
  println(fp2);
  check("fingerprint showdown_4p_traits matches JS bit-for-bit", fp2.equals(FP_EXPECTED[1]), fp2.equals(FP_EXPECTED[1]) ? "" : "expected: " + FP_EXPECTED[1]);

  // Case 3: bounty_4p
  CreateOpts o3 = new CreateOpts();
  o3.mode = "bounty"; o3.winStars = 5; o3.wildTraits = false; o3.arenaIdx = 4; o3.seed = 3003L;
  o3.players.add(new PlayerDef("prospector", true, "P1"));
  o3.players.add(new PlayerDef("redvest", true, "P2"));
  o3.players.add(new PlayerDef("sheriff", true, "P3"));
  o3.players.add(new PlayerDef("bandito", true, "P4"));
  String fp3 = runFpCase("bounty_4p", 5000, o3);
  println(fp3);
  check("fingerprint bounty_4p matches JS bit-for-bit", fp3.equals(FP_EXPECTED[2]), fp3.equals(FP_EXPECTED[2]) ? "" : "expected: " + FP_EXPECTED[2]);

  // Case 4: duel_2p
  CreateOpts o4 = new CreateOpts();
  o4.mode = "duel"; o4.winStars = 5; o4.wildTraits = false; o4.arenaIdx = 5; o4.seed = 4004L;
  o4.players.add(new PlayerDef("kid", true, "P1"));
  o4.players.add(new PlayerDef("sheriff", true, "P2"));
  String fp4 = runFpCase("duel_2p", 4000, o4);
  println(fp4);
  check("fingerprint duel_2p matches JS bit-for-bit", fp4.equals(FP_EXPECTED[3]), fp4.equals(FP_EXPECTED[3]) ? "" : "expected: " + FP_EXPECTED[3]);
}

void runSfxChecks() {
  loadSfx();
  check("sfx.json loaded with 31 sounds", sfxLoaded && SFX_SOUNDS.size() == 31, sfxLoaded ? SFX_SOUNDS.size() + " sounds at " + sfxRate + " Hz" : auError);

  ArrayList<String> names = new ArrayList<String>(SFX_SOUNDS.keySet());
  java.util.Collections.sort(names);
  int totalSamples = 0;
  long h = 2166136261L;
  for (String name : names) {
    float[] arr = renderSfx(SFX_SOUNDS.get(name), sfxRate);
    totalSamples += arr.length;
    for (int i = 0; i < arr.length; i++) {
      int q = (int) Math.max(-32767L, Math.min(32767L, Math.round((double) arr[i] * 32767.0d)));
      int s16 = q & 0xffff;
      h ^= s16;
      h = (h * 16777619L) & 0xffffffffL;
    }
  }
  String sumLine = "SFXSUM count=" + names.size() + " samples=" + totalSamples + " hash=" + String.format("%08x", h);
  println(sumLine);
  check("procedural SFX checksum matches JS bit-for-bit", sumLine.equals(SFX_SUM_EXPECTED), sumLine.equals(SFX_SUM_EXPECTED) ? "" : "expected: " + SFX_SUM_EXPECTED);

  // Verify corncob.wav header without opening audio device
  boolean wavOk = false;
  String wavInfo = "";
  try {
    File wf = new File(dataPath(MUSIC_FILE));
    AudioInputStream ais = AudioSystem.getAudioInputStream(wf);
    AudioFormat fmt = ais.getFormat();
    long frames = ais.getFrameLength();
    double secs = frames / (double) fmt.getFrameRate();
    ais.close();
    wavOk = frames > 100000 && secs > 10.0d;
    wavInfo = frames + " frames, " + (int) fmt.getSampleRate() + " Hz, " + fmt.getChannels() + "ch, " + String.format(java.util.Locale.US, "%.2f", secs) + " s";
  } catch (Throwable e) {
    wavInfo = e.toString();
  }
  check("music file corncob.wav is valid PCM WAV", wavOk, wavInfo);
  check("headless test opened no audio output device", audioOut == null);

  // Verify debounce & mute
  auSetOn(true);
  appTick = 100;
  int n0 = auStarted;
  auPlay("jump"); auPlay("jump");
  int sameTick = auStarted - n0;
  appTick += 3;
  auPlay("jump");
  int after50ms = auStarted - n0;
  auSetOn(false);
  appTick += 10;
  auPlay("ui_ok");
  int whileOff = auStarted - n0;
  auSetOn(true);
  check("sound debounce (40 ms) and mute work cleanly", sameTick == 1 && after50ms == 2 && whileOff == 2,
    "sameTick=" + sameTick + " after50ms=" + after50ms + " whileOff=" + whileOff);
}

void stepN(SimState st, int n, SimInput p0, SimInput p1) {
  SimInput[] arr = new SimInput[] { p0 != null ? p0 : new SimInput(), p1 != null ? p1 : new SimInput() };
  for (int i = 0; i < n; i++) simStep(st, arr);
}

void runSmokeRules() {
  check("data counts: 6 arenas, 6 weapons, 6 cowboys", ARENAS.size() == 6 && WEAPONS.size() == 6 && COWBOYS.size() == 6,
    ARENAS.size() + " arenas, " + WEAPONS.size() + " weapons, " + COWBOYS.size() + " cowboys");

  // Movement, jump, dive-roll ammo chambering, 3 HP & hat knockoff at 1 HP
  {
    CreateOpts o = new CreateOpts();
    o.mode = "showdown"; o.arenaIdx = 0; o.seed = 101L;
    o.players.add(new PlayerDef("kid", false, "P1"));
    o.players.add(new PlayerDef("redvest", false, "P2"));
    SimState st = simCreate(o);
    stepN(st, 65, null, null);
    Player p1 = st.players.get(0), p2 = st.players.get(1);
    double x0 = p1.x;
    stepN(st, 15, new SimInput(1, false, false, false, false), null);
    boolean ran = p1.x > x0 + 10.0d;
    double y0 = p1.y;
    stepN(st, 5, new SimInput(0, true, false, false, false), null);
    stepN(st, 3, null, null);
    boolean jumped = p1.y < y0 - 10.0d;
    stepN(st, 45, null, null);

    p1.ammo = 2;
    stepN(st, 1, new SimInput(0, false, false, false, true), null);
    stepN(st, 1, null, null);
    boolean rolled = p1.rollTimer > 0 && p1.invuln > 0 && p1.ammo == 4;
    stepN(st, 25, null, null);

    p2.x = p1.x + 60.0d; p2.y = p1.y; p2.invuln = 0; p1.dir = 1;
    stepN(st, 1, new SimInput(0, false, false, true, false), null);
    stepN(st, 19, null, null);
    boolean hit1 = p2.hp == 2 && p2.hasHat;
    stepN(st, 1, new SimInput(0, false, false, true, false), null);
    stepN(st, 19, null, null);
    boolean hit2 = p2.hp == 1 && !p2.hasHat && !st.hats.isEmpty();
    stepN(st, 1, new SimInput(0, false, false, true, false), null);
    stepN(st, 24, null, null);
    boolean hit3 = !p2.alive;
    check("mechanics: run, jump, dive-roll ammo chambering, 3 HP & hat knockoff at 1 HP",
      ran && jumped && rolled && hit1 && hit2 && hit3);
  }

  // Stone wall ricochet
  {
    CreateOpts o = new CreateOpts();
    o.mode = "showdown"; o.arenaIdx = 0; o.seed = 202L;
    o.players.add(new PlayerDef("kid", false, "P1"));
    o.players.add(new PlayerDef("sheriff", false, "P2"));
    SimState st = simCreate(o);
    stepN(st, 65, null, null);
    Player p1 = st.players.get(0);
    p1.x = 34.0d; p1.dir = -1;
    stepN(st, 1, new SimInput(0, false, false, true, false), null);
    stepN(st, 11, null, null);
    boolean ric = false;
    for (SimEvent ev : st.evs) if (eq(ev.s, "ricochet")) ric = true;
    check("mechanics: stone wall ricochet", ric);
  }

  // Arena gimmicks: chandelier, brass bell, Border divider
  {
    CreateOpts o1 = new CreateOpts();
    o1.mode = "showdown"; o1.arenaIdx = 0; o1.seed = 303L;
    o1.players.add(new PlayerDef("kid", false, "P1"));
    o1.players.add(new PlayerDef("redvest", false, "P2"));
    SimState st1 = simCreate(o1);
    stepN(st1, 65, null, null);
    Bullet b1 = new Bullet();
    b1.id = 99; b1.owner = 0; b1.weapon = "revolver"; b1.x = 230.0d; b1.y = 40.0d; b1.vx = 6.0d; b1.vy = 0.0d;
    b1.dmg = 1; b1.woodDmg = 1; b1.kb = 2.0d; b1.bouncesLeft = 1; b1.col = "#fff"; b1.life = 40;
    st1.bullets.add(b1);
    stepN(st1, 60, null, null);
    boolean chanOk = eq(st1.gimmick.state, "broken");

    CreateOpts o2 = new CreateOpts();
    o2.mode = "showdown"; o2.arenaIdx = 1; o2.seed = 304L;
    o2.players.add(new PlayerDef("kid", false, "P1"));
    o2.players.add(new PlayerDef("redvest", false, "P2"));
    SimState st2 = simCreate(o2);
    stepN(st2, 65, null, null);
    Bullet b2 = new Bullet();
    b2.id = 99; b2.owner = 0; b2.weapon = "revolver"; b2.x = 218.0d; b2.y = 68.0d; b2.vx = 6.0d; b2.vy = 0.0d;
    b2.dmg = 1; b2.woodDmg = 1; b2.kb = 2.0d; b2.bouncesLeft = 1; b2.col = "#fff"; b2.life = 40;
    st2.bullets.add(b2);
    stepN(st2, 10, null, null);
    boolean bellOk = false;
    for (SimEvent ev : st2.evs) if (eq(ev.s, "bell_clang")) bellOk = true;

    CreateOpts o3 = new CreateOpts();
    o3.mode = "duel"; o3.seed = 305L;
    o3.players.add(new PlayerDef("kid", false, "P1"));
    o3.players.add(new PlayerDef("redvest", false, "P2"));
    SimState st3 = simCreate(o3);
    stepN(st3, 65, null, null);
    stepN(st3, 180, new SimInput(1, false, false, false, false), new SimInput(-1, false, false, false, false));
    boolean borderOk = st3.players.get(0).x < 240.0d && st3.players.get(1).x > 240.0d;
    check("arena gimmicks: chandelier, brass bell, Border divider", chanOk && bellOk && borderOk);
  }

  // Wild Traits + High Noon Sudden Death
  {
    CreateOpts oOff = new CreateOpts();
    oOff.mode = "showdown"; oOff.wildTraits = false;
    oOff.players.add(new PlayerDef("sheriff", false, "P1"));
    oOff.players.add(new PlayerDef("kid", false, "P2"));
    CreateOpts oOn = new CreateOpts();
    oOn.mode = "showdown"; oOn.wildTraits = true;
    oOn.players.add(new PlayerDef("sheriff", false, "P1"));
    oOn.players.add(new PlayerDef("kid", false, "P2"));
    SimState sOff = simCreate(oOff), sOn = simCreate(oOn);
    boolean traitsOk = sOff.players.get(0).maxHp == 3 && sOn.players.get(0).maxHp == 4;

    CreateOpts ohn = new CreateOpts();
    ohn.mode = "showdown"; ohn.arenaIdx = 0; ohn.seed = 404L;
    ohn.players.add(new PlayerDef("kid", false, "P1"));
    ohn.players.add(new PlayerDef("redvest", false, "P2"));
    SimState shn = simCreate(ohn);
    stepN(shn, 2170, null, null);
    boolean hnOk = shn.highNoon && shn.players.get(0).hp == 1 && !shn.players.get(0).hasHat;
    check("rules: Wild Traits toggle & High Noon Sudden Death at 35s", traitsOk && hnOk);
  }
}

void runInputTests() {
  inputReset();
  String[][] lay = {
    { "kb1", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "ShiftRight" },
    { "kb2", "KeyA", "KeyD", "KeyW", "KeyS", "KeyF", "KeyG" },
    { "kb3", "KeyJ", "KeyL", "KeyI", "KeyK", "KeyH", "KeyU" },
    { "kb4", "Numpad4", "Numpad6", "Numpad8", "Numpad5", "Numpad0", "NumpadDecimal" }
  };
  boolean kbOk = true;
  for (String[] l : lay) {
    inputReset();
    keyDown(l[1]); if (pollDevice(l[0]).mx != -1) kbOk = false;
    keyUp(l[1]); keyDown(l[2]); if (pollDevice(l[0]).mx != 1) kbOk = false;
    keyDown(l[3]); keyDown(l[5]); keyDown(l[6]);
    SimInput si = pollDevice(l[0]);
    if (!si.jump || !si.shoot || !si.roll) kbOk = false;
    keyUp(l[2]); keyUp(l[3]); keyUp(l[5]); keyUp(l[6]); keyDown(l[4]);
    if (!pollDevice(l[0]).crouch) kbOk = false;
    for (String[] o : lay) {
      if (o == l) continue;
      SimInput oi = pollDevice(o[0]);
      if (oi.mx != 0 || oi.jump || oi.crouch || oi.shoot || oi.roll) kbOk = false;
    }
  }
  inputReset();
  check("input: all 4 keyboard layouts isolated and complete", kbOk);

  initControllers();
  check("input: Jamepad library loads cleanly", padLibraryLoaded && padManager != null, padLibraryLoaded ? "Jamepad loaded" : padError);
  if (padStateClass != null) {
    try {
      Constructor<?> ctor = padStateClass.getDeclaredConstructor();
      ctor.setAccessible(true);
      Object cs = ctor.newInstance();
      Field[] all = { fConnected, fLeftX, fLeftY, fRightTrig, fA, fB, fX, fY, fRb, fStart, fBack, fDpadUp, fDpadDown, fDpadLeft, fDpadRight };
      for (Field f : all) f.setAccessible(true);
      fConnected.setBoolean(cs, true);
      fLeftX.setFloat(cs, 0.8f);
      fLeftY.setFloat(cs, -0.8f);
      fRightTrig.setFloat(cs, 0.9f);
      fA.setBoolean(cs, true);
      fB.setBoolean(cs, true);
      injectedPadStates = new Object[] { cs };
      refreshPads();
      SimInput pi = pollDevice("pad0");
      boolean padOk = pi.mx == 1 && pi.jump && pi.crouch && pi.shoot && pi.roll && padCount() == 1;
      injectedPadStates = null;
      refreshPads();
      check("input: Jamepad stick/buttons map to mx, jump, crouch, shoot, roll", padOk);
    } catch (Throwable e) {
      injectedPadStates = null;
      check("input: Jamepad mocked state", false, e.toString());
    }
  }
  inputReset();
}

void runAllTests() {
  long t0 = System.currentTimeMillis();
  runFingerprints();
  runSfxChecks();
  runSmokeRules();
  runInputTests();
  long ms = System.currentTimeMillis() - t0;
  println((testFailed == 0 ? "ALL TESTS PASSED" : (testFailed + " TEST(S) FAILED")) + " (" + ms + " ms)");
}

// ---------------------------------------------------------------- headless shots & sheets
void saveFramePng(File dir, String name) {
  try {
    ImageIO.write(frameImg, "PNG", new File(dir, name));
  } catch (Exception e) {
    throw new RuntimeException("Could not save " + name + ": " + e);
  }
}

void runSheets(File dir) {
  initDraw();
  dir.mkdirs();
  beginFrame(); drawSheet(1, 0); saveFramePng(dir, "sheet_1.png");
  beginFrame(); drawSheet(2, 0); saveFramePng(dir, "sheet_2.png");
  println("Saved 2 sprite/font sheets to " + dir.getAbsolutePath());
}

void runShots(File dir) {
  initDraw();
  dir.mkdirs();

  // Title, Controls, Lobby
  defaultLobby();
  beginFrame(); drawTitle(0, true, 12); saveFramePng(dir, "01_title.png");
  beginFrame(); drawControls(); saveFramePng(dir, "02_controls.png");
  lobby.wildTraits = true;
  beginFrame(); drawLobby(lobby, 18); saveFramePng(dir, "03_lobby.png");

  // All 6 arenas in live action
  for (int a = 0; a < ARENAS.size(); a++) {
    CreateOpts opts = new CreateOpts();
    opts.mode = (a == 5) ? "duel" : (a == 4 ? "bounty" : "showdown");
    opts.arenaIdx = a;
    opts.wildTraits = (a % 2 == 1);
    opts.seed = 5000L + a * 111L;
    opts.players.add(new PlayerDef(COWBOYS.get(0).id, true, "P1"));
    opts.players.add(new PlayerDef(COWBOYS.get(1).id, true, "P2"));
    opts.players.add(new PlayerDef(COWBOYS.get(2).id, true, "P3"));
    opts.players.add(new PlayerDef(COWBOYS.get(5).id, true, "P4"));
    SimState st = simCreate(opts);
    fxReset();
    for (int f = 0; f < 160; f++) {
      simStep(st, null);
      fxConsume(st);
      fxUpdate();
    }
    beginFrame(); drawWorld(st); saveFramePng(dir, "04_arena_" + a + "_" + ARENAS.get(a).id + ".png");
  }

  // Pause & Match Over
  CreateOpts op = new CreateOpts();
  op.mode = "showdown"; op.arenaIdx = 0; op.seed = 7777L;
  op.players.add(new PlayerDef("kid", true, "P1"));
  op.players.add(new PlayerDef("redvest", true, "P2"));
  SimState sp = simCreate(op);
  fxReset();
  for (int f = 0; f < 100; f++) { simStep(sp, null); fxConsume(sp); fxUpdate(); }
  beginFrame(); drawWorld(sp); drawPause(0, true); saveFramePng(dir, "05_pause.png");
  sp.matchOver = true; sp.matchWinner = 0; sp.players.get(0).stars = 5; sp.players.get(0).kills = 7;
  beginFrame(); drawWorld(sp); drawMatchOver(sp, 24); saveFramePng(dir, "06_match_over.png");
  println("Saved headless screenshots to " + dir.getAbsolutePath());
}

// ---------------------------------------------------------------- real-window autoplay
class AutoPlay {
  File dir;
  ArrayList<String> log = new ArrayList<String>();
  String pendingShot = null;
  int shotsSaved = 0;
  boolean done = false;

  AutoPlay(String folder) {
    dir = new File(folder);
    dir.mkdirs();
    note("window opened: " + width + "x" + height + ", renderer=" + g.getClass().getSimpleName());
  }

  void note(String s) {
    log.add("step " + appTick + ": " + s);
    println("AUTOPLAY " + s);
  }

  void tapKey(int at, String code) {
    if (appTick == at) keyDown(code);
    if (appTick == at + 3) keyUp(code);
  }

  void holdKey(int first, int last, String code) {
    if (appTick == first) keyDown(code);
    if (appTick == last) keyUp(code);
  }

  void shotAt(int at, String name) {
    if (appTick == at) pendingShot = name;
  }

  void beforeTick() {
    if (done) return;

    // 1. Title screen
    if (appTick == 20) note("title screen: menuIdx=" + menuIdx + ", audio=" + audioFacts());
    shotAt(25, "title.png");

    // 2. Controls & Credits screen
    tapKey(30, "ArrowDown");
    tapKey(40, "Enter");
    if (appTick == 50) note("controls screen: screen=" + screen);
    shotAt(55, "controls.png");
    tapKey(62, "Escape");

    // 3. Local Showdown Lobby
    tapKey(72, "ArrowUp");
    tapKey(82, "Enter");
    tapKey(92, "ArrowDown");
    tapKey(97, "ArrowDown");
    tapKey(102, "ArrowRight");   // toggle Wild Traits ON
    if (appTick == 110) note("lobby screen: screen=" + screen + ", wildTraits=" + lobby.wildTraits + ", bots=" + lobby.bots);
    shotAt(115, "lobby.png");

    // 4. Start match & run ~150 frames with simulated key presses
    tapKey(122, "Enter");
    if (appTick == 130) note("match started: screen=" + screen + ", arena=" + (S != null ? S.arena.name : "none"));
    // Countdown finishes around step 182; simulate running, jumping, rolling, shooting
    holdKey(185, 225, "ArrowRight");
    tapKey(195, "Space");
    tapKey(208, "ArrowUp");
    tapKey(215, "Space");
    tapKey(228, "ShiftRight");
    holdKey(235, 260, "ArrowLeft");
    tapKey(245, "Space");
    tapKey(256, "Space");
    if (appTick == 262 && S != null) {
      Player p1 = S.players.get(0);
      note("mid-match: simTick=" + S.tick + ", p1=(" + Math.round(p1.x) + "," + Math.round(p1.y) + "), hp=" + p1.hp + ", ammo=" + p1.ammo + ", evN=" + S.evN);
    }
    shotAt(265, "play.png");

    // 5. Pause menu
    tapKey(272, "Escape");
    if (appTick == 280) note("pause screen: screen=" + screen);
    shotAt(285, "pause.png");

    // 6. Final audio/telemetry report & clean exit
    if (appTick == 295) {
      note("final audio status: " + audioFacts());
      note("sfx counts: " + audioCounts());
      note("frameRate=" + Math.round(frameRate) + ", shotsSaved=" + shotsSaved + ", exiting cleanly");
      saveStrings(new File(dir, "log.txt").getAbsolutePath(), log.toArray(new String[0]));
      done = true;
      exit();
    }
  }

  void afterDraw() {
    if (pendingShot == null) return;
    save(new File(dir, pendingShot).getAbsolutePath());
    shotsSaved++;
    note("saved screenshot: " + pendingShot);
    pendingShot = null;
  }
}
