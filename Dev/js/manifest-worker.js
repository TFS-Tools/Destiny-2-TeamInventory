/*********************************************************************************/
/* Manifest worker                                                               */
/*                                                                               */
/* Downloads the manifest tables, keeps only the data that the app uses and      */
/* sends a slim definition object back to the page. The full item table is       */
/* about 200 MB. The slim result is about 2 MB.                                  */
/*********************************************************************************/

/* eslint-env worker */

const BNET = 'https://www.bungie.net';
const EMPTY_PLUG_HASHES = new Set([1980618587, 2121121504]); // Empty Mod Socket, Empty Tuning Mod Socket
// Socket categories with mods or cosmetics: their initial plug is an "empty" or "default" plug.
const MOD_AND_COSMETIC_CATS = new Set([590099826, 2685412949, 1926152773, 2048875504, 3583996951]);
// Plug categories that the item details do not show (trackers, empty crafting sockets, armor upgrade).
const HIDDEN_PLUG_PREFIXES = [
	'v400.plugs.weapons.masterworks.trackers', // kill trackers
	'crafting.plugs.weapons.mods.',            // empty crafting sockets (enhance, level boost)
	'v460.plugs.armor.masterworks',            // "Upgrade Armor"
	'weapon_tiering.plugs.mods.enhancers'      // "Gear Tier Upgrade"
];

function isHiddenPlug(def, initialPlugs, emptyIcons) {
	const pc = def.plug.plugCategoryIdentifier || '';
	const name = (def.displayProperties && def.displayProperties.name) || '';
	if (EMPTY_PLUG_HASHES.has(def.hash) || def.plug.isDummyPlug === true) return true;
	if (pc === 'deprecated' || name.startsWith('~')) return true; // old or internal plugs
	// The many "Empty Mod Socket" plugs (one per slot and season) share one icon.
	if (pc.startsWith('enhancements.') && emptyIcons.has(def.displayProperties.icon)) return true;
	if (/(^|[._])empty([._]|$)/.test(pc)) return true;
	if (HIDDEN_PLUG_PREFIXES.some(prefix => pc.startsWith(prefix))) return true;
	// Initial plug of a mod or cosmetic socket: "Empty Mod Socket", "Default Shader" and so on.
	// Weapon masterworks start with a real tier-1 plug: keep them.
	return initialPlugs.has(def.hash) && !pc.includes('masterworks');
}

self.onmessage = async (event) => {
	const { paths, constants } = event.data;
	try {
		const tables = {};
		const order = Object.keys(paths).sort((a, b) =>
			(a === 'DestinyInventoryItemDefinition') - (b === 'DestinyInventoryItemDefinition'));
		for (const name of order) {
			tables[name] = await fetchJson(BNET + paths[name], name === 'DestinyInventoryItemDefinition');
		}
		self.postMessage({ type: 'status', step: 'processing' });
		const defs = buildDefinitions(tables, constants);
		self.postMessage({ type: 'done', defs });
	} catch (error) {
		self.postMessage({ type: 'error', message: error && error.message ? error.message : String(error) });
	}
};

async function fetchJson(url, reportProgress) {
	const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
	if (!response.ok) throw new Error('Manifest download failed (HTTP ' + response.status + ')');
	if (!reportProgress || !response.body) return response.json();

	const reader = response.body.getReader();
	const chunks = [];
	let received = 0;
	let lastReport = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		chunks.push(value);
		received += value.length;
		if (received - lastReport > 2 * 1024 * 1024) {
			lastReport = received;
			self.postMessage({ type: 'progress', mb: Math.round(received / 1048576) });
		}
	}
	return new Response(new Blob(chunks)).json();
}

function trimText(text, max = 240) {
	if (!text) return '';
	return text.length > max ? text.slice(0, max - 1) + '…' : text;
}

function colorToHex(color) {
	if (!color) return '';
	const hex = v => Number(v || 0).toString(16).padStart(2, '0');
	return '#' + hex(color.red) + hex(color.green) + hex(color.blue);
}

