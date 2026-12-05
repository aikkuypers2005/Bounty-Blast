// Single source of truth for Bounty Blast data: arenas, weapons, cowboys, pixel sprites, and SFX.
// Generates data/*.json and copies identical files into processing/BountyBlast/data/.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIRS = [
  path.join(ROOT, 'data'),
  path.join(ROOT, 'processing', 'BountyBlast', 'data')
];
for (const d of OUT_DIRS) fs.mkdirSync(d, { recursive: true });

function writeJson(name, obj) {
  const txt = JSON.stringify(obj, null, 2) + '\n';
  for (const d of OUT_DIRS) fs.writeFileSync(path.join(d, name), txt, 'utf8');
  console.log('Wrote', name, '(' + txt.length + ' bytes)');
}

// ---------------------------------------------------------------------------
// 1. WEAPONS (6 weapons: default Six-Shooter + 5 crate pickups)
// ---------------------------------------------------------------------------
const weapons = [
  {
    id: 'revolver',
    name: 'Six-Shooter',
    short: '6-SHOT',
    ammo: 6,
    infinite: true,
    dmg: 1,
    rate: 14,
    reload: 45,
    speed: 6.4,
    pellets: 1,
    spread: 0,
    bounces: 1,
    pierceWood: false,
    woodDmg: 1,
    knockback: 2.2,
    weight: 0,
    color: '#ffe878',
    snd: 'shoot_revolver'
  },
  {
    id: 'dual',
    name: 'Dual Peacemakers',
    short: 'DUAL',
    ammo: 14,
    infinite: false,
    dmg: 1,
    rate: 7,
    reload: 0,
    speed: 6.2,
    pellets: 1,
    spread: 0.06,
    bounces: 0,
    pierceWood: false,
    woodDmg: 2,
    knockback: 1.6,
    weight: 28,
    color: '#ffd260',
    snd: 'shoot_dual'
  },
  {
    id: 'shotgun',
    name: 'Coach Shotgun',
    short: 'SHOTGUN',
    ammo: 4,
    infinite: false,
    dmg: 1,
    rate: 28,
    reload: 0,
    speed: 5.8,
    pellets: 5,
    spread: 0.24,
    bounces: 0,
    pierceWood: false,
    woodDmg: 1,
    knockback: 4.4,
    weight: 26,
    color: '#ff9a44',
    snd: 'shoot_shotgun'
  },
  {
    id: 'rifle',
    name: 'Winchester Rifle',
    short: 'RIFLE',
    ammo: 5,
    infinite: false,
    dmg: 2,
    rate: 24,
    reload: 0,
    speed: 9.2,
    pellets: 1,
    spread: 0,
    bounces: 1,
    pierceWood: true,
    woodDmg: 3,
    knockback: 3.4,
    weight: 24,
    color: '#a8ecff',
    snd: 'shoot_rifle'
  },
  {
    id: 'dynamite',
    name: 'Dynamite Bundle',
    short: 'DYNAMITE',
    ammo: 3,
    infinite: false,
    dmg: 3,
    rate: 30,
    reload: 0,
    speed: 4.0,
    pellets: 1,
    spread: 0,
    bounces: 1,
    pierceWood: false,
    woodDmg: 3,
    knockback: 5.6,
    weight: 20,
    color: '#ff4838',
    snd: 'throw_dyn',
    lob: true,
    fuse: 72,
    blastR: 46
  },
  {
    id: 'golden',
    name: 'Golden Gun',
    short: 'GOLDEN',
    ammo: 3,
    infinite: false,
    dmg: 3,
    rate: 22,
    reload: 0,
    speed: 10.5,
    pellets: 1,
    spread: 0,
    bounces: 1,
    pierceWood: true,
    woodDmg: 3,
    knockback: 5.2,
    weight: 8,
    color: '#fff064',
    snd: 'shoot_gold'
  }
];

// ---------------------------------------------------------------------------
// 2. COWBOYS (6 playable characters; equal stats by default + Wild Traits)
// ---------------------------------------------------------------------------
const cowboys = [
  {
    id: 'kid',
    name: 'The Kid',
    color: '#f2c97d',
    accent: '#d93829',
    traitName: 'Quick Draw',
    traitDesc: '35% faster reload & fire rate',
    bio: 'Cream shirt, red bandana, tall tan hat.'
  },
  {
    id: 'redvest',
    name: 'Red Vest',
    color: '#e84133',
    accent: '#f5d04c',
    traitName: 'Long Dive',
    traitDesc: 'Longer dive-roll & shorter cooldown',
    bio: 'Yellow shirt, crimson vest, shiny spurs.'
  },
  {
    id: 'sheriff',
    name: 'Sheriff',
    color: '#4c9e59',
    accent: '#f5d04c',
    traitName: 'Iron Badge',
    traitDesc: '+1 max HP, slightly slower run',
    bio: 'Old lawman with a gold star & grey stache.'
  },
  {
    id: 'bandito',
    name: 'Bandito',
    color: '#9b59d0',
    accent: '#f0eef8',
    traitName: 'Desert Wind',
    traitDesc: '+16% faster running speed',
    bio: 'Purple poncho, wide black sombrero.'
  },
  {
    id: 'prospector',
    name: 'Prospector',
    color: '#c97b3e',
    accent: '#ff8a3d',
    traitName: 'Powder Keg',
    traitDesc: '+30% blast radius & knockback',
    bio: 'Dusty overalls, bowler hat, red beard.'
  },
  {
    id: 'calamity',
    name: 'Calamity',
    color: '#34b5b0',
    accent: '#ff70a6',
    traitName: 'Sky Rider',
    traitDesc: '+12% jump height & air control',
    bio: 'Teal duster coat & feathered hat.'
  }
];

