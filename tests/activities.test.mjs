import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupActivities } from '../Dev/js/activities.js';

const activityDefs = {
	11: { n: 'Vault of Glass', k: 'r' },
	12: { n: 'Vault of Glass', k: 'r' },
	13: { n: 'Deep Stone Crypt', k: 'r' },
	21: { n: 'Duality', k: 'd' }
};

test('versions with the same name add up', () => {
	const { raids } = groupActivities([{ hash: 11, completions: 4 }, { hash: 12, completions: 7 }], activityDefs);
	assert.deepEqual(raids.find(r => r.name === 'Vault of Glass'), { name: 'Vault of Glass', completions: 11 });
});

test('raids and dungeons without clears show with 0', () => {
	const { raids, dungeons } = groupActivities([], activityDefs);
	assert.deepEqual(raids.map(r => r.completions), [0, 0]);
	assert.deepEqual(dungeons, [{ name: 'Duality', completions: 0 }]);
});

test('unknown activity hashes are ignored', () => {
	const { raids, dungeons } = groupActivities([{ hash: 999, completions: 5 }], activityDefs);
	assert.equal(raids.reduce((a, r) => a + r.completions, 0) + dungeons.reduce((a, r) => a + r.completions, 0), 0);
});

import { pvpRows, PVP_MODES } from '../Dev/js/activities.js';

test('pvp rows use the wins of each mode, with the mode names of the manifest', () => {
	const hist = { control: { allTime: { activitiesWon: { basic: { value: 133 } } } }, pvecomp_gambit: { allTime: { activitiesWon: { basic: { value: 402 } } } } };
	const rows = pvpRows(hist, { 10: 'Control', 63: 'Gambit' });
	assert.deepEqual(rows.find(r => r.mode === 10), { mode: 10, name: 'Control', wins: 133 });
	assert.deepEqual(rows.find(r => r.mode === 63), { mode: 63, name: 'Gambit', wins: 402 });
});

test('pvp modes without data show 0 wins', () => {
	const rows = pvpRows({ trials_of_osiris: {} }, {});
	assert.equal(rows.length, PVP_MODES.length);
	assert.equal(rows.find(r => r.mode === 84).wins, 0);
});