function buildDefinitions(tables, C) {
	const items = tables.DestinyInventoryItemDefinition;
	const stats = tables.DestinyStatDefinition;
	const buckets = tables.DestinyInventoryBucketDefinition;
	const damageTypes = tables.DestinyDamageTypeDefinition;
	const classes = tables.DestinyClassDefinition;
	const records = tables.DestinyRecordDefinition;
	const nodes = tables.DestinyPresentationNodeDefinition || {};
	const statGroups = tables.DestinyStatGroupDefinition || {};
	const socketCategories = tables.DestinySocketCategoryDefinition || {};
	const sandboxPerks = tables.DestinySandboxPerkDefinition || {};
	const collectibles = tables.DestinyCollectibleDefinition || {};
	const itemSets = tables.DestinyEquipableItemSetDefinition || {};
	const usedPlugStats = new Set();

	const bucketSet = new Set(C.BUCKETS);
	const weaponBuckets = new Set(C.WEAPON_BUCKETS);
	const armorBuckets = new Set(C.ARMOR_BUCKETS);

	const out = {
		items: {},
		plugs: {},
		stats: {},
		buckets: {},
		damageTypes: {},
		classes: {},
		tierNames: {},
		statGroups: {},   // hash -> [[statHash, maximum, numeric], ...] in display order
		socketCats: {},   // hash -> { n: name, s: categoryStyle }
		sets: {},         // armor set hash -> { n: name, p: [[pieces, perk name, perk text], ...] }
		exoticWeapons: [],
		exoticArmor: [],
		catalystRecords: [],
		activities: {},   // raid / dungeon hash -> { n: name without version, k: 'r' | 'd' }
		modes: {}         // activity mode type -> name (PvP, Gambit, Trials)
	};

	/* Raids and dungeons (activity cards): all versions (normal, master ...) share one name */
	const ACTIVITY_KINDS = { 2043403989: 'r', 608898761: 'd' }; // activity types Raid, Dungeon
	const NOT_RAID_DESTINATIONS = new Set([3789736692]); // Pantheon and "Featured" raid playlists
	for (const act of Object.values(tables.DestinyActivityDefinition || {})) {
		const kind = !NOT_RAID_DESTINATIONS.has(act.destinationHash) && ACTIVITY_KINDS[act.activityTypeHash];
		const name = (act.originalDisplayProperties && act.originalDisplayProperties.name) ||
			(act.displayProperties && act.displayProperties.name) || '';
		const base = name.replace(/:.*$/, '').replace(/\s*\(.*\)\s*$/, '').trim();
		if (kind && base && !act.redacted) out.activities[act.hash] = { n: base, k: kind };
	}
	for (const mode of Object.values(tables.DestinyActivityModeDefinition || {})) {
		const name = mode.displayProperties && mode.displayProperties.name;
		if (name && mode.modeType !== undefined && !out.modes[mode.modeType]) out.modes[mode.modeType] = name;
	}

	/* Stats */
	for (const hash of [...C.CHAR_STAT_ORDER, C.POWER_STAT]) {
		const s = stats[hash];
		if (!s) continue;
		out.stats[hash] = { n: s.displayProperties.name, d: trimText(s.displayProperties.description), i: s.displayProperties.icon || '' };
	}

	/* Buckets */
	for (const hash of C.BUCKETS) {
		const b = buckets[hash];
		out.buckets[hash] = b ? b.displayProperties.name : '';
	}

	/* Damage types */
	for (const d of Object.values(damageTypes)) {
		const icon = d.transparentIconPath || d.displayProperties.icon || '';
		out.damageTypes[d.hash] = { n: d.displayProperties.name, i: icon, e: d.enumValue, c: colorToHex(d.color) };
	}

	/* Classes */
	for (const c of Object.values(classes)) {
		out.classes[c.classType] = c.displayProperties.name;
	}

	/* Items (weapons and armor) and plugs (mods, archetypes) */
	const usedStatGroups = new Set();
	const usedSocketCats = new Set();
	const initialPlugs = new Set();
	const emptyIcons = new Set();
	for (const def of Object.values(items)) {
		const sockets = def.sockets;
		if (!sockets || !sockets.socketCategories || !bucketSet.has(def.inventory && def.inventory.bucketTypeHash)) continue;
		for (const cat of sockets.socketCategories) {
			if (!MOD_AND_COSMETIC_CATS.has(cat.socketCategoryHash)) continue;
			for (const index of cat.socketIndexes) {
				const entry = sockets.socketEntries[index];
				if (entry && entry.singleInitialItemHash) initialPlugs.add(entry.singleInitialItemHash);
			}
		}
	}
	for (const hash of [...EMPTY_PLUG_HASHES, ...initialPlugs]) {
		const plug = items[hash];
		const pc = plug && plug.plug && plug.plug.plugCategoryIdentifier;
		if (pc && pc.startsWith('enhancements.') && plug.displayProperties.icon) emptyIcons.add(plug.displayProperties.icon);
	}
	for (const def of Object.values(items)) {
		if (def.redacted || def.blacklisted) continue;
		const dp = def.displayProperties || {};
		const bucket = def.inventory && def.inventory.bucketTypeHash;

		if (bucketSet.has(bucket) && def.equippingBlock) {
			const tierType = def.inventory.tierType;
			const entry = {
				n: dp.name || '',
				i: dp.icon || '',
				t: def.itemTypeDisplayName || '',
				b: bucket,
				r: tierType,
				c: def.classType,
				w: def.iconWatermark || ''
			};
			if (def.flavorText) entry.f = trimText(def.flavorText, 400);
			const sg = def.stats && def.stats.statGroupHash;
			if (sg) { entry.sg = sg; usedStatGroups.add(sg); }
			// Socket categories: [[categoryHash, [socketIndex, ...]], ...]
			const cats = (def.sockets && def.sockets.socketCategories) || [];
			if (cats.length) {
				entry.sc = cats.map(c => [c.socketCategoryHash, c.socketIndexes]);
				for (const c of cats) usedSocketCats.add(c.socketCategoryHash);
			}
			out.items[def.hash] = entry;
			if (tierType && def.inventory.tierTypeName && !out.tierNames[tierType]) {
				out.tierNames[tierType] = def.inventory.tierTypeName;
			}
			continue;
		}

		const pc = def.plug && def.plug.plugCategoryIdentifier;
		if (!pc) continue;
		let kind = '';
		if (pc === 'armor_archetypes') kind = 'a';
		else if (pc === 'enhancements.v2_general') kind = 'g';
		else if (pc.startsWith('core.gear_systems.armor_tiering.plugs.tuning')) kind = 't';
		else if (pc.startsWith('enhancements.')) kind = 'm';
		else if (pc.startsWith('v400.plugs.weapons.masterworks.stat')) kind = 'w'; // weapon masterwork (god-roll level)
		// All other plugs (perks, frames, masterworks, mods, shaders, ornaments):
		// only with a name, for the item details.
		if (!kind && !dp.name) continue;
		const plug = {
			n: dp.name || '',
			i: dp.icon || '',
			d: trimText(dp.description, kind ? 240 : 200),
			k: kind,
			e: isHiddenPlug(def, initialPlugs, emptyIcons) ? 1 : 0
		};
		if (!plug.e) {
			if (def.itemTypeDisplayName) plug.y = def.itemTypeDisplayName; // e.g. "Barrel", "Shader"
			// The effect of mods and many perks is in their sandbox perks, not in the plug text.
			const effects = [];
			for (const perk of def.perks || []) {
				if (perk.perkVisibility !== 0) continue; // 0 = visible
				const text = sandboxPerks[perk.perkHash] && sandboxPerks[perk.perkHash].displayProperties.description;
				if (text && text !== dp.description && !effects.includes(text)) effects.push(text);
			}
			if (effects.length) plug.x = trimText(effects.join('\n'), 360);
			// Stat bonuses, e.g. +10 Stability (only the ones that are always active)
			const bonus = (def.investmentStats || []).filter(s => s.value && !s.isConditionallyActive).map(s => [s.statTypeHash, s.value]);
			if (bonus.length) { plug.s = bonus; for (const [h] of bonus) usedPlugStats.add(h); }
			// Shader: where to get it (collectible source text, e.g. "Source: Eververse")
			if (pc === 'shader') {
				const source = def.collectibleHash && collectibles[def.collectibleHash] && collectibles[def.collectibleHash].sourceString;
				plug.o = source ? trimText(source, 200) : '';
			}
		}
		out.plugs[def.hash] = plug;
	}

	/* Armor sets: bonus perks for 2 and 4 equipped pieces; each piece knows its set (st) */
	for (const set of Object.values(itemSets)) {
		if (set.redacted || !set.setItems || !set.setItems.length) continue;
		const perks = (set.setPerks || []).map(p => {
			const perk = sandboxPerks[p.sandboxPerkHash];
			const dp = (perk && perk.displayProperties) || {};
			return [p.requiredSetCount, dp.name || '', trimText(dp.description, 320)];
		}).filter(p => p[1]);
		if (!perks.length) continue;
		out.sets[set.hash] = { n: (set.displayProperties && set.displayProperties.name) || '', p: perks };
		for (const hash of set.setItems) if (out.items[hash]) out.items[hash].st = set.hash;
	}

	/* Stat groups of weapons and armor (display order, maximum, numeric display) */
	for (const hash of usedStatGroups) {
		const group = statGroups[hash];
		if (!group) continue;
		out.statGroups[hash] = (group.scaledStats || []).map(s => [s.statHash, s.maximumValue || 100, s.displayAsNumeric ? 1 : 0]);
		for (const s of group.scaledStats || []) {
			const def = stats[s.statHash];
			if (def && !out.stats[s.statHash] && def.displayProperties.name) {
				out.stats[s.statHash] = { n: def.displayProperties.name, d: trimText(def.displayProperties.description), i: def.displayProperties.icon || '' };
			}
		}
	}

	/* Names of the stats that plugs change */
	for (const hash of usedPlugStats) {
		const def = stats[hash];
		if (def && !out.stats[hash] && def.displayProperties.name) {
			out.stats[hash] = { n: def.displayProperties.name, d: trimText(def.displayProperties.description), i: def.displayProperties.icon || '' };
		}
	}

	/* Socket categories (names like "Weapon Perks", "Armor Mods") */
	for (const hash of usedSocketCats) {
		const c = socketCategories[hash];
		if (c) out.socketCats[hash] = { n: (c.displayProperties && c.displayProperties.name) || '', s: c.categoryStyle || 0 };
	}

	/* Catalyst records: all records below the "Exotic Catalysts" presentation node */
	const catalystSet = new Set();
	const visited = new Set();
	const walk = (nodeHash) => {
		if (visited.has(nodeHash)) return;
		visited.add(nodeHash);
		const node = nodes[nodeHash];
		if (!node || !node.children) return;
		for (const r of node.children.records || []) catalystSet.add(r.recordHash);
		for (const n of node.children.presentationNodes || []) walk(n.presentationNodeHash);
	};
	walk(C.CATALYST_ROOT_NODE);

	// Some catalyst records share an objective. Keep all records per objective.
	const objectiveToRecords = new Map();
	for (const hash of catalystSet) {
		const record = records[hash];
		if (!record) continue;
		for (const objective of record.objectiveHashes || []) {
			if (!objectiveToRecords.has(objective)) objectiveToRecords.set(objective, []);
			objectiveToRecords.get(objective).push(hash);
		}
	}
	const recordName = hash => (records[hash] && records[hash].displayProperties && records[hash].displayProperties.name) || '';

	/* Exotic weapons */
	const weaponGroups = new Map();
	const usedRecords = new Set();
	const weaponDefs = Object.values(items).filter(def =>
		!def.redacted && def.collectibleHash && def.equippingBlock &&
		def.equippingBlock.uniqueLabel === 'exotic_weapon' &&
		weaponBuckets.has(def.inventory.bucketTypeHash));

	const findCatalystBySockets = (def) => {
		const weaponName = def.displayProperties.name;
		let fallback = 0;
		for (const entry of (def.sockets && def.sockets.socketEntries) || []) {
			const candidates = (entry.reusablePlugItems || []).map(p => p.plugItemHash);
			if (entry.singleInitialItemHash) candidates.push(entry.singleInitialItemHash);
			for (const plugHash of candidates) {
				const plug = items[plugHash];
				const objectives = plug && plug.objectives && plug.objectives.objectiveHashes;
				if (!objectives) continue;
				const plugName = plug.displayProperties.name;
				for (const objective of objectives) {
					const hashes = objectiveToRecords.get(objective);
					if (!hashes) continue;
					// Best match: record name = plug name, then record name contains weapon name.
					const exact = hashes.find(h => recordName(h) === plugName) ||
						hashes.find(h => weaponName && recordName(h).includes(weaponName));
					if (exact) return exact;
					if (!fallback) fallback = hashes[0];
				}
			}
		}
		return fallback;
	};

	for (const def of weaponDefs) {
		const name = def.displayProperties.name;
		const key = def.inventory.bucketTypeHash + '|' + name;
		let group = weaponGroups.get(key);
		if (!group) {
			group = {
				h: def.hash,
				n: name,
				i: def.displayProperties.icon || '',
				t: def.itemTypeDisplayName || '',
				b: def.inventory.bucketTypeHash,
				cols: [],
				cat: 0
			};
			weaponGroups.set(key, group);
		}
		group.cols.push(def.collectibleHash);
		if (!group.cat) {
			group.cat = findCatalystBySockets(def);
			if (group.cat) usedRecords.add(group.cat);
		}
	}

	// Fallback: the catalyst record name contains the weapon name (same language).
	const groupsByNameLength = [...weaponGroups.values()].sort((a, b) => b.n.length - a.n.length);
	for (const group of groupsByNameLength) {
		if (group.cat || !group.n) continue;
		for (const hash of catalystSet) {
			if (usedRecords.has(hash)) continue;
			const record = records[hash];
			if (record && record.displayProperties && record.displayProperties.name.includes(group.n)) {
				group.cat = hash;
				usedRecords.add(hash);
				break;
			}
		}
	}

	const byTypeThenName = (a, b) => a.t.localeCompare(b.t) || a.n.localeCompare(b.n);
	out.exoticWeapons = [...weaponGroups.values()].sort(byTypeThenName);
	out.catalystRecords = [...usedRecords];

	/* Exotic armor */
	const armorGroups = new Map();
	for (const def of Object.values(items)) {
		if (def.redacted || !def.collectibleHash || !def.equippingBlock) continue;
		if (def.equippingBlock.uniqueLabel !== 'exotic_armor') continue;
		const bucket = def.inventory.bucketTypeHash;
		if (!armorBuckets.has(bucket) || def.classType > 2) continue;
		const name = def.displayProperties.name;
		const key = bucket + '|' + def.classType + '|' + name;
		let group = armorGroups.get(key);
		if (!group) {
			group = {
				h: def.hash,
				n: name,
				i: def.displayProperties.icon || '',
				t: def.itemTypeDisplayName || '',
				b: bucket,
				c: def.classType,
				cols: []
			};
			armorGroups.set(key, group);
		}
		group.cols.push(def.collectibleHash);
	}
	out.exoticArmor = [...armorGroups.values()].sort((a, b) => a.n.localeCompare(b.n));

	return out;
}
