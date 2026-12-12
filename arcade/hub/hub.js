/* Volta's Arcade — builds the cabinets, the night sky and the little mountain town.
   Animation follows the device's reduced-motion setting until the player picks with the
   Animation button (remembered on this device). With animation off, everything is drawn once and stays still. */
(function () {
  'use strict';
  const D = window.VA_DATA, SP = window.VA_SPRITES, ART = window.VA_ART;
  const $ = id => document.getElementById(id);

  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { /* private browsing: nothing is kept */ }
    return null;
  }
  function rng(seed) { // small seeded random, so the town looks the same every visit
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------------- The cabinets ---------------- */
  const RESCUE_KEY = 'volta-arcade-rescue';

  function cabinet(g) {
    const t = g.theme;
    const style = '--c-body:' + t.body + ';--c-trim:' + t.trim + ';--c-ink:' + t.ink + ';--c-marquee:' + t.marquee +
      ';--c-marquee-ink:' + t.marqueeInk + ';--c-screen1:' + t.screen1 + ';--c-screen2:' + t.screen2 +
      ';--c-btn:' + t.btn + ';--c-btn-ink:' + t.btnInk;
    const L = ART ? ART.logo(g.id, t) : null;
    const look = ART ? ';' + ART.fontStyle(g.id) + ';--logo-fill:' + L.fill + ';--logo-edge:' + L.edge + ';--logo-outline:' + L.outline : '';
    const tid = 'cab-' + g.id;
    let picker = '';
    let href = g.href;
    let playExtra = esc(g.title);
    if (g.rescuePicker) {
      const saved = store(RESCUE_KEY);
      const pick = D.RESCUES.find(r => r.id === saved) || D.RESCUES[0];
      href = D.petHref(pick.id);
      playExtra = esc(g.title) + ' with ' + esc(pick.name);
      picker = '<div class="picker"><label for="rescue-pick">Rescue</label>' +
        '<select id="rescue-pick">' +
        D.RESCUES.map(r => '<option value="' + esc(r.id) + '"' + (r.id === pick.id ? ' selected' : '') + '>' +
          esc(r.name) + (r.place ? ' (' + esc(r.place) + ')' : '') + '</option>').join('') +
        '</select>' +
        (D.RESCUES.length < 2 ? '<p class="note">More rescues are on the way.</p>' : '') +
        '</div>';
    }
    // Built like a real cabinet front, top to bottom: the lit marquee, the bezel around the screen,
    // the control deck tilted toward the player, the front panel with the words and the Play button,
    // and the kick plate with its coin door. Only the marquee title, the words and the controls
    // that do something are read out; the rest is art.
    return '<li><article class="cab" aria-labelledby="' + tid + '" style="' + style + look + '">' +
      '<div class="cab-top">' +
        '<canvas class="marquee-art" width="128" height="40" data-marquee="' + esc(g.id) + '" aria-hidden="true"></canvas>' +
        '<h3 id="' + tid + '">' + esc(g.title) + '</h3>' +
      '</div>' +
      '<div class="cab-bezel" aria-hidden="true">' +
        '<div class="cab-screen">' +
          '<canvas class="poster" width="96" height="72" data-poster="' + esc(g.id) + '"></canvas>' +
          '<span class="scr-title">' + esc(g.title) + '</span>' +
          '<span class="scr-foot"><span class="scr-tag">' + esc(g.tag) + '</span>' +
          '<span class="start">Press start</span></span>' +
        '</div>' +
      '</div>' +
      '<div class="cab-deck" aria-hidden="true"><div class="cab-board">' +
        '<span class="joy"><span class="joy-stick"></span></span>' +
        '<span class="btns"><span class="b b-red"></span><span class="b b-yellow"></span><span class="b b-green"></span></span>' +
      '</div></div>' +
      '<div class="cab-front">' +
        '<p class="cab-blurb">' + esc(g.blurb) + '</p>' +
        '<p class="cab-where">Plays at ' + esc(g.where) + '</p>' +
        picker +
        '<a class="cab-play" href="' + esc(href) + '"' + (g.rescuePicker ? ' id="pet-play"' : '') + '>' +
          '<span aria-hidden="true">▶</span>Play<span class="sr-only"> ' + playExtra + '</span></a>' +
      '</div>' +
      '<div class="cab-kick" aria-hidden="true"><span class="coin-door"><span class="coin"></span><span class="coin"></span></span></div>' +
      '</article></li>';
  }

  function buildFloor() {
    const floor = $('floor');
    floor.innerHTML = D.SECTIONS.map(s => {
      const hid = 'sec-' + s.id;
      return '<section class="section" aria-labelledby="' + hid + '">' +
        '<div class="section-head"><h2 id="' + hid + '">' + esc(s.title) + '</h2>' +
        '<p>' + esc(s.blurb) + '</p>' +
        (s.more ? '<p class="more"><a href="' + esc(s.more.href) + '">' + esc(s.more.text) + '</a></p>' : '') +
        '</div>' +
        '<ul class="cabinets">' + D.GAMES.filter(g => g.section === s.id).map(cabinet).join('') + '</ul>' +
        '</section>';
    }).join('');

    const sel = $('rescue-pick');
    if (sel) {
      sel.addEventListener('change', () => {
        const r = D.RESCUES.find(x => x.id === sel.value) || D.RESCUES[0];
        const a = $('pet-play');
        a.href = D.petHref(r.id);
        a.querySelector('.sr-only').textContent = ' The Pet Game with ' + r.name;
        store(RESCUE_KEY, r.id);
      });
    }
    // Each marquee is a lit sign with the game's characters, and each screen shows its poster,
    // both painted in pixels by art.js.
    if (ART) {
      document.querySelectorAll('canvas.poster').forEach(c => {
        const g = D.GAMES.find(x => x.id === c.dataset.poster);
        if (g) ART.paint(c, g.id, g.theme);
      });
      document.querySelectorAll('canvas.marquee-art').forEach(c => {
        const g = D.GAMES.find(x => x.id === c.dataset.marquee);
        if (g) ART.paintMarquee(c, g.id, g.theme);
      });
    }
  }

  /* Arrow keys move between the Play buttons like a joystick:
     left/right go one cabinet along, up/down go to the cabinet above or below, Home/End to the ends. */
  function joystick(e) {
    const t = e.target;
    if (!t.classList || !t.classList.contains('cab-play') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const all = Array.from(document.querySelectorAll('.cab-play'));
    const i = all.indexOf(t);
    let j = -1;
    if (e.key === 'ArrowRight') j = i + 1;
    else if (e.key === 'ArrowLeft') j = i - 1;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = all.length - 1;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') j = vertical(all, t, e.key === 'ArrowDown' ? 1 : -1);
    else return;
    if (j < 0 || j >= all.length) return;
    e.preventDefault();
    all[j].focus();
    all[j].closest('.cab').scrollIntoView({ block: 'nearest', behavior: motion ? 'smooth' : 'auto' });
  }
  function vertical(all, t, dir) {
    const r = t.getBoundingClientRect(), cx = r.left + r.width / 2;
    const cands = all.map((a, k) => ({ k, q: a.getBoundingClientRect() }))
      .filter(o => (o.q.top - r.top) * dir > 10);
    if (!cands.length) return -1;
    const near = Math.min.apply(null, cands.map(o => Math.abs(o.q.top - r.top)));
    let best = -1, bd = Infinity;
    cands.forEach(o => {
      if (Math.abs(o.q.top - r.top) > near + 20) return;
      const d = Math.abs(o.q.left + o.q.width / 2 - cx);
      if (d < bd) { bd = d; best = o.k; }
    });
    return best;
  }

  /* ---------------- Animation on/off ---------------- */
  const MOTION_KEY = 'volta-arcade-motion';
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function wanted() {
    const s = store(MOTION_KEY);
    return s === 'on' ? true : s === 'off' ? false : !reduce.matches;
  }
  let motion = wanted();

  function applyMotion(announce) {
    document.body.classList.toggle('still', !motion);
    document.body.classList.toggle('moving', motion);
    const b = $('motion');
    b.setAttribute('aria-pressed', motion ? 'true' : 'false');
    $('motion-state').textContent = motion ? 'on' : 'off';
    if (announce) $('live').textContent = 'Animation ' + (motion ? 'on' : 'off');
    loop.set(motion);
  }

  /* ---------------- The sky: stars, clouds, lightning ---------------- */
  const sky = (function () {
    const cv = $('sky'), ctx = cv.getContext('2d');
    const S = 3;
    let W = 0, H = 0, stars = [], clouds = [], flashes = [], nextBolt = 0, band = null;

    function cloudArt(w, rnd) {
      // a flat-bottomed body with round puffs on top, shaded from the top down
      const h = Math.max(10, Math.round(w * 0.42));
      const mask = [];
      for (let y = 0; y < h; y++) mask.push(new Array(w).fill(false));
      const fill = (cx, cy, r) => {
        for (let y = -r; y <= r; y++) {
          const half = Math.round(Math.sqrt(r * r - y * y)), yy = cy + y;
          if (yy < 0 || yy >= h) continue;
          for (let x = cx - half; x <= cx + half; x++) if (x >= 0 && x < w) mask[yy][x] = true;
        }
      };
      const base = Math.round(h * 0.62);
      for (let y = base; y < h; y++) {
        const inset = y === h - 1 ? 3 : y === h - 2 ? 1 : 0;
        for (let x = inset + 1; x < w - inset - 1; x++) mask[y][x] = true;
      }
      const n = 3 + Math.floor(rnd() * 2);
      for (let i = 0; i < n; i++) {
        const big = i === 1 || i === n - 2;
        const r = Math.round(h * (big ? 0.42 + rnd() * 0.12 : 0.26 + rnd() * 0.1));
        const cx = Math.round(w * (0.16 + 0.68 * (i / (n - 1))) + (rnd() - 0.5) * 4);
        fill(cx, base, r);
      }
      function paint(top, mid, low) {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d');
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          if (!mask[y][x]) continue;
          const above = y === 0 || !mask[y - 1][x];
          g.fillStyle = above ? top : (y >= h - 3 ? low : mid);
          g.fillRect(x, y, 1, 1);
        }
        return c;
      }
      return {
        w, h,
        plain: paint('#7a6cc4', '#4f418f', '#352a6b'),
        glow: paint('#b4a8ec', '#7c6cc4', '#5a4ca0'),
        lit: paint('#e8e2ff', '#a99be6', '#7c6cc4')
      };
    }

    // The sky painted in bands like a console game, dithered where one band meets the next.
    const BANDS = ['#0c0826', '#140e3a', '#191248', '#22175a', '#2d1d66', '#3c2372', '#4d2a7c', '#632f82', '#7a3a86', '#984782', '#b8557e', '#d06c76', '#e7836f'];
    const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
    function paintBands() {
      band = document.createElement('canvas');
      band.width = W; band.height = H;
      const g = band.getContext('2d');
      const img = g.createImageData(W, H), d = img.data;
      const rgb = BANDS.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
      const n = BANDS.length - 1;
      for (let y = 0; y < H; y++) {
        const f = (y / Math.max(1, H - 1)) * n, i = Math.min(n - 1, Math.floor(f)), part = f - i;
        // only the last third of each band is dithered into the next, so the bands stay clear
        const mix = Math.max(0, (part - .66) * 3);
        for (let x = 0; x < W; x++) {
          const c = rgb[mix * 16 > BAYER[y & 3][x & 3] + .5 ? i + 1 : i], o = (y * W + x) * 4;
          d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
    }

    function build() {
      const rnd = rng(1989);
      paintBands();
      stars = [];
      const n = Math.round(W * H / 140);
      for (let i = 0; i < n; i++) {
        const big = rnd() < 0.07;
        stars.push({
          x: Math.floor(rnd() * W),
          y: Math.floor(rnd() * rnd() * H * 0.85),
          big,
          col: rnd() < 0.2 ? '#fff1a8' : rnd() < 0.3 ? '#bfe0ff' : '#ffffff',
          ph: rnd() * 6.28,
          sp: 0.6 + rnd() * 1.8
        });
      }
      clouds = [];
      const cn = Math.max(3, Math.round(W / 95));
      for (let i = 0; i < cn; i++) {
        const art = cloudArt(26 + Math.floor(rnd() * 34), rnd);
        clouds.push({ art, x: (i + rnd() * 0.6) * (W / cn), y: Math.floor(H * (0.1 + rnd() * 0.45)), sp: 0.04 + rnd() * 0.07 });
      }
    }

    // A jagged bolt from the bottom of a cloud, with one or two forks.
    function makeBolt(c, rnd) {
      const pts = [];
      let x = Math.round(c.x + c.art.w * (0.25 + rnd() * 0.5)), y = Math.round(c.y + c.art.h - 2);
      pts.push([x, y]);
      const len = 30 + rnd() * 40;
      let lean = rnd() < 0.5 ? -1 : 1;
      while (y < c.y + c.art.h + len) {
        if (rnd() < 0.3) lean = -lean;
        x += lean * (1 + Math.round(rnd() * 4));
        y += 3 + Math.round(rnd() * 4);
        pts.push([x, y]);
      }
      const forks = [];
      const nf = 1 + (rnd() < 0.55 ? 1 : 0);
      for (let f = 0; f < nf; f++) {
        const k = 1 + Math.floor(rnd() * (pts.length - 2));
        const fork = [pts[k]];
        let bx = pts[k][0], by = pts[k][1];
        const dir = rnd() < 0.5 ? -1 : 1;
        const steps = 2 + Math.floor(rnd() * 4);
        for (let i = 0; i < steps; i++) { bx += dir * (2 + Math.round(rnd() * 3)); by += 2 + Math.round(rnd() * 3); fork.push([bx, by]); }
        forks.push(fork);
      }
      return { cloud: c, pts, forks };
    }

    function line(a, b, col) {
      let [x0, y0] = a; const [x1, y1] = b;
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      ctx.fillStyle = col;
      for (;;) {
        ctx.fillRect(x0, y0, 1, 1);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    }
    function drawBolt(b) {
      const glow = (pts) => { for (let i = 1; i < pts.length; i++) { line([pts[i - 1][0] - 1, pts[i - 1][1]], [pts[i][0] - 1, pts[i][1]], 'rgba(242,194,48,.55)'); line([pts[i - 1][0] + 1, pts[i - 1][1]], [pts[i][0] + 1, pts[i][1]], 'rgba(242,194,48,.55)'); } };
      glow(b.pts); b.forks.forEach(glow);
      for (let i = 1; i < b.pts.length; i++) line(b.pts[i - 1], b.pts[i], '#fffbe0');
      for (const f of b.forks) for (let i = 1; i < f.length; i++) line(f[i - 1], f[i], '#fff1a0');
    }

    function draw(now, still) {
      ctx.clearRect(0, 0, W, H);
      if (band) ctx.drawImage(band, 0, 0);
      const ts = now / 1000;
      for (const s of stars) {
        const a = still ? 0.55 + 0.4 * Math.sin(s.ph) : 0.55 + 0.45 * Math.sin(ts * s.sp + s.ph);
        ctx.globalAlpha = Math.max(0.15, a);
        ctx.fillStyle = s.col;
        if (s.big) {
          ctx.fillRect(s.x, s.y - 1, 1, 3);
          ctx.fillRect(s.x - 1, s.y, 3, 1);
        } else ctx.fillRect(s.x, s.y, 1, 1);
      }
      ctx.globalAlpha = 1;
      // Lightning is kept small and calm: each flash lights one cloud and its bolt, never the screen,
      // and no more than three flashes fall inside any second.
      const litCloud = new Map();
      const showing = [];
      for (const f of flashes) {
        const dt = now - f.t;
        const on = still || f.flicks.some(([a, b]) => dt >= a && dt < b);
        if (!on) continue;
        litCloud.set(f.cloud, f.bolt ? 'lit' : 'glow');
        if (f.bolt) showing.push(f.bolt);
      }
      if (!still) flashes = flashes.filter(f => now - f.t < f.flicks[f.flicks.length - 1][1]);
      for (const c of clouds) {
        const how = litCloud.get(c);
        ctx.drawImage(how === 'lit' ? c.art.lit : how === 'glow' ? c.art.glow : c.art.plain, Math.round(c.x), c.y);
      }
      showing.forEach(drawBolt);
    }

    // What the sky does next: a bolt with two flickers, a pair of bolts from two clouds, or a cloud
    // glowing softly from inside. A new one starts every 2.5 to 5 seconds.
    function storm(now) {
      const seen = clouds.filter(c => c.x > 0 && c.x + c.art.w < W);
      if (!seen.length) return;
      const pick = () => seen[Math.floor(rnd() * seen.length)];
      const r = rnd();
      if (r < 0.25) {
        flashes.push({ cloud: pick(), t: now, flicks: [[0, 160]] });
      } else {
        const c = pick();
        flashes.push({ cloud: c, bolt: makeBolt(c, rnd), t: now, flicks: [[0, 110], [210, 330]] });
        const others = seen.filter(o => o !== c);
        if (r > 0.75 && others.length) {
          const o = others[Math.floor(rnd() * others.length)];
          flashes.push({ cloud: o, bolt: makeBolt(o, rnd), t: now + 520, flicks: [[0, 120]] });
        }
      }
    }

    let rnd = rng(42);
    return {
      resize() {
        W = Math.ceil(window.innerWidth / S);
        H = Math.ceil(window.innerHeight / S);
        cv.width = W; cv.height = H;
        build();
        flashes = [];
      },
      tick(now) {
        for (const c of clouds) {
          c.x += c.sp;
          if (c.x > W + 4) c.x = -c.art.w - 4;
        }
        if (!nextBolt) nextBolt = now + 1500;
        if (now > nextBolt) {
          storm(now);
          nextBolt = now + 2500 + rnd() * 2500;
        }
        draw(now, false);
      },
      still() {
        // One calm frame: twinkle frozen, and a single lightning bolt held still under a cloud.
        rnd = rng(42);
        const c = clouds[Math.min(1, clouds.length - 1)];
        flashes = c ? [{ cloud: c, bolt: makeBolt(c, rnd), t: 0, flicks: [[0, 1]] }] : [];
        draw(0, true);
        flashes = [];
      }
    };
  })();

  /* ---------------- The little mountain town (drawn by town.js) ---------------- */
  const town = (function () {
    const cv = $('town'), ctx = cv.getContext('2d');
    const T = window.VA_TOWN, H = T.H;
    let W = 0, bg = null, walkers = [], cats = [], t = 0, isStill = false;

    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(bg, 0, 0);
      T.drawCats(ctx, cats, t, isStill);
      // the walkers further up the path first, so nearer ones stand in front
      walkers.slice().sort((a, b) => a.feet - b.feet).forEach(w => T.drawWalker(ctx, w));
    }

    return {
      resize() {
        const S = window.innerWidth < 640 ? 2 : 3;
        W = Math.max(160, Math.ceil(cv.parentElement.clientWidth / S));
        cv.width = W; cv.height = H;
        const built = T.build(W, (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, SP.plants);
        bg = built.bg; cats = built.cats;
        walkers = T.makeWalkers(W);
      },
      tick() {
        isStill = false; t++;
        for (const w of walkers) {
          w.x += w.speed * w.dir;
          if (++w.tick >= 8) { w.tick = 0; w.step = 1 - w.step; }
          if (w.dir === 1 && w.x > W + 30) w.x = -40;
          if (w.dir === -1 && w.x < -40) w.x = W + 30;
        }
        draw();
      },
      still() {
        isStill = true;
        walkers.forEach(w => { w.step = 0; });
        draw();
      }
    };
  })();

  /* ---------------- One loop for both, about 30 frames a second ---------------- */
  const loop = (function () {
    let on = false, raf = 0, last = 0;
    function frame(now) {
      raf = 0;
      if (!on || document.hidden) return;
      if (now - last >= 33) {
        last = now;
        sky.tick(now);
        town.tick();
      }
      raf = requestAnimationFrame(frame);
    }
    return {
      set(v) {
        on = v;
        if (on) { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
        else { if (raf) cancelAnimationFrame(raf); raf = 0; sky.still(); town.still(); }
      },
      wake() { if (on && !raf && !document.hidden) raf = requestAnimationFrame(frame); },
      redraw() { if (!on) { sky.still(); town.still(); } }
    };
  })();

  /* ---------------- Start ---------------- */
  buildFloor();
  sky.resize();
  town.resize();
  applyMotion(false);

  $('motion').addEventListener('click', () => {
    motion = !motion;
    store(MOTION_KEY, motion ? 'on' : 'off');
    applyMotion(true);
  });
  if (reduce.addEventListener) {
    reduce.addEventListener('change', () => {
      if (store(MOTION_KEY) === null) { motion = !reduce.matches; applyMotion(false); }
    });
  }
  // Keyboard tips: closable, remembered on this device, and brought back with the corner button.
  const KEYS_KEY = 'volta-arcade-keys';
  const tips = $('keys-help'), tipsBtn = $('keys-toggle'), tipsClose = $('keys-close');
  function showTips(open, focus) {
    tips.hidden = !open;
    tipsBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    store(KEYS_KEY, open ? 'open' : 'closed');
    if (focus) (open ? tipsClose : tipsBtn).focus();
  }
  tipsBtn.hidden = false;
  tipsClose.hidden = false;
  if (store(KEYS_KEY) === 'closed') { tips.hidden = true; tipsBtn.setAttribute('aria-expanded', 'false'); }
  tipsBtn.addEventListener('click', () => showTips(tips.hidden, true));
  tipsClose.addEventListener('click', () => showTips(false, true));
  tips.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); showTips(false, true); } });

  document.addEventListener('keydown', joystick);
  document.addEventListener('visibilitychange', loop.wake);
  let rt = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { sky.resize(); town.resize(); loop.redraw(); }, 150);
  });
})();
