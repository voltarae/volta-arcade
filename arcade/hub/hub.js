/* Volta's Arcade — builds the cabinets, the night sky and the little mountain town.
   Animation follows the device's reduced-motion setting until the player picks with the
   Animation button (remembered on this device). With animation off, everything is drawn once and stays still. */
(function () {
  'use strict';
  const D = window.VA_DATA, SP = window.VA_SPRITES;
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
    const art = SP.svg(g.sprite, 'm-art');
    return '<li><article class="cab" aria-labelledby="' + tid + '" style="' + style + '">' +
      '<div class="cab-top">' +
        '<span class="m-side" aria-hidden="true">' + art + '</span>' +
        '<h3 id="' + tid + '">' + esc(g.title) + '</h3>' +
        '<span class="m-side" aria-hidden="true">' + art + '</span>' +
      '</div>' +
      '<div class="cab-bezel" aria-hidden="true">' +
        '<div class="cab-screen">' +
          '<span class="scr-title">' + esc(g.title) + '</span>' +
          SP.svg(g.sprite) +
          '<span class="scr-tag">' + esc(g.tag) + '</span>' +
          '<span class="start">Press start</span>' +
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
    const star = document.querySelector('.logo-star');
    if (star) star.innerHTML = SP.svg('star');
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
    let W = 0, H = 0, stars = [], clouds = [], bolt = null, nextBolt = 0;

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
        lit: paint('#e8e2ff', '#a99be6', '#7c6cc4')
      };
    }

    function build() {
      const rnd = rng(1989);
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

    function makeBolt(c, rnd) {
      const pts = [];
      let x = Math.round(c.x + c.art.w * (0.3 + rnd() * 0.4)), y = Math.round(c.y + c.art.h - 2);
      pts.push([x, y]);
      const len = 22 + rnd() * 30;
      while (y < c.y + c.art.h + len) {
        x += Math.round(rnd() * 6 - 3);
        y += 3 + Math.round(rnd() * 3);
        pts.push([x, y]);
      }
      const k = 1 + Math.floor(rnd() * (pts.length - 2));
      const branch = [pts[k]];
      let bx = pts[k][0], by = pts[k][1];
      for (let i = 0; i < 3; i++) { bx += rnd() < 0.5 ? -3 : 3; by += 3; branch.push([bx, by]); }
      return { cloud: c, pts, branch };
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
      const glow = (pts) => { for (let i = 1; i < pts.length; i++) { line([pts[i - 1][0] - 1, pts[i - 1][1]], [pts[i][0] - 1, pts[i][1]], 'rgba(245,200,66,.55)'); line([pts[i - 1][0] + 1, pts[i - 1][1]], [pts[i][0] + 1, pts[i][1]], 'rgba(245,200,66,.55)'); } };
      glow(b.pts); glow(b.branch);
      for (let i = 1; i < b.pts.length; i++) line(b.pts[i - 1], b.pts[i], '#fff6b0');
      for (let i = 1; i < b.branch.length; i++) line(b.branch[i - 1], b.branch[i], '#fff6b0');
    }

    function draw(now, still) {
      ctx.clearRect(0, 0, W, H);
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
      let on = false;
      if (bolt) {
        const dt = now - bolt.t;
        // Two short flickers inside half a second, then dark: a small bolt, never a full-screen flash.
        on = still || dt < 110 || (dt > 210 && dt < 330);
        if (!still && dt > 420) bolt = null;
      }
      for (const c of clouds) {
        const lit = on && bolt && bolt.cloud === c;
        ctx.drawImage(lit ? c.art.lit : c.art.plain, Math.round(c.x), c.y);
      }
      if (on && bolt) drawBolt(bolt);
    }

    let rnd = rng(42);
    return {
      resize() {
        W = Math.ceil(window.innerWidth / S);
        H = Math.ceil(window.innerHeight / S);
        cv.width = W; cv.height = H;
        build();
        bolt = null;
      },
      tick(now) {
        for (const c of clouds) {
          c.x += c.sp;
          if (c.x > W + 4) c.x = -c.art.w - 4;
        }
        if (!nextBolt) nextBolt = now + 3000;
        if (!bolt && now > nextBolt) {
          const upper = clouds.filter(c => c.x > 0 && c.x + c.art.w < W);
          if (upper.length) bolt = Object.assign(makeBolt(upper[Math.floor(rnd() * upper.length)], rnd), { t: now });
          nextBolt = now + 7000 + rnd() * 8000;
        }
        draw(now, false);
      },
      still() {
        // One calm frame: twinkle frozen, and a single lightning bolt held still under a cloud.
        rnd = rng(42);
        const c = clouds[Math.min(1, clouds.length - 1)];
        bolt = c ? Object.assign(makeBolt(c, rnd), { t: 0 }) : null;
        draw(0, true);
        bolt = null;
      }
    };
  })();

  /* ---------------- The little mountain town ---------------- */
  const town = (function () {
    const cv = $('town'), ctx = cv.getContext('2d');
    const H = 124;
    let W = 0, bg = null, walkers = [];
    const PATH_TOP = 98, PATH_BOT = 114;

    function px(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }

    function ridge(rnd, base, amp, slope) {
      // a row of peaks: each column is as high as the tallest peak that reaches it, plus a little roughness
      const peaks = [];
      for (let x = -40; x < W + 40; x += 22 + Math.floor(rnd() * 40)) peaks.push({ x, h: amp * (0.45 + rnd() * 0.55), s: slope * (0.7 + rnd() * 0.6) });
      const out = [];
      let wob = 0;
      for (let x = 0; x <= W; x++) {
        let top = 0;
        for (const p of peaks) top = Math.max(top, p.h - Math.abs(x - p.x) * p.s);
        wob = Math.max(-2, Math.min(2, wob + (rnd() < 0.5 ? -1 : 1) * (rnd() < 0.35 ? 1 : 0)));
        out.push(Math.round(base - top + wob));
      }
      return out;
    }

    function pine(g, x, base, h, dark, light) {
      px(g, x, base - 2, 1, 3, '#3a2414');
      for (let r = 0; r < h; r++) {
        const tier = r % 4;
        const half = Math.floor(r * 0.42) - (tier === 0 && r > 3 ? 1 : 0);
        const y = base - 2 - h + r;
        px(g, x - half, y, half * 2 + 1, 1, dark);
        if (half > 0) px(g, x - half, y, 1, 1, light);
      }
    }

    function cabin(g, x, base, w, h, rnd) {
      // chimney
      px(g, x + w - 5, base - h - 7, 3, 6, '#5d566e');
      // walls with log lines
      px(g, x, base - h, w, h, '#7a4a2a');
      for (let y = base - h + 1; y < base; y += 2) px(g, x, y, w, 1, '#5e3620');
      // roof: stepped, red with snow on top
      const ov = 2;
      for (let r = 0; r < 6; r++) {
        const inset = 5 - r;
        px(g, x - ov + inset, base - h - 6 + r, w + ov * 2 - inset * 2, 1, r < 2 ? '#e4e6f7' : '#8a3a3a');
      }
      // lit window with a glow, and a door
      const wx = x + 3, wy = base - h + 3;
      g.fillStyle = 'rgba(255,211,90,.22)'; g.fillRect(wx - 2, wy - 2, 7, 7);
      px(g, wx, wy, 3, 3, '#ffd35a'); px(g, wx + 1, wy, 1, 3, '#c98a2a');
      px(g, x + w - 6, base - 6, 3, 6, '#3a2214');
      if (w > 17) {
        const w2 = x + w - 11;
        g.fillStyle = 'rgba(255,211,90,.22)'; g.fillRect(w2 - 2, wy - 2, 7, 7);
        px(g, w2, wy, 3, 3, rnd() < 0.7 ? '#ffd35a' : '#2b2440');
      }
    }

    function lamp(g, x, base) {
      g.fillStyle = 'rgba(255,233,160,.18)'; g.fillRect(x - 4, base - 16, 9, 9);
      g.fillStyle = 'rgba(255,233,160,.3)'; g.fillRect(x - 2, base - 14, 5, 5);
      px(g, x, base - 11, 1, 11, '#2b2440');
      px(g, x - 1, base - 13, 3, 2, '#ffe9a0');
    }

    function buildStatic() {
      bg = document.createElement('canvas');
      bg.width = W; bg.height = H;
      const g = bg.getContext('2d');
      const rnd = rng(1989);
      // far mountains with snow
      const far = ridge(rnd, 66, 56, 0.9);
      for (let x = 0; x < W; x++) {
        px(g, x, far[x], 1, H - far[x], '#3b2f74');
        px(g, x, far[x], 1, 1, '#5a4c9a');
        if (far[x] < 30) px(g, x, far[x], 1, Math.min(5, 31 - far[x]), '#d9dcf5');
      }
      // middle ridge with pines along it
      const mid = ridge(rnd, 78, 28, 0.7);
      for (let x = 0; x < W; x++) px(g, x, mid[x], 1, H - mid[x], '#2a2358');
      for (let x = 2; x < W; x += 3 + Math.floor(rnd() * 4)) pine(g, x, mid[x] + 3, 6 + Math.floor(rnd() * 5), '#1f3a4a', '#2c5468');
      // near hills: the forest the town sits in
      const near = ridge(rnd, 88, 10, 0.35);
      for (let x = 0; x < W; x++) px(g, x, near[x], 1, H - near[x], '#173528');
      for (let x = 1; x < W; x += 4 + Math.floor(rnd() * 5)) pine(g, x, near[x] + 4, 9 + Math.floor(rnd() * 8), '#14402e', '#2a6b4c');
      // ground under the town
      px(g, 0, 90, W, H - 90, '#1d3b2a');
      // cabins and lamps
      let x = 4 + Math.floor(rnd() * 12);
      while (x < W - 20) {
        if (rnd() < 0.62) {
          const w = 15 + Math.floor(rnd() * 8);
          cabin(g, x, 92, w, 9 + Math.floor(rnd() * 4), rnd);
          x += w + 8 + Math.floor(rnd() * 20);
        } else {
          pine(g, x + 4, 94, 14 + Math.floor(rnd() * 8), '#14402e', '#2a6b4c');
          x += 10 + Math.floor(rnd() * 8);
        }
        if (rnd() < 0.35) { lamp(g, x - 4, 96); }
      }
      // the path
      px(g, 0, PATH_TOP, W, PATH_BOT - PATH_TOP, '#c9a46a');
      px(g, 0, PATH_TOP, W, 1, '#9c7844');
      px(g, 0, PATH_BOT - 1, W, 1, '#9c7844');
      for (let i = 0; i < W / 3; i++) px(g, Math.floor(rnd() * W), PATH_TOP + 2 + Math.floor(rnd() * (PATH_BOT - PATH_TOP - 4)), 1, 1, rnd() < 0.5 ? '#e0c28e' : '#a98552');
      // grass below
      px(g, 0, PATH_BOT, W, H - PATH_BOT, '#173222');
      for (let i = 0; i < W / 2; i++) px(g, Math.floor(rnd() * W), PATH_BOT + 1 + Math.floor(rnd() * (H - PATH_BOT - 1)), 1, 1, '#24593a');
      // native plants along both edges of the path
      const kinds = Object.keys(SP.plants);
      for (let px0 = 2 + Math.floor(rnd() * 6); px0 < W - 9; px0 += 8 + Math.floor(rnd() * 16)) {
        const p = SP.plants[kinds[Math.floor(rnd() * kinds.length)]];
        SP.draw(g, p.rows, p.pal, px0, PATH_TOP - p.rows.length + 1, rnd() < 0.5);
      }
      for (let px0 = 5 + Math.floor(rnd() * 10); px0 < W - 9; px0 += 14 + Math.floor(rnd() * 22)) {
        const p = SP.plants[kinds[Math.floor(rnd() * kinds.length)]];
        SP.draw(g, p.rows, p.pal, px0, H - p.rows.length, rnd() < 0.5);
      }
    }

    const SKIN = ['#f1c7a0', '#d9a273', '#a8693f', '#6b4026'];
    const HAIR = ['#2b1b10', '#7a4a2a', '#d8b04a', '#1a1a1a', '#b8b8c8', '#c2412d', '#9a6ad6'];
    const TOPS = ['#d8402e', '#4a7fd4', '#9a6ad6', '#3f8f4a', '#f08a24', '#139a93', '#f08cae'];
    const PANTS = ['#2b3f7a', '#3a3a48', '#5a3420', '#24593a'];
    const DOGS = ['#f2b134', '#a86b3c', '#e9e2d2', '#55505e'];
    const CATS = ['#e08a3c', '#8a8a99', '#f6efd9', '#55505e'];

    function makeWalkers() {
      const rnd = rng(2026);
      const n = Math.max(2, Math.min(7, Math.round(W / 105)));
      walkers = [];
      for (let i = 0; i < n; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const pet = rnd() < 0.62 ? 'dog' : 'cat';
        walkers.push({
          x: (i + 0.3 + rnd() * 0.4) * (W / n),
          dir,
          feet: dir === 1 ? PATH_TOP + 8 : PATH_BOT - 2,
          speed: 0.22 + rnd() * 0.16,
          step: Math.floor(rnd() * 2),
          tick: Math.floor(rnd() * 10),
          pal: Object.assign({}, SP.PAL, {
            s: SKIN[Math.floor(rnd() * SKIN.length)], h: HAIR[Math.floor(rnd() * HAIR.length)],
            a: TOPS[Math.floor(rnd() * TOPS.length)], j: PANTS[Math.floor(rnd() * PANTS.length)]
          }),
          pet,
          petPal: { k: '#14101c', e: '#14101c', c: (pet === 'dog' ? DOGS : CATS)[Math.floor(rnd() * 4)] }
        });
      }
    }

    function drawWalker(w) {
      const person = SP.walker[w.step];
      const petRows = (w.pet === 'dog' ? SP.dogSide : SP.catSide)[w.step];
      const flip = w.dir === -1;
      const px0 = Math.round(w.x), py = w.feet - person.length + 1;
      const pw = petRows[0].length;
      const petX = flip ? px0 - 6 - pw : px0 + 7 + 6;
      const petY = w.feet - petRows.length + 1;
      // leash from the hand to the pet's collar
      const hand = flip ? [px0 + 1, py + 6] : [px0 + 5, py + 6];
      const collar = flip ? [petX + 3, petY + 3] : [petX + pw - 4, petY + 3];
      ctx.fillStyle = '#3a2214';
      const steps = Math.abs(collar[0] - hand[0]);
      for (let i = 0; i <= steps; i++) {
        const tt = steps ? i / steps : 0;
        const sag = Math.round(Math.sin(tt * Math.PI) * 2);
        ctx.fillRect(Math.round(hand[0] + (collar[0] - hand[0]) * tt), Math.round(hand[1] + (collar[1] - hand[1]) * tt) + sag, 1, 1);
      }
      SP.draw(ctx, person, w.pal, px0, py, flip);
      SP.draw(ctx, petRows, w.petPal, petX, petY, flip);
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(bg, 0, 0);
      // the walkers further up the path first, so nearer ones stand in front
      walkers.slice().sort((a, b) => a.feet - b.feet).forEach(drawWalker);
    }

    return {
      resize() {
        const S = window.innerWidth < 640 ? 2 : 3;
        W = Math.max(120, Math.ceil(cv.parentElement.clientWidth / S));
        cv.width = W; cv.height = H;
        buildStatic();
        makeWalkers();
      },
      tick() {
        for (const w of walkers) {
          w.x += w.speed * w.dir;
          if (++w.tick >= 10) { w.tick = 0; w.step = 1 - w.step; }
          if (w.dir === 1 && w.x > W + 24) w.x = -34;
          if (w.dir === -1 && w.x < -34) w.x = W + 24;
        }
        draw();
      },
      still() {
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
  document.addEventListener('keydown', joystick);
  document.addEventListener('visibilitychange', loop.wake);
  let rt = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { sky.resize(); town.resize(); loop.redraw(); }, 150);
  });
})();
