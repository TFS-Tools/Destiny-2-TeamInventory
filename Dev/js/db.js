/*********************************************************************************/
/* IndexedDB storage                                                             */
/*                                                                               */
/* Stores (version 2):                                                           */
/*   settings  {key, value}         user settings                                */
/*   meta      {key, value}         manifest version, language, misc             */
/*   defs      {key, data}          slim manifest definitions                    */
/*   players   {membershipId, ...}  slim player models                           */
/*   oauth     {id, data}           OAuth token                                  */
/*********************************************************************************/

const DB_NAME = 'Destiny2TeamInventory';
const DB_VERSION = 2;

let db = null;

function promisify(request) {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

export function openDatabase() {
	if (db) return Promise.resolve(db);
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB_NAME, DB_VERSION);
		request.onerror = () => reject(request.error);
		request.onblocked = () => reject(new Error('Database is blocked by another open tab.'));
		request.onupgradeneeded = (event) => {
			const upgradeDb = request.result;
			const oldVersion = event.oldVersion;
			// Version 1 had big, unsorted definition tables. Remove them.
			if (oldVersion > 0 && oldVersion < 2) {
				for (const name of ['definitions', 'manifestPaths', 'fireteam']) {
					if (upgradeDb.objectStoreNames.contains(name)) upgradeDb.deleteObjectStore(name);
				}
			}
			if (!upgradeDb.objectStoreNames.contains('settings')) upgradeDb.createObjectStore('settings', { keyPath: 'key' });
			if (!upgradeDb.objectStoreNames.contains('meta')) upgradeDb.createObjectStore('meta', { keyPath: 'key' });
			if (!upgradeDb.objectStoreNames.contains('defs')) upgradeDb.createObjectStore('defs', { keyPath: 'key' });
			if (!upgradeDb.objectStoreNames.contains('players')) upgradeDb.createObjectStore('players', { keyPath: 'membershipId' });
			if (!upgradeDb.objectStoreNames.contains('oauth')) upgradeDb.createObjectStore('oauth', { keyPath: 'id' });
		};
		request.onsuccess = () => {
			db = request.result;
			// Close the connection when a newer version opens in another tab.
			db.onversionchange = () => { db.close(); db = null; };
			resolve(db);
		};
	});
}

function store(name, mode = 'readonly') {
	if (!db) throw new Error('Database not initialized');
	return db.transaction(name, mode).objectStore(name);
}

async function txDone(name, mode, work) {
	if (!db) throw new Error('Database not initialized');
	const tx = db.transaction(name, mode);
	work(tx.objectStore(name));
	return new Promise((resolve, reject) => {
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error);
		tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
	});
}

/* Key-value stores (settings, meta) */

export async function getAllSettings() {
	const rows = await promisify(store('settings').getAll());
	return Object.fromEntries(rows.map(r => [r.key, r.value]));
}

export function setSetting(key, value) {
	return txDone('settings', 'readwrite', s => s.put({ key, value }));
}

export function deleteSetting(key) {
	return txDone('settings', 'readwrite', s => s.delete(key));
}

export async function getMeta(key) {
	const row = await promisify(store('meta').get(key));
	return row ? row.value : null;
}

export function setMeta(key, value) {
	return txDone('meta', 'readwrite', s => s.put({ key, value }));
}

/* Definitions */

export async function getDefs() {
	const row = await promisify(store('defs').get('current'));
	return row ? row.data : null;
}

export function saveDefs(data) {
	return txDone('defs', 'readwrite', s => s.put({ key: 'current', data }));
}

/* Players */

export async function getAllPlayers() {
	return promisify(store('players').getAll());
}

export function savePlayer(player) {
	if (!player || !player.membershipId) return Promise.reject(new Error('Invalid player data: missing membershipId'));
	return txDone('players', 'readwrite', s => s.put(player));
}

export function deletePlayer(membershipId) {
	return txDone('players', 'readwrite', s => s.delete(membershipId));
}

/* OAuth */

export async function getOAuthToken() {
	const row = await promisify(store('oauth').get('token'));
	return row ? row.data : null;
}

export function saveOAuthToken(token) {
	return txDone('oauth', 'readwrite', s => s.put({ id: 'token', data: token }));
}

export function deleteOAuthToken() {
	return txDone('oauth', 'readwrite', s => s.delete('token'));
}

/* Clear */

export async function clearAllData() {
	for (const name of ['settings', 'meta', 'defs', 'players', 'oauth']) {
		await txDone(name, 'readwrite', s => s.clear());
	}
	// Old versions used localStorage: remove what is left there.
	try { for (const key of ['d2ti-no-anim', 'd2ti-oauth-state', 'd2ti-oauth-result']) localStorage.removeItem(key); } catch { /* ignore */ }
}
