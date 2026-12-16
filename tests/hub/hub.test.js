// Tests for Volta's Arcade (the front page, arcade/index.html, and arcade/hub/). Run: node --test tests/hub/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const SITE = path.join(__dirname, '..', '..', 'arcade');
const HUB = path.join(SITE, 'hub');
const D = require(path.join(HUB, 'games.js'));
const S = require(path.join(HUB, 'sprites.js'));

function lum(hex) {
  const n = hex.replace('#', '');
  const c = [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function checkGrid(name, rows, pal) {
  assert.ok(rows.length > 0, name + ' has rows');
  const w = rows[0].length;
  rows.forEach((r, i) => {
    assert.strictEqual(r.length, w, name + ' row ' + i + ' is ' + r.length + ' wide, not ' + w);
    for (const ch of r) assert.ok(ch === '.' || pal[ch], name + ' uses "' + ch + '", which has no colour');
  });
}

test('every game has what its cabinet needs', () => {
  const ids = new Set();
  const sections = new Set(D.SECTIONS.map(s => s.id));
  for (const g of D.GAMES) {
    assert.ok(!ids.has(g.id), 'game id ' + g.id + ' is used twice');
    ids.add(g.id);
    assert.match(g.id, /^[a-z0-9-]+$/);
    for (const k of ['title', 'blurb', 'href', 'where', 'tag', 'sprite']) assert.ok(g[k], g.id + ' needs ' + k);
    assert.ok(sections.has(g.section), g.id + ' is in an unknown section');
    assert.ok(S[g.sprite] && S[g.sprite].rows, g.id + ' uses an unknown sprite ' + g.sprite);
    assert.ok(/^https:\/\//.test(g.href) || /^(\.\.?\/|[a-z0-9-]+\/)/.test(g.href), g.id + ' link must be https or relative: ' + g.href);
  }
  for (const s of D.SECTIONS) assert.ok(D.GAMES.some(g => g.section === s.id), 'section ' + s.id + ' has games');
});

test('the brief: Raeomatic, the Pet Game and every FlannelBush game are on the floor', () => {
  const ids = D.GAMES.map(g => g.id);
  for (const id of ['starmatic', 'pets', 'pollinator-maze', 'right-plant', 'guess-the-guests', 'study-flip',
    'name-that-plant', 'sci-name-match', 'feature-quiz', 'what-blooms-next', 'odd-one-out',
    'pollinator-cards', 'name-that-pollinator']) assert.ok(ids.includes(id), id + ' is missing');
});

test('every cabinet\'s words are readable on their colours (WCAG AA 4.5:1)', () => {
  for (const g of D.GAMES) {
    const t = g.theme;
    for (const [fg, bg] of [['ink', 'body'], ['marqueeInk', 'marquee'], ['btnInk', 'btn']]) {
      assert.match(t[fg], /^#[0-9a-f]{6}$/i, g.id + ' ' + fg);
      assert.match(t[bg], /^#[0-9a-f]{6}$/i, g.id + ' ' + bg);
      const c = contrast(t[fg], t[bg]);
      assert.ok(c >= 4.5, g.id + ': ' + fg + ' on ' + bg + ' is ' + c.toFixed(2) + ':1');
    }
    // The play button and the marquee must stand out from the cabinet body (non-text contrast, 3:1).
    assert.ok(contrast(t.btn, t.body) >= 3, g.id + ': play button vs body ' + contrast(t.btn, t.body).toFixed(2));
  }
});

test('the rescue picker has rescues and builds Pet Game links', () => {
  assert.ok(D.RESCUES.length >= 1);
  for (const r of D.RESCUES) {
    assert.match(r.id, /^[a-z0-9-]+$/);
    assert.ok(r.name);
    assert.strictEqual(D.petHref(r.id), D.PET_ARCADE + '?rescue=' + r.id);
  }
  assert.ok(D.RESCUES.some(r => r.id === 'sandy-and-the-crew'), 'Sandy & the Crew is the sample rescue');
  // Every rescue in the picker must exist in the Rescue Arcade.
  for (const r of D.RESCUES) {
    assert.ok(fs.existsSync(path.join(SITE, D.PET_ARCADE, 'rescues', r.id, 'rescue.json')), r.id + ' has no rescue folder');
  }
});

test('every sprite is a clean grid', () => {
  for (const [name, sp] of Object.entries(S)) {
    if (sp && sp.rows) checkGrid(name, sp.rows, sp.pal);
  }
  const people = Object.assign({}, S.PAL, { h: '#000000', a: '#000000', j: '#000000' });
  S.walker.forEach((f, i) => checkGrid('walker ' + i, f, people));
  for (const k of ['dogSide', 'catSide']) {
    S[k].forEach((f, i) => checkGrid(k + ' ' + i, f, S.PAL));
    assert.strictEqual(S[k][0].length, S[k][1].length, k + ' frames are the same height');
    assert.strictEqual(S[k][0][0].length, S[k][1][0].length, k + ' frames are the same width');
  }
  assert.strictEqual(S.walker[0].length, S.walker[1].length);
  for (const [name, sp] of Object.entries(S.plants)) checkGrid(name, sp.rows, sp.pal);
  assert.match(S.svg('star'), /^<svg[^>]+aria-hidden="true"/);
});

test('the page is built for keyboards, screen readers and still motion', () => {
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(HUB, 'hub.css'), 'utf8');
  assert.match(html, /<html lang="en">/);
  assert.match(html, /class="skip"[^>]*href="#games"|href="#games"[^>]*class="skip"/, 'skip link to the games');
  assert.strictEqual((html.match(/<h1[\s>]/g) || []).length, 1, 'one h1');
  assert.match(html, /<main id="games"/);
  assert.match(html, /id="motion"[^>]*aria-pressed/, 'an animation on/off button');
  assert.match(html, /<canvas id="sky"[^>]*aria-hidden="true"/);
  assert.match(html, /role="img"[^>]*aria-label="[^"]+"[^>]*>\s*<canvas id="town"/, 'the town scene has a text description');
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
  // Every script the page loads exists.
  for (const m of html.matchAll(/<script src="([^"?]+)/g)) assert.ok(fs.existsSync(path.join(SITE, m[1])), m[1]);
  for (const m of html.matchAll(/<link rel="(?:stylesheet|preload)" href="([^"?]+)/g)) assert.ok(fs.existsSync(path.join(SITE, m[1])), m[1]);
  for (const m of css.matchAll(/url\("?([^")]+)"?\)/g)) assert.ok(fs.existsSync(path.join(HUB, m[1])), m[1]);
});

