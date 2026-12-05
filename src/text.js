// Shared text, mode descriptions, controls, and CC BY 4.0 music attribution for Bounty Blast.
(function () {
  const root = typeof window !== 'undefined' ? window : global;
  const BB = root.BB = root.BB || {};

  BB.text = {
    title: 'BOUNTY BLAST',
    subtitle: '1-4 PLAYER WILD WEST ARENA SHOOTER',
    tagline: 'Inspired by Job-SJ/Cowboyspel',
    modes: [
      { id: 'showdown', name: 'SHOWDOWN', desc: 'Last cowboy standing wins a Gold Star. First to target stars wins!' },
      { id: 'bounty', name: 'BOUNTY HUNT', desc: '2-minute shootout! Grab Gold Bounty Bags (+100g, +250g for leader).' },
      { id: 'duel', name: 'CLASSIC DUEL', desc: 'Cowboyspel tribute! Fight across the border line (1v1 or 2v2).' }
    ],
    menu: [
      'LOCAL PLAY',
      'ONLINE: HOST',
      'ONLINE: JOIN',
      'CONTROLS & CREDITS',
      'SOUND: ON'
    ],
    controls: [
      ['Keys 1', 'Arrows, Space=Shoot, R-Shift=Roll'],
      ['Keys 2', 'WASD, F=Shoot, G/L-Shift=Roll'],
      ['Keys 3', 'IJKL, H=Shoot, U=Roll'],
      ['Keys 4', 'Num4/6/8/5, Num0=Shoot, Num.=Roll'],
      ['Pads 1-4', 'Stick/D-Pad, A=Jump, X/RT=Shoot, B/RB=Roll'],
      ['Tips', 'Down+Jump drops through planks. Roll dodges bullets!']
    ],
    credits: [
      'Bounty Blast - 2D Wild West Arena Shooter',
      'Homage to Job-SJ/Cowboyspel ("Er zijn twee cowboys...")',
      'Music: "Corncob" Kevin MacLeod (incompetech.com)',
      'Licensed under Creative Commons: By Attribution 4.0 License',
      'http://creativecommons.org/licenses/by/4.0/'
    ]
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = BB;
})();