// ---------------------------------------------------------------------------
// 3. ARENAS (6 interactive 480x270 Wild West arenas)
//    solids: { x, y, w, h, mat: 'wood'|'stone'|'metal'|'earth' }
//    planks: { x, y, w }  (one-way drop-through wooden platforms, h=6)
//    props:  { kind: 'crate'|'tnt'|'table'|'hay'|'cactus', x, y }
//    slopes: { x1, y1, x2, y2, nx, ny }  (angled rock reflectors for Canyon)
//    spawns: [{ x, y, dir }]  (4 spawn points)
//    gimmick: arena-specific interactive element
// ---------------------------------------------------------------------------
const arenas = [
  {
    id: 'saloon',
    name: 'Dusty Saloon',
    bg: 'saloon',
    sky: '#2a1812',
    floorColor: '#6b3e22',
    trimColor: '#a66838',
    desc: 'Balconies, saloon tables & a drop chandelier.',
    solids: [
      { x: 0, y: 244, w: 480, h: 26, mat: 'wood' },
      { x: 0, y: 0, w: 14, h: 244, mat: 'stone' },
      { x: 466, y: 0, w: 14, h: 244, mat: 'stone' }
    ],
    planks: [
      { x: 14, y: 176, w: 130 },
      { x: 336, y: 176, w: 130 },
      { x: 168, y: 132, w: 144 },
      { x: 40, y: 98, w: 96 },
      { x: 344, y: 98, w: 96 }
    ],
    props: [
      { kind: 'table', x: 112, y: 244 },
      { kind: 'table', x: 240, y: 244 },
      { kind: 'table', x: 368, y: 244 },
      { kind: 'crate', x: 64, y: 176 },
      { kind: 'crate', x: 416, y: 176 },
      { kind: 'tnt', x: 196, y: 132 },
      { kind: 'tnt', x: 284, y: 132 }
    ],
    gimmick: { type: 'chandelier', x: 240, y: 66, ropeTop: 18 },
    spawns: [
      { x: 56, y: 244, dir: 1 },
      { x: 424, y: 244, dir: -1 },
      { x: 84, y: 176, dir: 1 },
      { x: 396, y: 176, dir: -1 }
    ],
    crateZones: [80, 160, 240, 320, 400]
  },
  {
    id: 'mainstreet',
    name: 'Main Street',
    bg: 'mainstreet',
    sky: '#c96f3b',
    floorColor: '#9c6b3e',
    trimColor: '#d4a36a',
    desc: 'Town roofs, water tower & a ricochet brass bell.',
    solids: [
      { x: 0, y: 244, w: 480, h: 26, mat: 'earth' },
      { x: 0, y: 164, w: 16, h: 80, mat: 'stone' },
      { x: 464, y: 164, w: 16, h: 80, mat: 'stone' },
      { x: 204, y: 214, w: 72, h: 30, mat: 'stone' }
    ],
    planks: [
      { x: 16, y: 178, w: 120 },
      { x: 344, y: 178, w: 120 },
      { x: 156, y: 146, w: 168 },
      { x: 38, y: 112, w: 104 },
      { x: 338, y: 112, w: 104 }
    ],
    props: [
      { kind: 'crate', x: 96, y: 244 },
      { kind: 'crate', x: 384, y: 244 },
      { kind: 'tnt', x: 156, y: 244 },
      { kind: 'tnt', x: 324, y: 244 },
      { kind: 'crate', x: 74, y: 178 },
      { kind: 'crate', x: 406, y: 178 }
    ],
    gimmick: { type: 'bell', x: 240, y: 68, r: 16 },
    spawns: [
      { x: 54, y: 244, dir: 1 },
      { x: 426, y: 244, dir: -1 },
      { x: 76, y: 112, dir: 1 },
      { x: 404, y: 112, dir: -1 }
    ],
    crateZones: [72, 160, 240, 320, 408]
  },
  {
    id: 'train',
    name: 'Runaway Train',
    bg: 'train',
    sky: '#d97a42',
    floorColor: '#693424',
    trimColor: '#b55f38',
    desc: 'Three speeding boxcars, steam vents & lethal drops.',
    lethalBottom: true,
    solids: [
      { x: 24, y: 204, w: 128, h: 42, mat: 'metal' },
      { x: 176, y: 196, w: 128, h: 50, mat: 'metal' },
      { x: 328, y: 204, w: 128, h: 42, mat: 'metal' }
    ],
    planks: [
      { x: 46, y: 144, w: 84 },
      { x: 194, y: 132, w: 92 },
      { x: 350, y: 144, w: 84 }
    ],
    props: [
      { kind: 'crate', x: 108, y: 204 },
      { kind: 'crate', x: 372, y: 204 },
      { kind: 'tnt', x: 240, y: 196 },
      { kind: 'crate', x: 240, y: 132 }
    ],
    gimmick: { type: 'steam', vents: [{ x: 164, y: 212 }, { x: 316, y: 212 }] },
    spawns: [
      { x: 64, y: 204, dir: 1 },
      { x: 416, y: 204, dir: -1 },
      { x: 212, y: 196, dir: 1 },
      { x: 268, y: 196, dir: -1 }
    ],
    crateZones: [88, 240, 392]
  },
  {
    id: 'canyon',
    name: 'Cactus Canyon',
    bg: 'canyon',
    sky: '#d87e4a',
    floorColor: '#9e472b',
    trimColor: '#d17549',
    desc: 'Angled bank-shot rock, rope bridge & prickly cacti.',
    lethalBottom: true,
    solids: [
      { x: 0, y: 222, w: 164, h: 48, mat: 'stone' },
      { x: 316, y: 222, w: 164, h: 48, mat: 'stone' },
      { x: 0, y: 0, w: 18, h: 222, mat: 'stone' },
      { x: 462, y: 0, w: 18, h: 222, mat: 'stone' },
      { x: 18, y: 148, w: 54, h: 16, mat: 'stone' },
      { x: 408, y: 148, w: 54, h: 16, mat: 'stone' }
    ],
    planks: [
      { x: 86, y: 166, w: 86 },
      { x: 308, y: 166, w: 86 },
      { x: 186, y: 118, w: 108 }
    ],
    props: [
      { kind: 'cactus', x: 118, y: 222 },
      { kind: 'cactus', x: 362, y: 222 },
      { kind: 'crate', x: 46, y: 148 },
      { kind: 'crate', x: 434, y: 148 },
      { kind: 'tnt', x: 240, y: 118 }
    ],
    gimmick: {
      type: 'canyon',
      bridge: { x: 164, y: 222, w: 152, segs: 4 },
      bumpers: [
        { x: 18, y: 74, w: 28, h: 28, nx: 0.707, ny: 0.707 },
        { x: 434, y: 74, w: 28, h: 28, nx: -0.707, ny: 0.707 }
      ]
    },
    spawns: [
      { x: 56, y: 222, dir: 1 },
      { x: 424, y: 222, dir: -1 },
      { x: 122, y: 166, dir: 1 },
      { x: 358, y: 166, dir: -1 }
    ],
    crateZones: [64, 130, 240, 350, 416]
  },
  {
    id: 'mine',
    name: 'Gold Mine',
    bg: 'mine',
    sky: '#1d161a',
    floorColor: '#4c382c',
    trimColor: '#8c694a',
    desc: 'Chain-reaction TNT & a rolling iron minecart.',
    solids: [
      { x: 0, y: 244, w: 480, h: 26, mat: 'stone' },
      { x: 0, y: 0, w: 16, h: 244, mat: 'stone' },
      { x: 464, y: 0, w: 16, h: 244, mat: 'stone' },
      { x: 204, y: 152, w: 72, h: 16, mat: 'stone' }
    ],
    planks: [
      { x: 16, y: 186, w: 132 },
      { x: 332, y: 186, w: 132 },
      { x: 64, y: 120, w: 112 },
      { x: 304, y: 120, w: 112 },
      { x: 182, y: 84, w: 116 }
    ],
    props: [
      { kind: 'tnt', x: 120, y: 186 },
      { kind: 'tnt', x: 240, y: 152 },
      { kind: 'tnt', x: 360, y: 186 },
      { kind: 'tnt', x: 144, y: 244 },
      { kind: 'tnt', x: 336, y: 244 },
      { kind: 'crate', x: 96, y: 120 },
      { kind: 'crate', x: 384, y: 120 }
    ],
    gimmick: { type: 'minecart', minX: 28, maxX: 452, y: 244, speed: 1.65 },
    spawns: [
      { x: 56, y: 186, dir: 1 },
      { x: 424, y: 186, dir: -1 },
      { x: 96, y: 120, dir: 1 },
      { x: 384, y: 120, dir: -1 }
    ],
    crateZones: [80, 168, 240, 312, 400]
  },
  {
    id: 'border',
    name: 'The Original Border',
    bg: 'border',
    sky: '#6ec4f5',
    floorColor: '#4c993b',
    trimColor: '#76c456',
    desc: 'Classic Cowboyspel divider line, hay bales & tumbleweeds.',
    solids: [
      { x: 0, y: 244, w: 480, h: 26, mat: 'earth' },
      { x: 0, y: 0, w: 10, h: 244, mat: 'stone' },
      { x: 470, y: 0, w: 10, h: 244, mat: 'stone' }
    ],
    planks: [
      { x: 38, y: 182, w: 104 },
      { x: 338, y: 182, w: 104 },
      { x: 96, y: 124, w: 96 },
      { x: 288, y: 124, w: 96 }
    ],
    props: [
      { kind: 'hay', x: 164, y: 244 },
      { kind: 'hay', x: 316, y: 244 },
      { kind: 'hay', x: 196, y: 244 },
      { kind: 'hay', x: 284, y: 244 },
      { kind: 'crate', x: 84, y: 182 },
      { kind: 'crate', x: 396, y: 182 },
      { kind: 'tnt', x: 146, y: 124 },
      { kind: 'tnt', x: 334, y: 124 }
    ],
    gimmick: { type: 'border', dividerX: 240 },
    spawns: [
      { x: 64, y: 244, dir: 1 },
      { x: 416, y: 244, dir: -1 },
      { x: 122, y: 182, dir: 1 },
      { x: 358, y: 182, dir: -1 }
    ],
    crateZones: [76, 152, 328, 404]
  }
];

