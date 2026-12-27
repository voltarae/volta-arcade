/* Rescue Arcade — the lobby street: the sky, the shop-window scenes and the pets walking by.
   Everything is original pixel art drawn from rectangles and the sprites in sprites.js.
   Scenes are laid out on 160 × 96 art pixels and painted ST.SCALE times larger, so the pets in them have detail. */
(function (root, factory) {
  const ST = factory();
  if (typeof module === 'object' && module.exports) module.exports = ST;
  else root.ST = ST;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ST = { W: 160, H: 96, SCALE: 4 };
  const R = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const sprite = (ctx, name, x, y, s, opts) => { if (typeof SP !== 'undefined') SP.draw(ctx, name, x, y, s || 1, opts); };

  /* A seeded random, so each scene looks the same every visit */
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  ST.rng = rng;

  /* ── Little pixel props ── */
  function bowl(ctx, x, y, food) {
    R(ctx, x + 1, y, 12, 2, food || '#c97a3a');
    R(ctx, x, y + 2, 14, 4, '#3d6fb3'); R(ctx, x + 1, y + 6, 12, 1, '#24477a');
    R(ctx, x + 2, y + 3, 4, 1, '#7aa6e0');
  }
  /* A crescent moon: a disc with a second disc taken out of it */
  function moon(ctx, x, y, r, c) {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (i * i + j * j > r * r + r * 0.6) continue;
      const a = i - r * 0.55, b = j + r * 0.3;
      if (a * a + b * b < r * r * 0.72) continue;
      R(ctx, x + r + i, y + r + j, 1, 1, c);
    }
  }
  ST.moon = moon;
  function sparkle(ctx, x, y, c) { R(ctx, x, y - 2, 1, 5, c); R(ctx, x - 2, y, 5, 1, c); }
  function plant(ctx, x, y) {
    R(ctx, x + 2, y + 8, 8, 6, '#a0522d'); R(ctx, x + 1, y + 7, 10, 2, '#7a3d20');
    R(ctx, x + 4, y, 4, 8, '#3f8f4f'); R(ctx, x, y + 3, 5, 3, '#4fa65e'); R(ctx, x + 7, y + 2, 5, 3, '#4fa65e'); R(ctx, x + 5, y - 2, 2, 3, '#6cc27a');
  }
  function heart(ctx, x, y, c) { R(ctx, x, y + 1, 2, 2, c); R(ctx, x + 3, y + 1, 2, 2, c); R(ctx, x + 1, y, 1, 1, c); R(ctx, x + 3, y, 1, 1, c); R(ctx, x + 1, y + 3, 3, 1, c); R(ctx, x + 2, y + 4, 1, 1, c); R(ctx, x, y + 1, 5, 2, c); }

  /* ── Shop-window scenes ── */
  ST.scenes = {
    /* Rescue Run: a hedge maze from above at night */
    run(ctx, o) {
      const map = [
        '##########',
        '#...#....#',
        '#.#...##.#',
        '#.#.#....#',
        '#...#.##.#',
        '##########'
      ];
      R(ctx, 0, 0, 160, 96, '#2a2440');
      for (let y = 0; y < 6; y++) for (let x = 0; x < 10; x++) {
        if (map[y][x] !== '#') continue;
        R(ctx, x * 16, y * 16, 16, 16, '#2f7a4a'); R(ctx, x * 16, y * 16, 16, 3, '#4fa66a'); R(ctx, x * 16, y * 16 + 14, 16, 2, '#173d25');
        R(ctx, x * 16 + 4, y * 16 + 6, 2, 2, '#3d9459'); R(ctx, x * 16 + 10, y * 16 + 9, 2, 2, '#3d9459');
      }
      [[2, 1], [3, 1], [6, 1], [7, 1], [8, 2], [5, 3], [7, 3], [1, 3], [1, 4], [3, 4]].forEach(([x, y]) => sprite(ctx, 'treat', x * 16 + 4, y * 16 + 4, 1));
      sprite(ctx, 'collar', 8 * 16 + 4, 4 * 16 + 4, 1);
      sprite(ctx, 'home', 8 * 16, 1 * 16, 1);
      sprite(ctx, 'officer', 6 * 16, 3 * 16, 1);
      sprite(ctx, 'thief', 3 * 16, 3 * 16, 1);
      sprite(ctx, o.species === 'cat' ? 'cat' : 'dog', 1 * 16, 1 * 16, 1, { coat: o.coat, img: o.img });
      // the trail of eaten treats behind the pet
      R(ctx, 1 * 16 + 7, 2 * 16 + 7, 2, 2, '#4a4160');
    },
    /* Pet cards: a fan of trading cards on a shop counter, one of them shiny */
    cards(ctx, o) {
      R(ctx, 0, 0, 160, 96, '#3a2a4a');
      for (let x = 0; x < 160; x += 20) R(ctx, x, 0, 1, 60, '#45345a');
      R(ctx, 0, 60, 160, 36, '#7a4e2e'); R(ctx, 0, 60, 160, 3, '#a06a3e'); R(ctx, 0, 76, 160, 1, '#5e3a20'); R(ctx, 0, 88, 160, 1, '#5e3a20');
      const card = (x, y, coat, sp, shiny) => {
        R(ctx, x + 3, y + 3, 40, 54, 'rgba(0,0,0,.35)');
        R(ctx, x, y, 40, 54, '#14101c'); R(ctx, x + 2, y + 2, 36, 50, shiny ? '#f5c842' : (o.primary || '#2f6fb3'));
        R(ctx, x + 4, y + 4, 32, 6, '#fbf7ee'); R(ctx, x + 6, y + 6, 18, 2, '#14101c');
        R(ctx, x + 4, y + 12, 32, 24, shiny ? '#ffe9a8' : '#cfe4ff');
        sprite(ctx, sp, x + 9, y + 12.5, 1.45, { coat, img: shiny ? o.img : null });
        R(ctx, x + 4, y + 38, 32, 12, '#fbf7ee'); R(ctx, x + 6, y + 40, 22, 2, '#4c4a5a'); R(ctx, x + 6, y + 44, 16, 2, '#4c4a5a');
        if (shiny) { R(ctx, x + 6, y + 12, 3, 24, 'rgba(255,255,255,.55)'); R(ctx, x + 12, y + 12, 1, 24, 'rgba(255,255,255,.4)'); sparkle(ctx, x + 36, y + 2, '#ffffff'); sparkle(ctx, x + 2, y + 50, '#ffffff'); }
      };
      card(18, 22, '#a86b3c', 'dog');
      card(60, 12, o.coat, o.species === 'cat' ? 'cat' : 'dog', true);
      card(102, 22, '#e08a3c', 'cat');
      sparkle(ctx, 56, 8, '#f5c842'); sparkle(ctx, 148, 18, '#f5c842'); sparkle(ctx, 10, 14, '#fbf7ee');
    },
    /* Foster care quiz: a chalkboard of care meters beside a happy pet */
    quiz(ctx, o) {
      R(ctx, 0, 0, 160, 96, '#e9d8b8');
      for (let y = 4; y < 70; y += 8) R(ctx, 0, y, 160, 1, '#dcc8a2');
      R(ctx, 0, 70, 160, 26, '#9c6b45'); R(ctx, 0, 70, 160, 2, '#7a5032');
      R(ctx, 8, 8, 96, 56, '#6b4a33'); R(ctx, 11, 11, 90, 50, '#2d5a3d');
      const meter = (y, icon, fill, c) => {
        sprite(ctx, icon, 15, y - 1, 1);
        R(ctx, 26, y, 68, 7, '#1d3b28'); R(ctx, 27, y + 1, Math.round(66 * fill), 5, c); R(ctx, 27, y + 1, Math.round(66 * fill), 1, 'rgba(255,255,255,.45)');
      };
      meter(15, 'treat', 0.8, '#f2a33a');
      meter(26, 'toy', 0.6, '#5aa9e6');
      meter(37, 'heart', 0.9, '#6fd08c');
      meter(48, 'collar', 0.45, '#f08cae');
      R(ctx, 30, 62, 36, 3, '#fbf7ee');                         // chalk on the ledge
      sprite(ctx, o.species === 'cat' ? 'cat' : 'dog', 110, 42, 2, { coat: o.coat, img: o.img });
      R(ctx, 112, 8, 26, 18, '#ffffff'); R(ctx, 118, 26, 4, 3, '#ffffff'); R(ctx, 119, 29, 2, 2, '#ffffff');
      R(ctx, 121, 11, 6, 2, '#14101c'); R(ctx, 126, 13, 2, 3, '#14101c'); R(ctx, 123, 16, 3, 2, '#14101c'); R(ctx, 123, 20, 3, 2, '#14101c');
      plant(ctx, 146, 58);
    },
    /* Pixel builder: a photo turning into a pixel portrait on an easel */
    builder(ctx, o) {
      R(ctx, 0, 0, 160, 96, '#2b2350');
      R(ctx, 0, 76, 160, 20, '#4b3a2a'); R(ctx, 0, 76, 160, 2, '#6b5238');
      // the photo (soft and blurry on purpose)
      R(ctx, 10, 24, 40, 46, '#fbf7ee'); R(ctx, 13, 27, 34, 30, '#8fb5d9');
      R(ctx, 13, 45, 34, 12, '#7a9a5a');
      const c = o.coat || '#a86b3c';
      R(ctx, 22, 36, 16, 14, c); R(ctx, 20, 34, 6, 6, c); R(ctx, 34, 34, 6, 6, c); R(ctx, 25, 41, 2, 2, '#14101c'); R(ctx, 33, 41, 2, 2, '#14101c');
      R(ctx, 13, 59, 34, 2, '#c8c0b0');
      // arrow
      R(ctx, 56, 44, 14, 4, '#f5c842'); R(ctx, 68, 40, 2, 12, '#f5c842'); R(ctx, 70, 42, 2, 8, '#f5c842'); R(ctx, 72, 44, 2, 4, '#f5c842');
      // easel
      R(ctx, 92, 70, 3, 22, '#8a5a32'); R(ctx, 140, 70, 3, 22, '#8a5a32'); R(ctx, 116, 8, 3, 10, '#8a5a32');
      R(ctx, 84, 14, 66, 58, '#14101c'); R(ctx, 87, 17, 60, 52, '#fbf7ee');
      sprite(ctx, o.species === 'cat' ? 'cat' : 'dog', 101, 27, 2, { coat: c, img: o.img });
      R(ctx, 84, 72, 66, 4, '#8a5a32');
      // palette
      R(ctx, 54, 78, 30, 12, '#d9b27a'); [['#b8322b', 57], ['#f5c842', 63], ['#3d6fb3', 69], ['#4fa66a', 75]].forEach(([col, x]) => R(ctx, x, 81, 4, 4, col));
      sparkle(ctx, 150, 10, '#f5c842'); sparkle(ctx, 80, 8, '#ffffff');
    },
    /* Virtual Foster Pet: a cozy room with a pet asleep in its bed */
    foster(ctx, o, t) {
      R(ctx, 0, 0, 160, 96, '#8a5f8f');
      for (let x = 0; x < 160; x += 12) R(ctx, x, 0, 6, 66, '#96699b');
      R(ctx, 0, 66, 160, 30, '#a0703f'); for (let x = 0; x < 160; x += 24) R(ctx, x, 66, 1, 30, '#8a5f33'); R(ctx, 0, 66, 160, 2, '#5e3a20');
      // window with the moon
      // o.time: 'morning' / 'afternoon' show daylight; anything else is night
      const day = o.time === 'morning' || o.time === 'afternoon';
      R(ctx, 104, 8, 44, 36, '#3b2a20'); R(ctx, 107, 11, 38, 30, day ? (o.time === 'morning' ? '#9fd8ff' : '#f8c27a') : '#1b1446');
      if (day) { R(ctx, 112, 15, 7, 7, '#fff3a0'); R(ctx, 113, 14, 5, 9, '#fff3a0'); R(ctx, 111, 16, 9, 5, '#fff3a0'); R(ctx, 130, 30, 12, 3, '#ffffff'); R(ctx, 132, 28, 7, 2, '#ffffff'); }
      else { moon(ctx, 110, 13, 5, '#fff3c4'); R(ctx, 134, 15, 1, 1, '#ffffff'); R(ctx, 140, 31, 1, 1, '#ffffff'); R(ctx, 130, 34, 1, 1, '#ffffff'); }
      R(ctx, 125, 11, 2, 30, '#3b2a20'); R(ctx, 107, 25, 38, 2, '#3b2a20');
      // rug
      R(ctx, 26, 80, 84, 12, '#c0504d'); R(ctx, 30, 83, 76, 6, '#e07a5f'); R(ctx, 30, 85, 76, 1, '#f2cc8f');
      // bed
      R(ctx, 36, 68, 56, 16, '#3d6fb3'); R(ctx, 34, 72, 60, 10, '#3d6fb3'); R(ctx, 40, 70, 48, 8, '#7aa6e0');
      sprite(ctx, o.species === 'cat' ? 'cat' : 'dog', 52, 48, 1.55, { coat: o.coat, img: o.img });
      const z = day && !o.sleep ? -1 : (t && !o.still) ? Math.floor(t / 600) % 3 : 2;
      ['#ffffff', '#ffffff', '#ffffff'].slice(0, z + 1).forEach((c, i) => { const x = 74 + i * 6, y = 50 - i * 7; R(ctx, x, y, 4, 1, c); R(ctx, x + 2, y + 1, 1, 1, c); R(ctx, x + 1, y + 2, 1, 1, c); R(ctx, x, y + 3, 4, 1, c); });
      bowl(ctx, 12, 84); sprite(ctx, 'toy', 120, 82, 1);
      heart(ctx, 24, 20, '#f08cae'); heart(ctx, 86, 14, '#f08cae');
      plant(ctx, 6, 50);
    },
    /* Virtual Foster Pet, Fetch: a backyard with distance markers 1–10.
       o.zone [a, b]: the pet's catch zone. o.petX / o.ballX / o.ballY: art-pixel positions. o.toy: 'ball' or 'feather'. */
    yard(ctx, o, t) {
      const night = o.time === 'night';
      R(ctx, 0, 0, 160, 96, night ? '#1b1446' : '#9fd8ff');
      R(ctx, 0, 40, 160, 10, night ? '#2a1c5c' : '#c4e8ff');
      if (night) { moon(ctx, 128, 8, 6, '#fff3c4'); [[20, 10], [50, 22], [90, 8], [110, 26]].forEach(([x, y]) => R(ctx, x, y, 1, 1, '#ffffff')); }
      else { R(ctx, 128, 8, 10, 10, '#fff3a0'); R(ctx, 126, 10, 14, 6, '#fff3a0'); R(ctx, 30, 14, 18, 4, '#ffffff'); R(ctx, 34, 11, 10, 3, '#ffffff'); R(ctx, 84, 22, 14, 3, '#ffffff'); }
      // fence
      R(ctx, 0, 36, 160, 3, '#c8a06a'); R(ctx, 0, 44, 160, 3, '#c8a06a');
      for (let x = 2; x < 160; x += 10) { R(ctx, x, 30, 6, 22, '#e2c08c'); R(ctx, x + 1, 29, 4, 1, '#e2c08c'); R(ctx, x + 5, 30, 1, 22, '#a8804c'); }
      // grass
      R(ctx, 0, 52, 160, 44, night ? '#2f6a3f' : '#5fb35a');
      for (let x = 0; x < 160; x += 7) R(ctx, x, 52 + (x % 3), 2, 2, night ? '#3d8050' : '#7fd06a');
      const px = p => 14 + p * 13;
      if (o.zone) { const a = px(o.zone[0]) - 6, b = px(o.zone[1]) + 6; R(ctx, a, 58, b - a, 30, night ? 'rgba(255,243,160,.18)' : 'rgba(255,255,255,.28)'); R(ctx, a, 58, b - a, 1, '#fff3a0'); R(ctx, a, 87, b - a, 1, '#fff3a0'); }
      // distance markers
      for (let i = 1; i <= 10; i++) { const x = px(i); R(ctx, x, 88, 1, 4, '#fbf7ee'); if (i % 5 === 0) R(ctx, x - 1, 88, 3, 6, '#fbf7ee'); }
      // you: a little thrower's arm at the left
      R(ctx, 2, 62, 8, 26, '#3d6fb3'); R(ctx, 3, 54, 6, 8, '#e0b48a'); R(ctx, 9, 64, 6, 3, '#e0b48a');
      sprite(ctx, o.species === 'cat' ? 'cat' : 'dog', Math.round(o.petX == null ? 40 : o.petX) - 12, 58, 1.5, { coat: o.coat, img: o.img });
      if (o.ballX != null) {
        const bx = Math.round(o.ballX), by = Math.round(o.ballY == null ? 76 : o.ballY);
        if (o.toy === 'feather') { R(ctx, bx, by - 6, 1, 8, '#6b4a33'); R(ctx, bx - 2, by - 9, 5, 3, '#f08cae'); R(ctx, bx - 1, by - 11, 3, 2, '#f5c842'); }
        else { R(ctx, bx - 1, by - 2, 4, 4, '#f5c842'); R(ctx, bx - 2, by - 1, 6, 2, '#f5c842'); R(ctx, bx, by - 1, 2, 1, '#ffffff'); }
      }
      if (o.mood === 'catch') { sparkle(ctx, (o.petX || 40) - 10, 56, '#ffffff'); sparkle(ctx, (o.petX || 40) + 10, 52, '#f5c842'); heart(ctx, (o.petX || 40) - 2, 50, '#f08cae'); }
    },
    /* Paws & Facts: a game-show stage. The pet hosts from behind a podium.
       o.mood: 'right' (sparkles and a heart), 'wrong' (a question mark), anything else is idle. o.lights: 0–10 lit bulbs. */
    facts(ctx, o, t) {
      R(ctx, 0, 0, 160, 96, '#1d1440');
      // curtains with folds
      for (let x = 0; x < 160; x += 8) { R(ctx, x, 0, 4, 70, '#8c1f3a'); R(ctx, x + 4, 0, 4, 70, '#a8294a'); R(ctx, x + 1, 0, 1, 70, '#c2405f'); }
      R(ctx, 30, 0, 100, 70, '#241a52');                                   // the open middle of the stage
      for (let x = 30; x < 130; x += 10) R(ctx, x, 0, 1, 70, '#2c2160');
      R(ctx, 0, 0, 160, 8, '#f5c842'); R(ctx, 0, 8, 160, 2, '#b8860b');    // gold valance
      for (let x = 4; x < 160; x += 12) R(ctx, x, 3, 4, 2, '#fff3a0');
      // spotlight cone
      ctx.fillStyle = 'rgba(255,243,160,.13)'; ctx.beginPath(); ctx.moveTo(72, 10); ctx.lineTo(88, 10); ctx.lineTo(116, 70); ctx.lineTo(44, 70); ctx.closePath(); ctx.fill();
      // stage floor
      R(ctx, 0, 70, 160, 26, '#5a3a2a'); R(ctx, 0, 70, 160, 2, '#f5c842');
      for (let x = 0; x < 160; x += 16) R(ctx, x, 72, 1, 24, '#4a2e20');
      // light-up scoreboard bulbs along the top of the stage
      const lit = Math.max(0, Math.min(10, o.lights == null ? 6 : o.lights));
      for (let i = 0; i < 10; i++) { const x = 36 + i * 9; R(ctx, x, 14, 6, 6, '#14101c'); R(ctx, x + 1, 15, 4, 4, i < lit ? '#ffd23f' : '#4a3f6b'); if (i < lit) R(ctx, x + 1, 15, 2, 1, '#ffffff'); }
      // the host pet behind the podium
      const bob = (t && !o.still && o.mood === 'right') ? (Math.floor(t / 180) % 2) * -2 : 0;
      sprite(ctx, o.species === 'cat' ? 'cat' : 'dog', 61, 22 + bob, 2.4, { coat: o.coat, img: o.img });
      // podium with a big question mark
      R(ctx, 52, 56, 56, 30, '#14101c'); R(ctx, 54, 58, 52, 26, o.primary || '#2f6fb3'); R(ctx, 54, 58, 52, 3, 'rgba(255,255,255,.35)');
      R(ctx, 48, 52, 64, 6, '#14101c'); R(ctx, 50, 53, 60, 4, '#f5c842');
      const q = '#fbf7ee';
      R(ctx, 75, 63, 10, 3, q); R(ctx, 83, 66, 3, 4, q); R(ctx, 79, 70, 5, 3, q); R(ctx, 79, 73, 3, 3, q); R(ctx, 79, 78, 3, 3, q);
      // buzzer
      R(ctx, 114, 62, 12, 4, '#14101c'); R(ctx, 116, 58, 8, 5, o.mood === 'wrong' ? '#6b6b7a' : '#e0453a'); R(ctx, 117, 58, 3, 1, '#ffb0a8');
      if (o.mood === 'right') {
        sparkle(ctx, 56, 24, '#ffffff'); sparkle(ctx, 104, 30, '#f5c842'); sparkle(ctx, 98, 18, '#ffffff'); sparkle(ctx, 50, 40, '#f5c842');
        heart(ctx, 98, 38, '#f08cae'); heart(ctx, 58, 32, '#f08cae');
      } else if (o.mood === 'wrong') {
        R(ctx, 96, 18, 16, 16, '#ffffff'); R(ctx, 98, 34, 3, 3, '#ffffff');
        R(ctx, 100, 21, 7, 2, '#14101c'); R(ctx, 106, 23, 2, 3, '#14101c'); R(ctx, 102, 26, 3, 2, '#14101c'); R(ctx, 102, 30, 3, 2, '#14101c');
      } else {
        sparkle(ctx, 20, 24, '#fff3a0'); sparkle(ctx, 142, 30, '#fff3a0');
      }
      plant(ctx, 6, 56); plant(ctx, 142, 56);
    }
  };
  ST.drawScene = function (canvas, name, opts, t) {
    const w = ST.W * ST.SCALE, h = ST.H * ST.SCALE;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ST.SCALE, 0, 0, ST.SCALE, 0, 0);
    ctx.imageSmoothingEnabled = false;
    (ST.scenes[name] || ST.scenes.run)(ctx, opts || {}, t);
    return canvas;
  };

  /* ── The sky behind the street: stepped dusk bands, stars, moon, clouds, mountains, a town ── */
  ST.SKY = ['#120d33', '#1b1446', '#2a1c5c', '#3b2a6b', '#5a3478', '#7e4382', '#a5557f', '#d06f74', '#f08a5d', '#f8b36b'];
  ST.sky = function (canvas, t, o) {
    o = o || {};
    const w = canvas.width, h = canvas.height, ctx = canvas.getContext('2d'), r = rng(7);
    ctx.imageSmoothingEnabled = false;
    if (o.highContrast) { R(ctx, 0, 0, w, h, '#000000'); return; }
    const band = Math.ceil(h * 0.62 / ST.SKY.length);
    ST.SKY.forEach((c, i) => {
      R(ctx, 0, i * band, w, band + 1, c);
      // dithered edge between bands, like a 16-bit sky
      const next = ST.SKY[i + 1]; if (!next) return;
      for (let x = (i % 2); x < w; x += 2) R(ctx, x, (i + 1) * band - 1, 1, 1, next);
    });
    R(ctx, 0, ST.SKY.length * band, w, h, ST.SKY[ST.SKY.length - 1]);
    // stars
    const tw = t ? t / 700 : 0;
    for (let i = 0; i < Math.round(w * h / 900); i++) {
      const x = Math.floor(r() * w), y = Math.floor(r() * h * 0.38), ph = r() * 6;
      const on = o.still || Math.sin(tw + ph) > -0.3;
      if (!on) continue;
      R(ctx, x, y, 1, 1, i % 7 ? '#ffffff' : '#ffe9a8');
      if (i % 11 === 0) { R(ctx, x - 1, y, 3, 1, 'rgba(255,255,255,.6)'); R(ctx, x, y - 1, 1, 3, 'rgba(255,255,255,.6)'); }
    }
    // moon
    const mx = Math.round(w * 0.82), my = Math.round(h * 0.08);
    moon(ctx, mx, my, 7, '#fff3c4');
    // clouds drift slowly
    const drift = o.still ? 0 : (t || 0) / 180;
    for (let i = 0; i < 5; i++) {
      const cw = 26 + Math.floor(r() * 30), cy = Math.round(h * (0.18 + r() * 0.25)), base = r() * (w + 80);
      const cx = Math.round(((base + drift * (0.4 + i * 0.12)) % (w + 80)) - 60);
      const c1 = '#c47a9a', c2 = '#e59aa5';
      R(ctx, cx, cy + 4, cw, 5, c1); R(ctx, cx + 4, cy + 1, cw - 10, 4, c2); R(ctx, cx + 8, cy - 2, Math.round(cw / 3), 4, c2); R(ctx, cx + 2, cy + 8, cw - 4, 1, '#9c5a86');
    }
    // far mountains and near hills
    const ridge = (y0, amp, col, step, seed) => {
      const rr = rng(seed); let y = y0;
      for (let x = 0; x < w; x += step) {
        y = Math.max(y0 - amp, Math.min(y0 + amp * 0.4, y + Math.round((rr() - 0.5) * amp * 0.5)));
        R(ctx, x, y, step, h - y, col);
        if (col === '#3a2a5a' && rr() < 0.25) R(ctx, x, y, step, 2, '#e8e0ff');   // snow on the peaks
      }
    };
    ridge(Math.round(h * 0.56), Math.round(h * 0.14), '#3a2a5a', 3, 11);
    ridge(Math.round(h * 0.66), Math.round(h * 0.06), '#2a2148', 4, 23);
    // the town's lit windows on the hill
    const town = rng(31);
    for (let x = 4; x < w; x += 9 + Math.floor(town() * 10)) {
      const bh = 6 + Math.floor(town() * 12), y = Math.round(h * 0.70) - bh;
      R(ctx, x, y, 7, h - y, '#1d1838');
      for (let j = y + 2; j < y + bh; j += 4) if (town() < 0.55) R(ctx, x + 2, j, 2, 2, '#f5c842');
    }
    R(ctx, 0, Math.round(h * 0.70), w, h, '#1d1838');
  };

  /* ── Pets out for a walk along the road ── */
  ST.road = function (canvas, t, pets, o) {
    o = o || {};
    const k = o.scale || 1, w = canvas.width / k, h = canvas.height / k, ctx = canvas.getContext('2d');   // k: real pixels to an art pixel
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (o.highContrast) { R(ctx, 0, 0, w, h, '#000000'); R(ctx, 0, 6, w, 2, '#ffffff'); R(ctx, 0, h - 4, w, 2, '#ffffff'); }
    else {
      R(ctx, 0, 0, w, 8, '#9a94a8'); for (let x = 0; x < w; x += 16) R(ctx, x, 0, 1, 8, '#7d7790'); R(ctx, 0, 7, w, 1, '#5d5870');
      R(ctx, 0, 8, w, h - 8, '#3c3848');
      for (let x = 0; x < w; x += 24) R(ctx, x, Math.round(h * 0.68), 12, 2, '#e8d27a');
      R(ctx, 0, h - 3, w, 3, '#5d5870');
    }
    const list = (pets && pets.length ? pets : [{ species: 'dog', coat: '#a86b3c' }, { species: 'cat', coat: '#e08a3c' }]).slice(0, 6);
    const step = o.still ? 0 : (t || 0) / 40;
    list.forEach((p, i) => {
      const span = w + 40, dirR = i % 2 === 0;
      let x = ((i * span / list.length) + step * (0.7 + (i % 3) * 0.15)) % span - 20;
      if (!dirR) x = w - x;
      const bob = (!o.still && Math.floor(step / 4 + i) % 2) ? 1 : 0;
      const y = 4 + (i % 2 ? 10 : 0) - bob;
      ctx.save();
      if (!dirR) { ctx.translate(Math.round(x) * 2 + 16, 0); ctx.scale(-1, 1); }
      sprite(ctx, p.species === 'cat' ? 'cat' : 'dog', Math.round(x), y, 1.1, { coat: p.coat, img: p.img });
      ctx.restore();
    });
  };
  return ST;
});
