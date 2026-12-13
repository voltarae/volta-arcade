/* Rescue Arcade checks. Run with:  node --test arcade/tests/*.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const RA = require('../shared/arcade.js');
const PX = require('../shared/pixel.js');
const MZ = require('../shared/maze-core.js');
const SP = require('../shared/sprites.js');
const FACTS = require('../shared/facts.js');

/* ── Pets ── */
test('pet lists from rescue exports map their columns', () => {
  const csv = 'Animal Name,Type,Adoption Status,Primary Photo,Description\n"Mochi, Jr.",Cat,Available,https://example.org/m.jpg,"Loves ""boxes"""\nBiscuit,Dog,Adopted,,Happy now\n';
  const pets = RA.petsFromText(csv, 'x.csv');
  assert.equal(pets.length, 2);
  assert.equal(pets[0].name, 'Mochi, Jr.');
  assert.equal(pets[0].species, 'cat');
  assert.equal(pets[0].status, 'adoptable');
  assert.equal(pets[0].photo, 'https://example.org/m.jpg');
  assert.equal(pets[0].story, 'Loves "boxes"');
  assert.equal(pets[1].status, 'adopted');
  assert.notEqual(pets[0].id, pets[1].id);
});
test('statuses', () => {
  for (const s of ['Adopted', 'adopted!', 'Happy Tail', 'Forever home']) assert.equal(RA.normalizeStatus(s), 'adopted', s);
  for (const s of ['Pending', 'Adoption pending', 'On hold']) assert.equal(RA.normalizeStatus(s), 'pending', s);
  for (const s of ['Available', 'Adoptable', '', 'Foster needed']) assert.equal(RA.normalizeStatus(s), 'adoptable', s);
});
test('unsafe links and pictures are dropped', () => {
  assert.equal(RA.safeUrl('javascript:alert(1)'), '');
  assert.equal(RA.safeUrl(' JavaScript:alert(1)'), '');
  assert.equal(RA.safeUrl('data:text/html,hi'), '');
  assert.equal(RA.safeUrl('https://example.org/a'), 'https://example.org/a');
  assert.equal(RA.safeUrl('mailto:a@example.org'), 'mailto:a@example.org');
  assert.equal(RA.safeImg('data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA');
  assert.equal(RA.safeImg('data:image/svg+xml,<svg onload=x>'), '');
  assert.equal(RA.safeImg('mailto:a@example.org'), '');
});
test('CSV export round-trips and never starts a cell with a formula', () => {
  const list = [{ name: 'A, "B"', story: '=HYPERLINK("x")' }];
  const back = RA.parseCSV(RA.toCSV(list, ['name', 'story']));
  assert.equal(back[0].name, 'A, "B"');
  assert.ok(back[0].story.startsWith("'="));
});
test('every rescue folder has valid settings and pets', () => {
  const dir = path.join(ROOT, 'rescues');
  for (const id of fs.readdirSync(dir)) {
    const cfg = JSON.parse(fs.readFileSync(path.join(dir, id, 'rescue.json'), 'utf8'));
    assert.ok(cfg.name, id + ' needs a name');
    if (id !== '_template') assert.equal(cfg.id, id, id + ': id must match the folder');
    for (const k of Object.keys(cfg.links || {})) if (cfg.links[k]) assert.ok(RA.safeUrl(cfg.links[k]), id + ' link ' + k);
    const src = cfg.pets || { source: 'json', url: 'pets.json' };
    const text = fs.readFileSync(path.join(dir, id, src.url), 'utf8');
    const pets = RA.petsFromText(text, src.url);
    assert.ok(pets.length > 0, id + ' has pets');
    assert.equal(new Set(pets.map(p => p.id)).size, pets.length, id + ' pet ids are unique');
    for (const p of pets) assert.ok(p.name, id + ' pet name');
  }
});

/* ── Brand colors stay readable ── */
test('brand colors always give readable text', () => {
  const tries = [{}, { primary: '#ffff00', accent: '#ffffff', background: '#ffffff', surface: '#777777', text: '#888888' }, { primary: '#000000', accent: '#000000', background: '#000000', surface: '#000000', text: '#000000' }, { primary: 'nonsense' }];
  for (const c of tries) for (const r of RA.brandReport(c)) {
    if (r.label.startsWith('Focus')) continue;   // the focus ring also has a black outline
    assert.ok(r.ratio >= 4.5, JSON.stringify(c) + ' → ' + r.label + ' ' + r.ratio);
  }
  assert.equal(RA.contrast('#ffffff', '#000000'), 21);
});

/* ── Pixel builder ── */
function photo(w, h, fn) { const img = PX.make(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y), k = (y * w + x) * 4; img.data.set([c[0], c[1], c[2], 255], k); } return img; }
test('background erase removes a plain background and keeps the pet', () => {
  const img = photo(64, 64, (x, y) => ((x - 32) ** 2 + (y - 32) ** 2 < 200 ? [160, 90, 40] : [200, 220, 235]));
  const mask = PX.floodMask(img, 18);
  assert.equal(mask[0], 1);
  assert.equal(mask[32 * 64 + 32], 0);
  const out = PX.applyMask(PX.clone(img), mask);
  assert.equal(out.data[3], 0);
  assert.equal(out.data[(32 * 64 + 32) * 4 + 3], 255);
});
test('pixelate makes the size and colors asked for', () => {
  const img = photo(200, 150, (x, y) => [x, y, (x + y) % 255]);
  for (const size of [16, 32, 64]) {
    const r = PX.pixelate(img, { size, colors: 6, outline: false });
    assert.equal(r.idx.length, size * size);
    assert.ok(r.palette.length <= 6);
    assert.ok(r.idx.every(i => i >= 0 && i < r.palette.length));
  }
  const fixed = PX.pixelate(img, { size: 16, palette: 'mono', outline: false });
  assert.equal(fixed.palette.length, PX.PALETTES.mono.length);
});
test('a portrait gets a description in words', () => {
  const r = PX.pixelate(photo(32, 32, () => [20, 20, 20]), { size: 16, outline: false });
  const d = PX.describe(r.idx, r.palette, 16, 16);
  assert.match(d, /16 by 16/);
  assert.match(d, /black/i);
});

