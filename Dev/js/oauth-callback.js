/*
 * OAuth redirect target (registered at Bungie.net for client 38180).
 * 1. Read "code" and "state" from the URL.
 * 2. Exchange the code for an access token.
 * 3. Send the result to the app window (same origin only) and close.
 */
function storeResult(result) {
	return new Promise(function (resolve) {
		let request;
		try { request = indexedDB.open('Destiny2TeamInventory'); } catch (e) { resolve(); return; }
		request.onupgradeneeded = function () { request.transaction.abort(); }; // no app database: do not create one
		request.onerror = function (event) { event.preventDefault(); resolve(); };
		request.onsuccess = function () {
			const db = request.result;
			try {
				const tx = db.transaction('meta', 'readwrite');
				tx.objectStore('meta').put({ key: 'oauthResult', value: result });
				tx.oncomplete = tx.onerror = tx.onabort = function () { db.close(); resolve(); };
			} catch (e) { db.close(); resolve(); }
		};
	});
}

(async function () {
	const CLIENT_ID = '38180';
	const TOKEN_URL = 'https://www.bungie.net/platform/app/oauth/token/';
	const params = new URLSearchParams(window.location.search);
	const code = params.get('code');
	const state = params.get('state');
	const result = { type: 'd2ti-oauth', state: state, token: null, error: null };

	if (!code) {
		result.error = params.get('error') || 'missing_code';
	} else {
		try {
			const response = await fetch(TOKEN_URL, {
				method: 'POST',
				mode: 'cors',
				cache: 'no-cache',
				credentials: 'omit',
				referrerPolicy: 'no-referrer',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({ client_id: CLIENT_ID, grant_type: 'authorization_code', code: code }).toString()
			});
			const data = await response.json();
			if (data && data.access_token) result.token = data;
			else result.error = (data && (data.error_description || data.error)) || 'token_error';
		} catch (error) {
			result.error = 'network_error';
		}
	}

	// Remove the code from the address bar and history.
	history.replaceState(null, '', window.location.pathname);

	if (window.opener && !window.opener.closed) {
		window.opener.postMessage(result, window.location.origin);
		window.close();
	} else {
		// No opener (popup blocked, full page redirect): store the result in
		// IndexedDB ("meta" store of the app), then go back to the app.
		await storeResult(result);
		window.location.replace('index.html');
	}
	document.getElementById('msg').textContent = result.error ? 'Login failed: ' + result.error : 'Login complete. You can close this window.';
})();
