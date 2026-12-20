/*********************************************************************************/
/* Wishlist worker                                                               */
/*                                                                               */
/* Downloads a DIM wishlist (about 30 MB text, about 2.3 MB with gzip) and keeps */
/* only a summary: for each weapon, how many recommended rolls use each perk.    */
/* Format of a line: dimwishlist:item=<hash>&perks=<hash>,<hash>,...#notes:...   */
/* item=-<hash> marks a "trash" roll; the summary ignores these lines.           */
/*********************************************************************************/

/* eslint-env worker */

self.onmessage = async (event) => {
	try {
		const response = await fetch(event.data.url, { mode: 'cors', credentials: 'omit' });
		if (!response.ok || !response.body) throw new Error('Wishlist download failed (HTTP ' + response.status + ')');

		const items = {};   // itemHash -> { perkHash: count }
		let rolls = 0;
		let rest = '';
		const parseLine = (line) => {
			if (!line.startsWith('dimwishlist:item=')) return;
			const amp = line.indexOf('&perks=');
			if (amp < 0) return;
			const item = line.slice(17, amp);
			if (item.startsWith('-')) return;
			const end = line.indexOf('#', amp);
			const perks = line.slice(amp + 7, end < 0 ? undefined : end).split(',');
			const counts = items[item] || (items[item] = {});
			for (const perk of perks) if (perk) counts[perk] = (counts[perk] || 0) + 1;
			rolls++;
		};

		const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			const lines = (rest + value).split('\n');
			rest = lines.pop();
			for (const line of lines) parseLine(line.trim());
		}
		parseLine(rest.trim());
		self.postMessage({ type: 'done', items, rolls });
	} catch (error) {
		self.postMessage({ type: 'error', message: error && error.message ? error.message : String(error) });
	}
};
