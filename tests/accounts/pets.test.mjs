// Virtual Foster Pets saved to arcade accounts (wp/mu-plugins/arcade-accounts/pets.php), and the foster
// page (arcade/pets/foster.html) keeping the same pet on two devices through the account.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { SITE, browser } from './lib.mjs';

const R = 'sandy-and-the-crew';
const pat = browser(), out = browser();
let nonce = '';
const state = (id, started, extra) => Object.assign({ v: 'test', petId: id, name: 'Testy', m: {}, clock: 0, vet: {}, played: {}, started }, extra || {});

// The site's own administrator plays here: arcade sign-ups are limited per address, and the other test files use them up.
test('a player logs in for the foster pet tests', async () => {
  const form = o => new URLSearchParams(o).toString();
  const login = await pat.go('/wp-login.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: 'wordpress_test_cookie=WP%20Cookie%20check' },
    body: form({ log: 'volta', pwd: 'volta-pass-1', testcookie: '1', redirect_to: SITE + '/wp-admin/' }) });
  assert.equal(login.status, 302);
  const s = await pat.session();
  assert.ok(s.in); nonce = s.nonce;
  assert.ok(nonce);
});

test('foster pets need an arcade login', async () => {
  assert.equal((await out.json('GET', 'pets&rescue=' + R)).status, 401);
  assert.equal((await out.json('PUT', 'pets/' + R + '/pip', { state: state('pip', 1), saved: 5, base: 0 })).status, 401);
});

test('a pet saves, and an older device gets the newer copy back instead of overwriting it', async () => {
  let r = await pat.json('PUT', 'pets/' + R + '/pip', { state: state('pip', 1000, { clock: 1 }), saved: 2000, base: 0 }, nonce);
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.saved, 2000);
  r = await pat.json('PUT', 'pets/' + R + '/pip', { state: state('pip', 1000, { clock: 2 }), saved: 3000, base: 2000 }, nonce);
  assert.equal(r.status, 200);
  // a tab that last heard 2000 tries to save: it gets the 3000 copy
  r = await pat.json('PUT', 'pets/' + R + '/pip', { state: state('pip', 1000, { clock: 9 }), saved: 9000, base: 2000 }, nonce);
  assert.equal(r.status, 409); assert.equal(r.body.code, 'arc_newer'); assert.equal(r.body.newer.saved, 3000); assert.equal(r.body.newer.state.clock, 2);
  // the same save twice is fine
  assert.equal((await pat.json('PUT', 'pets/' + R + '/pip', { state: state('pip', 1000, { clock: 2 }), saved: 3000, base: 0 }, nonce)).status, 200);
  r = await pat.json('GET', 'pets&rescue=' + R, null, nonce);
  assert.equal(r.status, 200); assert.equal(r.body.pets.pip.saved, 3000); assert.equal(r.body.pets.pip.state.clock, 2);
});

test('bad saves are refused', async () => {
  const put = (path, body) => pat.json('PUT', path, body, nonce);
  assert.equal((await put('pets/' + R + '/pip', { state: state('other', 1), saved: 5 })).status, 400);       // not this pet
  assert.equal((await put('pets/' + R + '/pip', { state: 'x', saved: 5 })).status, 400);
  assert.equal((await put('pets/' + R + '/pip', { state: state('pip', 1, { big: 'x'.repeat(100 * 1024) }), saved: 5 })).status, 400);
  assert.equal((await pat.json('GET', 'pets&rescue=NOT%20OK', null, nonce)).status, 400);
});

test('an adopted pet stays gone, but the same pet can be fostered again later', async () => {
  assert.equal((await pat.json('DELETE', 'pets/' + R + '/pip', null, nonce)).status, 200);
  let r = await pat.json('GET', 'pets&rescue=' + R, null, nonce);
  assert.equal(r.body.pets.pip, undefined); assert.ok(r.body.gone.pip > 0);
  // the other device's old copy can't bring it back
  r = await pat.json('PUT', 'pets/' + R + '/pip', { state: state('pip', 1000), saved: 9000, base: 3000 }, nonce);
  assert.equal(r.status, 410); assert.equal(r.body.code, 'arc_gone');
  r = await pat.json('PUT', 'pets/' + R + '/pip', { state: state('pip', 1000), saved: 9000, base: 0 }, nonce);
  assert.equal(r.status, 410);
  // a new fostering, started after the adoption
  const now = Date.now() + 1000;
  r = await pat.json('PUT', 'pets/' + R + '/pip', { state: state('pip', now), saved: now, base: 0 }, nonce);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  r = await pat.json('GET', 'pets&rescue=' + R, null, nonce);
  assert.ok(r.body.pets.pip); assert.equal(r.body.gone.pip, undefined);
});

