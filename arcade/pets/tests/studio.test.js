/* Pixel Studio's editor: recoloring, drawing, dressing up and the list of starters. Run: node --test arcade/pets/tests */
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const PX = require('../shared/pixel.js'), Studio = require('../shared/studio.js'), S = require('../shared/starters.js'), M = Studio.model;

/* 4 × 4: a red block of fur (dark, plain, light) in the middle, clear around it */
function doc() {
  const base = PX.make(4, 4), parts = new Uint8Array(16);
  [[1, 1, 100], [2, 1, 200], [1, 2, 200], [2, 2, 240]].forEach(([x, y, v]) => { base.data.set([v, 0, 0, 255], (y * 4 + x) * 4); parts[y * 4 + x] = 1; });
  return M.make({ base, parts, names: ['Fur'], from: [[200, 0, 0]], species: 'dog', label: 'Bulldog', starter: 'dog-bulldog' });
}
const at = (img, x, y) => [...img.data.slice((y * 4 + x) * 4, (y * 4 + x) * 4 + 4)];

test('every starter and every thing to wear has its two pictures, and safe ids', () => {
  assert.ok(S.looks.length >= 20); assert.strictEqual(new Set(S.looks.map(l => l.id)).size, S.looks.length);
  S.looks.forEach(l => { assert.match(l.id, /^(cat|dog)-[a-z0-9-]+$/); assert.ok(l.parts.length && l.parts.length <= 10); });
  S.looks.map(l => l.id).concat(S.extras.map(e => 'x-' + e.id)).forEach(id => [64, 128].forEach(n => assert.ok(fs.existsSync(path.join(__dirname, '..', S.url(id, n))), id + ' ' + n)));
});
test('a new color keeps the shading', () => {
  const d = doc(); d.to[1] = [0, 0, 200]; const o = M.flatten(d);
  assert.deepStrictEqual(at(o, 2, 1), [0, 0, 200, 255]); assert.ok(at(o, 1, 1)[2] < 110); assert.ok(at(o, 2, 2)[0] > 0);
  assert.strictEqual(at(o, 0, 0)[3], 0); assert.deepStrictEqual(at(d.base, 2, 1), [200, 0, 0, 255], 'the original stays');
});
test('pencil, mirror and eraser', () => {
  const d = doc(); M.dab(d, 0, 0, 1, [0, 255, 0], true); M.dab(d, 1, 1, 1, null); const o = M.flatten(d);
  assert.deepStrictEqual(at(o, 0, 0), [0, 255, 0, 255]); assert.deepStrictEqual(at(o, 3, 0), [0, 255, 0, 255]); assert.strictEqual(at(o, 1, 1)[3], 0);
  M.dab(d, 3, 3, 9, [1, 2, 3]); assert.ok(true, 'a brush over the edge is fine');
});
test('fill stays inside one color', () => {
  const d = doc(); M.fill(d, M.flatten(d), 0, 0, [9, 9, 9]); const o = M.flatten(d);
  assert.deepStrictEqual(at(o, 3, 3), [9, 9, 9, 255]); assert.deepStrictEqual(at(o, 2, 1), [200, 0, 0, 255]);
});
test('undo, and changing size, keep the changes', () => {
  const d = doc(), was = M.snap(d); M.dab(d, 0, 0, 1, [7, 7, 7]); d.to[1] = [1, 1, 1]; d.extras.hat = { dx: 0, dy: 0 };
  const big = M.make({ base: PX.make(8, 8), parts: new Uint8Array(64), names: ['Fur'], from: [[200, 0, 0]] }); M.carry(d, big);
  assert.ok(big.paint[9]); assert.ok(!big.paint[2]); assert.deepStrictEqual(big.to[1], [1, 1, 1]);
  M.restore(d, was); assert.ok(!d.paint[0] && !d.to[1] && !d.extras.hat);
});
test('things to wear sit where the head is, and take a new color', () => {
  const d = doc(), hat = PX.make(4, 4); hat.data.set([0, 200, 0, 255], 0); d.spots.top = 0.53; d.extras.hat = { dx: 0.25, dy: 0, color: [0, 0, 200] };
  const o = M.flatten(d, { hat: { img: hat, at: 'top', color: [0, 200, 0] } }); assert.strictEqual(at(o, 1, 1)[1], 0); assert.ok(at(o, 1, 1)[2] > 60);
});
test('a photo gets color groups', () => { const g = M.grouped(doc().base); assert.ok(g.names.length > 1); assert.strictEqual(g.parts[0], 0); assert.ok(g.parts[5]); });
test('the description says what changed', () => {
  const d = doc(); assert.strictEqual(M.describe(d, S.extras, 'Rex'), 'Pixel portrait of Rex: a bulldog.');
  d.to[1] = [40, 80, 230]; d.extras.hat = { dx: 0, dy: 0 }; M.dab(d, 0, 0, 1, [0, 0, 0]);
  assert.strictEqual(M.describe(d, S.extras, ''), 'Pixel portrait of a dog with blue fur, wearing a party hat, with hand-drawn touches.');
});
test('a visitor’s own pet stays apart from the rescue’s pets', () => {
  const RA = require('../shared/arcade.js'); RA.rescueId = 'r1'; RA.pets = [{ id: 'mochi', name: 'Mochi', status: 'adoptable' }];
  const store = {}; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  assert.strictEqual(RA.saveMyPet({ name: '   ' }), null);
  const p = RA.saveMyPet({ name: '  Sir   Fluff ', species: 'cat' });
  assert.strictEqual(p.name, 'Sir Fluff'); assert.ok(RA.isMine(p.id)); assert.ok(p.mine);
  assert.ok(!/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(p.id), 'not an id the arcade account takes');
  assert.ok(!RA.pets.some(x => x.mine), 'never among the rescue’s pets');
  RA.savePortrait(p.id, { png: 'data:image/png;base64,AA', starter: 'cat-grey', alt: 'Sir Fluff' });
  assert.deepStrictEqual(RA.sharePayload(RA.getPortrait(p.id)), { png: 'data:image/png;base64,AA', starter: 'cat-grey' }, 'sharing sends no name');
  RA.rescueId = 'r2'; assert.ok(RA.getPortrait(p.id), 'the same pet at every rescue');
  assert.strictEqual(RA.saveMyPet({ id: p.id, name: 'Fluff', species: 'cat' }).id, p.id); assert.strictEqual(RA.myPets().length, 1);
  RA.removeMyPet(p.id); assert.ok(!RA.myPets().length && !RA.getPortrait(p.id)); delete global.localStorage;
});
