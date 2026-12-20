import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchKnown, splitName, mergeKnown } from '../Dev/js/knownplayers.js';

const list = [
	{ id: '1', type: 3, name: 'knighToFdemonS', code: 4846 },
	{ id: '2', type: 3, name: 'quaithemerald', code: 5091 },
	{ id: '3', type: 2, name: 'Night Owl', code: 12 },
	{ id: '4', type: 1, name: 'Knight', code: 777 }
];

test('splitName reads "Name#1234" and a plain name', () => {
	assert.deepEqual(splitName('Hühnchen Süß-Sauer 7,99€#4846'), { name: 'Hühnchen Süß-Sauer 7,99€', code: 4846 });
	assert.deepEqual(splitName('quaith'), { name: 'quaith', code: null });
	assert.deepEqual(splitName('Knight#'), { name: 'Knight', code: null });
});

test('a part of a name finds the player, case does not matter', () => {
	assert.deepEqual(matchKnown(list, 'QUAITH').map(p => p.id), ['2']);
});

test('names that start with the text come before names that only contain it', () => {
	assert.deepEqual(matchKnown(list, 'nigh').map(p => p.id), ['3', '4', '1']); // inside a group: shorter names first
	assert.deepEqual(matchKnown(list, 'knigh').map(p => p.id), ['4', '1']);
});

test('a code part filters by the start of the code', () => {
	assert.deepEqual(matchKnown(list, 'knigh#48').map(p => p.id), ['1']);
	assert.deepEqual(matchKnown(list, 'night#0012').map(p => p.id), ['3']);
});

test('the result has at most the limit, an empty text gives nothing', () => {
	assert.equal(matchKnown(list, 'n', 2).length, 2);
	assert.deepEqual(matchKnown(list, '  '), []);
});

test('mergeKnown keeps one entry per id (new data wins), newest first, at most max', () => {
	const merged = mergeKnown(list, [{ id: '2', type: 3, name: 'quaithemerald', code: 5091 }, { id: '9', type: 3, name: 'New', code: 1 }], 4);
	assert.deepEqual(merged.map(p => p.id), ['2', '9', '1', '3']);
});

test('mergeKnown keeps one entry per full name (Cross Save platforms of one account)', () => {
	const old = [
		{ id: 'xbox', type: 1, name: 'PLAYer', code: 424 },
		{ id: 'psn', type: 2, name: 'PLAYer', code: 424 },
		{ id: 'other', type: 3, name: 'PLAYer', code: 425 }
	];
	const fresh = [{ id: 'epic', type: 6, name: 'player', code: 424 }];
	const merged = mergeKnown(old, fresh);
	assert.deepEqual(merged.map(p => p.id), ['epic', 'other']);
});
