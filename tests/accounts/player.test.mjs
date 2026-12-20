// shared/player.js, the part every game loads, run in a pretend browser (jsdom) against the test WordPress:
// the account bar, the end-screen box that saves a score and shows the board, a score saved after logging in,
// and doing nothing at all where there's no WordPress.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { SITE, MAIL, browser, agePass } from './lib.mjs';

const PLAYER = readFileSync(fileURLToPath(new URL('../../arcade/shared/player.js', import.meta.url)), 'utf8');
const PAGE = '<!doctype html><html><head></head><body><a class="skip" href="#game">Skip to the game</a><main id="game"><h1>A game</h1></main></body></html>';

/** A game page at `url` that talks to the site as `who`, with player.js loaded. */
function page(who, { url = SITE + '/pets/quiz.html', before } = {}) {
  const dom = new JSDOM(PAGE, { url, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.fetch = (u, o = {}) => who.go(String(u), { method: o.method, headers: o.headers, body: o.body });
  if (before) before(w);
  w.eval(PLAYER);
  return w;
}
async function until(fn, what) {
  for (let i = 0; i < 100; i++) { const v = fn(); if (v) return v; await new Promise(r => setTimeout(r, 30)); }
  throw new Error('Timed out waiting for ' + what);
}

const kim = browser();
const guest = browser();

test('a visitor sees log-in and sign-up links right after the skip link', async () => {
  const w = page(guest);
  const nav = await until(() => w.document.querySelector('nav.ap-bar'), 'the account bar');
  assert.equal(nav.getAttribute('aria-label'), 'Arcade account');
  assert.equal(w.document.body.firstElementChild.className, 'skip');           // the skip link stays first
  assert.equal(w.document.body.children[1], nav);
  const links = [...nav.querySelectorAll('a')].map(a => a.textContent);
  assert.deepEqual(links, ['Log in', 'Sign up']);
  assert.match(nav.querySelector('a').href, /\/login\/\?next=.*quiz\.html/);
});

test('on the front page a visitor gets two small buttons, and Sign up opens a note on what an account is for', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><a class="skip" href="#games">Skip</a><header><div class="account" data-arcade-player="compact"></div></header><main id="games"></main></body></html>',
    { url: SITE + '/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.fetch = (u, o = {}) => guest.go(String(u), { method: o.method, headers: o.headers, body: o.body });
  w.eval(PLAYER);
  const nav = await until(() => w.document.querySelector('[data-arcade-player] nav.ap-mini'), 'the small account buttons');
  assert.equal(nav.getAttribute('aria-label'), 'Arcade account');
  assert.equal(w.document.querySelector('nav.ap-bar'), null, 'no full-width bar');
  const login = nav.querySelector('a.ap-btn');
  assert.equal(login.textContent, 'Log in');
  const btn = nav.querySelector('button.ap-btn');
  assert.equal(btn.textContent, 'Sign up');
  assert.equal(btn.getAttribute('aria-expanded'), 'false');
  const pop = w.document.getElementById(btn.getAttribute('aria-controls'));
  assert.ok(pop.hidden, 'the note starts closed');
  btn.click();
  assert.equal(btn.getAttribute('aria-expanded'), 'true');
  assert.ok(!pop.hidden);
  assert.match(pop.textContent, /saves your scores/);
  assert.match(pop.querySelector('a').href, /join/);
  pop.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.ok(pop.hidden, 'Escape closes it');
  assert.equal(w.document.activeElement, btn, 'and puts focus back on Sign up');
});

test('a visitor\'s end screen offers to save the score once they log in', async () => {
  const w = page(guest);
  await w.ArcadePlayer.ready;
  const box = w.ArcadePlayer.scoreBox('pets-quiz', 'sandy-and-the-crew:cats', 360, { right: 6 });
  w.document.body.append(box);
  await until(() => !box.hidden && box.querySelector('.ap-status a') && /No arcade scores here yet/.test(box.textContent), 'the box');
  assert.equal(box.getAttribute('aria-labelledby'), box.querySelector('h3').id);
  assert.equal(box.querySelector('.ap-status').getAttribute('role'), 'status');
  assert.match(box.querySelector('.ap-status').textContent, /Log in or make a free account and it saves to your account/);
  assert.deepEqual(JSON.parse(w.sessionStorage.getItem('arcade-pending-score')).score, 360);
});

test('after signing up, the score they just played is saved for them', async () => {
  // make Kim's account
  const r = await kim.json('POST', 'join/start', { agePass: await agePass(kim), name: 'Kim', email: 'kim@example.com', took: 4000, captcha: 'person' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const code = /\b(\d{6})\b/.exec(readFileSync(MAIL + 'kim@example.com.txt', 'utf8'))[1];
  assert.equal((await kim.json('POST', 'join/finish', { pending: r.body.pending, code, password: 'kim-secret-1' })).status, 200);
  // back on the game, with the score waiting from before
  const w = page(kim, { before: w => w.sessionStorage.setItem('arcade-pending-score', JSON.stringify({ game: 'pets-quiz', board: 'sandy-and-the-crew:cats', score: 360, extra: {}, t: Date.now() })) });
  const note = await until(() => w.document.querySelector('nav.ap-bar [role=status]'), 'the saved note');
  assert.equal(note.textContent, 'Saved your score of 360 to your account, a new best!');
  assert.equal(w.sessionStorage.getItem('arcade-pending-score'), null);
  const nav = w.document.querySelector('nav.ap-bar');
  assert.deepEqual([...nav.querySelectorAll('a')].map(a => a.textContent), ['Your account', 'Log out']);
});

test('a logged-in player\'s end screen saves the score and shows the board', async () => {
  const w = page(kim);
  await w.ArcadePlayer.ready;
  const box = w.ArcadePlayer.scoreBox('pets-quiz', 'sandy-and-the-crew:cats', 500);
  w.document.body.append(box);
  await until(() => box.querySelector('ol'), 'the board');
  assert.match(box.querySelector('.ap-status').textContent, /^Saved to your account\. A new personal best! You're number 1 on this board\.$/);
  const top = box.querySelector('ol li');
  assert.equal(top.textContent, 'Kim: 500 (you)');
  assert.equal(top.className, 'ap-me');
  // a lower score keeps the best
  const box2 = w.ArcadePlayer.scoreBox('pets-quiz', 'sandy-and-the-crew:cats', 100);
  w.document.body.append(box2);
  await until(() => box2.querySelector('ol'), 'the second board');
  assert.match(box2.querySelector('.ap-status').textContent, /Your best here is 500\./);
});

test('where there\'s no WordPress (GitHub Pages, a copy on your computer), it does nothing', async () => {
  const nowhere = { go: async () => new Response('<h1>Not found</h1>', { status: 404, headers: { 'Content-Type': 'text/html' } }) };
  const w = page(nowhere);
  assert.equal(await w.ArcadePlayer.ready, null);
  const box = w.ArcadePlayer.scoreBox('pets-quiz', 'x', 10);
  w.document.body.append(box);
  await until(() => !box.isConnected, 'the box to remove itself');
  assert.equal(w.document.querySelector('nav.ap-bar'), null);
  const local = page(guest, { url: 'file:///home/volta/arcade/pets/quiz.html' });
  assert.equal(await local.ArcadePlayer.ready, null);
});
