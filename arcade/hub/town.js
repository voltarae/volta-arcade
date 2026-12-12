/* Volta's Arcade — the little mountain town in the footer, painted like a 16-bit game:
   moonlit peaks with snow, a forested ridge, pines and oaks shaded on three sides, log cabins
   with warm windows (and cats sitting in some of them), street lamps, a path lined with native
   plants, and neighbors out walking their dogs and cats.
   Everything is drawn from code and letter grids; no image files. The same seed always gives the
   same town. Used by hub.js; the art is hidden from screen readers (the footer describes it in words). */
(function (root, factory) {
  const T = factory();
  if (typeof module === 'object' && module.exports) module.exports = T;
  else root.VA_TOWN = T;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const H = 180;               // the town is 180 art pixels tall
  const GROUND = 120;          // where the cabins stand
  const PATH_TOP = 134, PATH_BOT = 152;
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  const dith = (x, y, f) => f * 16 > BAYER[y & 3][x & 3] + .5;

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

  /* ---------- Sprites (letter grids, facing right) ---------- */
  // People: k outline, h hair, H hair shade, s skin, S skin shade, e eye, a top, A top shade,
  // j legs, J legs shade, b shoes, t hat.
  const PERSON_HEAD = [
    '....kkkk...',
    '...khhhhk..',
    '..khhhhhhk.',
    '..khhHssk..',
    '..khHssesk.',
    '...khsssk..',
    '....kSSk...'
  ];
  const HAT_HEAD = [
    '....kkkk...',
    '...kttttk..',
    '..kttttttk.',
    '..kkkkkkkk.',
    '..khHssesk.',
    '...khsssk..',
    '....kSSk...'
  ];
  const BODY = [
    ['...kaaaak..',
     '..kaaaaaak.',
     '..kaAaaaak.',
     '..kaAaaask.',
     '..kaAaaakk.'],
    ['...kaaaak..',
     '..kaaaaaak.',
     '..kaAaaaak.',
     '..kaAaaak..',
     '..kasaaak..']
  ];
  const LEGS = [
    ['...kjjjjk..',
     '...kjjJjk..',
     '..kjjk.kjk.',
     '..kjk..kjk.',
     '.kjk...kJk.',
     '.kbk...kbk.',
     'kbbk...kbbk'],
    ['...kjjjjk..',
     '...kjJjjk..',
     '...kjjjk...',
     '...kjjk....',
     '...kjJk....',
     '...kbbk....',
     '...kbbbk...']
  ];
  const SKIRT = [
    ['...kaaaak..',
     '..kaaaaaak.',
     '..kAaaaaAk.',
     '...kssk.ks.',
     '..kssk..ks.',
     '..kbk...kbk',
     '.kbbk...kbb'],
    ['...kaaaak..',
     '..kaaaaaak.',
     '..kAaaaaAk.',
     '...kssk....',
     '...kssk....',
     '...kbbk....',
     '...kbbbk...']
  ];
  function person(f, hat, skirt) {
    return (hat ? HAT_HEAD : PERSON_HEAD).concat(BODY[f], (skirt ? SKIRT : LEGS)[f]);
  }

  // Dogs: k outline, c coat, C coat shade, w light patch, e eye, n nose, p tongue.
  const DOG = [
    ['...........kk...',
     '..........kcck..',
     'k.........kcwcek',
     'kk.......kccccnk',
     '.kk.....kccccpk.',
     '..kcccccccccck..',
     '..kcccccccwcck..',
     '..kCcccccccCck..',
     '..kCk.kk..kCk...',
     '..kk..kk..kk....'],
    ['...........kk...',
     '..........kcck..',
     '.k........kcwcek',
     '.kk......kccccnk',
     '..kk....kccccpk.',
     '..kcccccccccck..',
     '..kcccccccwcck..',
     '..kCcccccccCck..',
     '...kCk.kCk.kk...',
     '...kk..kk..k....']
  ];
  const SMALL_DOG = [
    ['.........kk.',
     '........kcck',
     'k.......kcek',
     '.k.....kcccn',
     '.kccccccccck',
     '.kCcccccccCk',
     '.kk.kk.kk.k.'],
    ['.........kk.',
     '........kcck',
     '.k......kcek',
     '..k....kcccn',
     '.kccccccccck',
     '.kCcccccccCk',
     '..kk.kk.kk..']
  ];
  // Cats: k outline, c coat, C stripe/shade, e eye, p nose.
  const CAT = [
    ['k..........k.k',
     'k..........kck',
     '.k.........kcc',
     '.k........kcec',
     '..kcccccCcccpk',
     '..kcCccCcccck.',
     '..kccccccccck.',
     '..kck.kk.kck..',
     '..kk..kk..kk..'],
    ['.k.........k.k',
     '.k.........kck',
     'k..........kcc',
     'k.........kcec',
     '..kcccccCcccpk',
     '..kcCccCcccck.',
     '..kccccccccck.',
     '...kckkck.kk..',
     '...kk.kk..k...']
  ];
  // A cat sitting in a window, seen as a dark shape against the lamplight; the tail is drawn apart so it can swish.
  // k body, e eyes catching the light.
  const WINDOW_CAT = [
    '.k...k.',
    '.kk.kk.',
    '.kkkkk.',
    '.kekek.',
    '..kkk..',
    '.kkkkk.',
    'kkkkkkk'
  ];

  const SKIN = [['#f4cfa8', '#d9a77e'], ['#e0aa7c', '#b9825a'], ['#b0703f', '#8a5230'], ['#7a4a2c', '#5a341e']];
  const HAIR = [['#2b1b10', '#160d07'], ['#7a4a2a', '#563018'], ['#e0b850', '#b08a30'], ['#c9c9d6', '#9a9aaa'], ['#c2412d', '#8a2a1a'], ['#9a6ad6', '#6a44a0'], ['#1a1a1a', '#000000']];
  const TOPS = [['#d8402e', '#9a2a1e'], ['#4a7fd4', '#2e5aa0'], ['#9a6ad6', '#6a44a0'], ['#3f8f4a', '#28603a'], ['#f08a24', '#b05e14'], ['#139a93', '#0b6660'], ['#f08cae', '#c05a80'], ['#f5c842', '#b8922a']];
  const LEGS_COL = [['#2b3f7a', '#1c2a56'], ['#3a3a48', '#24242e'], ['#5a3420', '#3c2214'], ['#24593a', '#173a26']];
  const HATS = ['#d8402e', '#f5c842', '#139a93', '#fbf7ff', '#9a6ad6'];
  const DOG_COATS = [['#f2b134', '#b87a1e', '#fff3d6'], ['#a86b3c', '#744424', '#e9d2b0'], ['#e9e2d2', '#bdb2a0', '#ffffff'], ['#55505e', '#38343f', '#c9c3d6'], ['#2b2430', '#15111a', '#e9e2d2']];
  const CAT_COATS = [['#e08a3c', '#a8582a'], ['#8a8a99', '#5e5e6e'], ['#f6efd9', '#c9bfa6'], ['#3a3440', '#1e1a24']];

  /* ---------- Painting helpers ---------- */
  function kit(g) {
    return {
      px(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
      dot(x, y, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); },
      rows(rows, pal, x, y, flip) {
        const w = rows[0].length;
        for (let j = 0; j < rows.length; j++) {
          const row = rows[j];
          for (let i = 0; i < row.length; i++) {
            const c = pal[row[i]];
            if (!c) continue;
            g.fillStyle = c;
            g.fillRect(Math.round(x) + (flip ? w - 1 - i : i), Math.round(y) + j, 1, 1);
          }
        }
      }
    };
  }

  // Peaks: each column as high as the tallest peak reaching it, with a little roughness.
  function ridge(rnd, W, base, amp, slope, gap) {
    const peaks = [];
    for (let x = -60; x < W + 60; x += gap[0] + Math.floor(rnd() * gap[1])) peaks.push({ x, h: amp * (.45 + rnd() * .55), s: slope * (.7 + rnd() * .6) });
    const out = [];
    let wob = 0;
    for (let x = -1; x <= W + 1; x++) {
      let top = 0;
      for (const p of peaks) top = Math.max(top, p.h - Math.abs(x - p.x) * p.s);
      wob = Math.max(-2, Math.min(2, wob + (rnd() < .5 ? -1 : 1) * (rnd() < .35 ? 1 : 0)));
      out.push(Math.round(base - top + wob));
    }
    return out; // out[x + 1] is column x
  }

  // A mountain layer lit by the moon from the upper left: faces that rise to the right are lit,
  // faces that fall away are in shadow, with snow above the snowline.
  function mountains(K, W, top, cols, snowline) {
    for (let x = 0; x < W; x++) {
      const y0 = top[x + 1], left = top[x], right = top[x + 2];
      const lit = left > y0 || (left === y0 && right < y0 ? false : left > right);
      for (let y = y0; y < H; y++) {
        const d = y - y0;
        let c = cols.base;
        if (d < 14) {
          if (lit && dith(x, y, 1 - d / 14)) c = cols.light;
          else if (!lit && dith(x, y, 1 - d / 18)) c = cols.dark;
        }
        if (snowline && y < snowline - (x * 7 % 5)) {
          c = lit ? cols.snow : cols.snowDark;
          if (y > snowline - 5 && dith(x, y, (y - (snowline - 5)) / 5)) c = lit ? cols.light : cols.dark;
        }
        K.dot(x, y, d === 0 ? (lit ? cols.rim : cols.base) : c);
      }
    }
  }

  // A pine in three tones: lit on the left, shaded on the right, built from drooping tiers.
  function pine(K, x, base, h, pal) {
    const tiers = Math.max(2, Math.round(h / 5));
    K.px(x, base - 3, 1, 4, pal.trunk);
    for (let r = 0; r < h; r++) {
      const y = base - 3 - h + r;
      const tierPos = (r % Math.ceil(h / tiers)) / Math.ceil(h / tiers);
      const half = Math.max(0, Math.round(r * .4 + tierPos * 2 - 1));
      for (let i = -half; i <= half; i++) {
        let c = pal.mid;
        if (i < -half / 3) c = pal.light;
        if (i > half / 3) c = pal.dark;
        if (Math.abs(i) === half && tierPos > .6) c = pal.dark;
        K.dot(x + i, y, c);
      }
      if (r === 0) K.dot(x, y - 1, pal.light);
    }
  }

  // A rounded oak: overlapping clumps of leaves, each lit on its upper left.
  function oak(K, x, base, size, rnd, pal) {
    K.px(x - 1, base - size, 3, size, pal.trunk);
    K.px(x + 1, base - size, 1, size, pal.trunkDark);
    K.dot(x - 2, base - 1, pal.trunk); K.dot(x + 2, base - 1, pal.trunkDark);
    const clumps = [];
    const n = 5 + Math.floor(size / 3);
    for (let i = 0; i < n; i++) clumps.push({ cx: x + Math.round((rnd() - .5) * size * 1.4), cy: base - size - Math.round(rnd() * size * .6), r: 3 + Math.floor(rnd() * (size / 4 + 2)) });
    clumps.sort((a, b) => a.cy - b.cy);
    for (const c of clumps) {
      for (let dy = -c.r; dy <= c.r; dy++) for (let dx = -c.r; dx <= c.r; dx++) {
        const d = dx * dx + dy * dy;
        if (d > c.r * c.r + c.r * .5) continue;
        let col = pal.mid;
        if (dx + dy < -c.r * .6) col = pal.light;
        else if (dx + dy > c.r * .7) col = pal.dark;
        else if (d > (c.r - 1) * (c.r - 1) && dy > 0) col = pal.dark;
        K.dot(c.cx + dx, c.cy + dy, col);
      }
    }
  }

  // A log cabin: logs with shading, a shingled roof capped in snow, a stone chimney, a porch light,
  // and warm windows. Returns the windows so hub.js can seat cats in them.
  function cabin(K, x, base, w, h, rnd, pal) {
    const roofH = Math.round(w * .42);
    // logs
    for (let y = base - h; y < base; y++) {
      const row = (y - (base - h)) % 3;
      K.px(x, y, w, 1, row === 0 ? pal.logLight : row === 1 ? pal.log : pal.logDark);
    }
    for (let y = base - h; y < base; y += 3) { K.dot(x - 1, y, pal.logLight); K.dot(x + w, y, pal.logDark); }
    // stone footing
    for (let i = 0; i < w + 2; i += 3) K.px(x - 1 + i, base - 2, 2, 2, (i / 3) % 2 ? '#7a7488' : '#5e586e');
    // chimney behind the roof
    const cx = x + w - 7;
    K.px(cx, base - h - roofH - 2, 5, roofH, '#6a6478');
    for (let y = base - h - roofH - 2; y < base - h; y += 2) K.dot(cx + 1 + (y % 4 === 0 ? 2 : 0), y, '#4a4458');
    K.px(cx - 1, base - h - roofH - 3, 7, 2, '#4a4458');
    // roof: rows of shingles, with snow along the ridge and the eaves
    for (let r = 0; r < roofH; r++) {
      const inset = roofH - 1 - r;
      const rx = x - 3 + inset, rw = w + 6 - inset * 2, y = base - h - roofH + r;
      for (let i = 0; i < rw; i++) {
        let c = (i + (r % 2) * 2) % 4 === 0 ? pal.roofDark : pal.roof;
        if (i < 2) c = pal.roofLight;
        if (r < 2 || (r === 2 && dith(rx + i, y, .5))) c = r === 0 ? '#ffffff' : '#e4e6f7';
        K.dot(rx + i, y, c);
      }
    }
    K.px(x - 3, base - h, w + 6, 1, '#e4e6f7');
    K.px(x - 3, base - h + 1, w + 6, 1, pal.roofDark);
    // door with a step and a porch light
    const dx = x + w - 10;
    K.px(dx, base - 11, 6, 11, '#3a2214'); K.px(dx + 1, base - 10, 4, 9, '#5e3620'); K.dot(dx + 4, base - 6, '#f5c842');
    K.px(dx - 1, base - 1, 8, 1, '#7a7488');
    K.dot(dx - 2, base - 12, '#fff1a8');
    // windows: frames, warm light, cross bars
    const wins = [];
    const ww = 10, wh = 9, wy = base - h + 3;
    const spots = [x + 3];
    if (w >= 40) spots.push(x + 16);
    for (const wx of spots) {
      const lit = rnd() < .9;
      K.px(wx - 1, wy - 1, ww + 2, wh + 2, '#2b1a10');
      for (let j = 0; j < wh; j++) for (let i = 0; i < ww; i++) K.dot(wx + i, wy + j, lit ? (dith(wx + i, wy + j, Math.max(0, (j - 3) / wh)) ? '#f0a840' : '#ffd86a') : '#2b2440');
      K.px(wx, wy + 1, ww, 1, '#2b1a10');            // a transom bar, leaving a clear pane for a cat
      K.px(wx + 1, wy + wh - 1, ww - 2, 1, lit ? '#c07a30' : '#1e1a30');
      K.px(wx - 1, wy + wh + 1, ww + 2, 1, '#e4e6f7');   // snow on the sill
      wins.push({ x: wx, y: wy, w: ww, h: wh, lit });
    }
    return wins;
  }

  function lamp(K, x, base) {
    K.px(x, base - 16, 1, 16, '#241c38');
    K.px(x - 1, base - 1, 3, 1, '#241c38');
    K.px(x - 2, base - 19, 5, 3, '#241c38');
    K.px(x - 1, base - 18, 3, 2, '#ffe9a0');
  }
  function lampGlow(g, x, base) {
    const grd = g.createRadialGradient ? g.createRadialGradient(x + .5, base - 17, 0, x + .5, base - 17, 14) : null;
    if (!grd) return;
    grd.addColorStop(0, 'rgba(255,233,160,.24)');
    grd.addColorStop(1, 'rgba(255,233,160,0)');
    g.fillStyle = grd;
    g.fillRect(x - 14, base - 31, 29, 29);
  }

  /* ---------- The town ---------- */
  // makeCanvas(w, h) gives a canvas; plants are the native plant sprites from sprites.js.
  function build(W, makeCanvas, plants) {
    const bg = makeCanvas(W, H);
    const g = bg.getContext('2d');
    const K = kit(g);
    const rnd = rng(1989);

    // far peaks, moonlit, with snow
    mountains(K, W, ridge(rnd, W, 92, 78, .95, [30, 50]),
      { base: '#3d3380', light: '#6a5cb0', dark: '#2a2260', rim: '#8a7cd0', snow: '#eef0ff', snowDark: '#a9acd6' }, 36);
    // a second range, nearer and bluer
    mountains(K, W, ridge(rnd, W, 104, 46, .8, [24, 40]),
      { base: '#2c2f6a', light: '#46508e', dark: '#1e2050', rim: '#6070b0', snow: '#d9e0f5', snowDark: '#8a92c0' }, 64);
    // forested ridge: rows of small dark pines
    const fr = ridge(rnd, W, 112, 18, .5, [20, 30]);
    for (let x = 0; x < W; x++) for (let y = fr[x + 1]; y < H; y++) K.dot(x, y, dith(x, y, (y - fr[x + 1]) / 30) ? '#122a30' : '#1a3a40');
    for (let x = 1; x < W; x += 2 + Math.floor(rnd() * 3)) pine(K, x, fr[x + 1] + 4, 7 + Math.floor(rnd() * 6), { trunk: '#1a2a28', dark: '#12302e', mid: '#1c4442', light: '#2e6260' });

    // the meadow the town sits in
    for (let y = GROUND - 6; y < H; y++) for (let x = 0; x < W; x++) K.dot(x, y, dith(x, y, (y - (GROUND - 6)) / 40) ? '#183a26' : '#22502f');
    for (let x = 0; x < W; x++) K.dot(x, GROUND - 6, '#3a7a44');

    // back row of tall pines behind the cabins
    const PINE = { trunk: '#3a2414', dark: '#0f3a26', mid: '#1c5a36', light: '#3a8a4a' };
    const OAK = { trunk: '#5a3a22', trunkDark: '#3a2414', dark: '#1e4a26', mid: '#2e6a32', light: '#5a9a46' };
    for (let x = 3; x < W; x += 5 + Math.floor(rnd() * 9)) pine(K, x, GROUND - 2 + Math.floor(rnd() * 3), 20 + Math.floor(rnd() * 16), PINE);

    // cabins, oaks and pines along the street; remember the windows and lamps
    const windows = [], lamps = [];
    const ROOFS = [
      { roof: '#8a3a3a', roofDark: '#64282c', roofLight: '#a85050' },
      { roof: '#3a5a8a', roofDark: '#283e64', roofLight: '#5076a8' },
      { roof: '#4a6a3a', roofDark: '#324a28', roofLight: '#668a4e' },
      { roof: '#6a4a8a', roofDark: '#4a3264', roofLight: '#8a66a8' }
    ];
    const LOG = { log: '#8a5430', logLight: '#a86e40', logDark: '#5e3620' };
    let x = 6 + Math.floor(rnd() * 14);
    while (x < W - 30) {
      const pick = rnd();
      if (pick < .55) {
        const w = 28 + Math.floor(rnd() * 16);
        const pal = Object.assign({}, LOG, ROOFS[Math.floor(rnd() * ROOFS.length)]);
        windows.push(...cabin(K, x, GROUND + 2, w, 19 + Math.floor(rnd() * 5), rnd, pal));
        x += w + 8 + Math.floor(rnd() * 12);
      } else if (pick < .8) {
        oak(K, x + 6, GROUND + 4, 9 + Math.floor(rnd() * 5), rnd, OAK);
        x += 18 + Math.floor(rnd() * 8);
      } else {
        pine(K, x + 3, GROUND + 4, 26 + Math.floor(rnd() * 10), PINE);
        x += 10 + Math.floor(rnd() * 6);
      }
      if (rnd() < .45) { lamps.push(x - 4); }
    }

    // the path: packed earth with pebbles, edged with stones
    for (let y = PATH_TOP; y < PATH_BOT; y++) for (let x2 = 0; x2 < W; x2++) {
      const f = Math.abs(y - (PATH_TOP + PATH_BOT) / 2) / ((PATH_BOT - PATH_TOP) / 2);
      K.dot(x2, y, dith(x2, y, f * .9) ? '#b08a58' : '#c9a46a');
    }
    for (let i = 0; i < W / 2; i++) K.dot(Math.floor(rnd() * W), PATH_TOP + 2 + Math.floor(rnd() * (PATH_BOT - PATH_TOP - 4)), rnd() < .5 ? '#e0c28e' : '#8a6a3e');
    for (let x2 = 0; x2 < W; x2 += 4 + Math.floor(rnd() * 3)) {
      K.px(x2, PATH_TOP - 1, 3, 2, '#8a8496'); K.dot(x2, PATH_TOP - 1, '#b0aac0');
      K.px(x2 + 1, PATH_BOT - 1, 3, 2, '#6e687e'); K.dot(x2 + 1, PATH_BOT - 1, '#9a94aa');
    }
    // lamp posts by the path
    for (const lx of lamps) { lampGlow(g, lx, PATH_TOP); lamp(K, lx, PATH_TOP); }

    // foreground grass with tufts
    for (let y = PATH_BOT + 1; y < H; y++) for (let x2 = 0; x2 < W; x2++) K.dot(x2, y, dith(x2, y, (y - PATH_BOT) / 30) ? '#122e1c' : '#1a3e26');
    for (let i = 0; i < W * .8; i++) {
      const tx = Math.floor(rnd() * W), ty = PATH_BOT + 3 + Math.floor(rnd() * (H - PATH_BOT - 3));
      K.dot(tx, ty, '#3a7a44'); K.dot(tx + 1, ty - 1, '#2e6a3a');
    }
    // native plants along both edges of the path, the back row small and the front row doubled
    if (plants) {
      const kinds = Object.keys(plants);
      for (let px0 = 2 + Math.floor(rnd() * 6); px0 < W - 9; px0 += 7 + Math.floor(rnd() * 14)) {
        const p = plants[kinds[Math.floor(rnd() * kinds.length)]];
        K.rows(p.rows, p.pal, px0, PATH_TOP - p.rows.length - 1, rnd() < .5);
      }
      for (let px0 = 4 + Math.floor(rnd() * 10); px0 < W - 18; px0 += 16 + Math.floor(rnd() * 22)) {
        const p = plants[kinds[Math.floor(rnd() * kinds.length)]];
        const flip = rnd() < .5, w = p.rows[0].length, y0 = H - p.rows.length * 2 - 2;
        for (let j = 0; j < p.rows.length; j++) for (let i = 0; i < w; i++) {
          const c = p.pal[p.rows[j][flip ? w - 1 - i : i]];
          if (c) K.px(px0 + i * 2, y0 + j * 2, 2, 2, c);
        }
      }
    }

    // a cat in some of the lit windows
    const cats = [];
    const crnd = rng(7);
    for (const w of windows) if (w.lit && crnd() < .75) cats.push({ x: w.x + (crnd() < .5 ? 0 : 2), y: w.y + 2, face: crnd() < .5, ph: Math.floor(crnd() * 40) });
    return { bg, cats, lamps };
  }

  // The cats in the windows: a dark shape with a tail that swishes now and then.
  function drawCats(g, cats, t, still) {
    const K = kit(g);
    for (const c of cats) {
      // the cat blinks now and then, and its tail curls up beside it and swishes
      const blink = !still && (t + c.ph * 3) % 90 < 3;
      K.rows(WINDOW_CAT, { k: '#2a1a24', e: blink ? '#2a1a24' : '#c8f060' }, c.x, c.y, false);
      const swish = still ? 0 : Math.floor(((t + c.ph) % 40) / 10) % 2;
      const side = c.face ? -1 : 1, tx = c.face ? c.x - 1 : c.x + 7;
      K.dot(tx, c.y + 6, '#2a1a24'); K.dot(tx, c.y + 5, '#2a1a24');
      K.dot(tx + side * swish, c.y + 4, '#2a1a24');
    }
  }

  /* ---------- The neighbors ---------- */
  function makeWalkers(W) {
    const rnd = rng(2026);
    const n = Math.max(2, Math.min(9, Math.round(W / 80)));
    const out = [];
    for (let i = 0; i < n; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const r = rnd();
      const pet = r < .45 ? 'dog' : r < .7 ? 'small' : 'cat';
      const skin = SKIN[Math.floor(rnd() * SKIN.length)], hair = HAIR[Math.floor(rnd() * HAIR.length)];
      const top = TOPS[Math.floor(rnd() * TOPS.length)], legs = LEGS_COL[Math.floor(rnd() * LEGS_COL.length)];
      const coat = pet === 'cat' ? CAT_COATS[Math.floor(rnd() * CAT_COATS.length)] : DOG_COATS[Math.floor(rnd() * DOG_COATS.length)];
      out.push({
        x: (i + .3 + rnd() * .4) * (W / n),
        dir,
        feet: dir === 1 ? PATH_TOP + 9 : PATH_BOT - 2,
        speed: .3 + rnd() * .2,
        step: Math.floor(rnd() * 2),
        tick: Math.floor(rnd() * 8),
        hat: rnd() < .35, skirt: rnd() < .3,
        pal: { k: '#1a1426', h: hair[0], H: hair[1], s: skin[0], S: skin[1], e: '#1a1426', a: top[0], A: top[1], j: legs[0], J: legs[1], b: '#2a1e18', t: HATS[Math.floor(rnd() * HATS.length)] },
        pet,
        petPal: { k: '#1a1426', c: coat[0], C: coat[1], w: coat[2] || coat[0], e: '#1a1426', n: '#1a1426', p: '#f08cae' }
      });
    }
    return out;
  }

  function drawWalker(g, w) {
    const K = kit(g);
    const body = person(w.step, w.hat, w.skirt);
    const pet = (w.pet === 'dog' ? DOG : w.pet === 'small' ? SMALL_DOG : CAT)[w.step];
    const flip = w.dir === -1;
    const bw = body[0].length, pw = pet[0].length;
    const x0 = Math.round(w.x), y0 = w.feet - body.length + 1;
    const petX = flip ? x0 - 5 - pw : x0 + bw + 5;
    const petY = w.feet - pet.length + 1;
    // a soft shadow on the path
    g.fillStyle = 'rgba(20,12,30,.28)';
    g.fillRect(x0 + 1, w.feet + 1, bw - 2, 1); g.fillRect(petX + 1, w.feet + 1, pw - 2, 1);
    // the leash, sagging from the hand to the collar
    const hand = flip ? [x0 + 2, y0 + 10] : [x0 + bw - 3, y0 + 10];
    const collar = flip ? [petX + 3, petY + 3] : [petX + pw - 4, petY + 3];
    const steps = Math.abs(collar[0] - hand[0]);
    for (let i = 0; i <= steps; i++) {
      const tt = steps ? i / steps : 0;
      const sag = Math.round(Math.sin(tt * Math.PI) * 3);
      K.dot(hand[0] + (collar[0] - hand[0]) * tt, hand[1] + (collar[1] - hand[1]) * tt + sag, '#c2412d');
    }
    K.rows(body, w.pal, x0, y0, flip);
    K.rows(pet, w.petPal, petX, petY, flip);
  }

  return { H, GROUND, PATH_TOP, PATH_BOT, build, drawCats, makeWalkers, drawWalker, rng, sprites: { DOG, SMALL_DOG, CAT, WINDOW_CAT, person } };
});
