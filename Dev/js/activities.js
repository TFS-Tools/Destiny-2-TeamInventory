/*********************************************************************************/
/* Activity statistics: raids, dungeons, PvP, Gambit, Trials                     */
/*********************************************************************************/

/**
 * aggregate: [{ hash, completions }] (all characters of one player)
 * activityDefs: { hash: { n: name (without version suffix), k: 'r' raid | 'd' dungeon } }
 * Returns one row per raid / dungeon name; versions with the same name add up.
 */
export function groupActivities(aggregate, activityDefs) {
	const totals = { r: new Map(), d: new Map() };
	for (const def of Object.values(activityDefs)) {
		if (totals[def.k] && !totals[def.k].has(def.n)) totals[def.k].set(def.n, 0);
	}
	for (const { hash, completions } of aggregate) {
		const def = activityDefs[hash];
		if (!def || !totals[def.k]) continue;
		totals[def.k].set(def.n, totals[def.k].get(def.n) + (completions || 0));
	}
	const rows = (map) => [...map].map(([name, completions]) => ({ name, completions }))
		.sort((a, b) => a.name.localeCompare(b.name));
	return { raids: rows(totals.r), dungeons: rows(totals.d) };
}

/**
 * PvP, Gambit and Trials modes of the activity cards: [mode type, key in the answer
 * of the historical stats endpoint]. The names come from the manifest (defs.modes).
 */
export const PVP_MODES = [
	[10, 'control'], [12, 'clash'], [48, 'rumble'], [37, 'survival'], [80, 'elimination'],
	[59, 'showdown'], [19, 'ironBanner'], [84, 'trials_of_osiris'], [39, 'trialsofthenine'],
	[63, 'pvecomp_gambit']
];

/** historical stats answer -> [{ mode, name, wins }] in the order of PVP_MODES. */
export function pvpRows(hist, modeNames) {
	return PVP_MODES.map(([mode, key]) => ({
		mode,
		name: modeNames[mode] || key,
		wins: hist?.[key]?.allTime?.activitiesWon?.basic?.value || 0
	}));
}
