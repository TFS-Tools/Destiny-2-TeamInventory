import { test } from 'node:test';
import assert from 'node:assert/strict';
import { godRollLevel } from '../Dev/js/godroll.js';

const PERKS = 4241085061;
const defs = {
	plugs: {
		1: { n: 'Arrowhead Brake', y: 'Barrel' }, 2: { n: 'Smallbore', y: 'Barrel' },
		3: { n: 'Ricochet Rounds', y: 'Magazine' }, 4: { n: 'Flared Magwell', y: 'Magazine' },
		5: { n: 'Outlaw', y: 'Trait' }, 6: { n: 'Rapid Hit', y: 'Trait' },
		7: { n: 'Kill Clip', y: 'Trait 2' }, 8: { n: 'Rampage', y: 'Trait 2' },
		20: { n: 'Range MW', y: 'Masterwork', k: 'w', s: [[1240592695, 10]] },
		21: { n: 'Handling MW', y: 'Masterwork', k: 'w', s: [[943549884, 10]] }
	}
};
const def = { sc: [[PERKS, [1, 2, 3, 4]]] };
// god roll: Arrowhead, Ricochet, Outlaw, Kill Clip, Range masterwork
const wishlist = { 100: { 1: 9, 2: 3, 3: 9, 4: 2, 5: 9, 6: 1, 7: 9, 8: 4, 20: 5, 21: 1 } };
const item = (barrel, mag, t1, t2, mw) => ({ h: 100, pl: [0, barrel, mag, t1, t2, 0, mw] });

test('all perks and the masterwork match: 100', () => {
	assert.equal(godRollLevel(def, item(1, 3, 5, 7, 20), defs, wishlist), 100);
});

test('one perk differs: 90', () => {
	assert.equal(godRollLevel(def, item(2, 3, 5, 7, 20), defs, wishlist), 90);
});

test('only the masterwork differs: 90', () => {
	assert.equal(godRollLevel(def, item(1, 3, 5, 7, 21), defs, wishlist), 90);
});

test('two mismatches: 80', () => {
	assert.equal(godRollLevel(def, item(2, 4, 5, 7, 20), defs, wishlist), 80);
});

test('three mismatches: 0', () => {
	assert.equal(godRollLevel(def, item(2, 4, 6, 7, 20), defs, wishlist), 0);
});

test('no wishlist entry: 0', () => {
	assert.equal(godRollLevel(def, { ...item(1, 3, 5, 7, 20), h: 999 }, defs, wishlist), 0);
});
