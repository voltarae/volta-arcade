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
      // Soft dithered clouds (a nebula, mist): fn gives a strength at each pixel, and the
      // three colours fill in as it rises, blended with the same ordered dither as the skies.
      cloud(x0, y0, w, h, fn, cols) {
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
          const v = fn(x, y) * cols.length;
          if (v <= 0) continue;
          let i = Math.floor(v);
          if (v - i > (BAYER[y & 3][x & 3] + .5) / 16) i++;
          if (i > 0) K.dot(x, y, cols[Math.min(cols.length, i) - 1]);
        }
      },
      // A dithered halo of light around a point.
      glow(cx, cy, r, c) {
        for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
          const d = Math.hypot(x - cx, y - cy) / r;
          if (d < 1 && (BAYER[y & 3][x & 3] + .5) / 16 > d * 1.15) K.dot(x, y, c);
        }
      },
      // A spiral galaxy: a bright core and two arms of stars winding out, tilted toward us.
      galaxy(cx, cy, r, rnd) {
        K.glow(cx, cy, Math.round(r * .75), '#5a2f9e');
        for (let arm = 0; arm < 2; arm++) for (let t = 0; t < 3 * Math.PI; t += .06) {
          const rr = 1.5 + t * r / (3 * Math.PI), a = t + arm * Math.PI;
          const x = Math.round(cx + Math.cos(a) * rr + (rnd() - .5) * 2), y = Math.round(cy + Math.sin(a) * rr * .55 + (rnd() - .5) * 1.5);
          const f = t / (3 * Math.PI);
          K.dot(x, y, f < .25 ? '#ffffff' : f < .5 ? '#ffc8f0' : f < .75 ? '#c08cff' : '#7a5ad6');
        }
        K.glow(cx, cy, 4, '#ffe8fa');
        K.px(cx - 1, cy, 3, 1, '#ffffff'); K.dot(cx, cy - 1, '#ffffff'); K.dot(cx, cy + 1, '#ffffff');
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

  // Starmatic: a small five-point star (lit and still dark), and the learner with a lantern.
  const STAR5 = { pal: { k: '#14101c', y: '#ffd35a', z: '#ffffff' }, rows: [
    '...k...', '..kyk..', 'kkyzykk', '.kyyyk.', '.kyyyk.', 'kyk.kyk', 'kk...kk'] };
  const STAR5DIM = { k: '#2a2858', y: '#6a6ab0', z: '#a8a8e0' };
  const HERO = { pal: { k: '#14101c', h: '#7a4ad6', s: '#e9b48a', e: '#14101c', c: '#d8402e', t: '#139a93', y: '#ffe066', b: '#4a2e1a' }, rows: [
    '...kkkk...', '..khhhhk..', '.khhhhhhk.', '.khssssk.k', '.ksessesky', '..kssssksk', '.kcktttksk', 'kcckttttk.',
    'kcktttttk.', 'kckttytk..', 'kcktttttk.', '.kktttttk.', '..kbk.kbk.', '..kbk.kbk.', '.kbbk.kbbk', '.kkkk.kkkk'] };
  // The Pet Game: the Rescue Run's own sprites (from pets/shared/sprites.js), so the cabinet shows the game.
  const half = rows => rows.map(r => r + r.split('').reverse().join(''));
  const PETPAL = { k: '#14101c', w: '#ffffff', e: '#14101c', p: '#f08cae', h: '#2f4f7a', u: '#3d5f8f', y: '#f5c842',
    s: '#e9b48a', b: '#3a2e46', m: '#111111', r: '#b8322b', d: '#3a3a48', o: '#e8a623' };
  const DOGPAL = Object.assign({}, PETPAL, { c: '#f2b134', d: '#9c6326', l: '#fff3d6' });
  const PDOG = half(['........', '...kkkkk', '..kccccc', '.kdkcccc', 'kddkcccc', 'kddkcwec', 'kddkcwec', 'kddkcccc',
    '.kdkccll', '..kkclkk', '...kcllp', '..kccccc', '.kcccccc', '.kcclccc', '.kcdcccc', '..kkkkkk']);
  const OFFICER = half(['...kkkkk', '..khhhhh', '.khhhhhy', 'kkkkkkkk', '..ksssss', '..ksesss', '..ksssss', '...ksskk',
    '..kkuuuu', '.kuuuuuy', 'kuuuuuuy', 'ksuuuuuu', 'k.kuuuuu', '..kuuuuk', '..kuuuk.', '..kkkkk.']);
  const THIEF = half(['........', '...kkkkk', '..kbbbbb', '.kbbbbbb', '.kbbbbbb', '.kssssss', '.kmmmmmm', '.kmmwmmm',
    '.kssssss', '..ksskkk', '..krrrrr', '.kwwwwww', '.krrrrrr', '.kwwwwww', '..kdddk.', '..kkkk..']);
  const HOMEMAP = half(['.......k', '......kr', '.....krr', '....krrr', '...krrrr', '..krrrrr', '.kkkkkkk', '..kwwwww',
    '..kwkkww', '..kwkyww', '..kwwwkd', '..kwwwkd', '..kwwwkd', '..kwwwkd', '..kkkkkk', '........']);

  // Marquee pieces: a ringed planet and a big shining star for Starmatic,
  // and a magnifying glass for the plant quizzes (it reads the same both ways, so it never looks backwards).
  const PLANET = { pal: { k: '#14101c', a: '#22c3b8', b: '#139a93', c: '#0b5d59', w: '#a8f0e8', y: '#ffd35a', o: '#c99a2a' }, rows: [
    '.......kkkkkk.......', '.....kkwwaabbkk.....', '....kwwaaaabbbck....', '...kwaaaaabbbbcck...', 'kkkkkkkkkkkkkkkkkkkk',
    'kyyyyyyyyyyyyyyyyyok', 'kooyyyyyyyyyyyyyook.', '.kkkkkkkkkkkkkkkkkk.', '...kbbbbbbbbccccck..', '....kbbbbbcccccck...',
    '.....kkcccccckk.....', '.......kkkkkk.......'] };
  const BIGSTAR = { pal: { k: '#14101c', y: '#ffd35a', o: '#e8a623', z: '#fff6c4', w: '#ffffff' }, rows: [
    '.......k.......', '......kzk......', '......kzk......', '.....kzyyk.....', 'kkkkkkzyyykkkkk', 'kwzzzzzyyyyyyok',
    '.kzzyyyyyyyyok.', '..kzyyyyyyyok..', '...kyyyyyyok...', '...kyyyyoyyk...', '..kyyyokkoyyk..', '..kyyok..koyk..',
    '.kyok......kok.', '.kkk.......kkk.'] };
  const LOUPE = { pal: { k: '#14101c', f: '#c99a2a', F: '#ffd35a', g: '#bfe8ff', w: '#ffffff', b: '#7ab8e0', h: '#7a4a2a', H: '#a8703a' }, rows: [
    '...kkkkkk.....', '..kFFFFffk....', '.kFkkkkkkfk...', 'kFkwwggggkfk..', 'kFkwggggbkfk..', 'kFkgggggbkfk..', 'kFkggggbbkfk..',
    'kfkgggbbbkfk..', '.kfkkkkkkfk...', '..kffffffkk...', '...kkkkkkHHk..', '.........kHhk.', '..........kHhk', '...........kk.'] };

  // A quiz cursor: a little pointing arrow, like picking an answer on an old console menu.
  const CURSOR = { pal: { k: '#14101c', w: '#ffffff', r: '#d8402e' }, rows: [
    '.....k...', '....kwk..', 'kkkkkwwk.', 'kwwwwwwwk', 'krrrrrrwk', 'kkkkkrrk.', '....krk..', '.....k...'] };

  const POSTERS = {
    'starmatic'(K, rnd) {
      // Deep space with a violet and teal nebula drifting across it
      K.sky(0, 0, W, H, ['#04030f', '#0d0a2e', '#1d1150', '#2a1466', '#0c3f55']);
      K.cloud(0, 0, W, H, (x, y) => .55 + .45 * Math.sin(x * .09 + y * .05) * Math.cos(y * .13 - x * .02) - Math.abs(y - 30 - x * .25) / 26, ['#3b1d78', '#6a2f9e', '#b04fb4']);
      K.cloud(0, 0, W, H, (x, y) => .45 + .5 * Math.sin(x * .07 - y * .11 + 2) - Math.abs(y - 52 + x * .18) / 20, ['#0f5560', '#1d8f8a', '#5fd3c9']);
      K.stars(90, H, rnd, ['#bfe0ff', '#fff1a8', '#ffc8f0', '#a8dcd8']);
      // a spiral galaxy, the goal, glowing at the top right
      K.galaxy(72, 22, 15, rnd);
      // a shooting star
      for (let i = 0; i < 12; i++) K.dot(6 + i, 6 + Math.floor(i / 3), i > 8 ? '#ffffff' : i > 4 ? '#fff1a8' : '#8f7bff');
      // the skill path: stars already lit (gold, joined by a bright line) leading up to ones still dark
      const path = [[16, 52], [26, 42], [22, 31], [34, 25], [44, 33], [53, 26], [58, 14]];
      const lit = 5;
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]];
        if (i < lit) { K.line(a[0], a[1], b[0], b[1], '#8a6a1a'); K.line(a[0], a[1] - 1, b[0], b[1] - 1, '#ffe066'); }
        else K.line(a[0], a[1], b[0], b[1], '#6a6aa0', 1);
      }
      path.forEach(([x, y], i) => {
        if (i < lit) { K.glow(x, y, 4, '#ffe066'); K.rows(STAR5.rows, STAR5.pal, x - 3, y - 3, 1); }
        else K.rows(STAR5.rows, STAR5DIM, x - 3, y - 3, 1);
      });
      // a little moon underfoot, and the learner on it holding up a lantern of light
      K.disc(14, 78, 20, '#5a5a8a', '#9a9ad0', '#2e2e5a');
      [[6, 64, 3], [20, 66, 2], [11, 70, 2]].forEach(([x, y, r]) => K.disc(x, y, r, '#3f3f6e', null, '#6a6aa0'));
      K.rows(HERO.rows, HERO.pal, 8, 46, 1);
      K.glow(17, 47, 5, '#fff1a8');
      // the XP bar in the corner, nearly full
      K.px(70, 63, 22, 5, '#0b0814'); K.px(71, 64, 20, 3, '#2a2050');
      for (let i = 0; i < 7; i++) K.px(71 + i * 3, 64, 2, 3, i < 5 ? '#ffe066' : '#5a4a90');
      K.rows(STAR5.rows, STAR5.pal, 63, 62, 1);
    },
    'pets'(K, rnd) {
      // The Rescue Run seen from above: a little town of houses and yards, treats along the
      // streets, the rescue dog heading home, and the animal control officer and the treat thief after it.
      K.px(0, 0, W, H, '#b9b4c8');
      for (let i = 0; i < 160; i++) K.dot(Math.floor(rnd() * W), Math.floor(rnd() * H), rnd() < .5 ? '#a9a3ba' : '#c9c4d6');
      const cell = 8;
      const map = ['111111111111', '100000000001', '100000000001', '100110011001', '100110011001',
        '100000000001', '100000000001', '100110011001', '111111111111'];
      const at = (i, j) => j >= 0 && j < map.length && i >= 0 && i < 12 && map[j][i] === '1';
      for (let j = 0; j < map.length; j++) for (let i = 0; i < 12; i++) {
        const x = i * cell, y = j * cell;
        if (!at(i, j)) {
          // the street, with a curb shadow under the yards and a treat in every other square
          if (at(i, j - 1)) K.px(x, y, cell, 2, '#8f899f');
          if (at(i - 1, j)) K.px(x, y, 1, cell, '#9d97ad');
          if ((i + j) % 2 === 0) { K.px(x + 2, y + 3, 4, 2, '#fff3d6'); [[1, 2], [1, 5], [6, 2], [6, 5]].forEach(([a, b]) => K.dot(x + a, y + b, '#fff3d6')); K.px(x + 2, y + 5, 4, 1, '#c9b48a'); }
          continue;
        }
        // yards and hedges, lit along the top
        K.px(x, y, cell, cell, '#4f9e46');
        if (!at(i, j - 1)) K.px(x, y, cell, 1, '#8fd16a');
        if (!at(i, j + 1)) K.px(x, y + cell - 1, cell, 1, '#2f6a32');
        for (let k = 0; k < 3; k++) K.dot(x + Math.floor(rnd() * cell), y + 1 + Math.floor(rnd() * (cell - 2)), '#3f8f3a');
        if ((j === 0 || i === 0 || i === 11 || j === 8) && (i * 5 + j * 3) % 4 === 1) K.flower(x + 4, y + 2, ['#ff9db8', '#f5c842', '#ffffff'][(i + j) % 3], '#f08a24', '#2f6a32');
      }
      // two houses seen from above: a pitched roof, the front wall with lit windows, a path to the street
      const house = (x, y, base, light, dark) => {
        K.px(x + 2, y + 2, 14, 13, 'rgba(10,6,24,.35)');
        K.px(x, y, 14, 10, '#14101c');
        K.px(x + 1, y + 1, 12, 4, light); K.px(x + 1, y + 5, 12, 4, base); K.px(x + 1, y + 5, 12, 1, dark);
        for (let k = 0; k < 3; k++) K.px(x + 2 + k * 4, y + 2, 2, 1, base);
        K.px(x + 10, y - 1, 2, 3, '#3a2e46'); K.px(x + 10, y - 1, 2, 1, '#6a6480');
        K.px(x, y + 9, 14, 5, '#14101c'); K.px(x + 1, y + 9, 12, 4, '#fbf0d6');
        K.px(x + 2, y + 10, 2, 2, '#ffe066'); K.px(x + 10, y + 10, 2, 2, '#ffe066'); K.px(x + 6, y + 10, 2, 3, '#7a4a2a');
      };
      house(25, 25, '#d8402e', '#ff7a5c', '#8a2418');
      house(57, 25, '#2b8f8a', '#5fd3c9', '#145a56');
      K.disc(28, 60, 3, '#2f7a3a', '#5fae4c', '#1d4d28'); K.disc(36, 59, 2, '#2f7a3a', '#5fae4c', '#1d4d28');
      for (let x = 57; x < 72; x += 3) { K.px(x, 57, 1, 5, '#fbf7ff'); } K.px(57, 58, 15, 1, '#fbf7ff');
      // home, with a heart over the door
      K.rows(HOMEMAP, PETPAL, 78, 41, 1);
      K.rows(HEART.rows, HEART.pal, 83, 33, 1);
      // the rescue dog, a trail of paw prints, and the two who are after it
      [[30, 12], [36, 15], [42, 12], [48, 15]].forEach(([x, y]) => { K.px(x, y, 2, 2, '#6a6480'); K.dot(x - 1, y - 1, '#6a6480'); K.dot(x + 2, y - 1, '#6a6480'); });
      K.rows(PDOG, DOGPAL, 8, 8, 1);
      K.rows(THIEF, PETPAL, 76, 8, 1);
      K.rows(OFFICER, PETPAL, 42, 40, 1);
      // lives in the corner
      for (let i = 0; i < 3; i++) K.rows(HEART.rows, HEART.pal, 2 + i * 8, 1, 1);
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
      // A naturalist's field notebook: a pressed penstemon on graph paper, held down with tape,
      // with its five features (sun, water, bloom, soil and habitat) drawn round it and joined
      // by dotted leader lines, one of them picked with the cursor like a quiz answer.
      K.px(0, 0, W, H, '#f6efd9');
      for (let x = 3; x < W; x += 6) K.px(x, 0, 1, H, '#dfe6ee');
      for (let y = 3; y < H; y += 6) K.px(0, y, W, 1, '#dfe6ee');
      for (let i = 0; i < 40; i++) K.dot(Math.floor(rnd() * W), Math.floor(rnd() * H), '#e9dfc2');
      K.px(26, 0, 1, H, '#f0a0a0');
      // the specimen: stem, paired leaves and tubular flowers up the top
      K.px(50, 20, 2, 46, '#2f6a32'); K.px(51, 20, 1, 46, '#4f9e46');
      [[56, 1], [48, -1], [42, 1], [36, -1]].forEach(([y, d], i) => {
        const len = 9 - i;
        for (let k = 0; k < len; k++) { const x = d > 0 ? 52 + k : 49 - k, yy = y - Math.round(k * .4); K.px(x, yy, 1, 2 + (k > 1 && k < len - 2 ? 1 : 0), k === 0 ? '#2f6a32' : '#5fae4c'); K.dot(x, yy, '#8fd16a'); }
        for (let k = 0; k < len; k++) { const x = d > 0 ? 49 - k : 52 + k, yy = y + 2 - Math.round(k * .4); K.px(x, yy, 1, 2, '#3f8f3a'); }
      });
      [[44, 31, 1], [53, 28, -1], [43, 24, 1], [54, 21, -1], [45, 17, 1], [52, 14, -1], [48, 10, 1]].forEach(([x, y, d]) => {
        // a penstemon flower: a tube that flares open at the mouth, with a dark throat
        const m = d > 0 ? x : x + 5;
        K.px(x, y, 6, 3, '#c2408e'); K.px(x, y, 6, 1, '#e86ab8');
        K.px(m, y - 1, 1, 5, '#e86ab8'); K.dot(d > 0 ? m + 1 : m - 1, y + 1, '#5a1a4a');
        K.dot(d > 0 ? x + 5 : x, y + 1, '#2f6a32');
      });
      // tape holding it down
      K.px(44, 58, 14, 4, 'rgba(255,224,102,.75)'); K.px(44, 58, 14, 1, 'rgba(255,255,255,.5)');
      // the five features, each in its own little frame
      const badge = (x, y, face, sel) => {
        if (sel) { K.glow(x + 6, y + 6, 10, '#ffe066'); K.px(x - 2, y - 2, 17, 17, '#14101c'); K.px(x - 1, y - 1, 15, 15, '#ffd35a'); }
        K.px(x + 1, y + 1, 13, 13, 'rgba(10,6,24,.3)');
        K.px(x, y, 13, 13, '#14101c'); K.px(x + 1, y + 1, 11, 11, face);
      };
      const lead = (x0, y0, x1, y1) => K.line(x0, y0, x1, y1, '#8a7a5a', 1);
      lead(17, 12, 45, 22); lead(17, 36, 46, 30); lead(17, 58, 49, 50); lead(78, 12, 56, 20); lead(78, 36, 52, 62);
      badge(4, 6, '#fff3c4', true);
      K.disc(10, 12, 3, '#f5c842', '#fff6b0', '#e8a623'); [[10, 7], [10, 17], [5, 12], [15, 12], [6, 8], [14, 8], [6, 16], [14, 16]].forEach(([x, y]) => K.dot(x, y, '#e8a623'));
      badge(4, 30, '#d8f0ff');
      K.dot(10, 32, '#2b6fb0'); K.px(9, 33, 3, 2, '#2b6fb0'); K.px(8, 35, 5, 3, '#4a90d0'); K.px(9, 38, 3, 1, '#2b6fb0'); K.dot(9, 35, '#bfe8ff');
      badge(4, 52, '#ffe0ea');
      [[10, 55], [8, 57], [12, 57], [9, 59], [11, 59]].forEach(([x, y]) => K.px(x - 1, y - 1, 2, 2, '#c2408e')); K.px(9, 57, 2, 2, '#ffe066'); K.px(10, 60, 1, 3, '#2f6a32');
      badge(79, 6, '#e0f5d8');
      K.shape(80, 7, 90, 17, (x, y) => y >= 16 - Math.min(x - 80, 90 - x) * 1.6 && y <= 17, '#6a8a7a', '#fbf7ff', '#3d5a4a');
      K.px(80, 16, 11, 1, '#3f8f3a');
      badge(79, 30, '#f6e6c8');
      K.px(80, 32, 11, 2, '#5fae4c'); K.px(80, 34, 11, 3, '#7a4a2a'); K.px(80, 37, 11, 2, '#a87a4a'); K.px(80, 39, 11, 2, '#c9b48a');
      [[82, 35], [87, 36], [84, 38], [89, 40]].forEach(([x, y]) => K.dot(x, y, '#4a2e1a'));
      // the cursor pointing at the picked answer
      K.rows(CURSOR.rows, CURSOR.pal, 19, 8, 1);
      // a loupe over the flowers, looking closer
      K.rows(LOUPE.rows, LOUPE.pal, 58, 4, 1);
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
  // left and right are sprites from sprites.js or the grids above. The right one is turned to face
  // in only when flip is set, for animals: words and objects (a question mark, a card) stay as drawn.
  // bg paints a game's own background in place of the rays; logo sets its name's face and edge colours.
  const MARQUEES = {
    'starmatic':            { left: PLANET, right: BIGSTAR, bits: ['#ffffff', '#fff3a0', '#ffc8f0'], bg: 'space', logo: { fill: '#fff1a8', edge: '#7a4ad6' } },
    'pets':                 { left: 'dog', right: CAT, flip: true, bits: ['#ffffff', '#ff4d6d'], bg: 'paws', logo: { fill: '#fff3d6', edge: '#e8553f' } },
    'pollinator-maze':      { left: 'hummingbird', right: BEE, bits: ['#ffffff', '#f5c842'] },
    'right-plant':          { left: 'house', right: 'sprouts', bits: ['#fff6e6', '#8fd16a'] },
    'guess-the-guests':     { left: 'ladybug', right: BUTTERFLY, bits: ['#ffffff', '#f08a24'] },
    'study-flip':           { left: 'card', right: 'card', bits: ['#ffffff', '#c9f2ea'] },
    'name-that-plant':      { left: 'poppy', right: LOUPE, bits: ['#ffffff', '#ffd35a'] },
    'sci-name-match':       { left: 'lupine', right: 'card', bits: ['#ffffff', '#c9b3f0'] },
    'feature-quiz':         { left: 'sun', right: LOUPE, bits: ['#2b6fb0', '#c2408e'], bg: 'notebook', logo: { fill: '#ffe066', edge: '#2b6fb0' } },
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
    const own = (MARQUEES[id] || {}).logo || {};
    return { fill: own.fill || mix(theme.marquee, '#ffffff', .72), edge: own.edge || theme.trim, outline: OUTLINE };
  }

  // Backgrounds for the marquees that have their own (the rest get rays in the cabinet's colour).
  const MARQUEE_BG = {
    // Feature Quiz: a page of a field notebook, graph paper with a red margin and a strip of tape.
    notebook(K, rnd) {
      K.px(0, 0, MW, MH, '#f6efd9');
      for (let x = 2; x < MW; x += 5) K.px(x, 0, 1, MH, '#dce4ee');
      for (let y = 2; y < MH; y += 5) K.px(0, y, MW, 1, '#dce4ee');
      for (let i = 0; i < 50; i++) K.dot(Math.floor(rnd() * MW), Math.floor(rnd() * MH), '#e6dbbd');
      K.px(26, 0, 1, MH, '#f0a0a0'); K.px(101, 0, 1, MH, '#f0a0a0');
      K.px(52, 0, 24, 4, 'rgba(255,224,102,.8)');
      K.px(0, MH - 4, MW, 4, '#e6dbbd'); K.px(0, MH - 4, MW, 1, '#c9b48a');
    },
    // Starmatic: a band of deep space, a violet nebula behind the name, and a comet streaking past.
    space(K, rnd) {
      K.sky(0, 0, MW, MH, ['#05040f', '#120d33', '#24145a', '#120d33', '#05040f']);
      K.cloud(0, 0, MW, MH, (x, y) => .6 - Math.abs(y - 20 - Math.sin(x * .06) * 6) / 14 + .25 * Math.sin(x * .17 + y * .3), ['#2e1866', '#5a2f9e', '#9a4fb4']);
      K.cloud(0, 0, MW, MH, (x, y) => .3 - Math.abs(y - 26 + Math.sin(x * .05 + 1) * 5) / 12 + .3 * Math.cos(x * .11 - y * .2), ['#0f4a5a', '#1d8f8a']);
      for (let i = 0; i < 70; i++) K.dot(Math.floor(rnd() * MW), Math.floor(rnd() * MH), ['#ffffff', '#bfe0ff', '#fff1a8', '#ffc8f0'][i % 4]);
      for (let i = 0; i < 26; i++) K.dot(36 + i, 5 + Math.floor(i / 5), i > 21 ? '#ffffff' : i > 13 ? '#fff1a8' : i % 2 ? '#8f7bff' : '#5a3fb0');
      K.glow(62, 10, 3, '#fff1a8');
    },
    // The Pet Game: a striped shop awning over a teal wall covered in paw prints.
    paws(K, rnd) {
      K.px(0, 0, MW, MH, '#1d6f86');
      for (let y = 8; y < MH; y++) for (let x = 0; x < MW; x++) if ((x + y * 3) % 23 === 0 || (BAYER[y & 3][x & 3] < 2 && y > 30)) K.dot(x, y, '#175a6e');
      for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) {
        const x = 4 + i * 15 + (j % 2) * 7, y = 12 + j * 9;
        const c = '#3196ad';
        K.px(x, y + 3, 5, 3, c); K.px(x + 1, y + 6, 3, 1, c);
        K.dot(x - 1, y + 1, c); K.dot(x + 1, y, c); K.dot(x + 3, y, c); K.dot(x + 5, y + 1, c);
      }
      for (let x = 0; x < MW; x++) {
        const stripe = Math.floor(x / 8) % 2;
        const drop = 7 + Math.round(2 * Math.abs(Math.sin((x % 8) / 8 * Math.PI)));
        for (let y = 0; y < drop; y++) K.dot(x, y, stripe ? '#fff3d6' : '#e8553f');
        K.dot(x, drop, '#14101c'); K.dot(x, drop + 1, 'rgba(10,6,24,.4)');
        K.dot(x, 0, stripe ? '#ffffff' : '#ff8a72');
      }
      K.px(0, MH - 3, MW, 3, '#0f4a5a');
    }
  };

  function paintMarquee(canvas, id, theme) {
    const g = canvas.getContext && canvas.getContext('2d');
    if (!g) return false;
    canvas.width = MW; canvas.height = MH;
    const K = kit(g);
    const rnd = rng(id.split('').reduce((a, c) => (a * 17 + c.charCodeAt(0)) >>> 0, 3));
    const base = theme.marquee, light = mix(base, '#ffffff', .35), dark = mix(base, '#000000', .22), deep = mix(base, '#000000', .45);
    const m = MARQUEES[id] || { bits: ['#ffffff'] };
    if (m.bg && MARQUEE_BG[m.bg]) MARQUEE_BG[m.bg](K, rnd);
    else {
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
    }
    // sparkles
    for (let i = 0; i < 14; i++) {
      const x = 4 + Math.floor(rnd() * (MW - 8)), y = 3 + Math.floor(rnd() * (MH - 6)), c = m.bits[i % m.bits.length];
      if (rnd() < .4) { K.dot(x, y - 1, c); K.dot(x - 1, y, c); K.dot(x + 1, y, c); K.dot(x, y + 1, c); }
      K.dot(x, y, '#ffffff');
    }
    // the game's characters at each end, standing out with a dark rim and a drop shadow
    const place = (art, right, flip) => {
      const sp = typeof art === 'string' ? (SP && SP[art]) : art;
      if (!sp || !sp.rows) return;
      const s = Math.max(1, Math.min(2, Math.floor((MH - 8) / sp.rows.length)));
      const w = sp.rows[0].length * s, h = sp.rows.length * s;
      const x = right ? MW - 4 - w : 4, y = Math.round((MH - h) / 2) + 1;
      const rim = {}, shade = {};
      Object.keys(sp.pal).forEach(k => { rim[k] = OUTLINE; shade[k] = 'rgba(10,6,24,.45)'; });
      K.rows(sp.rows, shade, x + 2, y + 2, s, flip);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) K.rows(sp.rows, rim, x + dx, y + dy, s, flip);
      K.rows(sp.rows, sp.pal, x, y, s, flip);
    };
    place(m.left, false, false);
    place(m.right, true, !!m.flip);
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
