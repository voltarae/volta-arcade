/* Sharing a pixel pet to Volta's Arcade: off unless the rescue turned it on, and only the picture goes. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const RA = require('../shared/arcade.js');

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

test('no share button unless the rescue turned sharing on', () => {
  for (const rescue of [undefined, {}, { share: '' }, { share: 'javascript:alert(1)' }, { share: 'pets/' }]) {
    RA.rescue = rescue;
    assert.equal(RA.shareActions({ name: 'Mochi' }, { png: PNG }), null);
  }
  RA.rescue = { share: 'https://arcade.voltarae.com/' };
  assert.equal(RA.shareSite(), 'https://arcade.voltarae.com');
  assert.equal(RA.shareActions({ name: 'Mochi' }, null), null, 'nothing saved');
  assert.equal(RA.shareActions({ name: 'Mochi' }, { png: 'https://example.org/x.png' }), null, 'not a Pixel Studio picture');
});

test('only the picture and the look it started from are sent', () => {
  assert.deepEqual(RA.sharePayload({ png: PNG, alt: 'My cat Riley at 12 Pine St', size: 64, saved: '2026-12-28', starter: 'cat-calico', name: 'Riley' }), { png: PNG, starter: 'cat-calico' });
  assert.deepEqual(RA.sharePayload({ png: PNG, starter: 'My name is Riley' }), { png: PNG });
});
