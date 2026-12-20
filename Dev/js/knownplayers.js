/*********************************************************************************/
/* Known players: local suggestions for the player search.                       */
/* The Bungie search finds only full names (all #codes of one name). A part of a */
/* name finds players from this list: bookmarks, fireteam members and earlier    */
/* search results. Entry: { id, type, name, code } (pure functions, tested).     */
/*********************************************************************************/

/** "Name#1234" -> { name, code }; a plain name gives code null. */
export function splitName(text) {
	const match = String(text || '').trim().match(/^(.*?)#(\d*)$/);
	if (!match) return { name: String(text || '').trim(), code: null };
	return { name: match[1].trim(), code: match[2] ? Number(match[2]) : null };
}

/**
 * Players whose name contains the text (case does not matter). Names that start
 * with the text come first; inside each group shorter names first. A "#123" part
 * keeps only players whose 4-digit code starts with it.
 */
export function matchKnown(list, text, limit = 5) {
	const raw = String(text || '').trim();
	if (!raw) return [];
	const hash = raw.indexOf('#');
	const name = (hash < 0 ? raw : raw.slice(0, hash)).trim().toLowerCase();
	const codePart = hash < 0 ? '' : raw.slice(hash + 1).trim();
	if (!name) return [];
	const hits = [];
	for (const player of list) {
		const lower = String(player.name || '').toLowerCase();
		const at = lower.indexOf(name);
		if (at < 0) continue;
		if (codePart && !String(player.code ?? '').padStart(4, '0').startsWith(codePart)) continue;
		hits.push({ player, rank: at === 0 ? 0 : 1, length: lower.length });
	}
	hits.sort((a, b) => a.rank - b.rank || a.length - b.length);
	return hits.slice(0, limit).map(hit => hit.player);
}

/**
 * New entries first (they replace old entries with the same id), at most max entries.
 * A full Bungie name (name#code) is unique: Cross Save accounts have one id per
 * platform with the same name, and only the newest entry of a full name stays.
 */
export function mergeKnown(old, fresh, max = 500) {
	const seen = new Set();
	const names = new Set();
	const out = [];
	for (const player of [...fresh, ...old]) {
		if (!player?.id || seen.has(player.id)) continue;
		const fullName = player.code != null ? `${String(player.name || '').toLowerCase()}#${player.code}` : '';
		if (fullName && names.has(fullName)) continue;
		seen.add(player.id);
		if (fullName) names.add(fullName);
		out.push(player);
		if (out.length >= max) break;
	}
	return out;
}
