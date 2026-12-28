/* Checks for the new Pet Game pieces: pet cards, the street art, Rescue Run chapters, Paws & Facts and Virtual Foster Pet. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const RA = require('../shared/arcade.js');
const ST = require('../shared/street.js');
const VP = require('../shared/vpet-core.js');
const FA = require('../shared/icons.js');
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
    assert.equal(c.width, ST.W * ST.SCALE); assert.equal(c.height, ST.H * ST.SCALE);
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

const H = 3600000;
const dog = { id: 'd1', name: 'Rex', species: 'dog', tagline: 'A playful pup' };
const cat = { id: 'c1', name: 'Mochi', species: 'cat', tagline: 'A shy cat' };

test('Virtual Foster Pet: needs drop in real time, faster awake than asleep', () => {
  const a = VP.newState(dog, 0), b = VP.newState(dog, 0);
  VP.tick(a, 4 * H, 14);      // 10 AM to 2 PM
  VP.tick(b, 4 * H, 3);       // 11 PM to 3 AM
  assert.ok(a.m.food < b.m.food, 'hungrier in the day');
  assert.ok(b.m.rest > a.m.rest, 'rests at night');
  assert.equal(Math.round(a.clock), 4);
  for (const n of VP.NEEDS) assert.ok(a.m[n.id] >= 0 && a.m[n.id] <= 100);
});

test('Virtual Foster Pet: lights left on at night mean lighter sleep, and morning turns them on', () => {
  const on = VP.newState(cat, 0), off = VP.newState(cat, 0);
  on.m.rest = off.m.rest = 30; off.lights = false;
  VP.tick(on, 2 * H, 1); VP.tick(off, 2 * H, 1);
  assert.ok(off.m.rest > on.m.rest);
  VP.tick(off, 3 * H, 9);    // through 7 AM
  assert.equal(off.lights, true);
});

test('Virtual Foster Pet: time away is capped, trust drops at most one heart, and the pet sitter pauses time', () => {
  const st = VP.newState(dog, 0); st.bond = 5;
  VP.tick(st, 7 * 24 * H, 12);
  assert.equal(Math.round(st.clock), VP.AWAY_CAP);
  assert.ok(st.bond >= 4 - 1e-9, 'no more than one heart lost while away');
  const p = VP.newState(dog, 0); p.paused = true;
  VP.tick(p, 10 * H, 12);
  assert.equal(p.clock, 0); assert.equal(p.m.food, 70);
  const r = VP.newState(dog, 0); r.pace = 'relaxed'; const n = VP.newState(dog, 0);
  VP.tick(r, 3 * H, 12); VP.tick(n, 3 * H, 12);
  assert.ok(r.m.food > n.m.food, 'relaxed pace drops needs more slowly');
});

test('Virtual Foster Pet: vet care comes due monthly and yearly, and the visit catches it all up', () => {
  const st = VP.newState(dog, 0);
  assert.deepEqual(VP.vetDue(st), ['checkup', 'heartworm', 'fleas'], 'a new foster pet sees the vet first');
  assert.ok(VP.health(st) < 70);
  const r = VP.vetVisit(st, dog);
  assert.equal(r.done.length, 3); assert.ok(VP.vetCurrent(st)); assert.equal(VP.health(st), 100);
  st.clock += VP.MONTH;
  assert.deepEqual(VP.vetDue(st), ['heartworm', 'fleas'], 'prevention is monthly');
  VP.vetVisit(st, dog);
  st.clock += VP.YEAR;
  assert.ok(VP.vetDue(st).includes('checkup'), 'the check-up is yearly');
  assert.ok(VP.vetLate(st, 'heartworm') >= 10, 'months late are counted');
  assert.equal(VP.health(st), 10, 'health never drops below 10');
  for (const id of VP.VET_ORDER) { const v = VP.VET[id]; assert.ok(v.what(dog, true).length > 20 && v.why.length > 20); }
  assert.match(VP.VET.checkup.what(dog, false), /rabies and distemper/);
  assert.match(VP.VET.checkup.what(dog, false), /heartworm test/);
  assert.doesNotMatch(VP.VET.checkup.what(cat, false), /heartworm test/);
});

test('Virtual Foster Pet: every vet item cites a real source in the facts', () => {
  for (const id of VP.VET_ORDER) for (const p of [dog, cat]) {
    const s = VP.VET[id].source, key = typeof s === 'function' ? s(p) : s;
    assert.ok(FACTS.SOURCES[key] && FACTS.SOURCES[key].url.startsWith('https://'), id + ' ' + p.species);
    assert.ok(FACTS.QUESTIONS.some(q => q.source === FACTS.SOURCES[key] && q.care === 'vet'), 'a vet question for ' + key);
  }
});

test('Virtual Foster Pet: care actions, limits and bedtime', () => {
  const st = VP.newState(dog, 0);
  assert.match(VP.blocked(st, 'nap', dog, 22), /bedtime/i);
  st.m.food = 95; assert.match(VP.blocked(st, 'feed', dog, 12), /full/);
  st.m.food = 40; VP.act(st, 'feed', dog, 12); assert.equal(st.m.food, 85);
  for (let i = 0; i < 3; i++) { assert.equal(VP.blocked(st, 'treat', dog, 12), null); VP.act(st, 'treat', dog, 12); }
  assert.match(VP.blocked(st, 'treat', dog, 12), /3 treats/);
  st.clock += VP.MONTH; assert.equal(VP.blocked(st, 'treat', dog, 12), null, 'a new month, new treats');
  const b = st.bond; VP.act(st, 'cuddle', dog, 12); assert.ok(st.bond > b);
  const b2 = st.bond; VP.act(st, 'cuddle', dog, 12); assert.equal(st.bond, b2, 'one trusting cuddle every 2 hours');
  st.lights = false; assert.match(VP.blocked(st, 'groom', dog, 23), /sleeping/);
  assert.equal(VP.blocked(st, 'lights', dog, 23), null);
  assert.ok(VP.canPlay(st, dog, 23));
  st.messes = 2; VP.act(st, 'clean', dog, 12); assert.equal(st.messes, 0);
  assert.equal(VP.actions(cat).find(a => a.id === 'clean').label, 'Scoop litter');
});

test('Virtual Foster Pet: messes appear while awake, and alerts name what the pet needs', () => {
  const st = VP.newState(dog, 0);
  VP.tick(st, 11 * H, 19);
  assert.ok(st.messes >= 1 && st.messes <= VP.MAX_MESS);
  st.m.food = 10;
  const ids = VP.alerts(st, dog, 12).map(a => a.id);
  assert.ok(ids.includes('food') && ids.includes('mess') && ids.includes('vet'));
  assert.ok(VP.alerts(st, dog, 22).some(a => a.id === 'lights'));
  for (const a of VP.alerts(st, dog, 22)) assert.ok(FA.has(a.icon), a.icon);
});

test('Virtual Foster Pet: adoption day needs trust, time and current vet care', () => {
  const st = VP.newState(dog, 0);
  assert.equal(VP.ready(st), false);
  assert.deepEqual(VP.readiness(st).map(r => r.id), ['bond', 'vet', 'months']);
  st.bond = 8; st.clock = 2 * VP.MONTH; VP.vetVisit(st, dog);
  assert.ok(VP.ready(st));
  assert.equal(VP.stage(st).label, 'Ready for a family');
  const e = VP.memory(st, dog, 'game', 5);
  assert.equal(e.months, 2); assert.equal(e.name, 'Rex'); assert.ok(e.score > 0);
});

test('Virtual Foster Pet: good care over two days builds trust toward adoption', () => {
  const st = VP.newState(dog, 0); VP.vetVisit(st, dog);
  for (let h = 0; h < 48; h++) {
    VP.tick(st, H, (8 + h) % 24);
    const hr = (8 + h) % 24;
    for (const a of ['feed', 'water', 'clean', 'groom', 'cuddle']) if (!VP.blocked(st, a, dog, hr) && st.m[{ feed: 'food', water: 'water', clean: 'clean', groom: 'clean', cuddle: 'fun' }[a]] < 60) VP.act(st, a, dog, hr);
    if (!VP.isNight(hr) && st.m.fun < 60) VP.played(st, { game: 'fetch', score: 4, rounds: 5 });
    st.lights = !VP.isNight(hr);
    if (VP.vetDue(st).length) VP.vetVisit(st, dog);
  }
  assert.ok(st.bond >= 4, 'trust grew to ' + st.bond.toFixed(1));
});

test('Virtual Foster Pet: Toy Search teaches toy words', () => {
  const st = VP.newState(dog, 0);
  assert.ok(VP.toysFor(dog).every(t => !t.cat) && VP.toysFor(cat).every(t => !t.dog));
  for (const t of VP.TOYS) assert.ok(FA.has(t.icon), t.icon);
  let learned = false;
  for (let i = 0; i < VP.WORD_KNOWN; i++) learned = VP.learnWord(st, 'ball', 1) || learned;
  assert.ok(learned && VP.knowsWord(st, 'ball'));
  assert.deepEqual(VP.knownWords(st), ['ball']);
  const spots = ['frog', 'ball', 'ring'];
  let right = 0; const rnd = RA.rng(7);
  for (let i = 0; i < 200; i++) if (VP.guess(st, 'ball', spots, rnd) === 1) right++;
  assert.ok(right > 160, 'a known word is found most of the time');
  let r2 = 0;
  for (let i = 0; i < 300; i++) { const g = VP.guess(st, 'frog', spots, rnd); assert.ok(g >= 0 && g < 3); if (g === 0) r2++; }
  assert.ok(r2 < 200, 'a new word is a guess');
});

test('Virtual Foster Pet: Trick Training opens new tricks as old ones are learned', () => {
  const st = VP.newState(cat, 0);
  assert.equal(VP.trickPool(st, cat).length, 3);
  for (let i = 0; i < VP.TRICK_KNOWN; i++) VP.practice(st, ['sit']);
  assert.ok(VP.knowsTrick(st, 'sit'));
  assert.equal(VP.trickPool(st, cat).length, 4);
  for (const t of VP.TRICKS.dog.concat(VP.TRICKS.cat)) assert.ok(FA.has(t.icon), t.icon);
});

test('Virtual Foster Pet: Fetch zones, Fact Time picks and games fill meters', () => {
  for (let i = 0; i < 50; i++) { const z = VP.fetchZone(Math.random); assert.ok(z[0] >= 2 && z[1] <= 9 && z[1] - z[0] === 2); }
  assert.equal(VP.fetchResult(5, [4, 6]), 'catch'); assert.equal(VP.fetchResult(2, [4, 6]), 'short'); assert.equal(VP.fetchResult(9, [4, 6]), 'long');
  const st = VP.newState(dog, 0); st.m.fun = 20;
  VP.played(st, { game: 'fetch', score: 4, rounds: 5 });
  assert.ok(st.m.fun > 20 && st.played.fetch === 1 && st.best.fetch === 4);
  const qs = VP.pickFacts(st, FACTS.QUESTIONS, dog, 'vet', 6, RA.rng(3));
  assert.equal(qs.length, 6);
  assert.ok(qs.filter(q => q.care === 'vet').length >= 3, 'half are about what the pet needs');
  assert.ok(qs.every(q => q.topic !== 'cat'), 'no cat-only facts for a dog');
  assert.equal(VP.learnFact(st, qs[0]), true); assert.equal(VP.learnFact(st, qs[0]), false);
});

test('Virtual Foster Pet: a moving link carries the whole pet', () => {
  const st = VP.newState(cat, 123); VP.learnWord(st, 'fish', 2); st.name = 'Mochi ✨';
  const back = VP.unpack(VP.pack(st));
  assert.deepEqual(back, st);
  assert.equal(VP.unpack('not a pet'), null);
  assert.equal(VP.unpack(VP.pack({ v: 99 })), null);
});

test('Virtual Foster Pet: one game on the street, at a bookmarkable page, with Font Awesome icons and no emoji', () => {
  const lobby = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(lobby, /title: 'Virtual Foster Pet', href: RA\.link\('foster\.html'\)/);
  assert.doesNotMatch(lobby, /Foster School|Foster Home/);
  assert.ok(!fs.existsSync(path.join(ROOT, 'school.html')));
  const page = fs.readFileSync(path.join(ROOT, 'foster.html'), 'utf8');
  const js = fs.readFileSync(path.join(ROOT, 'shared', 'vpet.js'), 'utf8');
  assert.match(page, /<title>Virtual Foster Pet/);
  assert.match(page, /shared\/icons\.js/);
  assert.match(js, /searchParams\.set\('pet'/, 'the page keeps the pet in its link');
  assert.match(js, /replaceState\(null, '', petUrl\(p\)\)/, 'opening a pet puts its link in the address bar');
  const emoji = /\p{Extended_Pictographic}/u;
  for (const [n, t] of [['foster.html', page], ['vpet.js', js], ['vpet-core.js', fs.readFileSync(path.join(ROOT, 'shared', 'vpet-core.js'), 'utf8')]]) assert.doesNotMatch(t, emoji, n);
  // every icon the page asks for exists
  for (const m of js.matchAll(/(?:ic|lbl)\('([a-z-]+)'/g)) assert.ok(FA.has(m[1]), m[1]);
  for (const m of js.matchAll(/icon: (?:dog \? )?'([a-z-]+)'(?: : '([a-z-]+)')?/g)) { assert.ok(FA.has(m[1]), m[1]); if (m[2]) assert.ok(FA.has(m[2]), m[2]); }
  for (const a of VP.actions(dog).concat(VP.actions(cat))) assert.ok(FA.has(a.icon), a.icon);
  for (const n of VP.NEEDS) assert.ok(FA.has(n.icon), n.icon);
  for (const id of VP.VET_ORDER) assert.ok(FA.has(VP.VET[id].icon), id);
  const plugin = fs.readFileSync(path.join(ROOT, '..', '..', 'wordpress-plugin', 'rescue-arcade', 'includes', 'shortcode.php'), 'utf8');
  assert.match(plugin, /'foster'\s+=> array\( 'foster\.html', array\(\), 'Virtual Foster Pet' \)/);
  assert.doesNotMatch(plugin, /school/);
  const notice = fs.readFileSync(path.join(ROOT, '..', '..', 'NOTICE.md'), 'utf8');
  assert.match(notice, /Font Awesome Free/); assert.match(notice, /Attribution 4\.0/);
});

test('the Virtual Foster Pet backyard draws', () => {
  const cv = fakeCanvas();
  ST.drawScene(cv, 'yard', { species: 'cat', zone: [3, 5], petX: 60, ballX: 50, ballY: 60, toy: 'feather', mood: 'catch' });
  assert.ok(cv.calls > 80);
});

test('Paws & Facts has its own page and shop', () => {
  const lobby = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(lobby, /title: 'Paws & Facts', href: RA\.link\('quiz\.html'\)/);
  const quiz = fs.readFileSync(path.join(ROOT, 'quiz.html'), 'utf8');
  assert.match(quiz, /<title>Paws &amp; Facts/);
  assert.match(quiz, /'quiz-' \+ topic/);
});

test('the Paws & Facts stage draws for every mood', () => {
  for (const mood of ['idle', 'right', 'wrong']) {
    const cv = fakeCanvas();
    ST.drawScene(cv, 'facts', { species: 'dog', coat: '#a86b3c', mood, lights: 7, still: true });
    assert.equal(cv.width, ST.W * ST.SCALE);
    assert.ok(cv.calls > 50, mood);
  }
});

test('there are plenty of facts, each sourced from a trusted page', () => {
  const Q = FACTS.QUESTIONS;
  assert.ok(Q.length >= 90, 'at least 90 facts');
  const trusted = /^https:\/\/(www\.)?(aspca\.org|aspcapro\.org|avma\.org|atwork\.avma\.org|vet\.cornell\.edu|cdc\.gov|fda\.gov|pbs\.org)\//;
  const qs = new Set();
  for (const q of Q) {
    assert.match(q.source.url, trusted, q.q);
    assert.ok(!qs.has(q.q), 'no repeated question: ' + q.q); qs.add(q.q);
    assert.equal(new Set(q.choices).size, q.choices.length, q.q);
  }
  for (const t of ['cat', 'dog', 'rescue']) assert.ok(Q.filter(q => q.topic === t).length >= 10, t);});


test('Virtual Foster Pet: a keychain device with an icon menu and Select, OK and Back buttons', () => {
  const page = fs.readFileSync(path.join(ROOT, 'foster.html'), 'utf8');
  const js = fs.readFileSync(path.join(ROOT, 'shared', 'vpet.js'), 'utf8');
  assert.match(page, /class="vp-nub"/, 'a molded keychain loop');
  assert.doesNotMatch(page, /vp-ring|vp-chain/, 'no metal ring');
  assert.doesNotMatch(page, /0 0\/13px 13px/, 'no dotted texture');
  assert.match(page, /data:image\/svg\+xml/, 'a see-through shell with the circuit board inside');
  assert.match(page, /\.vp-device\.solid\{/, 'a solid shell too');
  assert.match(page, /#7438d6/, '90s purple');
  assert.match(js, /fn: 'shell'/, 'Settings switches the shell');
  assert.match(page, /role="toolbar" aria-label="Pet menu"/);
  for (const id of ['vp-ka', 'vp-kb', 'vp-kc']) assert.match(page, new RegExp('id="' + id + '" aria-label="'), id + ' has a name');
  assert.doesNotMatch(page, /id="vp-acts"|id="vp-games"|id="vp-screen"/, 'the old button rows are gone');
  // eight menu icons, each a real button, arrow keys move between them
  const menus = [...js.matchAll(/\{ id: '([a-z]+)', icon: '[a-z-]+', label: '[^']+', needs:/g)].map(m => m[1]);
  assert.deepEqual(menus, ['food', 'play', 'learn', 'clean', 'sleep', 'vet', 'status', 'more']);
  assert.match(js, /ArrowRight/); assert.match(js, /Escape/);
  assert.match(js, /needed now/, 'needs are spoken, not only shown');
  // every game is on a menu
  for (const g of ['facts', 'fetch', 'toys', 'tricks', 'groom', 'puzzle', 'agility']) assert.match(js, new RegExp(g + ': \\(\\) =>'), g);
  for (const g of ['fetch', 'toys', 'tricks', 'groom', 'puzzle', 'agility']) assert.match(js, new RegExp("game: '" + g + "'"), g + ' is in a menu');
});

test('Virtual Foster Pet: grooming, puzzle feeder and agility for dogs and cats', () => {
  const dog = { name: 'Rex', species: 'dog' }, cat = { name: 'Mo', species: 'cat' };
  for (const p of [dog, cat]) {
    const tools = VP.groomTools(p).map(t => t.id);
    const spots = VP.groomRound(p, () => 0.3);
    assert.equal(spots.length, 5);
    assert.ok(spots.some(s => s.zone === 'Mouth' && s.need === 'teeth'));
    for (const s of spots) assert.ok(tools.includes(VP.GROOM_NEEDS[s.need].tool), p.species + ' has the tool for ' + s.need);
    const course = VP.agilityCourse(p, 6, Math.random);
    assert.equal(course.length, 6);
    for (let i = 1; i < course.length; i++) assert.notEqual(course[i].id, course[i - 1].id, 'no obstacle twice in a row');
    for (const o of VP.agilityFor(p)) assert.ok(FA.has(o.icon), o.icon);
    for (const t of VP.groomTools(p)) assert.ok(FA.has(t.icon), t.icon);
  }
  assert.deepEqual(VP.groomStep({ need: 'mud' }, 'soap'), { ok: true, next: 'suds' }, 'mud needs shampoo, then a rinse');
  assert.deepEqual(VP.groomStep({ need: 'suds' }, 'rinse'), { ok: true, next: null });
  assert.equal(VP.groomStep({ need: 'tangle' }, 'tooth').want, 'brush');
  const hid = [0, 15];
  assert.equal(VP.sniff(4, 0, hid), 'found');
  assert.equal(VP.sniff(4, 1, hid), 'hot');
  assert.equal(VP.sniff(4, 5, hid), 'warm');
  assert.equal(VP.sniff(4, 6, hid), 'cold');
  const cells = VP.feederRound(4, 3);
  assert.equal(new Set(cells).size, 3);
  const st = VP.newState(dog, 0);
  st.m.clean = 10; st.messes = 2; VP.played(st, { game: 'groom', score: 4 });
  assert.ok(st.m.clean > 10); assert.equal(st.messes, 0);
  const f = st.m.food; st.m.food = 20; VP.played(st, { game: 'puzzle', score: 3 }); assert.ok(st.m.food > 20); st.m.food = f;
  const r = st.m.rest; VP.played(st, { game: 'agility', score: 5, rounds: 6 }); assert.ok(st.m.rest < r, 'agility is tiring');
});

test('the quizzes share questions: fostering in Paws & Facts, every quiz topic in Virtual Foster Pet', () => {
  const quiz = fs.readFileSync(path.join(ROOT, 'quiz.html'), 'utf8');
  assert.match(quiz, /\['foster',/);
  assert.doesNotMatch(quiz, /school\.html/, 'no link to the old Foster School');
  const foster = FACTS.QUESTIONS.filter(q => q.topic === 'foster');
  assert.ok(foster.length >= 10);
  const dogPool = VP.factPool(FACTS.QUESTIONS, { species: 'dog' }, null), all = dogPool.first.concat(dogPool.rest);
  for (const t of ['rescue', 'foster', 'pets', 'dog']) assert.ok(all.some(q => q.topic === t), 'dogs get ' + t + ' facts');
  assert.ok(!all.some(q => q.topic === 'cat'), 'but not cat facts');
});

test('Virtual Foster Pet: a Home Screen app with its own icon, saved to the arcade account', () => {
  const page = fs.readFileSync(path.join(ROOT, 'foster.html'), 'utf8');
  const js = fs.readFileSync(path.join(ROOT, 'shared', 'vpet.js'), 'utf8');
  assert.match(page, /<link rel="manifest" href="foster-pet\.webmanifest">/);
  assert.match(page, /<link rel="apple-touch-icon" href="shared\/foster-pet-180\.png">/);
  assert.match(page, /name="apple-mobile-web-app-capable" content="yes"/);
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'foster-pet.webmanifest'), 'utf8'));
  assert.equal(m.display, 'standalone', 'opens full screen');
  assert.equal(m.start_url, undefined, 'opens the page it was added from, so the pet link stays');
  for (const i of m.icons) {
    const png = fs.readFileSync(path.join(ROOT, i.src));
    assert.equal(png.subarray(1, 4).toString(), 'PNG', i.src);
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), i.sizes, i.src + ' is the size it says');
  }
  assert.ok(fs.existsSync(path.join(ROOT, 'shared', 'foster-pet-180.png')));
  assert.match(js, /fn: 'cloud'/, 'Settings shows the arcade account');
  assert.match(js, /fn: 'home'/, 'Settings shows how to add it to the Home Screen');
  assert.match(page, /id="vp-cloud" role="status"/);
  assert.match(js, /'pets\/' \+ RA\.rescueId/, 'pets save to the account');
  assert.match(js, /'pets-book\/' \+ RA\.rescueId/, 'and the Memory Book too');
});

/* ── Paw points ── */
test('paw points are won only where the site has a prize page, and add up on the device', () => {
  const RA = require('../shared/arcade.js');
  const store = {}, was = RA.rescue; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  const el = RA.el; RA.el = (t, a) => ({ t, a });
  try {
    RA.rescue = { links: {} }; assert.equal(RA.earn(20), null); assert.equal(RA.points(), 0);
    RA.rescue = { links: { prizes: '/arcade/#prizes' } };
    assert.ok(RA.earn(20)); assert.ok(RA.earn(4.6)); assert.equal(RA.points(), 25);
    assert.equal(RA.earn(0), null); assert.equal(RA.earn(NaN), null); assert.equal(RA.points(), 25);
    store['ra-points-v1'] = '"oops"'; assert.equal(RA.points(), 0);
  } finally { RA.el = el; RA.rescue = was; delete global.localStorage; }
});
