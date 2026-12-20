// Runs in <head> before the app starts: apply "Disable animations" and the saved
// theme as early as possible, so the loading screen is static and in the theme colours. The setting is read from IndexedDB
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
			const store = db.transaction('settings', 'readonly').objectStore('settings');
			const get = store.get('noAnimations');
			get.onsuccess = function () {
				if (get.result && get.result.value === true) document.documentElement.classList.add('no-anim');
			};
			// Saved theme: the loading screen shows in the theme colours at once
			const theme = store.get('theme');
			theme.onsuccess = function () {
				const name = theme.result && theme.result.value;
				if (typeof name === 'string' && /^[a-z]+$/.test(name)) document.documentElement.dataset.theme = name;
			};
			get.transaction.oncomplete = function () { db.close(); };
		} catch (e) { db.close(); }
	};
})();
