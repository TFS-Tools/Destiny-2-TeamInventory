/*********************************************************************************/
/* Activity stats loader (activity cards): raid / dungeon completions of all     */
/* characters, PvP / Gambit / Trials wins. Cache: memory + IndexedDB, 1 hour.    */
/* Loads only when an activity screen shows; 2 players at the same time.        */
/*********************************************************************************/

import * as db from './db.js';
import { api } from './bungie.js';
import { state } from './state.js';
import { PVP_MODES, pvpRows } from './activities.js';

const TTL = 60 * 60 * 1000;
const memory = new Map();   // membershipId -> { at, agg: [{ hash, completions }], pvp: [...], error }
const waiting = [];
const queued = new Set();
let running = 0;

export const get = (player) => memory.get(player.membershipId) || null;

async function fetchStats(player) {
	const key = 'act-' + player.membershipId;
	const cached = await db.getMeta(key);
	if (cached && Date.now() - cached.at < TTL) return cached;
	const results = await Promise.allSettled(player.characters.map(c =>
		api.aggregateActivityStats(player.membershipType, player.membershipId, c.id)));
	const totals = new Map();
	const known = state.defs?.activities || {};
	for (const result of results) {
		if (result.status !== 'fulfilled') continue;
		for (const act of result.value.activities || []) {
			if (!known[act.activityHash]) continue; // keep only raids and dungeons
			const n = act.values?.activityCompletions?.basic?.value || 0;
			totals.set(act.activityHash, (totals.get(act.activityHash) || 0) + n);
		}
	}
	let hist = null;
	try {
		hist = await api.historicalStats(player.membershipType, player.membershipId, PVP_MODES.map(([mode]) => mode));
	} catch (error) {
		console.warn('PvP stats failed:', error);
	}
	const data = {
		at: Date.now(),
		agg: [...totals].map(([hash, completions]) => ({ hash, completions })),
		pvp: hist ? pvpRows(hist, {}) : null,
		error: results.every(r => r.status === 'rejected') && !hist
	};
	if (!data.error) await db.setMeta(key, data);
	return data;
}

/** Ask for the stats of these players; onLoaded(player) runs after each one. */
export function request(players, onLoaded) {
	for (const player of players) {
		const have = memory.get(player.membershipId);
		if (have && Date.now() - have.at < TTL) continue;
		if (queued.has(player.membershipId)) continue;
		queued.add(player.membershipId);
		waiting.push({ player, onLoaded });
	}
	pump();
}

function pump() {
	while (running < 2 && waiting.length) {
		const { player, onLoaded } = waiting.shift();
		running++;
		fetchStats(player)
			.catch(error => ({ at: Date.now(), agg: [], pvp: null, error: true, message: error.message }))
			.then(data => {
				memory.set(player.membershipId, data);
				queued.delete(player.membershipId);
				running--;
				onLoaded(player);
				pump();
			});
	}
}
