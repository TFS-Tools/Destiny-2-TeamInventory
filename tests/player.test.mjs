import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlayer } from '../Dev/js/player.js';
import * as C from '../Dev/js/config.js';
import { defs, userInfo, profile } from './fixtures/profile.mjs';

const build = (opts) => buildPlayer({ profile: profile(opts), userInfo, avatar: '/a.png', defs });

test('player keeps ids, Bungie name and manifest version', () => {
	const player = build();
	assert.equal(player.membershipId, '4611686018400000001');
	assert.equal(player.bungieName, 'Guardian#0042');
	assert.equal(player.dv, 'test-1');
	assert.equal(player.v, C.PLAYER_MODEL_VERSION);
});

test('equipped item gets power, tier, masterwork, stats without power, plugs', () => {
	const item = build().characters[0].equipped[0];
	assert.deepEqual(
		{ h: item.h, p: item.p, gt: item.gt, eq: item.eq, mw: item.mw, st: item.st, pl: item.pl },
		{ h: 100, p: 2000, gt: 3, eq: 1, mw: 1, st: { 4284893193: 140 }, pl: [11, 0, 0] }
	);
});

test('items without a definition are dropped', () => {
	assert.equal(build().characters[0].inventory.length, 0);
});

test('only collectibles of the exotic collection are kept', () => {
	assert.deepEqual(build().collectibles, { 7000: 0 });
});

test('catalyst records keep state and objectives', () => {
	assert.deepEqual(build().catalysts[8000], { s: 0, o: [[5, 10, 0]] });
});

test('missing inventories mark the profile as private', () => {
	assert.equal(build({ privateInventory: true }).privateInventory, true);
	assert.equal(build().privateInventory, false);
});
