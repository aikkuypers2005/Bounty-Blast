<p align="center">
  <img src="docs/cover.jpg" alt="Bounty Blast cover: four cowboys leaping across Wild West saloon balconies and rooftops at sunset while bullets ricochet off a brass town bell, a hat flies spinning through the air, a weapon crate parachutes down, and a TNT barrel explodes" width="100%">
</p>

<h1 align="center">Bounty Blast</h1>

<p align="center">
  <b>Draw fast, bounce shots, knock their hats off!</b><br>
  A pixel-art Wild West arena shooter for 1 to 4 players, in the browser and on Windows.
</p>

<p align="center">
  <a href="https://aikkuypers2005.github.io/Bounty-Blast/"><b>Play in the browser</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/aikkuypers2005/Bounty-Blast/releases/latest"><b>Download for Windows</b></a>
</p>

A pixel-art Wild West arena shooter for 1 to 4 players, inspired by the original `cowboy_spel.pde` sketch in [`Job-SJ/Cowboyspel`](https://github.com/Job-SJ/Cowboyspel) (*"Er zijn twee cowboys. En die schieten elkaar."*).

Everyone fights inside a single shared pixel-art arena with no split-screen needed: leap across balconies, drop through wooden planks, dive-roll through gunfire, bank ricochet shots off stone walls and town bells, grab parachuting weapon crates, and blast your rivals' hats right off their heads.

## Screenshots

| | |
|:---:|:---:|
| ![Bounty Blast title screen on Main Street at sunset](docs/shot-title.png)<br>Title screen on Main Street at sunset | ![Local lobby with Wild Traits enabled](docs/shot-lobby.png)<br>Local lobby with modes, arenas, bots and Wild Traits |
| ![Four cowboys battling in the Dusty Saloon](docs/shot-saloon.png)<br>Dusty Saloon: two-story balconies, tables and a drop chandelier | ![Gunfight on Main Street beneath the brass town bell](docs/shot-mainstreet.png)<br>Main Street: bounce bullets off the brass bell |
| ![Gunfight across three boxcars on the Runaway Train](docs/shot-train.png)<br>Runaway Train: speeding boxcars, steam vents and lethal gaps | ![Cactus Canyon with angled bank-shot rock and rope bridge](docs/shot-canyon.png)<br>Cactus Canyon: angled rock ricochets, rope bridge and cacti |
| ![Bounty Hunt shootout inside the Gold Mine](docs/shot-mine.png)<br>Gold Mine: chain-reaction TNT and a rolling iron minecart | ![Classic Duel across the centre border line](docs/shot-border.png)<br>The Original Border: Classic Duel homage to Cowboyspel |

The screenshots are from the browser version; the Windows version looks the same. The cover picture is an illustration, not a screenshot.

## How the game works

- **Modes.** Choose between three modes in the lobby:
  - **Showdown** *(default)*: 2 to 4 cowboys (humans + AI bots). Last cowboy standing wins a Gold Star, arenas rotate each round, and first to 3, 5 or 7 stars wins the match. After 35 seconds, **High Noon Sudden Death** strikes: hats fly off, every hit is an instant KO, and TNT barrels drop onto the outer edges.
  - **Bounty Hunt**: 2-minute timed shootout with 2-second respawns. Every KO drops a spinning Gold Bounty Bag (`+100G`), and knocking out the current **Most Wanted** leader drops `+250G`.
  - **Classic Duel**: 1v1 or 2v2 across the solid centre border line (`x = 240`) on **The Original Border**, a direct homage to `Job-SJ/Cowboyspel`.
- **Health and the Hat Rule.** Every cowboy has 3 HP. Drop to 1 HP and your cowboy hat blasts spinning off your head as an instant low-HP warning.
- **Movement and gunplay.** Run, jump, drop through one-way wooden planks (`Down + Jump`), duck under standing head-level gunfire (`Down`), or dive-roll (`Roll`) for 12 frames of bullet invulnerability while chambering 2 rounds back into your Six-Shooter.
- **Weapons.** Everyone starts with a Six-Shooter (6 rounds, infinite reloads). Parachute crates drop 5 extra weapons every ~10 seconds:

  | Weapon | Ammo | Damage | Behaviour |
  |---|---|---|---|
  | Six-Shooter *(default)* | 6 | 1 | Bounces once off stone, metal and bells |
  | Dual Peacemakers | 14 | 1 | Rapid twin fire, shreds wooden cover |
  | Coach Shotgun | 4 | 1 × 5 | Wide 5-pellet spread and heavy knockback |
  | Winchester Rifle | 5 | 2 | Fast slug, pierces wooden cover and ricochets once |
  | Dynamite Bundle | 3 | 3 (area) | Lobbed over cover, bounces once, chains TNT barrels |
  | Golden Gun *(rare)* | 3 | 3 (KO) | Instant KO golden tracer |

- **Cowboys and Wild Traits.** All 6 cowboys have equal stats by default for fair matches. Turn **Wild Traits: ON** in the lobby to give each cowboy a unique perk:

  | Cowboy | Wild Trait (optional) |
  |---|---|
  | The Kid | Quick Draw: 35% faster reload and fire rate |
  | Red Vest | Long Dive: longer dive-roll and shorter cooldown |
  | Sheriff | Iron Badge: +1 max HP, slightly slower run |
  | Bandito | Desert Wind: +16% faster running speed |
  | Prospector | Powder Keg: +30% blast radius and knockback |
  | Calamity | Sky Rider: +12% jump height and air control |

## Play in the browser

Play online: https://aikkuypers2005.github.io/Bounty-Blast/

Or run it on your own computer:

```powershell
node serve.js
```

Then open http://localhost:8124.

- **Play alone:** you against 1 to 3 AI bot cowboys.
- **Together on 1 computer:** 2 to 4 players. Each player presses their shoot button in the lobby to join or switch cowboys.
- **Online:** one player hosts and shares the 4-letter code with up to 3 others. If a guest leaves mid-match, an AI bot seamlessly takes over their cowboy. If the host leaves, guests return to the title screen.

| Device | Move | Jump | Crouch / Pickup | Shoot | Roll |
|---|---|---|---|---|---|
| Keys 1 | Left, Right | Up | Down | Space | Right Shift or / |
| Keys 2 | A, D | W | S | F | G or Left Shift |
| Keys 3 | J, L | I | K | H | U |
| Keys 4 | Numpad 4, 6 | Numpad 8 | Numpad 5 | Numpad 0 | Numpad . or + |
| Controller 1–4 | Stick or D-pad | A | Down or Y | X or RT | B or RB |
| Phone or tablet | Arrow buttons | JUMP | DUCK | SHOOT | ROLL |

Solo or online, Keys 1, Keys 2 and Controller 1 all work.

**On a phone or tablet** the same link works. Touch buttons appear on screen, menus work by tapping (including a 3×8 letter keypad for room codes), and the game is always shown in landscape: hold the phone sideways. Where the browser allows it (Chrome on Android), the game goes full screen after the first tap. On an iPhone, use Share > Add to Home Screen to play without browser bars. The touch buttons count as Keys 1.

Most keyboards only register a few keys at once. For 3 or 4 keyboard players, plug in a second USB keyboard. Chrome and Edge accept up to 4 controllers.

## Windows version

`processing/BountyBlast` is the same game for Processing 4 (Java mode): play alone or with 2 to 4 players on one computer with full controller support (Jamepad). It has no online play. Download the installer `BountyBlast-Setup-1.0.0.exe` from the [Releases page](https://github.com/aikkuypers2005/Bounty-Blast/releases), or open `BountyBlast.pde` in Processing and press Run. The installer is not code-signed, so Windows SmartScreen may warn; choose "More info" and then "Run anyway". See `installer/README.md` for how to rebuild it.

## Sound and music

Both versions have sound effects and background music. "Sound: on / off" is in the title menu and in the pause menu.

The sound effects are not recordings: the game builds all 31 effects from recipes in `data/sfx.json` (generated by `tools/build_data.js`), sample-for-sample identically in both the browser and Windows versions.

Music: "Corncob" Kevin MacLeod (incompetech.com)<br>
Licensed under Creative Commons: By Attribution 4.0 License<br>
http://creativecommons.org/licenses/by/4.0/

In a browser the sound starts after your first key press, click or tap (browsers do not allow it earlier).

## Tests

```powershell
node test/smoke.js          # physics, hat knockoff, ricochets, arena gimmicks, Wild Traits, all 3 modes
node tools/fingerprint.js   # 4 scripted games; the Windows version must print the same lines
node tools/sfx_sum.js       # procedural SFX PCM checksum; the Windows version must match bit-for-bit
```

`nettest.html?guests=1&drop=3` opens a real host and guest in one page to test online sync and mid-game bot takeover.

## Changing the balance

Movement, gravity, High Noon timing (`HIGH_NOON_TICK`), Bounty Hunt duration (`BOUNTY_DURATION`), dive-roll frames and Wild Traits multipliers are in `src/sim.js`. Weapon stats, cowboys, arenas, sprites and SFX recipes live in `tools/build_data.js`; run `node tools/build_data.js` after editing them so both `data/` and `processing/BountyBlast/data/` stay in sync. Rule changes must be repeated in `processing/BountyBlast/Sim.pde`.
