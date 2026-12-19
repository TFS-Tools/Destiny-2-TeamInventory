/*********************************************************************************/
/* Player loading and slim player model                                          */
/*********************************************************************************/

import * as C from './config.js';
import { api, BungieError } from './bungie.js';

// ItemState bits
const ITEM_STATE_MASTERWORK = 4;
const ITEM_STATE_CRAFTED = 8;

export const LOAD_STEPS = 6; // 3 requests, each "sent" and "received"

function formatBungieName(name, code) {
	if (!name) return '';
	return code ? `${name}#${String(code).padStart(4, '0')}` : name;
}

// Choose the active profile of a cross-save account (most recently played).
export function pickProfile(profiles) {
	if (!profiles || profiles.length === 0) return null;
	const active = profiles.filter(p => !p.isOverridden);
	const list = active.length ? active : profiles;
	return [...list].sort((a, b) => String(b.dateLastPlayed || '').localeCompare(String(a.dateLastPlayed || '')))[0];
}

function normalizeItem(raw, components, defs, equipped) {
	const def = defs.items[raw.itemHash];
	if (!def) return null;
	const instance = raw.itemInstanceId ? components.instances[raw.itemInstanceId] : null;
	const item = {
		h: raw.itemHash,
		id: raw.itemInstanceId || '',
		p: instance?.primaryStat?.value ?? 0,
		dt: instance?.damageTypeHash ?? 0,
		gt: instance?.gearTier ?? 0,
		eq: equipped ? 1 : 0
	};
	if (raw.state & ITEM_STATE_MASTERWORK) item.mw = 1;
	if (raw.state & ITEM_STATE_CRAFTED) item.cr = 1;
	if (instance?.energy?.energyCapacity) item.cap = instance.energy.energyCapacity;

	// Item details: stat values {statHash: value} (component 304)
	const stats = raw.itemInstanceId ? components.stats[raw.itemInstanceId]?.stats : null;
	if (stats) {
		item.st = {};
		for (const [hash, stat] of Object.entries(stats)) if (Number(hash) !== C.POWER_STAT) item.st[hash] = stat.value;
	}

	const sockets = raw.itemInstanceId ? components.sockets[raw.itemInstanceId]?.sockets : null;
	// Item details: plug of each socket (0 = empty or hidden), index = socket index
	if (sockets) item.pl = sockets.map(s => (s.isVisible === false || !s.plugHash) ? 0 : s.plugHash);
	if (sockets && C.ARMOR_BUCKETS.includes(def.b)) {
		for (let index = 0; index < sockets.length; index++) {
			const plugHash = sockets[index].plugHash;
			const plug = plugHash ? defs.plugs[plugHash] : null;
			if (!plug) continue;
			if (plug.k === 'a' && !item.arch) item.arch = plugHash;
			else if (plug.k === 'g' && !plug.e && !item.mod) item.mod = plugHash;
			else if (plug.k === 't' && !plug.e && !item.tune) item.tune = plugHash;
		}
	}
	return item;
}

function mergeCollectibles(target, source) {
	if (!source) return;
	for (const [hash, value] of Object.entries(source)) {
		// Acquired on one character = acquired. AND keeps the "not acquired" bit only if all have it.
		target[hash] = target[hash] === undefined ? value.state : (target[hash] & value.state);
	}
}

function normalizeRecord(record) {
	return {
		s: record.state ?? 0,
		o: (record.objectives || []).map(o => [o.progress ?? 0, o.completionValue ?? 0, o.complete ? 1 : 0])
	};
}

/**
 * Build the slim player model from the API responses.
 */
