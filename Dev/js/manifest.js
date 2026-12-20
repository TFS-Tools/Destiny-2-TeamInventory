/*********************************************************************************/
/* Manifest: version check and slim definitions                                  */
/*********************************************************************************/

import * as C from './config.js';
import * as db from './db.js';
import { api } from './bungie.js';

const TABLES = [
	'DestinyInventoryItemDefinition',
	'DestinyStatDefinition',
	'DestinyInventoryBucketDefinition',
	'DestinyDamageTypeDefinition',
	'DestinyClassDefinition',
	'DestinyRecordDefinition',
	'DestinyPresentationNodeDefinition',
	'DestinyStatGroupDefinition',
	'DestinySocketCategoryDefinition',
	'DestinySandboxPerkDefinition',
	'DestinyActivityDefinition',      // raids and dungeons (activity cards)
	'DestinyActivityModeDefinition',  // PvP / Gambit / Trials mode names
	'DestinyCollectibleDefinition',   // shader sources ("Source: ...")
	'DestinyEquipableItemSetDefinition' // armor sets (2- and 4-piece bonus perks)
];

const WORKER_CONSTANTS = {
	BUCKETS: C.BUCKETS,
	WEAPON_BUCKETS: C.WEAPON_BUCKETS,
	ARMOR_BUCKETS: C.ARMOR_BUCKETS,
	CHAR_STAT_ORDER: C.CHAR_STAT_ORDER,
	POWER_STAT: C.POWER_STAT,
	CATALYST_ROOT_NODE: C.CATALYST_ROOT_NODE
};

// Runs the manifest worker. Returns { promise, cancel }.
function runWorker(paths, onProgress) {
	const worker = new Worker(new URL('./manifest-worker.js', import.meta.url));
	let rejectFn;
	const promise = new Promise((resolve, reject) => {
		rejectFn = reject;
		worker.onmessage = (event) => {
			const msg = event.data;
			if (msg.type === 'progress' || msg.type === 'status') {
				onProgress?.(msg);
			} else if (msg.type === 'done') {
				worker.terminate();
				resolve(msg.defs);
			} else if (msg.type === 'error') {
				worker.terminate();
				reject(new Error(msg.message));
			}
		};
		worker.onerror = (event) => {
			worker.terminate();
			reject(new Error(event.message || 'Manifest worker failed'));
		};
		worker.postMessage({ paths, constants: WORKER_CONSTANTS });
	});
	const cancel = () => {
		worker.terminate();
		const error = new Error('Manifest update cancelled');
		error.name = 'AbortError';
		rejectFn(error);
	};
	return { promise, cancel };
}

async function loadVendorNames(lang) {
	const names = {};
	const entries = Object.entries(C.VENDOR_HASHES);
	const results = await Promise.allSettled(entries.map(([, hash]) => api.entity('DestinyVendorDefinition', hash, lang)));
	results.forEach((result, index) => {
		if (result.status === 'fulfilled') names[entries[index][0]] = result.value.displayProperties.name;
	});
	return names;
}

/**
 * Fast check (one small request): which definitions can the app use now,
 * and must it build new ones?
 * Returns { defs, manifest, upToDate, offline }.
 *  - defs:     stored definitions (any version / language) or null
 *  - upToDate: stored definitions match the current manifest and language
 *  - offline:  Bungie.net is not available; the app uses the stored data
 * Throws when Bungie.net is not available and nothing is stored.
 */
export async function checkDefinitions(lang) {
	const cached = await db.getDefs();
	const usable = cached && cached.model === C.DEFS_MODEL_VERSION ? cached : null;
	let manifest;
	try {
		manifest = await api.manifest();
	} catch (error) {
		if (usable) return { defs: usable, manifest: null, upToDate: true, offline: true };
		throw error;
	}
	const upToDate = !!usable && usable.version === manifest.version && usable.lang === lang;
	return { defs: usable, manifest, upToDate, offline: false };
}

let currentJob = null;

/** Stop a running background build (nothing is stored). */
export function cancelUpdate() {
	currentJob?.cancel();
	currentJob = null;
}

/** True while a background build runs. */
export function isUpdating() {
	return currentJob !== null;
}

/**
 * Build new definitions in the background (download + worker) and store them.
 * A new call cancels a running build (for example after a language change).
 * Returns a promise for the new definitions. A cancelled build rejects with
 * an error named 'AbortError'.
 */
export function updateDefinitions(manifest, lang, onProgress) {
	currentJob?.cancel();

	const langPaths = manifest.jsonWorldComponentContentPaths[lang] || manifest.jsonWorldComponentContentPaths.en;
	const paths = {};
	for (const name of TABLES) {
		if (langPaths[name]) paths[name] = langPaths[name];
	}

	const worker = runWorker(paths, onProgress);
	const job = { cancelled: false, cancel: () => { job.cancelled = true; worker.cancel(); } };
	currentJob = job;

	return (async () => {
		try {
			const [defs, vendors] = await Promise.all([worker.promise, loadVendorNames(lang)]);
			if (job.cancelled) throw Object.assign(new Error('Manifest update cancelled'), { name: 'AbortError' });
			defs.vendors = vendors;
			defs.version = manifest.version;
			defs.lang = lang;
			defs.model = C.DEFS_MODEL_VERSION;
			defs.builtAt = Date.now();
			await db.saveDefs(defs);
			return defs;
		} finally {
			if (currentJob === job) currentJob = null;
		}
	})();
}
