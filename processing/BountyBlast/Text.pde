// Shared text, mode descriptions, controls, and CC BY 4.0 music attribution for Bounty Blast.
// Windows desktop port: local play + AI bots only (no online menu entries).

class ModeInfo {
  String id, name, desc;
  ModeInfo(String id, String name, String desc) {
    this.id = id;
    this.name = name;
    this.desc = desc;
  }
}

final String TXT_TITLE = "BOUNTY BLAST";
final String TXT_SUBTITLE = "1-4 PLAYER WILD WEST ARENA SHOOTER";
final String TXT_TAGLINE = "Inspired by Job-SJ/Cowboyspel";

final ModeInfo[] TXT_MODES = {
  new ModeInfo("showdown", "SHOWDOWN", "Last cowboy standing wins a Gold Star. First to target stars wins!"),
  new ModeInfo("bounty", "BOUNTY HUNT", "2-minute shootout! Grab Gold Bounty Bags (+100g, +250g for leader)."),
  new ModeInfo("duel", "CLASSIC DUEL", "Cowboyspel tribute! Fight across the border line (1v1 or 2v2).")
};

// Local-only Windows desktop menu (4 entries)
final String[] TXT_MENU_IDS = { "local", "controls", "sound", "quit" };

String menuLabel(int idx, boolean soundOn) {
  if (idx == 0) return "LOCAL PLAY";
  if (idx == 1) return "CONTROLS & CREDITS";
  if (idx == 2) return "SOUND: " + (soundOn ? "ON" : "OFF");
  if (idx == 3) return "QUIT";
  return "";
}

final String[][] TXT_CONTROLS = {
  { "Keys 1", "Arrows, Space=Shoot, R-Shift=Roll" },
  { "Keys 2", "WASD, F=Shoot, G/L-Shift=Roll" },
  { "Keys 3", "IJKL, H=Shoot, U=Roll" },
  { "Keys 4", "Num4/6/8/5, Num0=Shoot, Num.=Roll" },
  { "Pads 1-4", "Stick/D-Pad, A=Jump, X/RT=Shoot, B/RB=Roll" },
  { "Tips", "Down+Jump drops through planks. Roll dodges bullets!" }
};

final String[] TXT_CREDITS = {
  "Bounty Blast - 2D Wild West Arena Shooter",
  "Homage to Job-SJ/Cowboyspel (\"Er zijn twee cowboys...\")",
  "Music: \"Corncob\" Kevin MacLeod (incompetech.com)",
  "Licensed under Creative Commons: By Attribution 4.0 License",
  "http://creativecommons.org/licenses/by/4.0/"
};

void initText() {
  // Constants initialized above; kept as entry point for parity with sketch lifecycle.
}