export function buildPlayer({ profile, userInfo, avatar, defs }) {
	const characterIds = profile.profile?.data?.characterIds || [];
	const charactersData = profile.characters?.data || {};
	const inventories = profile.characterInventories?.data;
	const equipment = profile.characterEquipment?.data || {};
	const components = {
		instances: profile.itemComponents?.instances?.data || {},
		sockets: profile.itemComponents?.sockets?.data || {},
		stats: profile.itemComponents?.stats?.data || {}
	};

	const characters = characterIds
		.filter(id => charactersData[id])
		.map(id => {
			const c = charactersData[id];
			const equipped = (equipment[id]?.items || []).map(raw => normalizeItem(raw, components, defs, true)).filter(Boolean);
			const inventory = (inventories?.[id]?.items || []).map(raw => normalizeItem(raw, components, defs, false)).filter(Boolean);
			return {
				id,
				c: c.classType,
				light: c.light,
				emblem: c.emblemBackgroundPath || '',
				stats: c.stats || {},
				last: c.dateLastPlayed || '',
				equipped,
				inventory
			};
		})
		.sort((a, b) => C.CLASS_ORDER.indexOf(a.c) - C.CLASS_ORDER.indexOf(b.c) || b.last.localeCompare(a.last));

	const vault = (profile.profileInventory?.data?.items || [])
		.map(raw => normalizeItem(raw, components, defs, false))
		.filter(Boolean);

	// Collectibles: keep only the ones of the exotic collection.
	const allCollectibles = {};
	mergeCollectibles(allCollectibles, profile.profileCollectibles?.data?.collectibles);
	for (const id of characterIds) mergeCollectibles(allCollectibles, profile.characterCollectibles?.data?.[id]?.collectibles);
	const collectibles = {};
	for (const group of [...defs.exoticWeapons, ...defs.exoticArmor]) {
		for (const hash of group.cols) {
			if (allCollectibles[hash] !== undefined) collectibles[hash] = allCollectibles[hash];
		}
	}

	// Catalyst records.
	const catalysts = {};
	const profileRecords = profile.profileRecords?.data?.records || {};
	for (const hash of defs.catalystRecords) {
		let record = profileRecords[hash];
		if (!record) {
			for (const id of characterIds) {
				record = profile.characterRecords?.data?.[id]?.records?.[hash];
				if (record) break;
			}
		}
		if (record) catalysts[hash] = normalizeRecord(record);
	}

	return {
		v: C.PLAYER_MODEL_VERSION,
		dv: defs.version || '',          // manifest version used to build this model
		membershipId: userInfo.membershipId,
		membershipType: userInfo.membershipType,
		displayName: userInfo.displayName || userInfo.bungieGlobalDisplayName || '',
		bungieName: formatBungieName(userInfo.bungieGlobalDisplayName, userInfo.bungieGlobalDisplayNameCode),
		avatar: avatar || '',
		platforms: userInfo.applicableMembershipTypes || [userInfo.membershipType],
		privateInventory: !inventories,
		collectiblesHidden: !profile.profileCollectibles?.data,
		updatedAt: Date.now(),
		characters,
		vault,
		collectibles,
		catalysts
	};
}

/**
 * Load a player from Bungie.net.
 * onStep(step, total) reports progress (6 steps).
 */
export async function loadPlayer(membershipId, membershipType, defs, { onStep } = {}) {
	let step = 0;
	const tick = () => { step++; onStep?.(step, LOAD_STEPS); };
	const tracked = (promise) => { tick(); return promise.finally(tick); };

	const type = membershipType || -1;
	const [linked, memberships] = await Promise.all([
		tracked(api.linkedProfiles(type, membershipId)),
		tracked(api.membershipsById(membershipId).catch(() => null))
	]);

	const chosen = pickProfile(linked.profiles);
	if (!chosen) {
		throw new BungieError('No Destiny 2 profile found for this account.', { status: 'DestinyAccountNotFound' });
	}

	const profile = await tracked(api.profile(chosen.membershipType, chosen.membershipId, C.PROFILE_COMPONENTS));
	const userInfo = { ...chosen, ...(profile.profile?.data?.userInfo || {}) };
	const avatarPath = memberships?.bungieNetUser?.profilePicturePath;
	const avatar = avatarPath ? (avatarPath.startsWith('http') ? avatarPath : C.BNET + avatarPath) : '';

	return buildPlayer({ profile, userInfo, avatar, defs });
}

/* Helpers for the views */

// Item hashes the player has (characters, equipped, vault). Cached per player object.
const ownedCache = new WeakMap();
function ownedHashes(player) {
	let owned = ownedCache.get(player);
	if (!owned) {
		owned = new Set();
		for (const item of player.vault || []) owned.add(item.h);
		for (const c of player.characters || []) {
			for (const item of c.equipped || []) owned.add(item.h);
			for (const item of c.inventory || []) owned.add(item.h);
		}
		ownedCache.set(player, owned);
	}
	return owned;
}

/**
 * Collected = collection entry acquired, OR the item is in the inventory / vault,
 * OR its catalyst is unlocked. Bungie keeps many old collection entries hidden and
 * "not acquired" (states 5, 69, 85) for weapons the player owns.
 */
export function isCollected(player, group) {
	const byCollection = player.collectibles && group.cols.some(hash => {
		const state = player.collectibles[hash];
		return state !== undefined && (state & C.COLLECTIBLE_NOT_ACQUIRED) === 0;
	});
	if (byCollection) return true;
	if (ownedHashes(player).has(group.h)) return true;
	const record = group.cat ? player.catalysts?.[group.cat] : null;
	return Boolean(record && (record.s & (C.RECORD_OBSCURED | C.RECORD_INVISIBLE)) === 0);
}

// Returns catalyst progress in percent (0–100), or null if there is no data.
export function catalystProgress(player, recordHash) {
	const record = recordHash ? player.catalysts?.[recordHash] : null;
	if (!record) return null;
	if ((record.s & C.RECORD_OBJECTIVE_NOT_COMPLETED) === 0) return 100;
	const objectives = record.o.filter(o => o[1] > 0);
	if (objectives.length === 0) return 0;
	// Completed steps (for example "catalyst found") do not count.
	// The progress comes from the open objectives (for example kills).
	const open = objectives.filter(([progress, completion, complete]) => !complete && progress < completion);
	if (open.length === 0) return 100;
	const progress = open.reduce((acc, o) => acc + Math.max(0, o[0]), 0);
	const completion = open.reduce((acc, o) => acc + o[1], 0);
	return Math.min(99, Math.floor((progress / completion) * 100));
}

export function primaryPlatform(player) {
	return player.membershipType;
}
