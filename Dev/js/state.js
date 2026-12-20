/*********************************************************************************/
/* Shared app state                                                              */
/*********************************************************************************/

import { DEFAULT_SETTINGS } from './config.js';

export const state = {
	defs: null,                       // slim manifest definitions
	players: new Map(),               // membershipId -> player (insertion order = list order)
	currentId: null,                  // membershipId of the player in the main view
	settings: { ...DEFAULT_SETTINGS },
	loading: new Set(),               // membershipIds that load now
	wishlist: null                    // itemHash -> { perkHash: count } (community god rolls)
};

export function playerList() {
	return [...state.players.values()];
}

// Definitions can arrive later (background manifest download).
// whenDefs() waits until definitions exist.
const defsWaiters = [];

export function setDefs(defs) {
	state.defs = defs;
	if (defs) defsWaiters.splice(0).forEach(resolve => resolve(defs));
}

export function whenDefs() {
	return state.defs ? Promise.resolve(state.defs) : new Promise(resolve => defsWaiters.push(resolve));
}
