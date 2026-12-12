/* Volta's Arcade — the art for each cabinet: the typeface on its marquee and the pixel-art
   poster on its screen. Each poster is a small 16-bit scene (96 x 72 pixels) painted once on a
   canvas: banded, dithered skies like an old console, shaded ground, and the game's own sprites.
   The posters are decoration only and hidden from screen readers; the cabinet's words carry the meaning.
   To give a new game its art, add it to FONTS and POSTERS (a game with no poster gets a plain one). */
(function (root, factory) {
  const A = factory(root.VA_SPRITES || (typeof require === 'function' ? require('./sprites.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = A;
  else root.VA_ART = A;
})(typeof self !== 'undefined' ? self : this, function (SP) {
  'use strict';

  // Every game's marquee and screen title has its own typeface (all SIL Open Font License, in ../fonts).
  // size is a multiplier, because some pixel faces run small or wide.
  const FONTS = {
    'starmatic':            { family: 'Sixtyfour', size: .95 },
    'pets':                 { family: 'Jersey 10', size: 1.45 },
    'pollinator-maze':      { family: 'Silkscreen', weight: 700, size: .9 },
    'right-plant':          { family: 'Tiny5', weight: 700, size: 1.1 },
    'guess-the-guests':     { family: 'Pixelify Sans', weight: 700, size: 1.1 },
    'study-flip':           { family: 'VT323', size: 1.55 },
    'name-that-plant':      { family: 'Micro 5', size: 1.75 },
    'sci-name-match':       { family: 'Courier Prime', weight: 700, size: 1.05 },
    'feature-quiz':         { family: 'DotGothic16', size: 1.15 },
    'what-blooms-next':     { family: 'Bebas Neue', size: 1.5 },
    'odd-one-out':          { family: 'Workbench', size: 1.15 },
    'pollinator-cards':     { family: 'Press Start 2P', size: .86 },
    'name-that-pollinator': { family: 'Jacquard 12', size: 1.6 }
  };

  const W = 96, H = 72;
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // A small pixel toolkit over a 2D canvas context.
  function kit(g) {
    const K = {
      px(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
      dot(x, y, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); },
      // Vertical bands from one colour to the next, blended with an ordered dither, like a console sky.
      sky(x, y, w, h, stops) {
        const n = stops.length - 1;
        for (let j = 0; j < h; j++) {
          const t = (j / Math.max(1, h - 1)) * n;
          const i = Math.min(n - 1, Math.floor(t)), f = t - i;
          for (let k = 0; k < w; k++) {
            const th = (BAYER[(y + j) & 3][(x + k) & 3] + .5) / 16;
            g.fillStyle = f > th ? stops[i + 1] : stops[i];
            g.fillRect(x + k, y + j, 1, 1);
          }
        }
      },
      // Fill a shape given as a test function, with a lit edge on top and a shaded one below.
      shape(x0, y0, x1, y1, inside, base, light, dark) {
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          if (!inside(x, y)) continue;
          let c = base;
          if (light && !inside(x, y - 1)) c = light;
          else if (dark && !inside(x, y + 1)) c = dark;
          K.dot(x, y, c);
        }
      },
      disc(cx, cy, r, base, light, dark) {
        K.shape(cx - r, cy - r, cx + r, cy + r, (x, y) => (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r + r * .6, base, light, dark);
      },
      // Rolling ground: a sine-y ridge with a light rim and dithered shade toward the bottom.
      hills(base, amp, freq, phase, cols) {
        for (let x = 0; x < W; x++) {
          const top = Math.round(base - amp * (.5 + .5 * Math.sin(x * freq + phase)) - amp * .3 * Math.sin(x * freq * 2.7 + phase * 1.3));
          for (let y = top; y < H; y++) {
            const d = y - top;
            let c = cols[1];
            if (d === 0) c = cols[0];
            else if (d > 6 && (BAYER[y & 3][x & 3] < Math.min(15, (d - 6) * 2))) c = cols[2];
            K.dot(x, y, c);
          }
        }
      },
      stars(n, maxY, rnd, cols) {
        for (let i = 0; i < n; i++) {
          const x = Math.floor(rnd() * W), y = Math.floor(rnd() * maxY), c = cols[i % cols.length];
          if (rnd() < .12) { K.dot(x, y - 1, c); K.dot(x - 1, y, c); K.dot(x + 1, y, c); K.dot(x, y + 1, c); }
          K.dot(x, y, rnd() < .5 ? '#ffffff' : c);
        }
      },
      // A sprite from sprites.js, at a whole-number scale.
      sprite(name, x, y, s, flip, pal) {
        const sp = SP && SP[name];
        if (!sp || !sp.rows) return;
        K.rows(sp.rows, pal || sp.pal, x, y, s, flip);
      },
      rows(rows, pal, x, y, s, flip) {
        s = s || 1;
        const w = rows[0].length;
        rows.forEach((row, j) => {
          for (let i = 0; i < w; i++) {
            const c = pal[row[i]];
            if (!c) continue;
            g.fillStyle = c;
            g.fillRect(Math.round(x) + (flip ? w - 1 - i : i) * s, Math.round(y) + j * s, s, s);
          }
        });
      },
      // A sprite with a dark one-pixel shadow down and right, so it lifts off the scene.
      lifted(name, x, y, s, flip, shadow) {
        const sp = SP && SP[name];
        if (!sp) return;
        const sh = {};
        Object.keys(sp.pal).forEach(k => { sh[k] = shadow || 'rgba(10,6,24,.55)'; });
        K.rows(sp.rows, sh, x + s, y + s, s, flip);
        K.rows(sp.rows, sp.pal, x, y, s, flip);
      },
      flower(x, y, petal, centre, stem) {
        K.px(x, y + 2, 1, 4, stem || '#2f7a3a');
        K.dot(x - 1, y, petal); K.dot(x + 1, y, petal); K.dot(x, y - 1, petal); K.dot(x, y + 1, petal);
        K.dot(x, y, centre);
      },
      pine(x, base, h, dark, mid, light) {
        K.px(x, base - 2, 1, 3, '#3a2414');
        for (let r = 0; r < h; r++) {
          const half = Math.floor(r * .45) - (r % 3 === 0 && r > 2 ? 1 : 0), y = base - 2 - h + r;
          K.px(x - half, y, half * 2 + 1, 1, mid);
          if (half > 0) { K.dot(x - half, y, light); K.dot(x + half, y, dark); }
          if (half > 1 && r % 3 === 2) K.px(x + 1, y, half, 1, dark);
        }
      },
      // A plain card: white face, dark rim, a little shadow.
      card(x, y, w, h, face, rim) {
        K.px(x + 2, y + 2, w, h, 'rgba(10,6,24,.45)');
        K.px(x, y, w, h, rim || '#14101c');
        K.px(x + 1, y + 1, w - 2, h - 2, face || '#fbf7ff');
      },
      line(x0, y0, x1, y1, c, dash) {
        const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
        let err = dx + dy, n = 0;
        for (;;) {
          if (!dash || (n++ % (dash * 2)) < dash) K.dot(x0, y0, c);
          if (x0 === x1 && y0 === y1) break;
          const e2 = 2 * err;
          if (e2 >= dy) { err += dy; x0 += sx; }
          if (e2 <= dx) { err += dx; y0 += sy; }
        }
      }
    };
    return K;
  }

  // Little grids drawn just for the posters.
  const BEE = { pal: { k: '#14101c', y: '#f5c842', w: '#e8f4ff' }, rows: [
    '..ww.ww..', '..wwkww..', '.kyykyyk.', 'kyykyykyk', '.kyykyyk.', '..k...k..'] };
  const BUTTERFLY = { pal: { k: '#14101c', o: '#f08a24', y: '#ffd35a', w: '#ffffff' }, rows: [
    'kk.....kk', 'kook.kook', 'koyokoyok', 'koook.ook', '.kokkkok.', '.koo.ook.', '..kk.kk..'] };
  const CAT = { pal: { k: '#14101c', c: '#e08a3c', d: '#a8582a', p: '#f08cae', w: '#fff3d6' }, rows: [
    'k...k.......', 'kck.kck.....', 'kcckcck.....', 'kccccck...k.', 'kwckcwk..kck', 'kcpcpck..kck',
    '.kccck..kcck.', '.kcccckkcck..', '.kccccccck...', '.kcdccdcck...', '.kk.kk.kk....'] };
  const HEART = { pal: { k: '#14101c', r: '#ff4d6d', w: '#ffd1da' }, rows: [
    '.kk.kk.', 'krwkrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'] };
  const MOON = { pal: { m: '#fff3c4', s: '#e2d18e' }, rows: [
    '..mmmm..', '.mmmmsm.', 'mmmmmmsm', 'mmsmmmmm', 'mmmmmmmm', 'mmmmmsmm', '.mmmmmm.', '..mmmm..'] };
  const FOGGER = { pal: { k: '#14101c', g: '#9a96a8', d: '#6a6680', w: '#d9d6e6', r: '#ff4d4d' }, rows: [
    '...kkkk...', '..kwwggk..', '.kwgggggk.', 'kgggrggrgk', 'kggggggggk', '.kddddddk.', '..k.k.k...'] };

  const POSTERS = {
    'starmatic'(K, rnd) {
      K.sky(0, 0, W, H, ['#050a1e', '#0a1736', '#0b2f4a', '#0b5d59']);
      K.stars(70, H - 10, rnd, ['#bfe0ff', '#fff1a8', '#a8dcd8']);
      // a constellation, joined by faint dotted lines
      const pts = [[14, 18], [27, 10], [41, 22], [55, 13], [70, 26], [83, 16]];
      for (let i = 1; i < pts.length; i++) K.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], '#5fd3c9', 1);
      pts.forEach(([x, y]) => { K.dot(x, y, '#ffffff'); K.dot(x - 1, y, '#fff1a8'); K.dot(x + 1, y, '#fff1a8'); K.dot(x, y - 1, '#fff1a8'); K.dot(x, y + 1, '#fff1a8'); });
      // a ringed planet low on the left
      K.disc(18, 56, 9, '#139a93', '#5fd3c9', '#0b5d59');
      K.line(4, 60, 32, 52, '#f5c842'); K.line(4, 61, 32, 53, '#c99a2a');
      K.lifted('star', 52, 32, 2, false);
    },
    'pets'(K, rnd) {
      K.sky(0, 0, W, H, ['#3a8fd0', '#6fb7e6', '#b9e3f5']);
      K.disc(82, 11, 6, '#ffd35a', '#fff6b0', '#f0a830');
      K.hills(52, 6, .08, 1, ['#8fd16a', '#3f8f4a', '#24593a']);
      // the rescue's front fence
      for (let x = 2; x < W; x += 6) { K.px(x, 44, 3, 10, '#fbf7ff'); K.dot(x + 1, 43, '#fbf7ff'); K.px(x + 2, 45, 1, 9, '#c9c3e6'); }
      K.px(0, 47, W, 1, '#c9c3e6'); K.px(0, 51, W, 1, '#c9c3e6');
      K.lifted('dog', 12, 34, 2, false);
      K.rows(CAT.rows, CAT.pal, 60, 44, 2, true);
      K.rows(HEART.rows, HEART.pal, 47, 22, 2);
      K.rows(HEART.rows, HEART.pal, 40, 10, 1);
      K.rows(HEART.rows, HEART.pal, 60, 14, 1);
    },
    'pollinator-maze'(K, rnd) {
      K.px(0, 0, W, H, '#d9c38e');
      // hedge walls on an 8-pixel grid, each with a lit top and a shadow on the path
      const cols = 12, rows = 9, cell = 8;
      const wall = [];
      for (let j = 0; j < rows; j++) { wall.push([]); for (let i = 0; i < cols; i++) wall[j].push(i === 0 || j === 0 || i === cols - 1 || j === rows - 1 || (i % 2 === 0 && j % 2 === 0) || (rnd() < .28 && (i % 2 === 0 || j % 2 === 0))); }
      wall[4][1] = wall[4][2] = wall[4][3] = false;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = i * cell, y = j * cell;
        if (wall[j][i]) {
          K.px(x, y, cell, cell, '#2f7a3a');
          K.px(x, y, cell, 2, '#5fae4c');
          for (let k = 0; k < 4; k++) K.dot(x + 1 + Math.floor(rnd() * 6), y + 2 + Math.floor(rnd() * 5), '#24593a');
        } else {
          for (let k = 0; k < 3; k++) K.dot(x + Math.floor(rnd() * cell), y + Math.floor(rnd() * cell), '#c4aa72');
          if (j > 0 && wall[j - 1][i]) K.px(x, y, cell, 2, '#a88f5a');
          if (rnd() < .22) K.flower(x + 4, y + 2, ['#ff9db8', '#f5c842', '#9a6ad6', '#ffffff'][Math.floor(rnd() * 4)], '#f08a24');
        }
      }
      K.lifted('hummingbird', 12, 30, 2, false);
      K.rows(FOGGER.rows, FOGGER.pal, 74, 50, 2);
    },
    'right-plant'(K, rnd) {
      K.sky(0, 0, W, H, ['#2b6fb0', '#4f8fc9', '#9fd3f5']);
      K.disc(16, 12, 7, '#ffd35a', '#fff6b0', '#f0a830');
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; K.dot(16 + Math.round(Math.cos(a) * 10), 12 + Math.round(Math.sin(a) * 10), '#fff6b0'); }
      // soil in layers: topsoil, clay, gravel
      K.px(0, 46, W, 4, '#6b4a2a'); K.px(0, 46, W, 1, '#8fd16a');
      K.px(0, 50, W, 10, '#8a5a32'); K.px(0, 60, W, 12, '#a87a4a');
      for (let i = 0; i < 60; i++) K.dot(Math.floor(rnd() * W), 50 + Math.floor(rnd() * 22), rnd() < .5 ? '#5e3620' : '#c49a68');
      K.lifted('house', 58, 18, 2, false);
      // roots reaching down under a shrub
      for (let r = 0; r < 4; r++) K.line(30, 47, 24 + r * 4, 58 + (r % 2) * 5, '#e9d6b0');
      K.rows(SP ? SP.plants.manzanita.rows : [], SP ? SP.plants.manzanita.pal : {}, 25, 36, 1);
      K.sprite('lupine', 42, 35, 1);
      for (let i = 0; i < 4; i++) K.px(46 + i * 9, 6 + (i % 2) * 4, 1, 3, '#bfe0ff');
    },
    'guess-the-guests'(K, rnd) {
      K.sky(0, 0, W, H, ['#173d22', '#2b5d2f', '#3f8f4a']);
      // a big flower in the middle
      const cx = 48, cy = 36;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; K.disc(cx + Math.round(Math.cos(a) * 11), cy + Math.round(Math.sin(a) * 11), 6, '#f6efd9', '#ffffff', '#d9c9b0'); }
      K.disc(cx, cy, 7, '#f5c842', '#fff6b0', '#c98a2a');
      for (let i = 0; i < 9; i++) K.dot(cx - 4 + Math.floor(rnd() * 9), cy - 4 + Math.floor(rnd() * 9), '#8a5a20');
      K.px(cx, cy + 18, 2, 20, '#2f7a3a'); K.px(cx + 2, cy + 24, 6, 3, '#5fae4c');
      // its guests
      K.rows(BEE.rows, BEE.pal, 10, 10, 2);
      K.lifted('ladybug', 70, 52, 1, false);
      K.rows(BUTTERFLY.rows, BUTTERFLY.pal, 72, 6, 2);
      K.lifted('hummingbird', 4, 46, 1, false);
    },
    'study-flip'(K, rnd) {
      K.sky(0, 0, W, H, ['#0b1f1c', '#0f2a27', '#16443f']);
      for (let y = 0; y < H; y += 6) for (let x = (y / 6) % 2 * 3; x < W; x += 6) K.dot(x, y, '#1d5a52');
      // a fan of cards: two face down, one turned over
      K.card(8, 14, 26, 36, '#22ac9c'); for (let i = 0; i < 4; i++) K.px(12, 20 + i * 7, 18, 3, '#1a8576');
      K.card(28, 10, 26, 36, '#22ac9c'); for (let i = 0; i < 4; i++) K.px(32, 16 + i * 7, 18, 3, '#1a8576');
      K.card(52, 18, 32, 44);
      K.sprite('poppy', 60, 22, 1);
      K.px(57, 46, 22, 2, '#14101c'); K.px(57, 51, 16, 2, '#6a6680'); K.px(57, 56, 19, 2, '#6a6680');
      // a curved arrow for the flip
      K.line(40, 52, 46, 58, '#ffe066'); K.line(46, 58, 52, 58, '#ffe066'); K.dot(51, 57, '#ffe066'); K.dot(51, 59, '#ffe066');
    },
    'name-that-plant'(K, rnd) {
      K.sky(0, 0, W, H, ['#2a1a4a', '#5b3a8f', '#c96fa0', '#f2a86a']);
      K.hills(48, 8, .07, 2, ['#9cc77f', '#5f9a4a', '#3d6e32']);
      K.hills(58, 5, .11, 0, ['#76b05e', '#3f8f4a', '#24593a']);
      // a field of poppies, smaller toward the back
      for (let i = 0; i < 40; i++) {
        const y = 46 + Math.floor(rnd() * 24), x = Math.floor(rnd() * W);
        if (y > 60) { K.px(x, y, 2, 2, '#f08a24'); K.dot(x, y, '#ffb35a'); } else K.dot(x, y, '#f08a24');
      }
      K.lifted('poppy', 12, 26, 2, false);
      // a speech bubble with a question
      K.px(50, 6, 36, 26, '#14101c'); K.px(51, 7, 34, 24, '#fbf7ff'); K.px(56, 32, 3, 3, '#14101c'); K.px(57, 31, 2, 2, '#fbf7ff');
      K.sprite('question', 61, 12, 1);
    },
    'sci-name-match'(K, rnd) {
      K.sky(0, 0, W, H, ['#1e2a28', '#2e2650', '#5b3a8f']);
      // two herbarium labels joined by a dotted line
      K.card(6, 12, 36, 48, '#f6efd9');
      K.sprite('lupine', 18, 18, 2);
      K.card(56, 20, 34, 30, '#f6efd9');
      for (let i = 0; i < 3; i++) K.px(60, 26 + i * 6, 26 - i * 5, 2, i === 0 ? '#5b3a8f' : '#6a6680');
      K.px(60, 44, 10, 2, '#9cc77f');
      K.line(42, 36, 56, 34, '#ffe066', 1);
      K.dot(42, 36, '#ffe066'); K.dot(56, 34, '#ffe066');
      K.stars(14, 10, rnd, ['#c9c3e6']);
    },
    'feature-quiz'(K, rnd) {
      K.sky(0, 0, W, H, ['#1b3a5c', '#2b6fb0', '#9fd3f5']);
      K.disc(74, 12, 7, '#ffd35a', '#fff6b0', '#f0a830');
      // a rain cloud
      [[14, 14, 6], [22, 11, 8], [32, 14, 6]].forEach(([x, y, r]) => K.disc(x, y, r, '#e8e6f4', '#ffffff', '#a99bc6'));
      K.px(10, 15, 26, 5, '#e8e6f4'); K.px(10, 20, 26, 1, '#a99bc6');
      for (let i = 0; i < 7; i++) K.px(12 + i * 4, 24 + (i % 2) * 4, 1, 3, '#bfe0ff');
      // soil and a thermometer
      K.hills(52, 3, .09, 0, ['#8fd16a', '#5a3420', '#3a2214']);
      K.sprite('sprouts', 40, 40, 1);
      K.px(84, 28, 5, 26, '#14101c'); K.px(85, 29, 3, 24, '#fbf7ff'); K.px(86, 36, 1, 16, '#d8402e'); K.px(84, 52, 5, 5, '#d8402e');
      K.sprite('question', 52, 24, 1);
    },
    'what-blooms-next'(K, rnd) {
      K.sky(0, 0, W, H, ['#4a90c8', '#7fc4e8', '#d9f0c8']);
      // a season strip: winter, spring, summer, fall
      ['#c9d8f0', '#9fe08a', '#f5c842', '#f08a24'].forEach((c, i) => K.px(i * 24, 0, 24, 4, c));
      K.hills(56, 2, .1, 0, ['#8fd16a', '#3f8f4a', '#24593a']);
      // four pots, each plant further into bloom
      for (let i = 0; i < 4; i++) {
        const x = 8 + i * 22, h = 6 + i * 6;
        K.px(x, 54, 12, 10, '#c2562d'); K.px(x - 1, 54, 14, 2, '#e07a4a'); K.px(x + 1, 63, 10, 1, '#8a3a1a');
        K.px(x + 5, 54 - h, 2, h, '#2f7a3a');
        if (i > 0) K.px(x + 7, 50 - h / 2, 3, 2, '#5fae4c');
        if (i > 1) K.flower(x + 6, 52 - h, '#f08ca6', '#ffe066');
        if (i > 2) { K.flower(x + 3, 46 - h / 2, '#f08ca6', '#ffe066'); K.flower(x + 9, 44 - h / 2, '#da5f79', '#ffe066'); }
      }
      // arrows from each pot to the next
      for (let i = 0; i < 3; i++) { const x = 22 + i * 22, y = 58; K.px(x, y, 4, 1, '#14101c'); K.dot(x + 2, y - 1, '#14101c'); K.dot(x + 2, y + 1, '#14101c'); }
    },
    'odd-one-out'(K, rnd) {
      K.sky(0, 0, W, H, ['#1a2550', '#2b3f7a', '#4a7fd4']);
      K.px(0, 54, W, 18, '#222244'); K.px(0, 54, W, 1, '#4a5a9a');
      // three alike and one that isn't
      const kinds = ['lupine', 'lupine', 'poppy', 'lupine'];
      kinds.forEach((k, i) => {
        const x = 6 + i * 22;
        if (k === 'poppy') { K.px(x - 3, 30, 18, 28, '#8fd16a'); K.px(x - 2, 31, 16, 26, '#2b3f7a'); }
        K.lifted(k, x, k === 'poppy' ? 38 : 36, k === 'poppy' ? 1 : 2, false);
      });
      // sparkles around the odd one
      [[46, 26], [70, 30], [44, 60], [72, 56]].forEach(([x, y]) => { K.dot(x, y, '#ffe066'); K.dot(x - 1, y, '#fff6b0'); K.dot(x + 1, y, '#fff6b0'); K.dot(x, y - 1, '#fff6b0'); K.dot(x, y + 1, '#fff6b0'); });
      K.stars(16, 22, rnd, ['#c9c3e6']);
    },
    'pollinator-cards'(K, rnd) {
      K.sky(0, 0, W, H, ['#a8dcd8', '#d9f0e8', '#f6efd9']);
      // a big leaf with a caterpillar on it
      K.shape(6, 26, 70, 66, (x, y) => { const u = (x - 38) / 32, v = (y - 46) / 18; return u * u + v * v <= 1 && y >= 30; }, '#3f8f4a', '#8fd16a', '#24593a');
      K.line(8, 46, 68, 46, '#24593a');
      for (let i = 0; i < 5; i++) K.line(18 + i * 10, 46, 24 + i * 10, 34 + (i % 2) * 2, '#24593a');
      K.lifted('caterpillar', 22, 36, 2, false);
      K.rows(BUTTERFLY.rows, BUTTERFLY.pal, 70, 8, 2);
      K.card(74, 38, 18, 26, '#fbf7ff'); K.px(77, 44, 12, 2, '#0e3b3a'); K.px(77, 49, 9, 2, '#6a8a88');
    },
    'name-that-pollinator'(K, rnd) {
      K.sky(0, 0, W, H, ['#0b1226', '#14223a', '#2b3f5a', '#2b5d6e']);
      K.stars(40, 40, rnd, ['#c9c3e6', '#fff3c4']);
      K.rows(MOON.rows, MOON.pal, 76, 6, 2);
      K.hills(60, 4, .09, 1, ['#2b5d6e', '#1a3a44', '#0e2228']);
      // evening primrose glowing pale, and the moth that comes to it
      for (let i = 0; i < 5; i++) K.flower(10 + i * 19, 56 - (i % 2) * 4, '#fff6c4', '#f5c842', '#2b6a4a');
      K.lifted('moth', 30, 18, 2, false, 'rgba(255,243,196,.25)');
    }
  };

  function paint(canvas, id, theme) {
    const g = canvas.getContext && canvas.getContext('2d');
    if (!g) return false;
    canvas.width = W; canvas.height = H;
    const K = kit(g);
    const rnd = rng(id.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7));
    const p = POSTERS[id];
    if (p) p(K, rnd);
    else {
      K.sky(0, 0, W, H, [theme.screen1, theme.screen2]);
      K.stars(30, H, rnd, ['#ffffff']);
    }
    return true;
  }


  /* ---------- Marquees ----------
     The lit sign across the top of each cabinet, like a real arcade marquee: rays bursting out
     from behind the game's name, the game's characters at each end, and sparkles. The name itself
     is real text set over it in the game's own face (hub.css), so it stays crisp and readable. */
  const MW = 128, MH = 40;
  const MARQUEES = {
    'starmatic':            { left: 'star', right: 'star', bits: ['#ffffff', '#fff3a0'] },
    'pets':                 { left: 'dog', right: CAT, bits: ['#ffffff', '#ff4d6d'] },
    'pollinator-maze':      { left: 'hummingbird', right: BEE, bits: ['#ffffff', '#f5c842'] },
    'right-plant':          { left: 'house', right: 'sprouts', bits: ['#fff6e6', '#8fd16a'] },
    'guess-the-guests':     { left: 'ladybug', right: BUTTERFLY, bits: ['#ffffff', '#f08a24'] },
    'study-flip':           { left: 'card', right: 'card', bits: ['#ffffff', '#c9f2ea'] },
    'name-that-plant':      { left: 'poppy', right: 'question', bits: ['#ffffff', '#ffd35a'] },
    'sci-name-match':       { left: 'lupine', right: 'card', bits: ['#ffffff', '#c9b3f0'] },
    'feature-quiz':         { left: 'sun', right: 'question', bits: ['#ffffff', '#bfe0ff'] },
    'what-blooms-next':     { left: 'sprouts', right: 'poppy', bits: ['#ffffff', '#f08a24'] },
    'odd-one-out':          { left: 'lupine', right: 'poppy', bits: ['#ffffff', '#ffd35a'] },
    'pollinator-cards':     { left: 'caterpillar', right: BUTTERFLY, bits: ['#ffffff', '#ffd35a'] },
    'name-that-pollinator': { left: 'moth', right: MOON, bits: ['#fff3c4', '#ffffff'] }
  };

  function hexRgb(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }
  function mix(a, b, t) {
    const x = hexRgb(a), y = hexRgb(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }

  // The colours of a game's name on its marquee: a bright face, a raised edge in the cabinet's trim,
  // and the dark outline every face sits in, so the name reads on any part of the art.
  const OUTLINE = '#0b0814';
  function logo(id, theme) {
    return { fill: mix(theme.marquee, '#ffffff', .72), edge: theme.trim, outline: OUTLINE };
  }

  function paintMarquee(canvas, id, theme) {
    const g = canvas.getContext && canvas.getContext('2d');
    if (!g) return false;
    canvas.width = MW; canvas.height = MH;
    const K = kit(g);
    const rnd = rng(id.split('').reduce((a, c) => (a * 17 + c.charCodeAt(0)) >>> 0, 3));
    const base = theme.marquee, light = mix(base, '#ffffff', .35), dark = mix(base, '#000000', .22), deep = mix(base, '#000000', .45);
    // rays bursting from behind the name, with a dithered glow at the centre
    const cx = MW / 2, cy = MH * .55;
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const a = Math.atan2(y - cy, (x - cx) * .55);
      const ray = Math.floor((a + Math.PI) / (Math.PI / 9)) % 2;
      const d = Math.hypot((x - cx) / MW, (y - cy) / MH);
      let c = ray ? base : dark;
      if (d < .32 && (BAYER[y & 3][x & 3] + .5) / 16 > d / .32) c = light;
      if (d > .55 && (BAYER[y & 3][x & 3] + .5) / 16 < (d - .55) * 3) c = deep;
      K.dot(x, y, c);
    }
    // sparkles
    const m = MARQUEES[id] || { bits: ['#ffffff'] };
    for (let i = 0; i < 14; i++) {
      const x = 4 + Math.floor(rnd() * (MW - 8)), y = 3 + Math.floor(rnd() * (MH - 6)), c = m.bits[i % m.bits.length];
      if (rnd() < .4) { K.dot(x, y - 1, c); K.dot(x - 1, y, c); K.dot(x + 1, y, c); K.dot(x, y + 1, c); }
      K.dot(x, y, '#ffffff');
    }
    // the game's characters at each end, standing out with a dark rim and a drop shadow
    const place = (art, right) => {
      const sp = typeof art === 'string' ? (SP && SP[art]) : art;
      if (!sp || !sp.rows) return;
      const s = Math.max(1, Math.min(2, Math.floor((MH - 8) / sp.rows.length)));
      const w = sp.rows[0].length * s, h = sp.rows.length * s;
      const x = right ? MW - 4 - w : 4, y = Math.round((MH - h) / 2) + 1;
      const rim = {}, shade = {};
      Object.keys(sp.pal).forEach(k => { rim[k] = OUTLINE; shade[k] = 'rgba(10,6,24,.45)'; });
      K.rows(sp.rows, shade, x + 2, y + 2, s, right);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) K.rows(sp.rows, rim, x + dx, y + dy, s, right);
      K.rows(sp.rows, sp.pal, x, y, s, right);
    };
    place(m.left, false);
    place(m.right, true);
    // a lit strip along the top and a shadow along the bottom, like a lightbox
    K.px(0, 0, MW, 1, light);
    K.px(0, MH - 1, MW, 1, deep);
    return true;
  }

  function fontStyle(id) {
    const f = FONTS[id];
    if (!f) return '';
    return "--f-family:'" + f.family + "';--f-weight:" + (f.weight || 400) + ';--f-size:' + f.size;
  }

  return { FONTS, POSTERS, MARQUEES, paint, paintMarquee, logo, fontStyle, mix, W, H, MW, MH };
});
