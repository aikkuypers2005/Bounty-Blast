// Bounty Blast - Processing 4 (Java mode) Windows port.
// Local play + AI bots only (no online play). 1-4 players on keyboard(s) & Jamepad controllers.
// CLI modes:
//   test              headless verification of fingerprints, SFX checksum & game rules
//   shots <dir>       headless PNG screenshots of menus & all 6 arenas
//   sheets <dir>      headless PNG sprite & font5 descender review sheets
//   autoplay <dir>    real-window scripted verification + audio log + screenshots

final double STEP = 1000.0d / 60.0d;

class LobbySlot {
  String dev, devLabel;
  int cowboyIdx;
  LobbySlot(String dev, String devLabel, int cowboyIdx) {
    this.dev = dev; this.devLabel = devLabel; this.cowboyIdx = cowboyIdx;
  }
}

class LobbyState {
  int row = 0;
  int modeIdx = 0;
  int winStars = 5;
  boolean wildTraits = false;
  int arenaIdx = 0;
  int bots = 1;
  ArrayList<LobbySlot> slots = new ArrayList<LobbySlot>();
}

int appTick = 0;
double acc = 0.0d;
long lastMs = 0;
String screen = "title";       // title | lobby | controls | play | pause | over
int menuIdx = 0;
int pauseIdx = 0;
SimState S = null;
LobbyState lobby = new LobbyState();
ArrayList<String> localDevs = new ArrayList<String>();
PImage windowImg = null;
AutoPlay autoPlay = null;

void defaultLobby() {
  lobby.row = 0;
  lobby.modeIdx = 0;
  lobby.winStars = 5;
  lobby.wildTraits = false;
  lobby.arenaIdx = 0;
  lobby.bots = 1;
  lobby.slots.clear();
  lobby.slots.add(new LobbySlot("kb1", deviceName("kb1"), 0));
}

void settings() {
  if (args != null && args.length > 0 && isHeadlessMode(args[0])) {
    runHeadless(args);
  }
  size(W * 2, H * 2);          // 960 x 540 crisp 2x starting window
  noSmooth();
}

void setup() {
  surface.setTitle("Bounty Blast");
  surface.setResizable(true);
  try {
    PImage icon = loadImage("icon.png");
    if (icon != null) surface.setIcon(icon);
  } catch (Throwable e) { /* run without custom icon if missing */ }
  frameRate(60);
  initText();
  initDraw();
  initControllers();
  initAudio();
  defaultLobby();
  windowImg = createImage(W, H, RGB);
  if (args != null && args.length > 1 && eq(args[0], "autoplay")) {
    autoPlay = new AutoPlay(args[1]);
  }
  lastMs = millis();
}

void draw() {
  long now = millis();
  acc += Math.min(100.0d, Math.max(0.0d, (double) (now - lastMs)));
  lastMs = now;
  int n = 0;
  while (acc >= STEP && n < 5) {
    acc -= STEP;
    appStep();
    n++;
  }
  if (n == 5) acc = 0.0d;

  renderFrame();

  windowImg.loadPixels();
  System.arraycopy(framePixels, 0, windowImg.pixels, 0, W * H);
  windowImg.updatePixels();
  background(12, 8, 16);
  int[] r = screenRect();
  image(windowImg, r[0], r[1], r[2], r[3]);
  if (autoPlay != null) autoPlay.afterDraw();
}

int[] screenRect() {
  double s = Math.min(width / (double) W, height / (double) H);
  int dw = Math.max(1, (int) Math.floor(W * s));
  int dh = Math.max(1, (int) Math.floor(H * s));
  return new int[] { (width - dw) / 2, (height - dh) / 2, dw, dh };
}

void toggleMaximised() {
  try {
    Object nat = surface.getNative();
    if (nat instanceof processing.awt.PSurfaceAWT.SmoothCanvas) {
      final java.awt.Frame frame = ((processing.awt.PSurfaceAWT.SmoothCanvas) nat).getFrame();
      java.awt.EventQueue.invokeLater(new Runnable() {
        public void run() {
          boolean isMax = (frame.getExtendedState() & java.awt.Frame.MAXIMIZED_BOTH) == java.awt.Frame.MAXIMIZED_BOTH;
          frame.setExtendedState(isMax ? java.awt.Frame.NORMAL : java.awt.Frame.MAXIMIZED_BOTH);
        }
      });
    }
  } catch (Throwable e) {
    System.err.println("Could not toggle window size: " + e);
  }
}