/* ── Rescue Run maze ── */
test('every maze can be fully explored, with loops', () => {
  const rnd = RA.rng(42);
  for (let level = 1; level <= 12; level++) {
    const plan = MZ.levelPlan(level);
    const g = MZ.generate(plan.cw, plan.ch, rnd, 0.55);
    assert.equal(g.length, plan.ch * 2 + 1); assert.equal(g[0].length, plan.cw * 2 + 1);
    const floor = MZ.floor(g), d = MZ.distances(g, 1, 1);
    assert.ok(floor.every(([x, y]) => d.get(x, y) >= 0), 'level ' + level + ' all reachable');
    const edges = floor.reduce((n, [x, y]) => n + MZ.exits(g, x, y).length, 0) / 2;
    assert.ok(edges >= floor.length, 'level ' + level + ' has loops');
    assert.ok(plan.officers >= 1 && plan.thieves >= 1);
  }
});
test('animal control finds the way, thieves run off', () => {
  const g = MZ.generate(8, 6, RA.rng(7), 0.5), d = MZ.distances(g, 1, 1);
  let x = g[0].length - 2, y = g.length - 2, steps = 0;
  while ((x !== 1 || y !== 1) && steps < 500) { const s = MZ.stepToward(g, x, y, 1, 1); x += MZ.DIRS[s][0]; y += MZ.DIRS[s][1]; steps++; }
  assert.equal(steps, d.get(g[0].length - 2, g.length - 2));
  const far = MZ.farCell(g, 1, 1, 8, RA.rng(3));
  assert.ok(d.get(far[0], far[1]) >= 8);
  assert.equal(MZ.whereIs(1, 1, 4, 0), '1 up and 3 right');
});

/* ── Sprites ── */
test('sprites are square and only use known colors', () => {
  for (const [name, map] of Object.entries(SP.MAPS)) {
    assert.ok(map.length === 16 || map.length === 8, name);
    for (const row of map) {
      assert.equal(row.length, map.length, name + ' row width');
      for (const ch of row) assert.ok(ch === '.' || ch in SP.PAL || 'cdl'.includes(ch), name + ' uses ' + ch);
    }
  }
});

/* ── Quiz facts ── */
test('quiz questions are complete and cite a source', () => {
  assert.ok(FACTS.QUESTIONS.length >= 30);
  const seen = new Set();
  for (const q of FACTS.QUESTIONS) {
    assert.ok(['rescue', 'foster', 'cat', 'dog', 'pets'].includes(q.topic), q.q);
    assert.equal(q.choices.length, 4, q.q);
    assert.equal(new Set(q.choices).size, 4, q.q);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, q.q);
    assert.ok(q.explain && q.explain.length > 20, q.q);
    assert.match(q.source.url, /^https:\/\//, q.q);
    assert.ok(!seen.has(q.q), 'duplicate: ' + q.q); seen.add(q.q);
  }
  for (const t of ['rescue', 'foster', 'cat', 'dog']) assert.ok(FACTS.QUESTIONS.filter(q => q.topic === t).length >= 10, t);
});

/* ── Pages ── */
test('pages are accessible by structure', () => {
  for (const f of fs.readdirSync(ROOT).filter(f => f.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.match(html, /<html lang="en">/, f);
    assert.match(html, /<main id="main"/, f);
    assert.doesNotMatch(html, /user-scalable=no|maximum-scale/, f + ' must allow zoom');
    assert.doesNotMatch(html, /\.innerHTML\s*=/, f + ' builds pages without innerHTML');
    for (const m of html.matchAll(/<img\b[^>]*>/g)) assert.match(m[0], /\balt=/, f + ' img alt');
    for (const m of html.matchAll(/<input\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
      if (/type="(hidden|submit|button)"/.test(m[0]) || /aria-label=/.test(m[0])) continue;
      const before = html.slice(0, m.index), open = before.lastIndexOf('<label'), close = before.lastIndexOf('</label>');
      if (open > close) continue;   // the input sits inside its label
      assert.ok(html.includes('for="' + m[1] + '"'), f + ' input #' + m[1] + ' has a label');
    }
    for (const m of html.matchAll(/<script src="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, m[1])), f + ' loads ' + m[1]);
  }
});
