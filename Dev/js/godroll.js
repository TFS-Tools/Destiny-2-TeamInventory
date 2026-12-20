/*********************************************************************************/
/* Community god rolls (DIM wishlist summary: itemHash -> { perkHash: count })   */
/*********************************************************************************/

export const WEAPON_PERKS_CAT = 4241085061;

/**
 * God roll of a weapon: for each perk socket the most recommended perk of the same
 * type (barrel, magazine, trait ...). Returns the perks, the stat change against the
 * current roll, the names of all recommended perks and the number of perk sockets
 * that differ; null when the wishlist has no entry.
 */
export function godRoll(def, item, defs, wishlist) {
	const entry = wishlist?.[item?.h];
	const cat = def.sc?.find(([hash]) => hash === WEAPON_PERKS_CAT);
	if (!entry || !item.pl || !cat) return null;
	const wished = Object.entries(entry).map(([hash, count]) => ({ plug: defs.plugs[hash], count }))
		.filter(w => w.plug?.n).sort((a, b) => b.count - a.count);
	if (!wished.length) return null;
	const names = new Set(wished.map(w => w.plug.n));
	const used = new Set();
	const picks = [];
	const delta = {};
	let mismatches = 0;
	const add = (plug, sign) => { for (const [hash, value] of plug.s || []) delta[hash] = (delta[hash] || 0) + sign * value; };
	for (const index of cat[1]) {
		const current = defs.plugs[item.pl[index]];
		if (!current || current.e || !current.y) continue;
		const sameType = w => !used.has(w.plug.n) && w.plug.y === current.y;
		// Enhanced perks have their own type ("Enhanced Trait"); the wishlist lists the base perk.
		const similarType = w => !used.has(w.plug.n) && w.plug.y && (current.y.endsWith(w.plug.y) || w.plug.y.endsWith(current.y));
		let best = wished.find(sameType) || wished.find(similarType);
		if (!best) continue;
		const own = wished.find(w => w.plug.n === current.n);
		if (own && own.count === best.count) best = own; // keep the current perk on a tie
		used.add(best.plug.n);
		picks.push(best.plug);
		if (best.plug.n !== current.n) { add(current, -1); add(best.plug, 1); mismatches++; }
	}
	return picks.length ? { picks, delta, names, mismatches } : null;
}

// Stat of a masterwork plug (the first stat bonus); masterworks of all tiers of one
// stat count as the same masterwork.
const mwStat = (plug) => plug?.s?.[0]?.[0] ?? null;

/**
 * God-roll level for the tile border: mismatches over the perk sockets and the
 * masterwork. 0 -> 100, 1 -> 90, 2 -> 80, more (or no wishlist entry) -> 0.
 */
export function godRollLevel(def, item, defs, wishlist) {
	const god = godRoll(def, item, defs, wishlist);
	if (!god) return 0;
	let mismatches = god.mismatches;
	const wishedMw = Object.entries(wishlist[item.h])
		.map(([hash, count]) => ({ plug: defs.plugs[hash], count }))
		.filter(w => w.plug?.k === 'w').sort((a, b) => b.count - a.count)[0];
	if (wishedMw) {
		const current = item.pl.map(h => defs.plugs[h]).find(p => p?.k === 'w');
		if (mwStat(current) !== mwStat(wishedMw.plug)) mismatches++;
	}
	return [100, 90, 80][mismatches] || 0;
}