test('old Pet Game addresses lead to pets/', () => {
  const home = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  assert.match(home, /\[\?&\]\(rescue\|deck\)=/, 'the front page sends ?rescue= links on to the Pet Game');
  assert.ok(fs.existsSync(path.join(SITE, 'pets', 'index.html')), 'the Pet Game is in pets/');
  for (const page of ['rescues', 'maze', 'quiz', 'builder', 'setup']) {
    assert.ok(fs.existsSync(path.join(SITE, 'pets', page + '.html')), page + ' is in pets/');
    const stub = fs.readFileSync(path.join(SITE, page + '.html'), 'utf8');
    assert.ok(stub.includes("location.replace('pets/" + page + ".html' + location.search + location.hash)"), page + '.html forwards to pets/');
  }
  const old = fs.readFileSync(path.join(HUB, 'index.html'), 'utf8');
  assert.ok(old.includes("location.replace('../'"), 'hub/ forwards to the front page');
});

test('each cabinet is built like a real one, and only its words are read out', () => {
  const js = fs.readFileSync(path.join(HUB, 'hub.js'), 'utf8');
  // Top to bottom: marquee with the title, bezel and screen, tilted control deck, front panel, kick plate.
  const order = ['class="cab-top"', 'class="cab-bezel"', 'class="cab-deck"', 'class="cab-front"', 'class="cab-kick"'];
  let at = -1;
  for (const part of order) { const i = js.indexOf(part); assert.ok(i > at, part + ' is in place'); at = i; }
  assert.match(js, /class="cab-top">[\s\S]{0,200}<h3 id=/, 'the marquee holds the heading');
  assert.match(js, /<canvas class="marquee-art"[^>]*aria-hidden="true"/, 'the marquee art is hidden from screen readers');
  for (const art of ['cab-bezel', 'cab-deck', 'cab-kick']) {
    assert.match(js, new RegExp('class="' + art + '" aria-hidden="true"'), art + ' is hidden from screen readers');
  }
  const css = fs.readFileSync(path.join(HUB, 'hub.css'), 'utf8');
  assert.match(css, /perspective:/, 'the control deck has depth');
  assert.match(css, /rotateX\(/, 'the control deck tilts toward the player');
});

/* ---------- The art pass: title, posters, fonts, town, lightning ---------- */
const A = require(path.join(HUB, 'art.js'));
const T = require(path.join(HUB, 'town.js'));

// A stand-in canvas that records where paint lands, so the art can be checked without a browser.
function fakeCanvas(w, h) {
  const c = { width: w, height: h, fills: 0, outside: 0 };
  const ctx = {
    fillStyle: '#000',
    fillRect(x, y, fw, fh) {
      c.fills++;
      if (x + fw <= 0 || y + fh <= 0 || x >= c.width || y >= c.height) c.outside++;
    },
    createRadialGradient() { return { addColorStop() {} }; }
  };
  c.getContext = () => ctx;
  return c;
}

test('every game has its own poster and its own font, and every font is here with its licence', () => {
  const css = fs.readFileSync(path.join(HUB, 'hub.css'), 'utf8');
  for (const g of D.GAMES) {
    assert.ok(A.FONTS[g.id], g.id + ' has a font');
    assert.ok(A.POSTERS[g.id], g.id + ' has a poster');
    const c = fakeCanvas(1, 1);
    A.paint(c, g.id, g.theme);
    assert.strictEqual(c.width, A.W); assert.strictEqual(c.height, A.H);
    assert.ok(c.fills > 500, g.id + "'s poster is painted (" + c.fills + ' fills)');
    const style = A.fontStyle(g.id);
    assert.ok(!style.includes('"'), g.id + "'s font style fits inside a style attribute");
    const fam = A.FONTS[g.id].family;
    assert.ok(css.includes('font-family: "' + fam + '"'), fam + ' has an @font-face rule');
  }
  const fonts = fs.readdirSync(path.join(SITE, 'fonts'));
  for (const f of fonts.filter(f => f.endsWith('.woff2') && !f.startsWith('press-start'))) {
    const name = f.replace(/-latin-.*$/, '');
    assert.ok(fonts.includes('OFL-' + name + '.txt'), f + ' has its licence beside it');
  }
  const families = new Set(Object.values(A.FONTS).map(f => f.family));
  assert.ok(families.size >= 10, 'the cabinets mix their fonts (' + families.size + ' faces)');
});

test('the title is drawn like voltarae.com and still reads as text', () => {
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(HUB, 'hub.css'), 'utf8');
  assert.match(html, /<h1 class="logo"><span class="sr-only">Volta's Arcade<\/span>/, 'the h1 still says Volta\'s Arcade');
  assert.match(html, /<svg class="wordmark"[^>]*aria-hidden="true"/, 'the drawn title is art');
  assert.match(html, /class="wm-bolt"/, 'the title has its lightning bolt');
  assert.match(css, /body\.moving \.wm-letters/, 'the title only draws itself in when animation is on');
  assert.match(css, /forced-colors[\s\S]*\.wm-bolt/, 'the title shows in high contrast mode');
  for (const s of ['hub/art.js', 'hub/town.js']) assert.ok(html.includes('<script src="' + s), s + ' is loaded');
  assert.ok(html.indexOf('hub/art.js') < html.indexOf('hub/hub.js') && html.indexOf('hub/town.js') < html.indexOf('hub/hub.js'), 'art and town load before hub.js');
});