void startLocalMatch() {
  String mode = TXT_MODES[lobby.modeIdx].id;
  CreateOpts opts = new CreateOpts();
  opts.mode = mode;
  opts.winStars = lobby.winStars;
  opts.wildTraits = lobby.wildTraits;
  opts.arenaIdx = eq(mode, "duel") ? 5 : lobby.arenaIdx;
  long seed = System.currentTimeMillis() & 0xfffffffL;
  opts.seed = seed != 0 ? seed : 12345L;

  localDevs.clear();
  for (int i = 0; i < lobby.slots.size(); i++) {
    LobbySlot sl = lobby.slots.get(i);
    opts.players.add(new PlayerDef(COWBOYS.get(sl.cowboyIdx).id, false, "P" + (i + 1)));
    localDevs.add(sl.dev);
  }
  int maxBots = Math.max(0, 4 - opts.players.size());
  int botCount = Math.min(maxBots, lobby.bots);
  for (int i = 0; i < botCount; i++) {
    int idx = opts.players.size();
    opts.players.add(new PlayerDef(COWBOYS.get(idx % COWBOYS.size()).id, true, "BOT" + (idx + 1)));
    localDevs.add(null);
  }
  if (opts.players.size() < 2) {
    opts.players.add(new PlayerDef(COWBOYS.get(1).id, true, "BOT2"));
    localDevs.add(null);
  }

  S = simCreate(opts);
  fxReset();
  auReset();
  screen = "play";
}

// ---------------------------------------------------------------- fixed 60 Hz step
void appStep() {
  appTick++;
  if (autoPlay != null) autoPlay.beforeTick();
  MenuInput m = inputTick();

  if (eq(screen, "title")) handleTitle(m);
  else if (eq(screen, "lobby")) handleLobby(m);
  else if (eq(screen, "controls")) {
    if (m.back || m.ok || m.hasClick) {
      auPlay("ui_back");
      screen = "title";
    }
  } else if (eq(screen, "play")) handlePlay(m);
  else if (eq(screen, "pause")) handlePause(m);
  else if (eq(screen, "over")) handleOver(m);
}

void handleTitle(MenuInput m) {
  int count = TXT_MENU_IDS.length;
  if (m.up) { menuIdx = (menuIdx + count - 1) % count; auPlay("ui_move"); }
  if (m.down) { menuIdx = (menuIdx + 1) % count; auPlay("ui_move"); }
  boolean activate = m.ok;
  if (m.hasClick && m.cx >= 130 && m.cx <= 350) {
    int idx = (int) Math.floor((m.cy - 104.0d) / 26.0d);
    if (idx >= 0 && idx < count) { menuIdx = idx; activate = true; }
  }
  if (activate) {
    auPlay("ui_ok");
    String id = TXT_MENU_IDS[menuIdx];
    if (eq(id, "local")) {
      screen = "lobby";
      joinPresses(); // consume held shoot key so opening lobby does not swap cowboy
    } else if (eq(id, "controls")) {
      screen = "controls";
    } else if (eq(id, "sound")) {
      auSetOn(!auOn);
      if (auOn) auPlay("ui_ok");
    } else if (eq(id, "quit")) {
      exit();
    }
  }
}

