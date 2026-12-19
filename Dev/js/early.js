// Runs in <head> before the app starts: apply "Disable animations" as early as
// possible, so the loading screen is static. The setting is read from IndexedDB
// (no localStorage). The connection closes at once, so the app can open the database.
(function () {
	if (!window.indexedDB) return;
	let request;
	try { request = indexedDB.open('Destiny2TeamInventory'); } catch (e) { return; }
	// No database yet (first start): do not create one here.
	request.onupgradeneeded = function () { request.transaction.abort(); };
	request.onerror = function (event) { event.preventDefault(); };
	request.onsuccess = function () {
		const db = request.result;
		db.onversionchange = function () { db.close(); };
		try {
			if (!db.objectStoreNames.contains('settings')) { db.close(); return; }
			const get = db.transaction('settings', 'readonly').objectStore('settings').get('noAnimations');
			get.onsuccess = function () {
				if (get.result && get.result.value === true) document.documentElement.classList.add('no-anim');
			};
			get.transaction.oncomplete = function () { db.close(); };
		} catch (e) { db.close(); }
	};
})();
