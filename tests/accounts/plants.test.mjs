// The plant games (arcade/plants/) run in a pretend browser (jsdom) against the test WordPress: their own
// end screens still work, and each one also saves to the player's arcade account and shows the arcade board.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import { SITE, MAIL, browser, agePass } from './lib.mjs';

const file = p => readFileSync(fileURLToPath(new URL('../../arcade/' + p, import.meta.url)), 'utf8');
const PLAYER = file('shared/player.js');

/** A plant game page from arcade/plants/, talking to the test site as `who`. */
function page(who, path) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  const dom = new JSDOM(file(path), {
    url: SITE + '/' + path, runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.fetch = (u, o = {}) => String(u).startsWith(SITE) || String(u).startsWith('/')
        ? who.go(String(u), { method: o.method, headers: o.headers, body: o.body })
        : Promise.reject(new Error('offline in tests'));
      w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: (t, k) => k === 'canvas' ? {} : () => ({ data: [] }) });
      w.HTMLCanvasElement.prototype.toDataURL = () => 'data:,';
      w.scrollTo = () => {};
      w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {} });
    }
  });
  const w = dom.window;
  w.eval(PLAYER);   // the page's <script src> for player.js isn't fetched in jsdom
  return { w, errors };
}
async function until(fn, what) {
  for (let i = 0; i < 100; i++) { const v = fn(); if (v) return v; await new Promise(r => setTimeout(r, 30)); }
  throw new Error('Timed out waiting for ' + what);
}

const lee = browser();

test('the plant pages load player.js and keep no outside tracking', () => {
  for (const p of ['plants/index.html', 'plants/pollinator-maze/index.html']) {
    const h = file(p);
    assert.match(h, /<script src="(\.\.\/)+shared\/player\.js"><\/script>/, p);
    assert.doesNotMatch(h, /googletagmanager|gtag\(/, p);
    assert.doesNotMatch(h, /src="https:\/\/arcade\.flannelbushgardens\.com/, p);
  }
});

test('a plant game\'s end screen saves to the arcade account, with the deck as its board', async () => {
  const r = await lee.json('POST', 'join/start', { agePass: await agePass(lee), name: 'Lee', email: 'lee@example.com', took: 4000, captcha: 'person' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const code = /\b(\d{6})\b/.exec(readFileSync(MAIL + 'lee@example.com.txt', 'utf8'))[1];
  assert.equal((await lee.json('POST', 'join/finish', { pending: r.body.pending, code, password: 'lee-secret-1' })).status, 200);

  const { w, errors } = page(lee, 'plants/index.html');
  assert.equal(typeof w.fbqStartStudy, 'function', errors.join('\n'));
  const playStudyFlip = () => {
    w.fbqStartStudy();
    for (let i = 0; i < 1000 && w.document.getElementById('fbq-results').hidden; i++) { w.fbqFlip(); w.fbqMark(true); }
    assert.equal(w.document.getElementById('fbq-results').hidden, false, 'Study Flip reaches its results');
  };
  playStudyFlip();
  assert.equal(w.document.getElementById('fbq-hiscore').hidden, false);           // the game's own board still shows
  const box = await until(() => w.document.querySelector('#fbq-arcade-board section.ap-box:not([hidden])'), 'the arcade box');
  await until(() => /Saved to your account/.test(box.textContent), 'the saved note');
  const shown = await until(() => /Lee: (\d+ in 1 rd)/.exec(box.textContent), 'the arcade board with the score as the game shows it');
  const b = await lee.json('GET', 'scores&game=plants-study-flip&board=favorite-plants');
  assert.equal(b.body.scores[0].name, 'Lee'); assert.equal(b.body.scores[0].disp, shown[1]);

  playStudyFlip();   // play again: one arcade box, not two
  await until(() => /Your best here is/.test(w.document.getElementById('fbq-arcade-board').textContent), 'the second save');
  assert.equal(w.document.querySelectorAll('#fbq-arcade-board section.ap-box').length, 1);
});

test('Pollinator Maze\'s game-over screen saves to the arcade account', async () => {
  const { w, errors } = page(lee, 'plants/pollinator-maze/index.html');
  assert.equal(typeof w.showResults, 'function', errors.join('\n'));
  w.eval("S.score = 4321; S.level = 3; S.chosenPollinator = { id: 'x', name: 'Mason bee' }; S.collectedSet = new Set(['a', 'b']);");
  try { w.showResults(); } catch (e) { /* drawing the results sprites needs a real canvas */ }
  const box = await until(() => w.document.querySelector('#pm-arcade-board:not([hidden])'), 'the arcade box');
  await until(() => /Lee: 4321 pts, level 3/.test(box.textContent), 'the arcade board');
  assert.ok(box.previousElementSibling && box.previousElementSibling.id === 'pm-hs-list', 'right under the game\'s own board');
});
