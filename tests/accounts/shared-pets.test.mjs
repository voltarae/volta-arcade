// Shared pets: pixel pets sent from a rescue's Pixel Studio, kept private until Volta approves them (run.sh).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync, crc32 } from 'node:zlib';

import { SITE, API, browser } from './lib.mjs';

const FROM = 'https://www.thepurrground.org';
const form = o => new URLSearchParams(o).toString();
const visitor = browser(), volta = browser();

/** A PNG with a colored square on a clear background, and optionally a hidden text note. */
function png(w, h = w, rgb = [200, 100, 40], note = '', solid = true) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(8 + body.length);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), 4 + body.length); return out;
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  const rows = Buffer.alloc(h * (1 + w * 4));
  if (solid) for (let y = h >> 2; y < h - (h >> 2); y++) for (let x = w >> 2; x < w - (w >> 2); x++) rows.set([...rgb, 255], y * (1 + w * 4) + 1 + x * 4);
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head),
    ...(note ? [chunk('tEXt', Buffer.from('Comment\0' + note))] : []), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}
const send = async (body, origin = FROM) => {
  const r = await fetch(API + 'shared-pets', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json(), cors: r.headers.get('access-control-allow-origin') };
};
const shown = async () => (await visitor.json('GET', 'shared-pets')).body;
const admin = async status => (await volta.go('/wp-admin/admin.php?page=shared-pets&status=' + status)).text();
const cards = t => [...t.matchAll(/name="pet" value="(\d+)"[\s\S]*?name="_wpnonce" value="([^"]+)"/g)].map(m => ({ id: m[1], nonce: m[2] }));
const decide = (who, c, more) => who.go('/wp-admin/admin-post.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: form({ action: 'asp_pet', pet: c.id, _wpnonce: c.nonce, tab: 'new', ...more }) });

test('only sites Volta listed can send pets, and their browsers are allowed to', async () => {
  assert.equal((await send({ png: png(64) }, 'https://example.com')).status, 403);
  const pre = await fetch(API + 'shared-pets', { method: 'OPTIONS', headers: { Origin: FROM, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' } });
  assert.equal(pre.status, 200);
  assert.equal(pre.headers.get('access-control-allow-origin'), FROM);
  assert.match(pre.headers.get('access-control-allow-headers'), /content-type/i);
});

test('only Pixel Studio pictures are taken', async () => {
  for (const [why, p] of [['an odd size', png(50)], ['not square', png(64, 32)], ['empty', png(64, 64, [0, 0, 0], '', false)], ['huge', png(4000)],
    ['not a picture', 'data:image/png;base64,' + Buffer.from('<?php echo 1;').toString('base64')], ['another kind of address', 'https://example.org/x.png'],
    ['a list', ['x']], ['too many bytes', 'data:image/png;base64,' + 'A'.repeat(300000)], ['nothing', undefined]])
    assert.equal((await send({ png: p })).status, 400, why);
});

test('a sent pet waits: no public list, page or picture shows it', async () => {
  const r = await send({ png: png(128, 128, [200, 100, 40], 'Riley, age 9'), starter: 'cat-calico', name: 'Riley Kim', alt: 'my cat Riley', email: 'riley@example.org' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.cors, FROM);
  assert.ok(!('id' in r.body), 'the answer doesn\'t say where the picture is');
  assert.equal((await send({ png: png(64, 64, [30, 60, 200]), starter: '<b>x</b>' })).status, 200);
  assert.equal((await send({ png: png(128, 128, [200, 100, 40], 'another note'), starter: 'cat-calico' })).status, 200, 'the same picture again');
  assert.deepEqual((await shown()).pets, []);
  assert.match(await (await visitor.go('/shared-pets/')).text(), /No pets here yet/);
});

let pets;
test('Volta sees both, with nothing the visitor typed or hid in the file', async () => {
  await volta.go('/wp-login.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: 'wordpress_test_cookie=WP%20Cookie%20check' },
    body: form({ log: 'volta', pwd: 'volta-pass-1', testcookie: '1', redirect_to: SITE + '/wp-admin/' }) });
  const t = await admin('new');
  pets = cards(t);
  assert.equal(pets.length, 2, 'the repeat isn\'t added');
  assert.match(t, /Shared pets <span class="awaiting-mod count-2">/);
  assert.match(t, /Started from: cat-calico/);
  assert.match(t, /Made from a photo/);
  assert.match(t, /value="Pixel art of a cat"/);
  assert.doesNotMatch(t, /Riley|riley@/);
  for (const m of t.matchAll(/data:image\/png;base64,([^"]+)"/g)) assert.doesNotMatch(Buffer.from(m[1], 'base64').toString('latin1'), /Riley|tEXt/);
  for (const p of pets) assert.equal((await visitor.go('/index.php?arcade=shared-pet&pet=' + p.id)).status, 404, 'a waiting picture has no address');
});

test('nobody but Volta can approve', async () => {
  await decide(visitor, pets[1], { do: 'shown' });
  const bad = await decide(volta, { ...pets[1], nonce: 'nope' }, { do: 'shown' });
  assert.equal(bad.status, 403);
  assert.deepEqual((await shown()).pets, []);
});

test('an approved pet shows on the page, in the list and as a picture; the other stays private', async () => {
  const r = await decide(volta, pets[1], { do: 'shown', words: 'A calico <cat> named "Patch"' });
  assert.equal(r.status, 302);
  const d = await shown();
  assert.equal(d.pets.length, 1);
  assert.equal(d.pets[0].from, 'The Purrground');
  const pic = await visitor.go(d.pets[0].src);
  assert.equal(pic.status, 200);
  assert.equal(pic.headers.get('content-type'), 'image/png');
  const b = Buffer.from(await pic.arrayBuffer());
  assert.equal(b.readUInt32BE(16), 128);
  const t = await (await visitor.go('/shared-pets/')).text();
  assert.equal(t.match(/<img /g).length, 1);
  assert.match(t, /alt="A calico[^"<]* named &quot;Patch&quot;"/);
  assert.match(t, /Made at The Purrground/);
  assert.equal((await visitor.go('/index.php?arcade=shared-pet&pet=' + pets[0].id)).status, 404);
  const types = await (await visitor.go('/index.php?rest_route=/wp/v2/types')).json();
  assert.ok(!('arcade_shared_pet' in types));
});

test('taking a pet down hides it, a repeat doesn\'t bring it back, and delete removes it', async () => {
  const c = cards(await admin('shown'))[0];
  await decide(volta, c, { do: 'declined', tab: 'shown' });
  assert.deepEqual((await shown()).pets, []);
  assert.equal((await visitor.go('/index.php?arcade=shared-pet&pet=' + c.id)).status, 404);
  assert.equal((await send({ png: png(128), starter: 'cat-calico' })).status, 200);
  assert.equal(cards(await admin('new')).length, 1);
  await decide(volta, cards(await admin('declined'))[0], { do: 'delete', tab: 'declined' });
  assert.equal(cards(await admin('declined')).length, 0);
});

test('Volta can pause sharing, and the privacy page says what is kept', async () => {
  const nonce = /name="do" value="open">[\s\S]*?name="_wpnonce" value="([^"]+)"/.exec(await admin('new'))[1];
  const set = open => volta.go('/wp-admin/admin-post.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ action: 'asp_pet', do: 'open', _wpnonce: nonce, ...open }) });
  await set({});
  assert.equal((await send({ png: png(32) })).status, 403);
  await set({ open: '1' });
  assert.equal((await send({ png: png(32) })).status, 200);
  assert.match(await (await visitor.go('/privacy/')).text(), /If you share a pixel pet/);
});
