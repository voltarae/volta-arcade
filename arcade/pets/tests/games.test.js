/* Checks for the new Pet Game pieces: pet cards, the street art, Rescue Run chapters, Foster School and Foster Home. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const RA = require('../shared/arcade.js');
const ST = require('../shared/street.js');
const FC = require('../shared/foster-core.js');
const FACTS = require('../shared/facts.js');

/* A drawing context that only records how often it was used, so the scenes can run without a browser. */
function fakeCanvas() {
  let calls = 0;
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => { calls++; }), set: (t, k, v) => { t[k] = v; return true; } });
  return { width: 0, height: 0, getContext: () => ctx, get calls() { return calls; } };
}

test('pet traits come from the tagline and story', () => {
  const t = RA.traits({ tagline: 'A playful, snuggly girl', story: 'She is shy at first but very loyal.' });
  const words = t.map(x => x.label);
  assert.ok(words.includes('Playful'));
  assert.ok(words.includes('Cuddly'), 'snuggly counts as cuddly');
  assert.ok(!words.includes('Snuggly'));
  assert.ok(t.length <= 4);
  assert.deepEqual(RA.traits({}), []);
});

test('age groups', () => {
  assert.equal(RA.ageGroup('8 weeks', 'dog'), 'Puppy');
  assert.equal(RA.ageGroup('3 months', 'cat'), 'Kitten');
  assert.equal(RA.ageGroup('11 years', 'cat'), 'Senior');
  assert.equal(RA.ageGroup('', 'dog'), '');
});

test('every street scene draws', () => {
  for (const name of Object.keys(ST.scenes)) {
    const c = fakeCanvas();
    ST.drawScene(c, name, { species: 'cat', coat: '#a86b3c', still: true, time: 'morning' }, 0);
    assert.equal(c.width, ST.W); assert.equal(c.height, ST.H);
    assert.ok(c.calls > 10, name + ' drew something');
  }
});

test('Rescue Run walls stand out from the floor in every chapter', () => {
  const html = fs.readFileSync(path.join(ROOT, 'maze.html'), 'utf8');
  const pairs = [...html.matchAll(/floor: '(#[0-9a-f]{6})', wall: '(#[0-9a-f]{6})'/gi)];
  assert.ok(pairs.length >= 5);
  for (const [, floor, wall] of pairs) assert.ok(RA.contrast(floor, wall) >= 3, floor + ' vs ' + wall);
});

test('every quiz question fills a care meter', () => {
  assert.deepEqual(Object.keys(FACTS.CARE).sort(), ['food', 'home', 'play', 'vet']);
  for (const q of FACTS.QUESTIONS) assert.ok(FACTS.CARE[q.care], q.q);
});

test('Foster Home: actions use turns and change needs', () => {
  const pet = { id: 'p', name: 'Pip', species: 'dog', tagline: 'A shy pup' };
  const st = FC.newState(pet);
  assert.equal(st.trust, 0, 'shy pets start with no hearts');
  const food = st.m.food;
  FC.doAction(st, 'feed', pet);
  assert.ok(st.m.food > food); assert.equal(st.turn, 1);
  assert.match(FC.blocked(st, 'vet', pet), /day 3/);
  FC.doAction(st, 'cuddle', pet); assert.equal(st.trust, 1);
  FC.doAction(st, 'cuddle', pet); assert.equal(st.trust, 1, 'one cuddle a day adds trust');
  FC.doAction(st, 'water', pet);
  assert.match(FC.blocked(st, 'nap', pet), /No turns left/);
  const r = FC.endDay(st, pet);
  assert.equal(st.day, 2); assert.equal(st.turn, 0); assert.equal(r.day, 1);
  for (const n of FC.NEEDS) assert.ok(st.m[n.id] >= 0 && st.m[n.id] <= 100);
});

test('Foster Home: good care reaches adoption day after a week', () => {
  const pet = { id: 'p', name: 'Pip', species: 'cat', tagline: 'Sweet' };
  const st = FC.newState(pet);
  let r;
  for (let d = 0; d < 7; d++) {
    const plan = st.day === 3 ? ['vet', 'cuddle', 'feed', 'water'] : ['cuddle', 'feed', 'water', st.m.rest < 50 ? 'nap' : 'play'];
    for (const a of plan) FC.doAction(st, FC.blocked(st, a, pet) ? 'brush' : a, pet);
    r = FC.endDay(st, pet);
  }
  assert.ok(r.adopt, 'adoption day after day 7');
  assert.ok(FC.score(st) > 0);
});

test('Foster Home: adoption day always comes, even after a rough week', () => {
  const pet = { id: 'p', name: 'Pip', species: 'cat' };
  const st = FC.newState(pet);
  let r, n = 0;
  do { r = FC.endDay(st, pet); n++; } while (!r.adopt && n < 20);
  assert.ok(r.adopt); assert.equal(n, FC.DAYS + FC.EXTRA);
});

test('Foster Home tips come from the sourced facts', () => {
  for (const low of ['food', 'water', 'fun', 'rest', 'clean']) {
    const tip = FC.tip(low, FACTS, () => 0);
    assert.ok(tip && tip.source && tip.source.url.startsWith('https://'), low);
  }
});

test('the plugin and pages link to Foster Home', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'foster.html')));
  assert.match(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), /foster\.html/);
});

test('Paws & Facts and Foster School each have their own page and shop', () => {
  const lobby = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(lobby, /title: 'Paws & Facts', href: RA\.link\('quiz\.html'\)/);
  assert.match(lobby, /title: 'Foster School', href: RA\.link\('school\.html'\)/);
  const quiz = fs.readFileSync(path.join(ROOT, 'quiz.html'), 'utf8');
  const school = fs.readFileSync(path.join(ROOT, 'school.html'), 'utf8');
  assert.match(quiz, /<title>Paws &amp; Facts/);
  assert.match(school, /<title>Foster School/);
  // the two games keep separate high-score boards
  assert.match(quiz, /'quiz-' \+ topic/);
  assert.match(school, /'school-' \+ topic/);
  const plugin = fs.readFileSync(path.join(ROOT, '..', '..', 'wordpress-plugin', 'rescue-arcade', 'includes', 'shortcode.php'), 'utf8');
  assert.match(plugin, /'school'\s+=> array\( 'school\.html'/);
});

test('the Paws & Facts stage draws for every mood', () => {
  for (const mood of ['idle', 'right', 'wrong']) {
    const cv = fakeCanvas();
    ST.drawScene(cv, 'facts', { species: 'dog', coat: '#a86b3c', mood, lights: 7, still: true });
    assert.equal(cv.width, ST.W);
    assert.ok(cv.calls > 50, mood);
  }
});

test('there are plenty of facts, each sourced from a trusted page', () => {
  const Q = FACTS.QUESTIONS;
  assert.ok(Q.length >= 90, 'at least 90 facts');
  const trusted = /^https:\/\/(www\.)?(aspca\.org|avma\.org|atwork\.avma\.org|vet\.cornell\.edu|cdc\.gov|fda\.gov|pbs\.org)\//;
  const qs = new Set();
  for (const q of Q) {
    assert.match(q.source.url, trusted, q.q);
    assert.ok(!qs.has(q.q), 'no repeated question: ' + q.q); qs.add(q.q);
    assert.equal(new Set(q.choices).size, q.choices.length, q.q);
  }
  for (const t of ['cat', 'dog', 'rescue']) assert.ok(Q.filter(q => q.topic === t).length >= 10, t);
});
