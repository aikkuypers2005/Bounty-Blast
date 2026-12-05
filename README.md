# Bounty Blast

> *Pixel-art cover illustration (not an in-game screenshot).*

![Bounty Blast cover illustration](docs/cover.jpg)

A 2D pixel-art Wild West arena shooter for **1 to 4 players**, inspired by the original Processing school sketch [`Job-SJ/Cowboyspel`](https://github.com/Job-SJ/Cowboyspel) (*"Er zijn twee cowboys. En die schieten elkaar."*).

Play right in your browser on **[GitHub Pages](https://aikkuypers2005.github.io/Bounty-Blast/)** (desktop, phone, tablet, or online with friends via a 4-letter room code) — or download **`BountyBlast-Setup-1.0.0.exe`** from **[GitHub Releases](https://github.com/aikkuypers2005/Bounty-Blast/releases)** for the matching **Windows (Processing 4)** edition with full controller support!

---

## Screenshots

| Title Screen | Local Lobby (Wild Traits ON) |
|---|---|
| ![Title Screen](docs/shot-title.png) | ![Local Lobby](docs/shot-lobby.png) |

| Dusty Saloon (Showdown) | Main Street (Brass Bell Ricochets) |
|---|---|
| ![Dusty Saloon](docs/shot-saloon.png) | ![Main Street](docs/shot-mainstreet.png) |

| Runaway Train (Speeding Boxcars) | Cactus Canyon (Bank Shots & Rope Bridge) |
|---|---|
| ![Runaway Train](docs/shot-train.png) | ![Cactus Canyon](docs/shot-canyon.png) |

| Gold Mine (Bounty Hunt) | The Original Border (Classic Duel) |
|---|---|
| ![Gold Mine](docs/shot-mine.png) | ![The Original Border](docs/shot-border.png) |

---

## Features

### Three Game Modes
- **Showdown** *(default)*: 2–4 cowboys (1–4 humans + AI bots). Last cowboy standing earns a Gold Star, arenas rotate every round, and first to 3 / 5 / 7 stars wins the **Most Wanted Champion** trophy. Rounds exceeding 35 seconds trigger **High Noon Sudden Death** (hats fly off, every hit is an instant KO, and TNT barrels parachute onto the edges!).
- **Bounty Hunt**: 2-minute timed shootout with 2-second respawns. Every KO drops a spinning **Gold Bounty Bag** (`+100G`), and taking down the current **Most Wanted** leader drops a `+250G` bounty!
- **Classic Duel** *(homage to `Job-SJ/Cowboyspel`)*: 1v1 or 2v2 across the solid wooden centre border (`x = 240`) on **The Original Border** — cowboys stay on their side while bullets, ricochets, and lobbed dynamite fly across.

### Crisp Gunplay & The Hat Rule
- **Horizontal Aiming + Ricochets + Platforming**: Fast run, coyote time, jump buffering, variable jump height, and drop-through wooden planks (`Down + Jump`).
- **Crouch & Dive-Roll**: Duck behind cover or under standing gunfire; dive-roll grants 12 frames of bullet invulnerability and chambers 2 rounds back into your Six-Shooter.
- **3 HP & Flying Hats**: Every cowboy starts with 3 HP. Drop to **1 HP** and your cowboy hat blasts spinning off your head as a live low-HP indicator!
- **Equal Stats + Wild Traits Toggle**: Fair, identical stats by default, or flip **Wild Traits: ON** in the lobby to give every cowboy a signature perk.

### Six Weapons (Default + Parachute Crate Pickups)
| Weapon | Ammo | Damage | Behaviour |
|---|---|---|---|
| **Six-Shooter** *(default)* | 6 (reloads) | 1 | Crisp shots, bounces once off stone/metal/bells. |
| **Dual Peacemakers** | 14 | 1 | Rapid alternating twin fire, shreds wooden cover. |
| **Coach Shotgun** | 4 | 1 × 5 | Wide 5-pellet spread + heavy knockback. |
| **Winchester Rifle** | 5 | 2 | High-velocity slug that pierces wooden cover and ricochets once. |
| **Dynamite Bundle** | 3 | 3 (area) | Lobbed over balconies, bounces once, chains TNT barrels. |
| **Golden Gun** *(rare)* | 3 | 3 (KO) | Gleaming golden tracer with instant-KO power. |

### Six Interactive Wild West Arenas
1. **Dusty Saloon** — Two-story balconies, saloon tables, and a hanging chandelier (shoot the rope to drop it!).
2. **Main Street** — Frontier rooftops, water tower, and a top-centre brass town bell that ricochets shots downward.
3. **Runaway Train** — Three speeding boxcars over a scrolling desert sunset with launching steam vents and lethal gaps.
4. **Cactus Canyon** — Angled red-rock bank-shot bumpers, destructible rope bridge, and prickly knockback cacti.
5. **Gold Mine** — Timber scaffolds, chain-reaction TNT barrels, and a rolling iron minecart along the floor rail.
6. **The Original Border** — Bright blue sky, green prairie, classic centre divider fence, hay bales, and tumbleweeds.

### Six Playable Cowboys
| Cowboy | Look | Wild Trait (Optional) |
|---|---|---|
| **The Kid** | Cream shirt, red bandana, tall tan hat | **Quick Draw** — 35% faster reload & fire rate |
| **Red Vest** | Yellow shirt, crimson vest, shiny spurs | **Long Dive** — Longer dive-roll & shorter cooldown |
| **Sheriff** | Green shirt, grey mustache, gold star hat | **Iron Badge** — +1 max HP, slightly slower run |
| **Bandito** | Purple poncho, wide black sombrero | **Desert Wind** — +16% faster running speed |
| **Prospector** | Brown overalls, bowler hat, red beard | **Powder Keg** — +30% blast radius & knockback |
| **Calamity** | Teal duster coat, feathered hat | **Sky Rider** — +12% jump height & air control |

---

## Controls

| Device | Move | Jump | Crouch / Pickup | Shoot | Roll |
|---|---|---|---|---|---|
| **Keys 1** | `Left` / `Right` | `Up` | `Down` | `Space` | `Right Shift` or `/` |
| **Keys 2** | `A` / `D` | `W` | `S` | `F` | `G` or `Left Shift` |
| **Keys 3** | `J` / `L` | `I` | `K` | `H` | `U` |
| **Keys 4** | `Num 4` / `Num 6` | `Num 8` | `Num 5` | `Num 0` | `Num .` or `Num +` |
| **Controllers 1–4** | Stick / D-Pad | `A` | `Down` / `Y` | `X` / `RT` | `B` / `RB` |
| **Phone / Tablet (Web)** | Left / Right | `JUMP` | `DUCK` | `SHOOT` | `ROLL` |

Solo or online: **Keys 1**, **Keys 2**, and **Controller 1** all work simultaneously. On phones held upright, the web version automatically rotates to landscape and shows responsive touch controls (plus an on-screen 3×8 keypad for entering room codes).

---

## Running Locally & Rebuilding

### Web Version (p5.js)
```bash
node serve.js 8124
# Open http://localhost:8124
```
- `node tools/build_data.js` — regenerates `data/*.json` and `processing/BountyBlast/data/*.json`
- `node test/smoke.js` — runs simulation unit & smoke tests
- `node tools/fingerprint.js` — computes the 4 deterministic simulation fingerprints (matched bit-for-bit by Processing)
- `node tools/sfx_sum.js` — computes the procedural SFX PCM checksum (matched bit-for-bit by Processing)
- `http://localhost:8124/?sheet=1` and `?sheet=2` — pixel-art sprite, prop, and font review sheets
- `http://localhost:8124/nettest.html?guests=1&drop=3` — multi-frame PeerJS online test harness

### Windows Version (Processing 4 + Inno Setup 6)
The Windows port lives in [`processing/BountyBlast/`](processing/BountyBlast/) and shares the exact same JSON data, 5×7 bitmap font, deterministic 60 Hz physics, procedural SFX recipes, and music loop (local 1–4 player + AI bots + Jamepad controllers; no online play). See [`installer/README.md`](installer/README.md) for the exact Processing 4 export, Launch4j icon embedding, and Inno Setup 6 build steps.

---

## Credits & License

- Inspired by [`Job-SJ/Cowboyspel`](https://github.com/Job-SJ/Cowboyspel).
- Code released under the MIT License ([LICENSE](LICENSE)).
- Headline font: **Press Start 2P** (SIL Open Font License 1.1).
- Background music:
  ```text
  "Corncob" Kevin MacLeod (incompetech.com)
  Licensed under Creative Commons: By Attribution 4.0 License
  http://creativecommons.org/licenses/by/4.0/
  ```