// ---------------------------------------------------------------------------
// 4. PIXEL-ART SPRITES (cowboys, hats, weapons, props)
//    All drawn from scratch as crisp pixel matrices.
// ---------------------------------------------------------------------------
function makeCowboyParts(id, pal) {
  // Base 14x10 torso, 12x8 legs, 12x9 head, 16x7 hat, 9x5 arm
  const skin = pal.skin || '#f2c19b';
  const skinD = pal.skinD || '#c98e68';
  const eye = '#1b1418';
  const shirt = pal.shirt;
  const shirtD = pal.shirtD;
  const vest = pal.vest || shirtD;
  const scarf = pal.scarf;
  const pants = pal.pants;
  const pantsD = pal.pantsD;
  const boot = pal.boot || '#4a2b18';
  const hat = pal.hat;
  const hatD = pal.hatD;
  const band = pal.band;
  const hair = pal.hair || '#4d301c';

  const parts = {};

  // Hat (distinct silhouette per cowboy!)
  if (id === 'bandito') {
    // Wide sombrero
    parts[id + '_hat'] = {
      palette: { h: hat, d: hatD, b: band },
      rows: [
        '.....hhhhh......',
        '....hhhhhhh.....',
        '....hbbbbbhh....',
        '.hhhhhhhhhhhhhh.',
        'dddddddddddddddd'
      ]
    };
  } else if (id === 'prospector') {
    // Bowler hat
    parts[id + '_hat'] = {
      palette: { h: hat, d: hatD, b: band },
      rows: [
        '.....hhhhh......',
        '....hhhhhhh.....',
        '...hhhhhhhhh....',
        '...hbbbbbbbh....',
        '..ddddddddddd...'
      ]
    };
  } else if (id === 'calamity') {
    // Feathered hat
    parts[id + '_hat'] = {
      palette: { h: hat, d: hatD, b: band, f: '#ff70a6' },
      rows: [
        '....ff..........',
        '.....fhhhhh.....',
        '....hhhhhhh.....',
        '...hbbbbbbbh....',
        '.dddddddddddddd.'
      ]
    };
  } else if (id === 'sheriff') {
    // Tall sheriff hat with gold star
    parts[id + '_hat'] = {
      palette: { h: hat, d: hatD, b: band, s: '#ffe860' },
      rows: [
        '....hhh.hhh.....',
        '....hhhsbhh.....',
        '....hhhhhhh.....',
        '....hbbbbbh.....',
        '.dddddddddddddd.'
      ]
    };
  } else {
    // Classic tall Stetson (The Kid & Red Vest)
    parts[id + '_hat'] = {
      palette: { h: hat, d: hatD, b: band },
      rows: [
        '....hhh.hhh.....',
        '....hhhhhhh.....',
        '....hhhhhhh.....',
        '....hbbbbbh.....',
        '.dddddddddddddd.'
      ]
    };
  }

  // Head (with optional mustache/beard)
  const headRows = id === 'sheriff' ? [
    '...hhhhh....',
    '..hssssss...',
    '..hssesss...',
    '..hssssss...',
    '..hsmmmmms..',
    '...dmmmmmd..',
    '...ccccccc..'
  ] : id === 'prospector' ? [
    '...hhhhh....',
    '..hssssss...',
    '..hssesss...',
    '..hsrrrrrs..',
    '..hrrrrrrs..',
    '...rrrrrr...',
    '....rrrr....'
  ] : id === 'bandito' ? [
    '...hhhhh....',
    '..hssssss...',
    '..hssesss...',
    '..hccccccs..',
    '..hccccccs..',
    '...cccccc...',
    '...cccccc...'
  ] : [
    '...hhhhh....',
    '..hssssss...',
    '..hssesss...',
    '..hssssss...',
    '...dssssd...',
    '...cccccc...',
    '....cccc....'
  ];

  parts[id + '_head'] = {
    palette: { h: hair, s: skin, d: skinD, e: eye, c: scarf, m: '#d4d8df', r: '#c44b24' },
    rows: headRows
  };

  // Torso (poncho for bandito, vest for redvest, duster for calamity, shirt for others)
  const torsoRows = id === 'bandito' ? [
    '..vvvvvvvv..',
    '.vvvssssvvv.',
    '.vvvvvvvvvv.',
    '.vssssssssv.',
    'vvvvvvvvvvvv',
    'dsvvvvvvvvsd',
    '.ddvvvvvvdd.'
  ] : id === 'redvest' ? [
    '..svvvvvvs..',
    '.ssvvvvvvss.',
    '.ssvssssvss.',
    '.ssvvvvvvss.',
    '..svvvvvvs..',
    '..dbbbbbbd..',
    '..dddddddd..'
  ] : [
    '..svvvvvvs..',
    '.ssvvvvvvss.',
    '.ssvvvvvvss.',
    '.ssvssssvss.',
    '..svvvvvvs..',
    '..dbbbbbbd..',
    '..dddddddd..'
  ];

  parts[id + '_torso'] = {
    palette: { s: shirt, d: shirtD, v: vest, b: '#e0b048' },
    rows: torsoRows
  };

  // Legs (2 poses: stand/stride)
  parts[id + '_legs_idle'] = {
    palette: { p: pants, d: pantsD, b: boot, s: '#f5d04c' },
    rows: [
      '..pppppppp..',
      '..pppddppp..',
      '..pp....pp..',
      '..pp....pp..',
      '.sbb....bbs.',
      '.bbb....bbb.'
    ]
  };
  parts[id + '_legs_run1'] = {
    palette: { p: pants, d: pantsD, b: boot, s: '#f5d04c' },
    rows: [
      '..pppppppp..',
      '.ppp....ppp.',
      '.pp......pp.',
      'sbb......pp.',
      'bbb......bbs',
      '.........bbb'
    ]
  };
  parts[id + '_legs_run2'] = {
    palette: { p: pants, d: pantsD, b: boot, s: '#f5d04c' },
    rows: [
      '..pppppppp..',
      '...pppppp...',
      '...pp..pp...',
      '..pp....pp..',
      '..bb....bb..',
      '.bbb....bbb.'
    ]
  };

  // Arm
  parts[id + '_arm'] = {
    palette: { s: shirt, d: shirtD, k: skin },
    rows: [
      'sssskk',
      'ddddkk',
      '.ddd..'
    ]
  };

  return parts;
}

