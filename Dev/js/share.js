/*********************************************************************************/
/* Share code for player lists (import / export popup)                          */
/*                                                                               */
/* Format: "d2ti1." + entries joined by "."; one entry = membership type (one    */
/* base-36 digit) + membership id in base 36. Example: d2ti1.3zbmxk...           */
/*********************************************************************************/

const PREFIX = 'd2ti1.';

/** players: [{ t: membershipType, id: membershipId (string) }] -> share code */
export function encodeShare(players) {
	return PREFIX + players
		.filter(p => p && /^\d+$/.test(String(p.id)) && p.t >= 0 && p.t < 36)
		.map(p => Number(p.t).toString(36) + BigInt(p.id).toString(36))
		.join('.');
}

/** share code -> [{ t, id }]; throws Error('badShare') for a wrong code. */
export function decodeShare(text) {
	const code = String(text || '').replace(/\s+/g, '');
	if (!code.startsWith(PREFIX)) throw new Error('badShare');
	const seen = new Set();
	const out = [];
	for (const entry of code.slice(PREFIX.length).split('.')) {
		if (!entry) continue;
		if (!/^[0-9a-z]{2,15}$/.test(entry)) throw new Error('badShare');
		const t = parseInt(entry[0], 36);
		let id = 0n;
		for (const ch of entry.slice(1)) id = id * 36n + BigInt(parseInt(ch, 36));
		const key = `${t}-${id}`;
		if (seen.has(key)) continue;
		seen.add(key);
		out.push({ t, id: id.toString() });
	}
	if (!out.length) throw new Error('badShare');
	return out;
}