void handleLobby(MenuInput m) {
  if (m.back) { auPlay("ui_back"); screen = "title"; return; }
  if (m.up) { lobby.row = (lobby.row + 4) % 5; auPlay("ui_move"); }
  if (m.down) { lobby.row = (lobby.row + 1) % 5; auPlay("ui_move"); }
  int dir = m.right ? 1 : (m.left ? -1 : 0);
  if (dir != 0) {
    auPlay("ui_move");
    if (lobby.row == 0) lobby.modeIdx = (lobby.modeIdx + dir + 3) % 3;
    else if (lobby.row == 1) {
      int[] opts = { 3, 5, 7 };
      int cur = lobby.winStars == 3 ? 0 : (lobby.winStars == 5 ? 1 : 2);
      lobby.winStars = opts[(cur + dir + 3) % 3];
    } else if (lobby.row == 2) lobby.wildTraits = !lobby.wildTraits;
    else if (lobby.row == 3) lobby.arenaIdx = (lobby.arenaIdx + dir + ARENAS.size()) % ARENAS.size();
    else if (lobby.row == 4) lobby.bots = clampI(lobby.bots + dir, 0, 3);
  }

  for (String dev : joinPresses()) {
    LobbySlot existing = null;
    for (LobbySlot sl : lobby.slots) {
      if (eq(sl.dev, dev)) { existing = sl; break; }
    }
    if (existing != null) {
      existing.cowboyIdx = (existing.cowboyIdx + 1) % COWBOYS.size();
      auPlay("ui_move");
    } else if (lobby.slots.size() < 4) {
      lobby.slots.add(new LobbySlot(dev, deviceName(dev), lobby.slots.size() % COWBOYS.size()));
      auPlay("ui_ok");
    }
  }

  if (m.hasClick) {
    if (m.cy >= 220 && m.cy <= 248 && m.cx >= 150 && m.cx <= 330) {
      if (lobby.slots.size() + lobby.bots >= 2) {
        auPlay("ui_ok");
        startLocalMatch();
      }
      return;
    }
    if (m.cy >= 30 && m.cy <= 88) {
      int col = m.cx >= 240 ? 1 : 0;
      int rInCol = (int) Math.floor((m.cy - 32.0d) / 18.0d);
      int r = col == 0 ? rInCol : 3 + rInCol;
      if (r >= 0 && r < 5 && (col == 0 ? rInCol < 3 : rInCol < 2)) {
        lobby.row = r;
        if (r == 0) lobby.modeIdx = (lobby.modeIdx + 1) % 3;
        else if (r == 1) lobby.winStars = lobby.winStars == 3 ? 5 : (lobby.winStars == 5 ? 7 : 3);
        else if (r == 2) lobby.wildTraits = !lobby.wildTraits;
        else if (r == 3) lobby.arenaIdx = (lobby.arenaIdx + 1) % ARENAS.size();
        else if (r == 4) lobby.bots = (lobby.bots + 1) % 4;
        auPlay("ui_move");
      }
    }
  }

  if (m.start && (lobby.slots.size() + lobby.bots) >= 2) {
    auPlay("ui_ok");
    startLocalMatch();
  }
}

void handlePlay(MenuInput m) {
  if (m.pause) {
    pauseIdx = 0;
    screen = "pause";
    return;
  }
  if (S == null) return;
  SimInput[] inputs = new SimInput[S.players.size()];
  for (int i = 0; i < S.players.size(); i++) {
    String dev = i < localDevs.size() ? localDevs.get(i) : null;
    if (S.players.get(i).bot || dev == null) inputs[i] = new SimInput();
    else inputs[i] = (lobby.slots.size() == 1) ? pollAll() : pollDevice(dev);
  }
  simStep(S, inputs);
  if (S.matchOver) screen = "over";
  fxConsume(S);
  fxUpdate();
  auEvents(S);
}

void handlePause(MenuInput m) {
  if (m.up) { pauseIdx = (pauseIdx + 2) % 3; auPlay("ui_move"); }
  if (m.down) { pauseIdx = (pauseIdx + 1) % 3; auPlay("ui_move"); }
  boolean act = m.ok;
  if (m.hasClick && m.cx >= 130 && m.cx <= 350) {
    int idx = (int) Math.floor((m.cy - 110.0d) / 24.0d);
    if (idx >= 0 && idx < 3) { pauseIdx = idx; act = true; }
  }
  if (m.back || m.pause) { screen = "play"; return; }
  if (act) {
    auPlay("ui_ok");
    if (pauseIdx == 0) screen = "play";
    else if (pauseIdx == 1) { auSetOn(!auOn); if (auOn) auPlay("ui_ok"); }
    else { screen = "title"; }
  }
}

void handleOver(MenuInput m) {
  if (m.back) {
    auPlay("ui_back");
    screen = "title";
  } else if (m.start || m.hasClick) {
    auPlay("ui_ok");
    startLocalMatch();
  }
}

void renderFrame() {
  beginFrame();
  if (eq(screen, "title")) {
    drawTitle(menuIdx, auOn, appTick);
  } else if (eq(screen, "lobby")) {
    drawLobby(lobby, appTick);
  } else if (eq(screen, "controls")) {
    drawControls();
  } else if (eq(screen, "play")) {
    if (S != null) drawWorld(S);
    else R(0, 0, W, H, "#120e18");
  } else if (eq(screen, "pause")) {
    if (S != null) drawWorld(S);
    drawPause(pauseIdx, auOn);
  } else if (eq(screen, "over")) {
    if (S != null) {
      drawWorld(S);
      drawMatchOver(S, appTick);
    }
  }
}
