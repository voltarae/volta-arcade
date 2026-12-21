// Arcade accounts, end to end on a throwaway WordPress (run.sh sets it up): sign up, log in, saved scores,
// the high-score boards, Users → Arcade users, and the front page staying Volta's Arcade.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

import { SITE, MAIL, browser, agePass } from './lib.mjs';

const form = o => new URLSearchParams(o).toString();
const html = r => r.text();
const decode = s => s.replace(/&amp;/g, '&').replace(/&#038;/g, '&');

const sam = browser();
const visitor = browser();
const volta = browser();
const EMAIL = 'sam@example.com', PASS = 'sam-secret-1';

test('the front page is Volta\'s Arcade, with a place for the account bar', async () => {
  const t = await html(await visitor.go('/'));
  assert.match(t, /<title>Volta's Arcade<\/title>/);
  assert.match(t, /data-arcade-player/);
  assert.match(t, /shared\/player\.js/);
});

test('even where the server hands "/" to WordPress, the front page stays the arcade', async () => {
  const r = await visitor.go('/', { headers: { 'X-Test-Index-Php': '1' } });
  assert.equal(r.status, 200);
  assert.match(await html(r), /<title>Volta's Arcade<\/title>/);
});

test('the games and player.js are served as files', async () => {
  assert.equal((await visitor.go('/shared/player.js')).status, 200);
  assert.match(await html(await visitor.go('/pets/')), /\.\.\/shared\/player\.js/);
});

test('a visitor gets a logged-out session with log-in and sign-up links', async () => {
  const s = await visitor.session();
  assert.equal(s.wp, 1); assert.equal(s.in, false); assert.equal(s.nonce, undefined);
  assert.match(s.links.login, /\/login\//); assert.match(s.links.join, /\/join\//);
  assert.match(s.api, /rest_route=\/arcade\/v1\//);
});

test('the account pages open at both kinds of address', async () => {
  for (const p of ['/login/', '/index.php?arcade=login', '/join/', '/privacy/']) {
    const r = await visitor.go(p);
    assert.equal(r.status, 200, p);
    const t = await html(r);
    assert.match(t, /Volta's Arcade/, p);
    assert.equal(r.headers.get('x-frame-options'), 'DENY', p);
  }
  assert.match(await html(await visitor.go('/join/')), /13 and older/);
  const acct = await visitor.go('/account/');
  assert.equal(acct.status, 302);
  assert.match(acct.headers.get('location'), /\/login\/\?next=/);
});

test('sign-up asks the birth month and year first, and gives players under 13 no account', async () => {
  const kid = browser(), y = new Date().getUTCFullYear();
  let r = await kid.json('POST', 'join/age', { month: 1, year: y - 9 });
  assert.equal(r.status, 200); assert.equal(r.body.kid, true); assert.equal(r.body.agePass, undefined);
  r = await kid.json('POST', 'join/age', { month: 13, year: 1990 });
  assert.equal(r.status, 400); assert.equal(r.body.code, 'arc_age');
  r = await kid.json('POST', 'join/start', { name: 'Kid', email: 'kid@example.com', took: 4000, captcha: 'person' });
  assert.equal(r.status, 400); assert.equal(r.body.code, 'arc_age');
  r = await kid.json('POST', 'join/start', { agePass: '123456789.' + 'a'.repeat(32), name: 'Kid', email: 'kid@example.com', took: 4000, captcha: 'person' });
  assert.equal(r.body.code, 'arc_age');
  const html = await (await kid.go('/index.php?arcade=join')).text();
  assert.match(html, /When were you born\?/); assert.match(html, /id="kid"/);
});

test('sign-up turns away robots and a missing person check', async () => {
  let r = await sam.json('POST', 'join/start', { agePass: await agePass(sam), name: 'Sam', email: EMAIL, took: 300, captcha: 'person' });
  assert.equal(r.status, 400); assert.equal(r.body.code, 'arc_bot');
  r = await sam.json('POST', 'join/start', { agePass: await agePass(sam), name: 'Sam', email: EMAIL, took: 4000, website: 'spam.example', captcha: 'person' });
  assert.equal(r.body.code, 'arc_bot');
  r = await sam.json('POST', 'join/start', { agePass: await agePass(sam), name: 'Sam', email: EMAIL, took: 4000, captcha: 'robot' });
  assert.equal(r.status, 400); assert.equal(r.body.code, 'arc_captcha');
  r = await sam.json('POST', 'join/start', { agePass: await agePass(sam), name: '', email: EMAIL, took: 4000, captcha: 'person' });
  assert.equal(r.body.code, 'arc_name');
});

let pending, code;
test('sign-up sends a 6-digit code by email', async () => {
  const r = await sam.json('POST', 'join/start', { agePass: await agePass(sam), name: 'Super Sam!!<b>', email: EMAIL, took: 4000, captcha: 'person' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  pending = r.body.pending;
  const mail = readFileSync(MAIL + EMAIL + '.txt', 'utf8');
  assert.match(mail, /Volta's Arcade code/);
  code = /\b(\d{6})\b/.exec(mail)[1];
});

test('a wrong code or a short password doesn\'t make an account', async () => {
  let r = await sam.json('POST', 'join/finish', { pending, code: code === '000000' ? '111111' : '000000', password: PASS });
  assert.equal(r.status, 400); assert.equal(r.body.code, 'arc_code');
  r = await sam.json('POST', 'join/finish', { pending, code, password: 'short' });
  assert.equal(r.body.code, 'arc_short');
});

test('the right code makes an Arcade Player account and logs them in', async () => {
  const r = await sam.json('POST', 'join/finish', { pending, code, password: PASS, next: SITE + '/pets/maze.html' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.next, SITE + '/pets/maze.html');
  const s = await sam.session();
  assert.equal(s.in, true);
  assert.equal(s.name, 'Super Sam');          // the name is cleaned for the boards
  assert.ok(s.nonce);
  assert.match(s.links.logout, /_wpnonce=/);
  const again = await visitor.json('POST', 'join/start', { agePass: await agePass(visitor), name: 'Other', email: EMAIL, took: 4000, captcha: 'person' });
  assert.equal(again.body.code, 'arc_taken');
});

test('players are kept out of the WordPress dashboard', async () => {
  const r = await sam.go('/wp-admin/');
  assert.equal(r.status, 302);
  assert.match(r.headers.get('location'), /\/account\//);
  assert.match(await html(await sam.go('/account/')), /Hi, Super Sam!/);
});

test('scores save only for a logged-in player, for a known game, within its limits', async () => {
  const { nonce } = await sam.session();
  let r = await visitor.json('POST', 'scores', { game: 'pets-quiz', board: 'sandy-and-the-crew:mixed', score: 300 });
  assert.equal(r.status, 401);
  r = await sam.json('POST', 'scores', { game: 'pets-quiz', board: 'x', score: 300 });   // the log-in cookie alone isn't enough
  assert.equal(r.status, 401);
  r = await sam.json('POST', 'scores', { game: 'not-a-game', board: 'x', score: 300 }, nonce);
  assert.equal(r.body.code, 'arc_game');
  r = await sam.json('POST', 'scores', { game: 'pets-quiz', board: 'x', score: 99999999 }, nonce);
  assert.equal(r.body.code, 'arc_score');
  r = await sam.json('POST', 'scores', { game: 'pets-quiz', board: 'x', score: -5 }, nonce);
  assert.equal(r.body.code, 'arc_score');
});

test('a saved score keeps the player\'s best and their place on the board', async () => {
  const { nonce } = await sam.session();
  const board = 'sandy-and-the-crew:mixed';
  let r = await sam.json('POST', 'scores', { game: 'pets-quiz', board, score: 420, extra: { right: 7 } }, nonce);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body, { best: 420, bestDisp: '420', newBest: true, rank: 1 });
  r = await sam.json('POST', 'scores', { game: 'pets-quiz', board, score: 200 }, nonce);
  assert.deepEqual(r.body, { best: 420, bestDisp: '420', newBest: false, rank: 1 });
  r = await visitor.json('GET', 'scores&game=pets-quiz&board=' + encodeURIComponent(board));
  assert.equal(r.status, 200);
  assert.equal(r.body.scores.length, 1);
  assert.equal(r.body.scores[0].name, 'Super Sam'); assert.equal(r.body.scores[0].score, 420); assert.equal(r.body.scores[0].me, false);
  assert.equal(r.body.scores[0].email, undefined);
  const mine = await sam.json('GET', 'me', null, nonce);
  assert.equal(mine.body.scores[0].plays, 2);
});

test('a plant game\'s score reads the way the game shows it, on the board and the account page', async () => {
  const { nonce } = await sam.session();
  const board = 'favorite-plants';
  let r = await sam.json('POST', 'scores', { game: 'plants-name-that-plant', board, score: 900009, extra: { disp: '9/10 (90%)', deck: 'Favorite Plants' } }, nonce);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.bestDisp, '9/10 (90%)'); assert.equal(r.body.newBest, true);
  r = await sam.json('POST', 'scores', { game: 'plants-name-that-plant', board, score: 500005, extra: { disp: '5/10 (50%)' } }, nonce);
  assert.equal(r.body.bestDisp, '9/10 (90%)'); assert.equal(r.body.newBest, false);   // the best keeps its own wording
  r = await visitor.json('GET', 'scores&game=plants-name-that-plant&board=' + board);
  assert.equal(r.body.scores[0].disp, '9/10 (90%)'); assert.equal(r.body.scores[0].score, 900009);
  r = await sam.json('POST', 'scores', { game: 'plants-pollinator-maze', board: '', score: 4200 }, nonce);
  assert.equal(r.body.bestDisp, '4,200');   // no wording sent: the number
  assert.match(await html(await sam.go('/account/')), /Name That Plant[\s\S]*9\/10 \(90%\)/);
});

test('a player can take themselves off the boards and come back', async () => {
  const { nonce } = await sam.session();
  const q = 'scores&game=pets-quiz&board=sandy-and-the-crew:mixed';
  await sam.json('POST', 'me', { onBoards: false }, nonce);
  assert.equal((await visitor.json('GET', q)).body.scores.length, 0);
  await sam.json('POST', 'me', { onBoards: true, name: 'Sam R' }, nonce);
  assert.equal((await visitor.json('GET', q)).body.scores[0].name, 'Sam R');
});

test('changing email or password needs the current password', async () => {
  const { nonce } = await sam.session();
  let r = await sam.json('POST', 'me', { password: 'a-new-pass-2', current: 'wrong' }, nonce);
  assert.equal(r.status, 403);
  r = await sam.json('POST', 'me', { password: 'a-new-pass-2', current: PASS }, nonce);
  assert.equal(r.status, 200);
  assert.equal((await sam.session()).in, true);   // still logged in on this device
});

test('the log-in page logs a player in and sends them back to their game', async () => {
  const fresh = browser();
  const page = await html(await fresh.go('/login/?next=' + encodeURIComponent(SITE + '/pets/quiz.html')));
  const nonce = /name="_arcnonce" value="([^"]+)"/.exec(page)[1];
  let r = await fresh.go('/login/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ _arcnonce: nonce, log: EMAIL, pwd: 'wrong', next: SITE + '/pets/quiz.html' }) });
  assert.equal(r.status, 200);
  assert.match(await html(r), /match an account/);
  r = await fresh.go('/login/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ _arcnonce: nonce, log: EMAIL, pwd: 'a-new-pass-2', next: SITE + '/pets/quiz.html' }) });
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), SITE + '/pets/quiz.html');
  assert.equal((await fresh.session()).name, 'Sam R');
  // a "next" on another site is ignored
  const other = browser();
  r = await other.go('/login/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ _arcnonce: nonce, log: EMAIL, pwd: 'a-new-pass-2', next: 'https://evil.example/' }) });
  assert.doesNotMatch(r.headers.get('location') || '', /evil/);
  // log out
  const s = await fresh.session();
  r = await fresh.go(s.links.logout);
  assert.equal(r.status, 302);
  assert.equal((await fresh.session()).in, false);
});

test('Users → Arcade users lists the players with WordPress\'s own tools', async () => {
  const login = await volta.go('/wp-login.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: 'wordpress_test_cookie=WP%20Cookie%20check' },
    body: form({ log: 'volta', pwd: 'volta-pass-1', testcookie: '1', redirect_to: SITE + '/wp-admin/' }) });
  assert.equal(login.status, 302, 'admin log-in');
  const page = await html(await volta.go('/wp-admin/users.php?page=arcade-users'));
  assert.match(page, /Arcade users/);
  assert.match(page, /Sam R/);
  assert.match(page, /sam@example\.com/);
  assert.match(page, /user-edit\.php\?user_id=\d+/);
  assert.match(page, /action=resetpassword/);
  assert.match(page, /users\.php\?action=delete/);
  // take Sam off the boards
  const hide = decode(/href="([^"]*do=hide[^"]*)"/.exec(page)[1]);
  const r = await volta.go(hide);
  assert.equal(r.status, 302);
  assert.equal((await visitor.json('GET', 'scores&game=pets-quiz&board=sandy-and-the-crew:mixed')).body.scores.length, 0);
  const after = await html(await volta.go('/wp-admin/users.php?page=arcade-users'));
  assert.match(after, /you took them off/);
  // a player can't undo that on their own
  const { nonce } = await sam.session();
  await sam.json('POST', 'me', { onBoards: true }, nonce);
  assert.equal((await visitor.json('GET', 'scores&game=pets-quiz&board=sandy-and-the-crew:mixed')).body.scores.length, 0);
  // and back on
  await volta.go(decode(/href="([^"]*do=show[^"]*)"/.exec(after)[1]));
  assert.equal((await visitor.json('GET', 'scores&game=pets-quiz&board=sandy-and-the-crew:mixed')).body.scores.length, 1);
  // the arcade's settings page
  assert.match(await html(await volta.go('/wp-admin/options-general.php?page=arcade')), /Cloudflare Turnstile/);
});

test('the arcade\'s actions need the admin\'s own link (a nonce)', async () => {
  const { nonce } = await sam.session();
  const me = (await sam.json('GET', 'me', null, nonce)).body;
  await volta.go('/wp-admin/admin-post.php?action=arc_user&do=clear&user=' + me.id);
  await sam.go('/wp-admin/admin-post.php?action=arc_user&do=clear&user=' + me.id);
  assert.equal((await sam.json('GET', 'me', null, nonce)).body.scores.length, me.scores.length);
  assert.ok(me.scores.length > 0);
});

test('deleting the account needs the password and takes the scores with it', async () => {
  const { nonce } = await sam.session();
  let r = await sam.json('DELETE', 'me', { current: 'wrong' }, nonce);
  assert.equal(r.status, 403);
  r = await sam.json('DELETE', 'me', { current: 'a-new-pass-2' }, nonce);
  assert.deepEqual(r.body, { deleted: 'account' });
  assert.equal((await sam.session()).in, false);
  assert.equal((await visitor.json('GET', 'scores&game=pets-quiz&board=sandy-and-the-crew:mixed')).body.scores.length, 0);
  assert.doesNotMatch(await html(await volta.go('/wp-admin/users.php?page=arcade-users')), /sam@example\.com/);
});

test('mail mentions no other site', () => {
  assert.ok(existsSync(MAIL + EMAIL + '.txt'));
  assert.doesNotMatch(readFileSync(MAIL + EMAIL + '.txt', 'utf8'), /starmatic/i);
});
