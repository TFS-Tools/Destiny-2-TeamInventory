/*********************************************************************************/
/* Community wishlist (god rolls)                                                */
/*                                                                               */
/* Source: "voltron" wishlist of 48klocs/dim-wish-list-sources (MIT licence).    */
/* The summary is stored in IndexedDB and is refreshed in the background.        */
/*********************************************************************************/

import * as C from './config.js';
import * as db from './db.js';
import { state } from './state.js';

const META_KEY = 'wishlist';
const MAX_AGE_MS = 3 * 24 * 3600 * 1000; // refresh every 3 days

function download() {
	return new Promise((resolve, reject) => {
		const worker = new Worker(new URL('./wishlist-worker.js', import.meta.url));
		worker.onmessage = (event) => {
			worker.terminate();
			if (event.data.type === 'done') resolve(event.data);
			else reject(new Error(event.data.message));
		};
		worker.onerror = (event) => { worker.terminate(); reject(new Error(event.message || 'Wishlist worker failed')); };
		worker.postMessage({ url: C.WISHLIST_URL });
	});
}

// Loads the stored summary at once; downloads a new one when it is missing or old.
// onReady() runs each time a wishlist is set (stored copy, then a new download).
export async function initWishlist(onReady = () => {}) {
	const stored = await db.getMeta(META_KEY);
	if (stored?.items) { state.wishlist = stored.items; onReady(); }
	if (stored && Date.now() - stored.fetchedAt < MAX_AGE_MS) return;
	try {
		const { items, rolls } = await download();
		state.wishlist = items;
		onReady();
		await db.setMeta(META_KEY, { fetchedAt: Date.now(), rolls, items });
	} catch (error) {
		console.warn('Wishlist not loaded:', error.message); // optional data: no message to the user
	}
}