const parts = {};
const cowboyPalettes = {
  kid: { shirt: '#f2e4c4', shirtD: '#c7b089', vest: '#c7b089', scarf: '#d93829', pants: '#45618c', pantsD: '#2d4163', hat: '#d9b16e', hatD: '#9e783f', band: '#733822', hair: '#5e3a1e' },
  redvest: { shirt: '#f5d04c', shirtD: '#c99c2a', vest: '#d93026', scarf: '#99221c', pants: '#3b6db3', pantsD: '#254a7d', hat: '#b88248', hatD: '#7d5329', band: '#d93026', hair: '#3d2516' },
  sheriff: { shirt: '#4c9e59', shirtD: '#316e3b', vest: '#3a7a44', scarf: '#d93829', pants: '#4f463d', pantsD: '#332d27', hat: '#8c6943', hatD: '#5e4429', band: '#2e221b', hair: '#c5ccd4' },
  bandito: { shirt: '#e6d8f2', shirtD: '#663494', vest: '#8c44c7', scarf: '#f0eef8', pants: '#302b38', pantsD: '#1e1a24', hat: '#292430', hatD: '#16131a', band: '#d94c8a', hair: '#1c1821' },
  prospector: { shirt: '#99643d', shirtD: '#6b4226', vest: '#7d4d2c', scarf: '#d97832', pants: '#524438', pantsD: '#362c24', hat: '#6e5c4b', hatD: '#4a3d31', band: '#c97b3e', hair: '#c44b24' },
  calamity: { shirt: '#34b5b0', shirtD: '#217d79', vest: '#288f8a', scarf: '#2b2436', pants: '#3b374d', pantsD: '#252233', hat: '#4a3f54', hatD: '#2e2636', band: '#ff70a6', hair: '#382218' }
};

