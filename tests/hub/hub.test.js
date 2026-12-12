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

test('the brief: Starmatic, the Pet Game and every FlannelBush game are on the floor', () => {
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
  for (const art of ['cab-bezel', 'cab-deck', 'cab-kick', 'm-side']) {
    assert.match(js, new RegExp('class="' + art + '" aria-hidden="true"'), art + ' is hidden from screen readers');
  }
  const css = fs.readFileSync(path.join(HUB, 'hub.css'), 'utf8');
  assert.match(css, /perspective:/, 'the control deck has depth');
  assert.match(css, /rotateX\(/, 'the control deck tilts toward the player');
});
