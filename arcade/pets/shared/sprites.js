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

  /* ── Cats and dogs, painted with curves so they hold up at any size ──
     Drawn in a 64 × 64 box: a sitting pet seen from the front. The text maps above are only the fallback
     for a context without curves. `c` holds the pet's colors: c coat, d dark, l light, k outline, i iris. */
  function shape(ctx, c, fill, path, line) {
    ctx.beginPath(); path(ctx);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (line !== 0) { ctx.strokeStyle = c.k; ctx.lineWidth = line || 2.2; ctx.stroke(); }
  }
  const oval = (x, y, rx, ry, a) => ctx => ctx.ellipse(x, y, rx, ry, a || 0, 0, Math.PI * 2);
  function eyes(ctx, c, dx, y, r) {
    [-1, 1].forEach(s => {
      shape(ctx, c, c.i, oval(32 + s * dx, y, r, r * 1.08), 1.4);
      shape(ctx, c, c.e, oval(32 + s * dx, y + 0.2, r * c.pupil, r * 0.86), 0);
      shape(ctx, c, c.w, oval(32 + s * dx - r * 0.32, y - r * 0.38, r * 0.3, r * 0.3), 0);
    });
  }
  function sitting(ctx, c) {      // haunches, chest, front legs and paws, shared by both
    shape(ctx, c, c.c, g => { g.moveTo(23, 32); g.bezierCurveTo(17, 41, 11, 50, 13, 58); g.quadraticCurveTo(14, 62, 20, 62); g.lineTo(44, 62); g.quadraticCurveTo(50, 62, 51, 58); g.bezierCurveTo(53, 50, 47, 41, 41, 32); g.closePath(); });
    shape(ctx, c, c.l, g => { g.moveTo(26, 34); g.quadraticCurveTo(24, 44, 28, 51); g.lineTo(36, 51); g.quadraticCurveTo(40, 44, 38, 34); g.closePath(); }, 0);
    shape(ctx, c, null, g => { g.moveTo(15, 55); g.quadraticCurveTo(17, 47, 23, 50); g.moveTo(49, 55); g.quadraticCurveTo(47, 47, 41, 50); }, 1.6);
    [-1, 1].forEach(s => {
      shape(ctx, c, c.c, g => { g.moveTo(32 + s * 1, 47); g.lineTo(32 + s * 1, 60); g.quadraticCurveTo(32 + s * 1, 62.5, 32 + s * 4, 62.5); g.lineTo(32 + s * 7, 62.5); g.quadraticCurveTo(32 + s * 10, 62.5, 32 + s * 9.4, 59); g.lineTo(32 + s * 8, 47); }, 1.8);
      shape(ctx, c, c.l, oval(32 + s * 5.3, 60.4, 3.6, 1.9), 0);
      shape(ctx, c, c.l, oval(32 + s * 14, 60.6, 4.4, 2.1), 1.5);
    });
  }
  const PETS = {
    cat(ctx, c) {
      shape(ctx, c, null, g => { g.moveTo(47, 58); g.bezierCurveTo(62, 60, 63, 46, 56, 41); }, 8);
      ctx.strokeStyle = c.d; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(47, 58); ctx.bezierCurveTo(62, 60, 63, 46, 56, 41); ctx.stroke();
      sitting(ctx, c);
      [-1, 1].forEach(s => {
        shape(ctx, c, c.c, g => { g.moveTo(32 + s * 16, 21); g.quadraticCurveTo(32 + s * 18, 8, 32 + s * 15.5, 2); g.quadraticCurveTo(32 + s * 9, 5, 32 + s * 4, 11); g.closePath(); });
        shape(ctx, c, c.p, g => { g.moveTo(32 + s * 13.6, 14); g.quadraticCurveTo(32 + s * 14.8, 9, 32 + s * 13.8, 6); g.quadraticCurveTo(32 + s * 10.4, 8, 32 + s * 8, 11.5); g.closePath(); }, 0);
      });
      shape(ctx, c, c.c, g => { g.moveTo(32, 9.5); g.bezierCurveTo(43, 9.5, 49.5, 15, 49.5, 23); g.bezierCurveTo(49.5, 32, 41, 37, 32, 37); g.bezierCurveTo(23, 37, 14.5, 32, 14.5, 23); g.bezierCurveTo(14.5, 15, 21, 9.5, 32, 9.5); g.closePath(); });
      ctx.strokeStyle = c.d; ctx.lineWidth = 2; ctx.beginPath();     // tabby marks
      [[32, 11, 32, 16.5], [27.4, 11.6, 28, 16], [36.6, 11.6, 36, 16], [16.6, 25.5, 20.4, 26], [47.4, 25.5, 43.6, 26]].forEach(([a, b, x, y]) => { ctx.moveTo(a, b); ctx.lineTo(x, y); }); ctx.stroke();
      shape(ctx, c, c.l, oval(32, 31.4, 7.6, 4.8), 0);
      eyes(ctx, c, 8, 23, 4.5);
      shape(ctx, c, c.p, g => { g.moveTo(29.8, 28); g.lineTo(34.2, 28); g.lineTo(32, 30.4); g.closePath(); }, 1);
      shape(ctx, c, null, g => { g.moveTo(28, 31.6); g.quadraticCurveTo(30.4, 34, 32, 31); g.quadraticCurveTo(33.6, 34, 36, 31.6); }, 1.3);
      shape(ctx, c, null, g => { [-1, 1].forEach(s => { g.moveTo(32 + s * 10, 30); g.lineTo(32 + s * 20, 28.6); g.moveTo(32 + s * 10, 32); g.lineTo(32 + s * 19, 33.6); }); }, 0.8);
    },
    dog(ctx, c) {
      shape(ctx, c, null, g => { g.moveTo(47, 57); g.quadraticCurveTo(57, 56, 59, 45); }, 8);
      ctx.strokeStyle = c.c; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(47, 57); ctx.quadraticCurveTo(57, 56, 59, 45); ctx.stroke();
      sitting(ctx, c);
      shape(ctx, c, c.c, g => { g.moveTo(32, 5); g.bezierCurveTo(42, 5, 47, 11, 46.5, 20); g.bezierCurveTo(46, 30, 41, 38, 32, 38); g.bezierCurveTo(23, 38, 18, 30, 17.5, 20); g.bezierCurveTo(17, 11, 22, 5, 32, 5); g.closePath(); });
      shape(ctx, c, c.l, g => { g.moveTo(32, 7); g.quadraticCurveTo(35.4, 15, 35, 21); g.lineTo(29, 21); g.quadraticCurveTo(28.6, 15, 32, 7); g.closePath(); }, 0);
      [-1, 1].forEach(s => shape(ctx, c, c.d, g => { g.moveTo(32 + s * 9, 6.6); g.bezierCurveTo(32 + s * 18, 5, 32 + s * 24, 14, 32 + s * 21.5, 28); g.bezierCurveTo(32 + s * 20.5, 33, 32 + s * 14.5, 32, 32 + s * 14, 26); g.quadraticCurveTo(32 + s * 14.4, 15, 32 + s * 9, 6.6); g.closePath(); }));
      shape(ctx, c, c.t, g => { g.moveTo(29.4, 34); g.lineTo(29.4, 38.6); g.quadraticCurveTo(32, 43, 34.6, 38.6); g.lineTo(34.6, 34); g.closePath(); }, 1.3);
      shape(ctx, c, c.l, oval(32, 29.6, 8.4, 7), 1.5);
      eyes(ctx, c, 7.4, 19, 3.5);
      shape(ctx, c, c.e, g => { g.moveTo(27.6, 24.6); g.quadraticCurveTo(32, 22.6, 36.4, 24.6); g.quadraticCurveTo(35.6, 28.8, 32, 29.4); g.quadraticCurveTo(28.4, 28.8, 27.6, 24.6); g.closePath(); }, 1);
      shape(ctx, c, c.w, oval(30.6, 25.2, 1.2, 0.7), 0);
      shape(ctx, c, null, g => { g.moveTo(32, 29.4); g.lineTo(32, 32); g.moveTo(26.6, 32.4); g.quadraticCurveTo(29.6, 35.6, 32, 32); g.quadraticCurveTo(34.4, 35.6, 37.4, 32.4); }, 1.3);
    }
  };
  SP.PETS = PETS;
  SP.drawPet = function (ctx, name, x, y, size, opts) {
    const base = opts.coat || SP.DEFAULT_COAT[name], own = opts.pal || {};
    const pal = Object.assign({}, SP.PAL, SP.coatShades(base), own);
    pal.i = own.e || (name === 'cat' ? '#9fd65a' : '#6b3f22'); pal.t = own.p || '#e8718b'; pal.pupil = name === 'cat' ? 0.46 : 0.62;
    ctx.save(); ctx.translate(x, y); ctx.scale(size / 64, size / 64); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    PETS[name](ctx, pal); ctx.restore();
  };

  /* Draw a sprite onto a 2D canvas context at (x, y), each map pixel `scale` screen pixels.
     opts.img: a loaded portrait of the real pet, drawn in place of the cat or dog. */
  SP.draw = function (ctx, name, x, y, scale, opts) {
    opts = opts || {};
    const map = SP.MAPS[name]; if (!map) return;
    if (PETS[name] && opts.img) return SP.portrait(ctx, opts.img, x, y, 16 * scale);
    if (PETS[name] && ctx.bezierCurveTo) return SP.drawPet(ctx, name, x, y, 16 * scale, opts);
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
  /* A pet's portrait in a square box, whole and never stretched. Big pictures shrink smoothly; small pixel art stays crisp. */
  SP.portrait = function (ctx, img, x, y, size) {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = size / Math.max(w, h);
    const was = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = Math.max(w, h) > 64; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, x + (size - w * k) / 2, y + (size - h * k) / 2, w * k, h * k);
    ctx.imageSmoothingEnabled = was;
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
