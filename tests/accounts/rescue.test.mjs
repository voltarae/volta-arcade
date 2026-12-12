// "Add your rescue": the public request form and Volta's Rescue requests page, on the throwaway WordPress (run.sh).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

import { SITE, MAIL, browser } from './lib.mjs';

const form = o => new URLSearchParams(o).toString();
const decode = s => s.replace(/&amp;/g, '&').replace(/&#038;/g, '&');
const wait = ms => new Promise(r => setTimeout(r, ms));
const stampOf = t => /name="stamp" value="([^"]+)"/.exec(t)[1];

const rescue = browser();
const volta = browser();
const robot = browser();

const good = {
  rescue_name: 'Paws <script>alert(1)</script> Place Rescue',
  website: 'pawsplace.example.org',
  city: 'Pomona, CA',
  'species[]': 'cats',
  contact_name: 'Riley Kim',
  contact_email: 'riley@example.org',
  source: 'wagtopia',
  pets_link: 'https://www.wagtopia.com/search/org?id=12345',
  logo: '',
  colors: 'teal #1d7a6f and sunny yellow #f2c434',
  adopt: 'https://pawsplace.example.org/adopt/',
  donate: '',
  notes: 'We love games!',
  ok: '1',
  'cf-turnstile-response': 'person-rescue',
};
const post = (who, body) => who.go('/add-your-rescue/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(body) });

let stamp = '';

test('the Add your rescue page opens at both kinds of address, in the arcade look', async () => {
  for (const p of ['/add-your-rescue/', '/index.php?arcade=rescue']) {
    const r = await rescue.go(p);
    assert.equal(r.status, 200, p);
    assert.equal(r.headers.get('x-frame-options'), 'DENY', p);
    const t = await r.text();
    assert.match(t, /Add your rescue to the Pet Game/, p);
    for (const id of ['rescue_name', 'website', 'contact_name', 'contact_email', 'pets_link', 'logo', 'colors', 'adopt', 'donate', 'notes', 'ok'])
      assert.match(t, new RegExp('<label[^>]*for="' + id + '"'), id + ' has a label');
    assert.match(t, /<legend>Where are they listed now\?/);
    assert.match(t, /data-action="arcade_rescue"/, 'uses the robot check when it\'s set up');
    stamp = stampOf(t);
  }
});

test('a form sent the moment it opens, or with the hidden box filled, is turned away and nothing is saved', async () => {
  let t = await (await post(robot, { ...good, stamp })).text();
  assert.match(t, /Wait a moment and send it again/);
  await wait(3200);
  t = await (await post(robot, { ...good, stamp, website_url: 'spam' })).text();
  assert.match(t, /Wait a moment and send it again/);
  t = await (await post(robot, { ...good, stamp: '1.abc' })).text();
  assert.match(t, /Wait a moment and send it again/, 'a made-up stamp');
  assert.ok(!existsSync(MAIL + 'volta@example.com.txt') || !/Paws/.test(readFileSync(MAIL + 'volta@example.com.txt', 'utf8')), 'no email to Volta');
});

test('missing answers are listed at the top, linked to their fields, and what was typed is kept', async () => {
  const r = await post(rescue, { stamp, rescue_name: 'Half Done Rescue', contact_email: 'nope', website: 'not a link', source: 'myspace' });
  assert.equal(r.status, 200);
  const t = await r.text();
  assert.match(t, /id="problems"[^>]*role="alert"/);
  assert.match(t, /5 things to fix/);
  assert.match(t, /href="#contact_name">Add the name of the person/);
  assert.match(t, /href="#contact_email">That email address doesn&#039;t look right/);
  assert.match(t, /href="#website">That doesn&#039;t look like a web address/);
  assert.match(t, /href="#source-site">Choose where/);
  assert.match(t, /href="#ok">Tick the box/);
  assert.match(t, /id="contact_email" name="contact_email" value="nope"[^>]*aria-describedby="contact_email-hint contact_email-err" aria-invalid="true"/);
  assert.match(t, /value="Half Done Rescue"/);
});

test('the person check has to pass, and the sign-up page\'s check doesn\'t count here', async () => {
  const t = await (await post(rescue, { ...good, stamp, 'cf-turnstile-response': 'person' })).text();
  assert.match(t, /couldn&#039;t check that you&#039;re a person/);
});

test('a good request is saved privately, Volta gets an email, and the rescue sees a thank-you', async () => {
  const r = await post(rescue, { ...good, stamp });
  assert.equal(r.status, 303);
  const to = r.headers.get('location');
  assert.match(to, /\/add-your-rescue\/\?sent=1$/);
  const t = await (await rescue.go(to)).text();
  assert.match(t, /Your request is in/);
  assert.match(t, /only after she/);

  const mail = readFileSync(MAIL + 'volta@example.com.txt', 'utf8');
  assert.match(mail, /^Rescue request for the Pet Game: Paws/);
  assert.match(mail, /Contact: Riley Kim <riley@example\.org>/);
  assert.match(mail, /Animals listed: Wagtopia \(https:\/\/www\.wagtopia\.com/);
  assert.match(mail, /Website: https:\/\/pawsplace\.example\.org/, 'a link without https:// gets it');
  assert.match(mail, /Nothing is live yet/);
  assert.match(mail, /wp-admin\/admin\.php\?page=rescue-requests&request=\d+/);
  assert.doesNotMatch(mail, /<script/);
  assert.ok(!existsSync(MAIL + 'riley@example.org.txt'), 'the form sends the rescue no email');
});

test('requests never show on the site or in the REST API', async () => {
  const r = await robot.go('/index.php?rest_route=/wp/v2/types');
  const types = await r.json();
  assert.ok(!('arcade_rescue_req' in types));
  const s = await (await robot.go('/index.php?s=Paws')).text();
  assert.doesNotMatch(s, /Riley/);
  assert.doesNotMatch(s, /riley@example\.org/);
});

let reqUrl = '';
test('Volta sees the request under Rescue requests, safely, with a rescue.json draft', async () => {
  const login = await volta.go('/wp-login.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: 'wordpress_test_cookie=WP%20Cookie%20check' },
    body: form({ log: 'volta', pwd: 'volta-pass-1', testcookie: '1', redirect_to: SITE + '/wp-admin/' }) });
  assert.equal(login.status, 302, 'admin log-in');
  const dash = await (await volta.go('/wp-admin/')).text();
  assert.match(dash, /Rescue requests <span class="awaiting-mod count-1">/, 'the menu shows one new request');
  const list = await (await volta.go('/wp-admin/admin.php?page=rescue-requests')).text();
  assert.match(list, /riley@example\.org/);
  assert.doesNotMatch(list, /<script>alert/);
  reqUrl = decode(/href="([^"]*page=rescue-requests&(?:amp;|#038;)?request=\d+)"/.exec(list)[1]);
  const one = await (await volta.go(reqUrl)).text();
  assert.match(one, /Wagtopia/);
  assert.match(one, /rel="noopener noreferrer nofollow"/);
  const json = JSON.parse(decode(/<textarea id="arr-json"[^>]*>([\s\S]*?)<\/textarea>/.exec(one)[1]).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#039;/g, "'"));
  assert.equal(json.links.wagtopia, good.pets_link);
  assert.equal(json.links.adopt, good.adopt);
  assert.equal(json.colors.primary, '#1d7a6f');
  assert.equal(json.colors.accent, '#f2c434');
  assert.deepEqual(json.species, ['cat']);
  assert.equal(json.location, 'Pomona, CA');
});

test('Volta can approve a request and keep notes; nobody else can', async () => {
  const one = await (await volta.go(reqUrl)).text();
  const id = /name="request" value="(\d+)"/.exec(one)[1];
  const nonce = /name="_wpnonce" value="([^"]+)"/.exec(one)[1];
  // a visitor (no log-in) and a made-up nonce both fail
  let r = await robot.go('/wp-admin/admin-post.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ action: 'arr_request', request: id, do: 'approved', _wpnonce: nonce }) });
  assert.notEqual(r.status, 302);
  r = await volta.go('/wp-admin/admin-post.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ action: 'arr_request', request: id, do: 'approved', _wpnonce: 'nope' }) });
  assert.notEqual(r.status, 302);
  assert.match(await (await volta.go(reqUrl)).text(), /<th scope="row" style="width:12rem">Status<\/th><td>New</);

  r = await volta.go('/wp-admin/admin-post.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ action: 'arr_request', request: id, do: 'approved', _wpnonce: nonce }) });
  assert.equal(r.status, 302);
  const after = await (await volta.go(decode(r.headers.get('location')))).text();
  assert.match(after, /Marked approved/);
  assert.match(after, /Status<\/th><td>Approved</);
  r = await volta.go('/wp-admin/admin-post.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ action: 'arr_request', request: id, do: 'notes', volta_notes: 'Emailed Riley for the logo.', _wpnonce: nonce }) });
  assert.equal(r.status, 302);
  assert.match(await (await volta.go(reqUrl)).text(), /Emailed Riley for the logo\./);
  assert.doesNotMatch(await (await volta.go('/wp-admin/')).text(), /awaiting-mod count-1/, 'no new requests left');
});

test('Volta can pause new requests, and the page says so', async () => {
  const list = await (await volta.go('/wp-admin/admin.php?page=rescue-requests')).text();
  const nonce = /name="_wpnonce" value="([^"]+)"/.exec(list);
  const r = await volta.go('/wp-admin/admin-post.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ action: 'arr_request', do: 'open', _wpnonce: nonce[1] }) });
  assert.equal(r.status, 302);
  const t = await (await rescue.go('/add-your-rescue/')).text();
  assert.match(t, /isn't taking new rescues right now/);
  assert.doesNotMatch(t, /<form/);
  await volta.go('/wp-admin/admin-post.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ action: 'arr_request', do: 'open', open: '1', _wpnonce: nonce[1] }) });
  assert.match(await (await rescue.go('/add-your-rescue/')).text(), /Send my request/);
});

test('the privacy page tells rescues what the request form keeps', async () => {
  assert.match(await (await rescue.go('/privacy/')).text(), /If you ask to add your rescue/);
});