for (const c of cowboys) {
  Object.assign(parts, makeCowboyParts(c.id, cowboyPalettes[c.id]));
}

// Weapon sprites (held & pickup)
parts.wpn_revolver = {
  palette: { m: '#b5c2cc', d: '#667480', w: '#8c522b' },
  rows: [
    '..mmmmmm',
    '.mddddmm',
    '.wwm....',
    'ww......'
  ]
};
parts.wpn_dual = {
  palette: { m: '#d4e0e8', d: '#758594', w: '#a66232', g: '#ffe860' },
  rows: [
    '..mmmmmm',
    '.gddddmm',
    '.wwm....',
    '..mmmmmm',
    '.wwddddm'
  ]
};
parts.wpn_shotgun = {
  palette: { m: '#8c99a6', d: '#4f5a66', w: '#8c4f26', b: '#5c3116' },
  rows: [
    '...mmmmmmmmmm',
    'wwddddddddmmm',
    'bbwww........'
  ]
};
parts.wpn_rifle = {
  palette: { m: '#b8c8d4', d: '#5d6b78', w: '#9e5a2c', g: '#e0b048' },
  rows: [
    '....mmmmmmmmmmmm',
    'wwwggdddddddddd.',
    'www.............'
  ]
};
parts.wpn_dynamite = {
  palette: { r: '#e0362a', d: '#9e1f17', b: '#2b2626', f: '#ffe860', w: '#f2e4c4' },
  rows: [
    '.....f..',
    '....w...',
    '..rbrbr.',
    '..rdrdr.',
    '..rbrbr.',
    '..rdrdr.'
  ]
};
parts.wpn_golden = {
  palette: { g: '#fff064', d: '#d99e26', s: '#ffffff', w: '#f5f0e6' },
  rows: [
    '..gsgggggg',
    '.gddddddgg',
    '.wwg......',
    'ww........'
  ]
};

// Arena props
parts.prop_crate = {
  palette: { a: '#b87a42', b: '#8c5628', c: '#5c3618', d: '#d49a60' },
  rows: [
    'cccccccccccccccc',
    'cddddddddddddddc',
    'cdaaaabaaabaaadc',
    'cdaaabaabaaabddc',
    'cdabaaabaaabaadc',
    'cdbaaaaabaaaabdc',
    'cdaaaaaabaaaaadc',
    'cddddddddddddddc',
    'cdaaaaaabaaaaadc',
    'cdbaaaaabaaaabdc',
    'cdabaaabaaabaadc',
    'cdaaabaabaaabddc',
    'cdaaaabaaabaaadc',
    'cbbbbbbbbbbbbbbc',
    'cbbbbbbbbbbbbbbc',
    'cccccccccccccccc'
  ]
};

parts.prop_weapon_crate = {
  palette: { a: '#d49a42', b: '#9e6822', c: '#4a2b10', g: '#fff064', r: '#d93829' },
  rows: [
    'cccccccccccccc',
    'cggggggggggggc',
    'cgaaaarraaaagc',
    'cgaaaarraaaagc',
    'cgaarrrrrraagc',
    'cgaarrrrrraagc',
    'cgaaaarraaaagc',
    'cgaaaarraaaagc',
    'cbbbbbbbbbbbbc',
    'cccccccccccccc'
  ]
};

