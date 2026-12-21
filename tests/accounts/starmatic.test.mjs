// Raeomatic on the arcade, end to end on the throwaway WordPress (run.sh): the game's page at /starmatic/,
// connecting it to an arcade account, saving and opening skies with the device pass, the account page's
// Raeomatic part, and skies leaving with the account.
// The game's page is copied from voltarae/starmatic by tools/build_starmatic.py (the workflow runs it first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';

import { SITE, MAIL, browser, agePass } from './lib.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const GAME = ROOT + 'arcade/starmatic/index.html';
const STM = SITE + '/index.php?rest_route=/starmatic/v1/';
const GAME_URL = SITE + '/starmatic/';
const decode = s => s.replace(/&amp;/g, '&').replace(/&#038;/g, '&');

async function join(b, name, email, pass) {
  let r = await b.json('POST', 'join/start', { agePass: await agePass(b), name, email, took: 4000, captcha: 'person' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const code = /\b(\d{6})\b/.exec(readFileSync(MAIL + email + '.txt', 'utf8'))[1];
  r = await b.json('POST', 'join/finish', { pending: r.body.pending, code, password: pass });
  assert.equal(r.status, 200, JSON.stringify(r.body));
}
/** The game's own call: the pass in X-Starmatic-Token, no cookies. */
async function game(token, method, path, body) {
  const r = await fetch(STM + path, { method, headers: { 'X-Starmatic-Token': token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
}
/** Run a line of PHP inside the test WordPress (as an admin would in the dashboard). */
function wpRun(code) {
  const site = new URL(SITE);
  return execFileSync('php', ['-r', `$_SERVER['HTTP_HOST']='${site.host}'; require getenv('WP_ROOT').'/wp-load.php'; ${code}`], { env: process.env, encoding: 'utf8' });
}
const sky = (title, n = 1) => ({ goalGalaxy: 1, goal: { title, why: '' }, galaxies: Array.from({ length: n }, (_, i) => ({ id: 'g' + i, name: 'Galaxy ' + i, stars: [] })), courses: [], study: [], snacks: [], orbit: { name: 'Starla', xp: 5 } });

const stella = browser(), rook = browser();
let token = '', skyId = 0;

test('the arcade plays Raeomatic at /starmatic/, saving to arcade accounts', { skip: !existsSync(GAME) && 'run tools/build_starmatic.py first' }, async () => {
  const r = await fetch(GAME_URL);
  assert.equal(r.status, 200);
  const page = await r.text();
  assert.match(page, /window\.STARMATIC_SERVER = \{/);
  assert.match(page, /window\.STARMATIC_ACCOUNT = location\.origin \+ "\/starmatic-link"/, 'older copies of the game still find the arcade');
  assert.ok(page.indexOf('window.STARMATIC_SERVER') < page.indexOf('"use strict"'), 'the arcade lines come before the game');
  assert.match(page, /your Volta(’|\\u2019)s Arcade account/);
  assert.doesNotMatch(page, /Keep your skies in a free (Starmatic|Raeomatic) account on voltarae\.com/, "players aren't sent to voltarae.com accounts");
  assert.match(page, /href="https:\/\/voltarae\.com\/starmatic\/support\/">Support Raeomatic/);
  assert.match(page, /Hire Volta/);
  assert.match(page, /href="https:\/\/github\.com\/voltarae\/(raeomatic|starmatic)">open source \(AGPL\)/, 'the game keeps its own link to its code (voltarae/raeomatic since the rename)');
  assert.match(page, /github\.com\/voltarae\/volta-arcade">this copy&rsquo;s code/);
  for (const f of ['sw.js', 'manifest.webmanifest', 'icons/icon-192.png']) assert.equal((await fetch(GAME_URL + f)).status, 200, f);
});

test('the game\'s account calls go to this site\'s API, whatever the permalink setting', { skip: !existsSync(GAME) && 'run tools/build_starmatic.py first' }, async () => {
  const shim = /<script>\n\/\* Volta's Arcade[\s\S]*?<\/script>/.exec(readFileSync(GAME, 'utf8'))[0];
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://arcade.example/starmatic/', runScripts: 'outside-only' });
  const asked = [];
  dom.window.fetch = (u) => { asked.push(u); return Promise.resolve({}); };
  dom.window.eval(shim.replace(/^<script>|<\/script>$/g, ''));
  assert.deepEqual({ ...dom.window.STARMATIC_SERVER }, {
    kind: 'account', name: 'your Volta’s Arcade account',
    api: 'https://arcade.example/index.php?rest_route=/starmatic/v1/',
    connect: 'https://arcade.example/index.php?arcade=skylink',
    page: 'https://arcade.example/index.php?arcade=account#starmatic',
  });
  const ACCT = dom.window.STARMATIC_ACCOUNT;
  assert.equal(ACCT, 'https://arcade.example/starmatic-link');
  dom.window.fetch(`${ACCT}/wp-json/starmatic/v1/me`);
  dom.window.fetch(`${ACCT}/wp-json/starmatic/v1/skies/7?meta=1`);
  dom.window.fetch('https://arcade.example/index.php?rest_route=/arcade/v1/scores');
  assert.deepEqual(asked, [
    'https://arcade.example/index.php?rest_route=/starmatic/v1/me',
    'https://arcade.example/index.php?rest_route=/starmatic/v1/skies/7&meta=1',
    'https://arcade.example/index.php?rest_route=/arcade/v1/scores',
  ]);
});

test('connecting hands the game a device pass only after the arcade player logs in and says yes', async () => {
  await join(stella, 'Stella', 'stella@example.com', 'stella-pass-1');
  // the page the game opens forwards to WordPress with the game's details
  const fwd = await (await fetch(SITE + '/starmatic-link/starmatic/connect/')).text();
  assert.match(fwd, /location\.replace\("\/index\.php\?arcade=skylink"/);
  const q = new URLSearchParams({ return: GAME_URL, state: 'abc123', device: 'iPad (Safari)' });
  // a return address that isn't the arcade's Raeomatic gets nothing
  let r = await stella.go('/index.php?arcade=skylink&' + new URLSearchParams({ return: 'https://evil.example/starmatic/', state: 'abc123' }));
  assert.match(await r.text(), /That link doesn't work/);
  r = await stella.go('/index.php?arcade=skylink&' + new URLSearchParams({ return: 'https://voltarae.github.io/starmaticx/', state: 'abc123' }));
  assert.match(await r.text(), /That link doesn't work/, 'only the game\'s own folder, not a look-alike');
  // the stand-alone game on GitHub Pages can connect too
  r = await stella.go('/index.php?arcade=skylink&' + new URLSearchParams({ return: 'https://voltarae.github.io/starmatic/', state: 'abc123', device: 'Laptop' }));
  assert.match(await r.text(), /Connect Raeomatic\?/);
  // and at its new address, once the repo is called raeomatic
  r = await stella.go('/index.php?arcade=skylink&' + new URLSearchParams({ return: 'https://voltarae.github.io/raeomatic/', state: 'abc123', device: 'Laptop' }));
  assert.match(await r.text(), /Connect Raeomatic\?/);
  // and at its own home, raeomatic.com
  r = await stella.go('/index.php?arcade=skylink&' + new URLSearchParams({ return: 'https://raeomatic.com/', state: 'abc123', device: 'Laptop' }));
  assert.match(await r.text(), /Connect Raeomatic\?/);
  // logged out: off to the arcade's log-in page, which comes back here
  r = await browser().go('/index.php?arcade=skylink&' + q);
  assert.equal(r.status, 302);
  assert.match(decodeURIComponent(r.headers.get('location')), /\/login\/\?next=.*arcade=skylink/);
  // logged in: asked first
  r = await stella.go('/index.php?arcade=skylink&' + q);
  const page = await r.text();
  assert.match(page, /Connect Raeomatic\?/);
  assert.match(page, /logged in to Volta's Arcade as <b>Stella<\/b>/);
  const n = /name="n" value="([^"]+)"/.exec(page)[1];
  // a yes without the page's own nonce does nothing
  r = await stella.go('/index.php?arcade=skylink', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ n: 'nope', return: GAME_URL, state: 'abc123', device: 'iPad' }).toString() });
  assert.equal(r.status, 200);
  r = await stella.go('/index.php?arcade=skylink', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ n, return: GAME_URL, state: 'abc123', device: 'iPad (Safari)' }).toString() });
  assert.equal(r.status, 303);
  const to = r.headers.get('location');
  assert.ok(to.startsWith(GAME_URL + '#'), to);
  const h = new URLSearchParams(to.split('#')[1]);
  assert.equal(h.get('stm_state'), 'abc123');
  assert.equal(h.get('stm_name'), 'Stella');
  token = h.get('stm_token');
  assert.match(token, /^\d+\.[0-9a-f]{8}\.[0-9a-f]{48}$/);
});

test('a copy of the game on another site can send the pass (the browser asks first)', async () => {
  const r = await fetch(STM + 'me', { method: 'OPTIONS', headers: { Origin: 'https://voltarae.github.io', 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'x-starmatic-token' } });
  assert.ok(r.status < 300, String(r.status));
  assert.match(r.headers.get('access-control-allow-headers') || '', /X-Starmatic-Token/i);
});

test('with the pass the game saves, opens and checks skies; a stale save gets the newer copy', async () => {
  let r = await game(token, 'GET', 'me');
  assert.equal(r.status, 200);
  assert.equal(r.body.name, 'Stella');
  assert.deepEqual(r.body.skies, []);
  assert.equal(r.body.game, GAME_URL);
  assert.equal(r.body.maxSkies, 12);
  assert.equal(r.body.plan.id, 'free');
  r = await game(token, 'POST', 'skies', { title: 'Cinematographer', data: sky('Cinematographer', 2) });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  skyId = r.body.id;
  assert.equal(r.body.rev, 1);
  assert.equal(r.body.galaxies, 2);
  assert.equal(r.body.device, 'iPad (Safari)');
  r = await game(token, 'PUT', 'skies/' + skyId, { data: sky('Cinematographer', 3), base: 1 });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.rev, 2);
  // another device still at version 1
  r = await game(token, 'PUT', 'skies/' + skyId, { data: sky('Cinematographer', 1), base: 1 });
  assert.equal(r.status, 409);
  assert.equal(r.body.sky.rev, 2);
  assert.equal(r.body.sky.data.galaxies.length, 3);
  r = await game(token, 'GET', 'skies/' + skyId + '&meta=1');
  assert.equal(r.body.rev, 2);
  assert.equal(r.body.data, undefined);
  r = await game(token, 'GET', 'skies/' + skyId);
  assert.equal(r.body.data.galaxies.length, 3);
  // not a sky
  r = await game(token, 'POST', 'skies', { title: 'x', data: { hello: 1 } });
  assert.equal(r.status, 400);
});

test('each account is on a plan: Free for now, and a later plan changes the limits', async () => {
  const { nonce } = await stella.session();
  let r = await stella.json('GET', 'me', null, nonce);
  assert.deepEqual(r.body.plan, { id: 'free', name: 'Free', until: 0, paid: false });
  const page = await (await stella.go('/account/')).text();
  assert.match(page, /Your plan: <b>Free<\/b>/);
  assert.doesNotMatch(page, /Plus/, 'no paid plan is offered yet');
  const uid = Number(token.split('.')[0]);
  assert.match(wpRun(`echo get_user_meta(${uid}, 'arc_plan_how', true);`), /^sign-up$/);
  // what a payment would do later: Plus for a month gives more skies
  wpRun(`arc_set_plan(${uid}, 'plus', time() + 30 * DAY_IN_SECONDS, 'test');`);
  r = await game(token, 'GET', 'me');
  assert.equal(r.body.maxSkies, 50);
  assert.equal(r.body.plan.name, 'Plus');
  // ended: back to Free and its limit
  wpRun(`update_user_meta(${uid}, 'arc_plan_until', time() - 60);`);
  r = await game(token, 'GET', 'me');
  assert.equal(r.body.plan.id, 'free');
  assert.equal(r.body.maxSkies, 12);
  assert.equal(wpRun(`echo arc_set_plan(${uid}, 'gold') ? 'yes' : 'no';`), 'no', 'no made-up plans');
  r = await stella.json('GET', 'me/export', null, nonce);
  assert.equal(r.body.plan.id, 'free');
});

test('a wrong pass, or another player, gets nothing', async () => {
  let r = await game(token.replace(/.$/, c => (c === '0' ? '1' : '0')), 'GET', 'me');
  assert.equal(r.status, 401);
  r = await game('', 'GET', 'me');
  assert.equal(r.status, 401);
  await join(rook, 'Rook', 'rook@example.com', 'rook-pass-1');
  const { nonce } = await rook.session();
  const other = await rook.go(STM + 'skies/' + skyId, { headers: { 'X-WP-Nonce': nonce } });
  assert.equal(other.status, 404);
  const mine = await (await rook.go(STM + 'skies', { headers: { 'X-WP-Nonce': nonce } })).json();
  assert.deepEqual(mine, []);
});

test('the account page shows the skies and devices, and signs a device out', async () => {
  // the game's "Manage my account" link
  const fwd = await (await fetch(SITE + '/starmatic-link/starmatic/account/')).text();
  assert.match(fwd, /url=\/index\.php\?arcade=account#starmatic/);
  let page = await (await stella.go('/account/')).text();
  assert.match(page, /<h2 id="starmatic">Raeomatic skies<\/h2>/);
  assert.match(page, /<b>Cinematographer<\/b>/);
  assert.match(page, /3 galaxies/);
  assert.match(decode(page), new RegExp('href="' + GAME_URL.replace(/[/.?]/g, '\\$&') + '\\?stm_sky=' + skyId + '"'));
  assert.match(page, /iPad \(Safari\)/);
  assert.match(page, /your Raeomatic skies for good/);
  const devId = /data-stm-out="([0-9a-f]{8})"/.exec(page)[1];
  const { nonce } = await stella.session();
  const r = await stella.go(STM + 'devices/' + devId, { method: 'DELETE', headers: { 'X-WP-Nonce': nonce } });
  assert.equal(r.status, 200);
  assert.equal((await game(token, 'GET', 'me')).status, 401, 'the signed-out device can\'t save any more');
  page = await (await stella.go('/account/')).text();
  assert.doesNotMatch(page, /data-stm-out=/);
});

test('"Download my data" has the skies, and deleting the account deletes them', async () => {
  const { nonce } = await stella.session();
  let r = await stella.json('GET', 'me/export', null, nonce);
  assert.equal(r.body.starmaticSkies.length, 1);
  assert.equal(r.body.starmaticSkies[0].title, 'Cinematographer');
  assert.equal(r.body.starmaticSkies[0].sky.galaxies.length, 3);
  const dir = process.env.WP_ROOT + '/../arcade-starmatic-saves';
  assert.ok(existsSync(dir), 'skies are kept beside the web folder, not in it');
  assert.ok(!existsSync(process.env.WP_ROOT + '/arcade-starmatic-saves'));
  r = await stella.json('DELETE', 'me', { current: 'stella-pass-1' }, nonce);
  assert.deepEqual(r.body, { deleted: 'account' });
  const files = readdirSync(dir, { recursive: true }).filter(f => /sky-\d+.*\.json$/.test(String(f)));
  assert.deepEqual(files, []);
});
