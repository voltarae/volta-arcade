/* Rescue Arcade — original pixel-art sprites, drawn from text maps.
   Each map lists the left half of the picture; it is mirrored to make the right half.
   Letters are colors (see PAL); "." is see-through. Coat letters c/d/l take the pet's color. */
(function (root, factory) {
  const SP = factory();
  if (typeof module === 'object' && module.exports) module.exports = SP;
  else root.SP = SP;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SP = {};
  const mirror = half => half.map(r => r + r.split('').reverse().join(''));

  SP.MAPS = {
    cat: mirror([
      '........',
      '..k.....',
      '.kck....',
      '.kpck...',
      '.kcckkkk',
      'kccccccc',
      'kcwecccc',
      'kcwecccc',
      'kccccccp',
      'kcllccck',
      '.kcccccc',
      '.kcccccc',
      'kcclcccc',
      'kcclcccc',
      'kccdcccc',
      '.kkkkkkk'
    ]),
    dog: mirror([
      '........',
      '...kkkkk',
      '..kccccc',
      '.kdkcccc',
      'kddkcccc',
      'kddkcwec',
      'kddkcwec',
      'kddkcccc',
      '.kdkccll',
      '..kkclkk',
      '...kcllp',
      '..kccccc',
      '.kcccccc',
      '.kcclccc',
      '.kcdcccc',
      '..kkkkkk'
    ]),
    officer: mirror([
      '...kkkkk',
      '..khhhhh',
      '.khhhhhy',
      'kkkkkkkk',
      '..ksssss',
      '..ksesss',
      '..ksssss',
      '...ksskk',
      '..kkuuuu',
      '.kuuuuuy',
      'kuuuuuuy',
      'ksuuuuuu',
      'k.kuuuuu',
      '..kuuuuk',
      '..kuuuk.',
      '..kkkkk.'
    ]),
    thief: mirror([
      '........',
      '...kkkkk',
      '..kbbbbb',
      '.kbbbbbb',
      '.kbbbbbb',
      '.kssssss',
      '.kmmmmmm',
      '.kmmwmmm',
      '.kssssss',
      '..ksskkk',
      '..krrrrr',
      '.kwwwwww',
      '.krrrrrr',
      '.kwwwwww',
      '..kdddk.',
      '..kkkk..'
    ]),
    home: mirror([
      '.......k',
      '......kr',
      '.....krr',
      '....krrr',
      '...krrrr',
      '..krrrrr',
      '.kkkkkkk',
      '..kwwwww',
      '..kwkkww',
      '..kwkyww',
      '..kwwwkd',
      '..kwwwkd',
      '..kwwwkd',
      '..kwwwkd',
      '..kkkkkk',
      '........'
    ]),
    treat: mirror(['....', '....', '..kk', '.kyy', '.kyy', '..kk', '....', '....']),
    toy: mirror(['..kk', '.krr', 'krrw', 'kwww', 'krrr', 'krrr', '.krr', '..kk']),
    collar: mirror(['.kkk', 'kooo', 'ko..', 'kooo', '.kkk', '...k', '..ky', '...k']),
    heart: mirror(['.kk.', 'krrk', 'krrr', 'krrr', '.krr', '..kr', '...k', '....'])
  };

  SP.PAL = {
    k: '#14101c', w: '#ffffff', e: '#14101c', p: '#f08cae',
    h: '#2f4f7a', u: '#3d5f8f', y: '#f5c842', s: '#e9b48a',      // animal control: blue uniform, gold badge
    b: '#3a2e46', m: '#111111', r: '#b8322b', d: '#3a3a48',        // thief: dark beanie, mask, striped shirt
    o: '#e8a623'
  };
  /* Each character can be recolored (for example the enemies in high contrast mode) */
  SP.coatShades = function (hex) {
    const n = parseInt(hex.replace('#', ''), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    const f = (k) => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1)))).toString(16).padStart(2, '0')).join('');
    return { c: hex, d: f(0.6), l: f(1.55) };
  };
  SP.DEFAULT_COAT = { cat: '#e08a3c', dog: '#a86b3c', other: '#8a7a6a' };

  /* Draw a map onto a 2D canvas context at (x, y), each map pixel `scale` screen pixels */
  SP.draw = function (ctx, name, x, y, scale, opts) {
    opts = opts || {};
    const map = SP.MAPS[name]; if (!map) return;
    const pal = Object.assign({}, SP.PAL, opts.coat ? SP.coatShades(opts.coat) : {}, opts.pal || {});
    for (let j = 0; j < map.length; j++) {
      const row = map[j];
      for (let i = 0; i < row.length; i++) {
        const ch = row[i]; if (ch === '.') continue;
        ctx.fillStyle = pal[ch] || '#ff00ff';
        ctx.fillRect(Math.round(x + i * scale), Math.round(y + j * scale), Math.ceil(scale), Math.ceil(scale));
      }
    }
  };
  SP.size = name => (SP.MAPS[name] ? SP.MAPS[name].length : 0);
  /* A small canvas with one sprite, for menus and legends */
  SP.canvas = function (name, px, opts) {
    const n = SP.size(name), c = document.createElement('canvas');
    c.width = n * px; c.height = n * px;
    SP.draw(c.getContext('2d'), name, 0, 0, px, opts);
    return c;
  };
  return SP;
});