parts.prop_tnt = {
  palette: { r: '#d93829', d: '#8c1d14', m: '#4a525c', w: '#fff5d6', k: '#1c181a' },
  rows: [
    '..mmmmmmmmmm..',
    '.mrrrrrrrrrrm.',
    '.mrrrrrrrrrrm.',
    '.mddddddddddm.',
    '.mwwwwwwwwwwm.',
    '.mwkwwkwwkwwm.',
    '.mwkwwkkwkwwm.',
    '.mwkwwkwwkwwm.',
    '.mwwwwwwwwwwm.',
    '.mddddddddddm.',
    '.mrrrrrrrrrrm.',
    '.mrrrrrrrrrrm.',
    '.mddddddddddm.',
    '..mmmmmmmmmm..'
  ]
};

parts.prop_table = {
  palette: { a: '#a66838', b: '#734420', c: '#472812' },
  rows: [
    'cccccccccccccccccccccc',
    'caaaaaaaaaaaaaaaaaaaac',
    'cbbbbbbbbbbbbbbbbbbbbc',
    'cccccccccccccccccccccc',
    '..cbb............bbc..',
    '..cbb............bbc..',
    '..cbb............bbc..',
    '..cbb............bbc..',
    '..cbb............bbc..',
    '..ccc............ccc..'
  ]
};

parts.prop_hay = {
  palette: { a: '#e8c454', b: '#c4992d', c: '#8c6618', r: '#b53a28' },
  rows: [
    '.cccccccccccccc.',
    'caaaaraaaaraaaac',
    'cabbarabbarabbac',
    'caaaaraaaaraaaac',
    'cbbbbrbbbbrbbbbc',
    'caaaaraaaaraaaac',
    'cbbbbrbbbbrbbbbc',
    'caaaaraaaaraaaac',
    'cbbbbrbbbbrbbbbc',
    '.cccccccccccccc.'
  ]
};

parts.prop_cactus = {
  palette: { g: '#4da64c', d: '#2c6e2f', l: '#82d46e', s: '#e8e4c5' },
  rows: [
    '.....gggg.....',
    '....glggdg....',
    '....gldgdg..gg',
    'gg..glggdg.gld',
    'gld.glggdg.gld',
    'gld.glggdggld.',
    '.gldglggdgdd..',
    '..ggggggdg....',
    '....glggdg....',
    '....glggdg....',
    '....glggdg....',
    '....glggdg....',
    '....glggdg....',
    '....gddddg....'
  ]
};

parts.prop_bounty = {
  palette: { g: '#ffe860', d: '#c98e22', b: '#8c5618', r: '#d93829', s: '#ffffff' },
  rows: [
    '....gggg....',
    '...gddddg...',
    '....rrrr....',
    '..gggggggg..',
    '.ggsggggddg.',
    '.ggbggggddg.',
    '.ggbggggddg.',
    '.ggdddddddg.',
    '..dddddddd..'
  ]
};

parts.prop_star = {
  palette: { g: '#fff064', d: '#d9981e', s: '#ffffff' },
  rows: [
    '....g....',
    '...gsg...',
    'ggggsgggg',
    '.gggsggg.',
    '..ggggg..',
    '..ggdgg..',
    '.gg...gg.',
    'dd.....dd'
  ]
};

parts.prop_bell = {
  palette: { g: '#f2c84b', d: '#a6761c', s: '#fff4a8', k: '#3b2b18' },
  rows: [
    '.....kkkk.....',
    '....gggggg....',
    '...gsggggdg...',
    '...gsggggdg...',
    '..gsggggggdg..',
    '..gsggggggdg..',
    '.gsggggggggdg.',
    '.gggggggggggg.',
    'dddddddddddddd',
    '......kk......'
  ]
};

parts.prop_chandelier = {
  palette: { g: '#e0b048', d: '#8c621c', f: '#fff064', o: '#ff7828', w: '#fff5e0' },
  rows: [
    '..f.......f.......f..',
    '..o.......o.......o..',
    '..w.......w.......w..',
    '.ggg.....ggg.....ggg.',
    '..ggggggggggggggggg..',
    '....ddddgggggdddd....',
    '........ddddd........'
  ]
};

parts.prop_minecart = {
  palette: { m: '#7d8a96', d: '#475059', l: '#b5c2cc', g: '#ffe860', k: '#22262b' },
  rows: [
    '....gggggg....',
    '.llggggggggll.',
    'mmmmmmmmmmmmmm',
    'mddddddddddddm',
    'mmmmmmmmmmmmmm',
    '.mddddddddddm.',
    '..mddddddddm..',
    '..kk......kk..',
    '.kllk....kllk.',
    '..kk......kk..'
  ]
};

