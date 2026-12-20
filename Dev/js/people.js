/*********************************************************************************/
/* Player sources for the screens                                                */
/*                                                                               */
/* self = the profile of the logged-in Bungie.net account (only with login).     */
/* Bookmark rows = self first, then the bookmarks; fireteam rows = self first,   */
/* then the other members. A player shows only once.                             */
/*********************************************************************************/

import { PLAYER_STALE_MS } from './config.js';
import * as db from './db.js';
import { state, whenDefs } from './state.js';
import * as auth from './auth.js';
import { api } from './bungie.js';
import { loadPlayer, pickProfile } from './player.js';

let self = null;          // player model of the logged-in user
let loading = null;       // running load (promise)
const listeners = [];

export const getSelf = () => (auth.isLoggedIn() ? self : null);
export const isSelf = (player) => !!player && !!getSelf() && player.membershipId === self.membershipId;
const stale = (player) => !player || Date.now() - (player.updatedAt || 0) > PLAYER_STALE_MS;

/** listener() runs when self changes (login, logout, new data). */
export function onSelfChange(listener) { listeners.push(listener); }
const emit = () => { for (const listener of listeners) listener(); };

/**
 * Load self: from IndexedDB, and from Bungie when the data is older than 5 minutes
 * (or force). Without login self is null.
 */
export async function loadSelf({ force = false } = {}) {
	if (!auth.isLoggedIn()) {
		if (self) { self = null; emit(); }
		return null;
	}
	const bnetId = auth.getMembershipId();
	if (!self) {
		const cached = await db.getMeta('self');
		if (cached?.bnet === bnetId && cached.player) { self = cached.player; emit(); }
	}
	if (!force && !stale(self)) return self;
	if (loading) return loading;
	loading = (async () => {
		try {
			const linked = await api.linkedProfiles(254, bnetId);
			const me = pickProfile(linked.profiles);
			if (!me) return self;
			const defs = await whenDefs();
			const player = await loadPlayer(me.membershipId, me.membershipType, defs);
			if (auth.getMembershipId() !== bnetId) return null; // logged out while it loaded
			self = player;
			await db.setMeta('self', { bnet: bnetId, player });
			emit();
		} catch (error) {
			console.warn('Could not load the logged-in player:', error);
		} finally {
			loading = null;
		}
		return self;
	})();
	return loading;
}

/** Self first (only with login), then the other players, without duplicates. */
export function withSelfFirst(players) {
	const me = getSelf();
	if (!me) return players;
	return [me, ...players.filter(p => p.membershipId !== me.membershipId)];
}

export const bookmarkRows = () => withSelfFirst([...state.players.values()]);

/** Any loaded player by membership id: bookmarks, self, then extra sources. */
export function findPlayer(id, ...sources) {
	if (state.players.has(id)) return state.players.get(id);
	if (getSelf()?.membershipId === id) return self;
	for (const source of sources) {
		const player = source(id);
		if (player) return player;
	}
	return null;
}