test('the Memory Book merges pages from every device and remembers removed pages', async () => {
  const page = (id, started, adopted) => ({ petId: id, name: id, started, adopted, months: 2 });
  let r = await pat.json('PUT', 'pets-book/' + R, { add: [page('a', 10, 100), page('b', 20, 200)], remove: [] }, nonce);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.book.map(p => p.petId), ['b', 'a']);
  r = await pat.json('PUT', 'pets-book/' + R, { add: [page('c', 30, 300)], remove: ['a|10'] }, nonce);
  assert.deepEqual(r.body.book.map(p => p.petId), ['c', 'b']);
  // another device still has page a: sending it again doesn't bring it back
  r = await pat.json('PUT', 'pets-book/' + R, { add: [page('a', 10, 100)], remove: [] }, nonce);
  assert.deepEqual(r.body.book.map(p => p.petId), ['c', 'b']);
  r = await pat.json('GET', 'pets&rescue=' + R, null, nonce);
  assert.deepEqual(r.body.book.map(p => p.petId), ['c', 'b']); assert.deepEqual(r.body.bookGone, ['a|10']);
  assert.equal((await pat.json('PUT', 'pets-book/' + R, { add: [{ petId: 'x' }], remove: [] }, nonce)).status, 400);   // no start day
  assert.equal((await pat.json('PUT', 'pets-book/' + R, { add: [], remove: ['nope'] }, nonce)).status, 400);
});

test('"Download my data" includes foster pets', async () => {
  const r = await pat.json('GET', 'me/export', null, nonce);
  assert.equal(r.status, 200);
  assert.ok(r.body.fosterPets && r.body.fosterPets[R] && r.body.fosterPets[R].pets.pip);
});

/* ── the foster page on two devices ── */
function device(who, query) {
  const errors = [], mem = {};
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  return new Promise(resolve => {
    fetch(SITE + '/pets/foster.html').then(r => r.text()).then(html => {
      const d = new JSDOM(html, {
        url: SITE + '/pets/foster.html' + query, runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
        beforeParse(w) {
          w.fetch = (u, o = {}) => { const s = String(u); return s.startsWith(SITE) || s.startsWith('/') ? who.go(s, { method: o.method, headers: o.headers, body: o.body }) : Promise.reject(new Error('offline in tests')); };
          w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: (t, k) => k === 'canvas' ? {} : k === 'measureText' ? () => ({ width: 10 }) : () => ({ data: [] }) });
          w.HTMLCanvasElement.prototype.toDataURL = () => 'data:,';
          w.HTMLElement.prototype.scrollIntoView = function () {};
          w.scrollTo = () => {};
          w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {} });
          w.requestAnimationFrame = f => w.setTimeout(() => f(Date.now()), 50);
          w.cancelAnimationFrame = t => w.clearTimeout(t);
          Object.defineProperty(w, 'localStorage', { value: { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } } });
        }
      });
      d.window.addEventListener('load', () => resolve({ w: d.window, errors, mem }));
    });
  });
}
async function until(fn, what, n = 200) {
  for (let i = 0; i < n; i++) { const v = await fn(); if (v) return v; await new Promise(r => setTimeout(r, 50)); }
  throw new Error('Timed out waiting for ' + what);
}

test('a pet fostered on one device opens on another device logged in to the same account', async () => {
  const a = await device(pat, '?rescue=' + R);
  const $a = id => a.w.document.getElementById(id);
  await until(() => !$a('vp-start').hidden && /Foster/.test($a('vp-go').textContent), 'the start screen', 300);
  $a('vp-go').click();
  await until(() => !$a('vp-play').hidden, 'the pet');
  const id = new URL(a.w.location.href).searchParams.get('pet');
  assert.ok(id, 'the pet has its own link');
  await until(() => /Saved to your arcade account/.test($a('vp-cloud').textContent), 'the account note');
  assert.equal($a('vp-cloud').hidden, false);
  const kept = await until(async () => (await pat.json('GET', 'pets&rescue=' + R, null, nonce)).body.pets[id], 'the pet in the account');
  assert.equal(kept.state.petId, id);
  // the Home Screen bits: manifest, icon and the how-to panel
  assert.ok(a.w.document.querySelector('link[rel="manifest"][href="foster-pet.webmanifest"]'));
  assert.match($a('vp-home-h').textContent, /Home Screen/);

  // the phone: nothing saved there yet, same account
  const b = await device(pat, '?rescue=' + R);
  const $b = id2 => b.w.document.getElementById(id2);
  await until(() => !$b('vp-start').hidden && $b('vp-mine').textContent.length, 'the pet on the start screen of the other device', 300);
  assert.ok(Array.from($b('vp-mine').querySelectorAll('button')).length >= 1);
  $b('vp-mine').querySelector('button').click();
  await until(() => !$b('vp-play').hidden, 'the pet on the other device');
  assert.equal(JSON.parse(b.mem['ra-vpet-v1'])[R].pets[id].started, JSON.parse(a.mem['ra-vpet-v1'])[R].pets[id].started);
  assert.deepEqual(a.errors.concat(b.errors), []);
  a.w.close(); b.w.close();
});

test('logged out, the foster page offers a log-in and keeps the pet on the device', async () => {
  const c = await device(out, '?rescue=' + R);
  const $c = id => c.w.document.getElementById(id);
  await until(() => !$c('vp-start').hidden && /Foster/.test($c('vp-go').textContent), 'the start screen', 300);
  $c('vp-go').click();
  await until(() => !$c('vp-play').hidden, 'the pet');
  await until(() => /Log in/.test($c('vp-cloud').textContent), 'the log-in note');
  assert.ok($c('vp-cloud').querySelector('a[href]'));
  assert.deepEqual(c.errors, []);
  c.w.close();
});