test('posters are art on the screen, and cabinets have a side panel', () => {
  const js = fs.readFileSync(path.join(HUB, 'hub.js'), 'utf8');
  const css = fs.readFileSync(path.join(HUB, 'hub.css'), 'utf8');
  assert.match(js, /class="cab-bezel" aria-hidden="true">[\s\S]{0,80}<canvas class="poster"/, 'the poster sits inside the hidden bezel');
  assert.match(css, /\.cab::after\s*\{[\s\S]*?skewY\(/, 'the side panel is drawn at an angle');
});

test('the town has mountains, cats in windows and neighbors with pets', () => {
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const built = T.build(400, fakeCanvas, S.plants);
  assert.ok(built.bg.fills > 5000, 'the town is painted');
  assert.ok(built.cats.length >= 2, 'cats sit in some windows (' + built.cats.length + ')');
  const again = T.build(400, fakeCanvas, S.plants);
  assert.deepStrictEqual(again.cats, built.cats, 'the town looks the same every visit');
  const walkers = T.makeWalkers(400);
  assert.ok(walkers.length >= 2 && walkers.every(w => ['dog', 'small', 'cat'].includes(w.pet)), 'neighbors walk dogs and cats');
  for (const [name, rows] of [['dog', T.sprites.DOG], ['small dog', T.sprites.SMALL_DOG], ['cat', T.sprites.CAT]]) {
    rows.forEach((r, i) => checkGrid(name + ' ' + i, r, { k: 1, c: 1, C: 1, w: 1, e: 1, n: 1, p: 1 }));
  }
  for (const f of [0, 1]) for (const hat of [false, true]) for (const skirt of [false, true]) {
    checkGrid('person', T.sprites.person(f, hat, skirt), { k: 1, h: 1, H: 1, s: 1, S: 1, e: 1, a: 1, A: 1, j: 1, J: 1, b: 1, t: 1 });
  }
  checkGrid('window cat', T.sprites.WINDOW_CAT, { k: 1, e: 1 });
  assert.match(html, /aria-label="[^"]*cats sitting in some of them/, 'the description mentions the cats in the windows');
});

test('lightning stays small and calm', () => {
  const js = fs.readFileSync(path.join(HUB, 'hub.js'), 'utf8');
  // the busiest storm: a bolt with two flickers and a second bolt with one, then at least 2.5 seconds of calm
  assert.match(js, /flicks: \[\[0, 110\], \[210, 330\]\]/);
  assert.match(js, /t: now \+ 520, flicks: \[\[0, 120\]\]/);
  assert.match(js, /nextBolt = now \+ 2500 \+ rnd\(\) \* 2500/);
  assert.ok(!/fillRect\(0, 0, W, H\)/.test(js.slice(js.indexOf('const sky'), js.indexOf('const town'))), 'no full-sky flash');
});

test('each marquee is a lit sign with the game\'s art and its name big and outlined', () => {
  const js = fs.readFileSync(path.join(HUB, 'hub.js'), 'utf8');
  const css = fs.readFileSync(path.join(HUB, 'hub.css'), 'utf8');
  assert.match(js, /class="cab-top">\s*'\s*\+\s*'<canvas class="marquee-art"[\s\S]{0,200}<h3 id=/, 'the art sits behind the heading');
  assert.match(js, /ART\.paintMarquee\(/, 'the marquee art is painted');
  for (const g of D.GAMES) {
    const m = A.MARQUEES[g.id];
    assert.ok(m && m.left && m.right, g.id + ' has characters on its marquee');
    const c = fakeCanvas(1, 1);
    A.paintMarquee(c, g.id, g.theme);
    assert.strictEqual(c.width, A.MW); assert.strictEqual(c.height, A.MH);
    assert.ok(c.fills > 500, g.id + "'s marquee is painted (" + c.fills + ' fills)');
    const L = A.logo(g.id, g.theme);
    for (const k of ['fill', 'edge', 'outline']) assert.match(L[k], /^#[0-9a-f]{6}$/i, g.id + ' logo ' + k + ' is a colour');
    const r = contrast(L.fill, L.outline);
    assert.ok(r >= 7, g.id + "'s name is " + r.toFixed(2) + ':1 against its outline, needs 7');
  }
  assert.match(css, /\.cab-top h3\s*\{[\s\S]*?var\(--logo-fill[\s\S]*?text-shadow:[\s\S]*?var\(--logo-outline/, 'the name is filled and outlined');
  assert.match(css, /forced-colors[\s\S]*\.marquee-art \{ display: none; \}/, 'high contrast mode shows plain words');
});

test('keyboard tips can be closed, remembered, and brought back', () => {
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const js = fs.readFileSync(path.join(HUB, 'hub.js'), 'utf8');
  assert.match(html, /id="keys-help"[^>]*role="region"[^>]*aria-labelledby="keys-title"/, 'the tips are a labelled region');
  assert.match(html, /id="keys-toggle"[^>]*aria-expanded="true"[^>]*aria-controls="keys-help"[^>]*hidden/, 'a corner button controls them (shown once the script runs)');
  assert.match(html, /id="keys-close"[^>]*hidden[\s\S]{0,120}class="sr-only">Close keyboard tips</, 'a close button with a name');
  assert.match(js, /volta-arcade-keys/, 'closing is remembered');
  assert.match(js, /Escape/, 'Escape closes them');
  assert.match(html, /data-arcade-player="compact"/, 'the account shows as small buttons');
  assert.doesNotMatch(html, /class="top-bar"/, 'the old panel is gone');
});

test('marquee art never mirrors words or objects, and Raeomatic and the Pet Game each have their own look', () => {
  for (const [id, m] of Object.entries(A.MARQUEES)) {
    if (m.flip) assert.ok(typeof m.right === 'object', id + ': only drawn animals are turned to face in');
    assert.notStrictEqual(m.right, 'question', id + ': no question block on the marquee');
  }
  assert.ok(A.MARQUEES.starmatic.bg && A.MARQUEES.pets.bg && A.MARQUEES.starmatic.bg !== A.MARQUEES.pets.bg, 'the first two have their own backgrounds');
});

test('every cabinet keeps room for its side panel, so phones never cut it off', () => {
  const css = fs.readFileSync(path.join(HUB, 'hub.css'), 'utf8');
  const li = /\.cabinets > li \{([^}]*)\}/.exec(css);
  assert.ok(li, 'a rule for each cabinet slot');
  const pad = /padding-right:\s*([\d.]+)rem/.exec(li[1]);
  assert.ok(pad && parseFloat(pad[1]) * 16 >= 29 + 4, 'room for the 5px gap, 16px panel and 8px of border');
});