// Build rigs for each cowboy (w=16, h=22, anchor ox=8, oy=22 at feet)
const rigs = {};
for (const c of cowboys) {
  const id = c.id;
  rigs[id] = {
    w: 16,
    h: 22,
    ox: 8,
    oy: 22,
    parts: [
      { id: 'legs', part: id + '_legs_idle', x: 2, y: 16 },
      { id: 'torso', part: id + '_torso', x: 2, y: 10 },
      { id: 'head', part: id + '_head', x: 2, y: 4 },
      { id: 'hat', part: id + '_hat', x: 0, y: 0, isHat: true },
      { id: 'arm', part: id + '_arm', x: 8, y: 12 }
    ],
    anims: {
      idle: [
        { legs: [0, 0], torso: [0, 0], head: [0, 0], hat: [0, 0], arm: [0, 0] },
        { legs: [0, 0], torso: [0, 1], head: [0, 1], hat: [0, 1], arm: [0, 1] }
      ],
      run: [
        { legs: [0, 0], legsPart: id + '_legs_run1', torso: [0, -1], head: [0, -1], hat: [0, -1], arm: [1, -1] },
        { legs: [0, 0], legsPart: id + '_legs_run2', torso: [0, 0], head: [0, 0], hat: [0, 0], arm: [0, 0] },
        { legs: [0, 0], legsPart: id + '_legs_run1', torso: [0, -1], head: [0, -1], hat: [-1, -1], arm: [-1, -1] },
        { legs: [0, 0], legsPart: id + '_legs_idle', torso: [0, 0], head: [0, 0], hat: [0, 0], arm: [0, 0] }
      ],
      jump: [
        { legs: [0, -1], legsPart: id + '_legs_run1', torso: [0, -1], head: [0, -1], hat: [0, -2], arm: [1, -2] }
      ],
      crouch: [
        { legs: [0, 1], legsPart: id + '_legs_run2', torso: [0, 4], head: [0, 5], hat: [0, 5], arm: [1, 4] }
      ],
      roll: [
        { legs: [-2, 1], legsPart: id + '_legs_run1', torso: [0, 5], head: [2, 6], hat: [2, 6], arm: [2, 5] },
        { legs: [2, 1], legsPart: id + '_legs_run2', torso: [0, 6], head: [-2, 6], hat: [-2, 6], arm: [-2, 5] }
      ],
      shoot: [
        { legs: [0, 0], torso: [-1, 0], head: [-1, 0], hat: [-1, 0], arm: [2, -1] },
        { legs: [0, 0], torso: [0, 0], head: [0, 0], hat: [0, 0], arm: [0, 0] }
      ],
      hurt: [
        { legs: [0, 0], torso: [-1, 0], head: [-2, -1], hat: [-2, -2], arm: [-2, 0] }
      ],
      ko: [
        { legs: [-3, 3], legsPart: id + '_legs_run1', torso: [-1, 7], head: [2, 9], hat: [2, 9], arm: [1, 8] }
      ]
    }
  };
}

const sprites = { parts, rigs };

