import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copiesByName } from '../Dev/js/filterlist.js';

const defs = { items: { 1: { n: 'Fatebringer' }, 2: { n: 'Fatebringer' }, 3: { n: 'Gjallarhorn' } } };
const player = {
	characters: [{ equipped: [{ h: 1, id: 'a' }], inventory: [{ h: 3, id: 'b' }] }],
	vault: [{ h: 2, id: 'c' }, { h: 3, id: 'd' }]
};

test('copies with other hashes but the same name are found', () => {
	assert.deepEqual(copiesByName(player, 'Fatebringer', defs).map(i => i.id), ['a', 'c']);
});

test('no copy: empty list', () => {
	assert.deepEqual(copiesByName(player, 'Thorn', defs), []);
});

test('private player without data: empty list', () => {
	assert.deepEqual(copiesByName({ characters: [], vault: [] }, 'Fatebringer', defs), []);
});
