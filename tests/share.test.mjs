import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeShare, decodeShare } from '../Dev/js/share.js';

const players = [
	{ t: 3, id: '4611686018467284386' },
	{ t: 2, id: '4611686018429017324' },
	{ t: 1, id: '4611686018400000001' }
];

test('share code round trip keeps type and id of every player', () => {
	const code = encodeShare(players);
	assert.match(code, /^d2ti1\./);
	assert.deepEqual(decodeShare(code), players);
});

test('share code is short: under 16 characters per player', () => {
	assert.ok(encodeShare(players).length < 6 + players.length * 16);
});

test('decode ignores spaces and new lines', () => {
	const code = encodeShare(players);
	assert.deepEqual(decodeShare('  ' + code.slice(0, 10) + '\n ' + code.slice(10) + ' '), players);
});

test('decode of a foreign text throws badShare', () => {
	assert.throws(() => decodeShare('abc'), /badShare/);
	assert.throws(() => decodeShare('d2ti1.9zz!'), /badShare/);
});

test('decode removes duplicate players', () => {
	const code = encodeShare([players[0], players[0], players[1]]);
	assert.deepEqual(decodeShare(code), [players[0], players[1]]);
});