// ---------------------------------------------------------------------------
// 5. PROCEDURAL SFX RECIPES (identical renderer in JS & Processing)
// ---------------------------------------------------------------------------
const sfx = {
  rate: 22050,
  sounds: {
    ui_move: [{ w: 'sq', f: [440, 520], t: 0, d: 0.045, v: 0.22 }],
    ui_ok: [
      { w: 'sq', f: [523, 659], t: 0, d: 0.06, v: 0.28 },
      { w: 'sq', f: [659, 880], t: 0.055, d: 0.09, v: 0.28 }
    ],
    ui_back: [{ w: 'tri', f: [380, 220], t: 0, d: 0.09, v: 0.3 }],
    draw_beep: [{ w: 'sq', f: [660, 660], t: 0, d: 0.09, v: 0.3 }],
    draw_go: [
      { w: 'sq', f: [880, 1175], t: 0, d: 0.14, v: 0.35 },
      { w: 'tri', f: [440, 587], t: 0, d: 0.16, v: 0.25 }
    ],
    jump: [{ w: 'tri', f: [220, 480], t: 0, d: 0.1, v: 0.3 }],
    roll: [
      { w: 'noise', lp: [1600, 500], t: 0, d: 0.14, v: 0.32 },
      { w: 'tri', f: [260, 140], t: 0, d: 0.1, v: 0.2 }
    ],
    shoot_revolver: [
      { w: 'noise', lp: [3600, 420], t: 0, d: 0.13, v: 0.65 },
      { w: 'saw', f: [320, 75], t: 0, d: 0.08, v: 0.4 }
    ],
    shoot_dual: [
      { w: 'noise', lp: [4200, 600], t: 0, d: 0.09, v: 0.55 },
      { w: 'sq', f: [420, 110], t: 0, d: 0.06, v: 0.32 }
    ],
    shoot_shotgun: [
      { w: 'noise', lp: [2800, 220], t: 0, d: 0.24, v: 0.8 },
      { w: 'saw', f: [180, 45], t: 0, d: 0.18, v: 0.55 }
    ],
    shoot_rifle: [
      { w: 'noise', lp: [5000, 500], t: 0, d: 0.18, v: 0.72 },
      { w: 'saw', f: [560, 90], t: 0, d: 0.12, v: 0.45 }
    ],
    shoot_gold: [
      { w: 'noise', lp: [5200, 400], t: 0, d: 0.22, v: 0.7 },
      { w: 'sin', f: [1480, 880], t: 0, d: 0.28, v: 0.45 },
      { w: 'tri', f: [740, 440], t: 0.03, d: 0.25, v: 0.35 }
    ],
    empty_click: [{ w: 'sq', f: [1400, 900], t: 0, d: 0.025, v: 0.25 }],
    reload: [
      { w: 'sq', f: [900, 1100], t: 0, d: 0.03, v: 0.22 },
      { w: 'sq', f: [1050, 1250], t: 0.07, d: 0.03, v: 0.22 },
      { w: 'sq', f: [1200, 1450], t: 0.14, d: 0.04, v: 0.26 }
    ],
    ricochet: [
      { w: 'sin', f: [1950, 620], t: 0, d: 0.19, v: 0.36 },
      { w: 'tri', f: [2600, 900], t: 0, d: 0.12, v: 0.2 }
    ],
    throw_dyn: [{ w: 'tri', f: [340, 190], t: 0, d: 0.11, v: 0.3 }],
    fuse: [{ w: 'noise', lp: [4200, 2600], t: 0, d: 0.14, v: 0.22 }],
    explosion: [
      { w: 'noise', lp: [1800, 140], t: 0, d: 0.42, v: 0.9 },
      { w: 'saw', f: [120, 32], t: 0, d: 0.36, v: 0.6 }
    ],
    crate_drop: [{ w: 'tri', f: [540, 280], t: 0, d: 0.14, v: 0.25 }],
    crate_break: [
      { w: 'noise', lp: [2400, 480], t: 0, d: 0.14, v: 0.45 },
      { w: 'sq', f: [210, 85], t: 0, d: 0.09, v: 0.25 }
    ],
    pickup: [
      { w: 'sq', f: [520, 780], t: 0, d: 0.07, v: 0.3 },
      { w: 'sq', f: [780, 1040], t: 0.06, d: 0.1, v: 0.3 }
    ],
    hat_pop: [
      { w: 'tri', f: [420, 960], t: 0, d: 0.12, v: 0.35 },
      { w: 'sin', f: [740, 1180], t: 0.04, d: 0.1, v: 0.22 }
    ],
    hit: [
      { w: 'noise', lp: [2200, 360], t: 0, d: 0.1, v: 0.5 },
      { w: 'saw', f: [260, 90], t: 0, d: 0.09, v: 0.38 }
    ],
    ko: [
      { w: 'saw', f: [320, 62], t: 0, d: 0.28, v: 0.5 },
      { w: 'noise', lp: [2600, 240], t: 0, d: 0.24, v: 0.55 }
    ],
    bounty_pick: [
      { w: 'sin', f: [880, 1175], t: 0, d: 0.08, v: 0.35 },
      { w: 'sin', f: [1175, 1568], t: 0.07, d: 0.14, v: 0.35 }
    ],
    bell_clang: [
      { w: 'sin', f: [988, 972], t: 0, d: 0.45, v: 0.45 },
      { w: 'tri', f: [1976, 1940], t: 0, d: 0.32, v: 0.26 }
    ],
    chandelier: [
      { w: 'noise', lp: [3400, 420], t: 0, d: 0.28, v: 0.55 },
      { w: 'sin', f: [1320, 640], t: 0, d: 0.22, v: 0.3 }
    ],
    steam: [{ w: 'noise', lp: [3600, 900], t: 0, d: 0.3, v: 0.45 }],
    high_noon: [
      { w: 'sin', f: [294, 288], t: 0, d: 0.65, v: 0.55 },
      { w: 'tri', f: [587, 575], t: 0, d: 0.48, v: 0.32 }
    ],
    round_win: [
      { w: 'sq', f: [523, 523], t: 0, d: 0.09, v: 0.3 },
      { w: 'sq', f: [659, 659], t: 0.09, d: 0.09, v: 0.3 },
      { w: 'sq', f: [784, 784], t: 0.18, d: 0.18, v: 0.34 }
    ],
    match_win: [
      { w: 'sq', f: [523, 523], t: 0, d: 0.1, v: 0.32 },
      { w: 'sq', f: [659, 659], t: 0.1, d: 0.1, v: 0.32 },
      { w: 'sq', f: [784, 784], t: 0.2, d: 0.1, v: 0.32 },
      { w: 'sq', f: [1047, 1047], t: 0.3, d: 0.26, v: 0.36 }
    ]
  },
  events: {
    jump: { snd: 'jump' },
    roll: { snd: 'roll' },
    shoot_revolver: { snd: 'shoot_revolver' },
    shoot_dual: { snd: 'shoot_dual' },
    shoot_shotgun: { snd: 'shoot_shotgun' },
    shoot_rifle: { snd: 'shoot_rifle' },
    shoot_gold: { snd: 'shoot_gold' },
    empty_click: { snd: 'empty_click' },
    reload: { snd: 'reload' },
    ricochet: { snd: 'ricochet' },
    throw_dyn: { snd: 'throw_dyn' },
    fuse: { snd: 'fuse' },
    explosion: { snd: 'explosion' },
    crate_drop: { snd: 'crate_drop' },
    crate_break: { snd: 'crate_break' },
    pickup: { snd: 'pickup' },
    hat_pop: { snd: 'hat_pop' },
    hit: { snd: 'hit' },
    ko: { snd: 'ko' },
    bounty_pick: { snd: 'bounty_pick' },
    bell_clang: { snd: 'bell_clang' },
    chandelier: { snd: 'chandelier' },
    steam: { snd: 'steam' },
    high_noon: { snd: 'high_noon' },
    round_win: { snd: 'round_win' },
    match_win: { snd: 'match_win' },
    draw_beep: { snd: 'draw_beep' },
    draw_go: { snd: 'draw_go' }
  }
};

writeJson('weapons.json', weapons);
writeJson('cowboys.json', cowboys);
writeJson('arenas.json', arenas);
writeJson('sprites.json', sprites);
writeJson('sfx.json', sfx);
console.log('All Bounty Blast data files generated.');
