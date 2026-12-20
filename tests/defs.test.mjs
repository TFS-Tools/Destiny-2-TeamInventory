import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as C from '../Dev/js/config.js';
import { tables, KINETIC } from './fixtures/manifest-tables.mjs';

// The manifest worker is a classic worker script: run it in a sandbox and take buildDefinitions.
const code = readFileSync(new URL('../Dev/js/manifest-worker.js', import.meta.url), 'utf8');
const sandbox = { self: {}, fetch: () => { throw new Error('no network in tests'); } };
vm.runInNewContext(code, sandbox);
const constants = {
	BUCKETS: C.BUCKETS, WEAPON_BUCKETS: C.WEAPON_BUCKETS, ARMOR_BUCKETS: C.ARMOR_BUCKETS,
	CHAR_STAT_ORDER: C.CHAR_STAT_ORDER, POWER_STAT: C.POWER_STAT, CATALYST_ROOT_NODE: C.CATALYST_ROOT_NODE
};
// The page gets the result as a copy (postMessage): copy it here too (no sandbox prototypes).
const build = () => JSON.parse(JSON.stringify(sandbox.buildDefinitions(tables(), constants)));

test('weapons keep name, bucket, tier and perk socket categories', () => {
	const item = build().items[100];
	assert.equal(item.n, 'Fatebringer');
	assert.equal(item.b, KINETIC);
	assert.equal(item.r, 5);
	assert.deepEqual(item.sc, [[4241085061, [1, 2]]]);
});

test('weapon masterwork plugs get kind w', () => {
	const defs = build();
	assert.equal(defs.plugs[200].k, 'w');
	assert.equal(defs.plugs[201].k, '');
});

test('raids and dungeons go into activities, versions share one name', () => {
	const { activities } = build();
	assert.deepEqual(activities[1], { n: 'Vault of Glass', k: 'r' });
	assert.deepEqual(activities[2], { n: 'Vault of Glass', k: 'r' });
	assert.deepEqual(activities[3], { n: 'Duality', k: 'd' });
});

test('other activities and activities without a name are not kept', () => {
	const { activities } = build();
	assert.equal(activities[4], undefined);
	assert.equal(activities[5], undefined);
});

test('activity mode names by mode type', () => {
	assert.deepEqual(build().modes, { 10: 'Control', 63: 'Gambit' });
});

test('the Pantheon / featured playlist destination is not a raid', () => {
	assert.equal(build().activities[6], undefined);
});
