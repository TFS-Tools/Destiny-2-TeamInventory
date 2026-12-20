/*********************************************************************************/
/* Share popup (bookmark icon in the sidebar)                                    */
/*                                                                               */
/* Import: paste a player code; the players that are not in the list load.     */
/* Export: select players (fireteam on top, then the bookmarks); the code at    */
/* the right side changes at once. A click on the code copies it.               */
/*********************************************************************************/

import { state } from './state.js';
import { t } from './i18n.js';
import { esc, imgUrl } from './render.js';
import { notify } from './notify.js';
import * as auth from './auth.js';
import * as fireteam from './fireteam.js';
import { encodeShare, decodeShare } from './share.js';

let popup = null;
let addPlayer = null;      // (membershipId, membershipType) => Promise (from ui.js)
let tab = 'export';
const unchecked = new Set(); // membership ids the user did not select

export function init(options) {
	addPlayer = options.addPlayer;
	popup = document.getElementById('sharePopup');
	popup.addEventListener('click', onClick);
	popup.addEventListener('change', (event) => {
		const box = event.target.closest('input[type="checkbox"][data-pid]');
		if (!box) return;
		if (box.checked) unchecked.delete(box.dataset.pid); else unchecked.add(box.dataset.pid);
		updateCode();
	});
	popup.querySelector('.share-input').addEventListener('paste', () => setTimeout(runImport, 0));
	popup.querySelector('.share-input').addEventListener('keydown', (event) => {
		if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); runImport(); }
	});
}

export const isOpen = () => popup && !popup.hidden;

export function open() {
	popup.hidden = false;
	setTab(tab);
}

export function close() {
	if (popup) popup.hidden = true;
}

export function toggle() {
	if (isOpen()) close(); else open();
}

function setTab(name) {
	tab = name;
	popup.querySelectorAll('.share-tab').forEach(btn => btn.classList.toggle('act', btn.dataset.tab === name));
	popup.querySelectorAll('.share-pane').forEach(pane => { pane.hidden = pane.dataset.tab !== name; });
	if (name === 'export') renderExport();
	else popup.querySelector('.share-input').focus();
}

function onClick(event) {
	const target = event.target.closest('[data-share]');
	if (!target) return;
	const action = target.dataset.share;
	if (action === 'tab') setTab(target.dataset.tab);
	else if (action === 'close') close();
	else if (action === 'import') runImport();
	else if (action === 'all' || action === 'none') {
		for (const box of popup.querySelectorAll('.share-list input[data-pid]')) {
			box.checked = action === 'all';
			if (box.checked) unchecked.delete(box.dataset.pid); else unchecked.add(box.dataset.pid);
		}
		updateCode();
	} else if (action === 'copy') copyCode();
}

/* Export ------------------------------------------------------------------------ */

let fireteamList = [];

function row(player) {
	const id = String(player.membershipId);
	const avatar = player.avatar ? `<img src="${esc(imgUrl(player.avatar))}" alt="">` : '<span></span>';
	return `<label class="share-row"><input type="checkbox" data-pid="${esc(id)}" data-type="${esc(player.membershipType)}"${unchecked.has(id) ? '' : ' checked'}>` +
		`${avatar}<span>${esc(player.bungieName || player.displayName)}</span></label>`;
}

function renderExport() {
	const list = popup.querySelector('.share-list');
	const bookmarks = [...state.players.values()];
	let html = `<div class="share-group">${esc(t('shareFireteam'))}</div>`;
	if (!auth.isLoggedIn()) html += `<div class="share-hint">${esc(t('shareFireteamLogin'))}</div>`;
	else if (fireteamList.length) html += fireteamList.map(row).join('');
	else html += `<div class="share-hint fireteam-pending"><span class="loader-inline small"></span> ${esc(t('loadingPlayer'))}</div>`;
	html += `<div class="share-group">${esc(t('shareBookmarks'))}</div>`;
	html += bookmarks.length ? bookmarks.map(row).join('') : `<div class="share-hint">${esc(t('noPlayers'))}</div>`;
	list.innerHTML = html;
	updateCode();
	if (auth.isLoggedIn() && !fireteamList.length) {
		fireteam.loadOnce().then(members => {
			if (!isOpen() || tab !== 'export') return;
			fireteamList = members;
			if (members.length) renderExport();
			else {
				const pending = list.querySelector('.fireteam-pending');
				if (pending) pending.textContent = t('noFireteam');
			}
		});
	}
}

/** Selected players, without duplicates (a fireteam member can also be a bookmark). */
function selected() {
	const seen = new Set();
	const out = [];
	for (const box of popup.querySelectorAll('.share-list input[data-pid]:checked')) {
		if (seen.has(box.dataset.pid)) continue;
		seen.add(box.dataset.pid);
		out.push({ t: Number(box.dataset.type) || 0, id: box.dataset.pid });
	}
	return out;
}

function updateCode() {
	// The same player can be in both groups: keep both check boxes the same.
	for (const box of popup.querySelectorAll('.share-list input[data-pid]')) box.checked = !unchecked.has(box.dataset.pid);
	const players = selected();
	const field = popup.querySelector('.share-code');
	field.value = players.length ? encodeShare(players) : '';
	field.placeholder = t('shareNoSelection');
	popup.querySelector('.share-count').textContent = t('shareCount', { n: players.length });
}

async function copyCode() {
	const field = popup.querySelector('.share-code');
	if (!field.value) return;
	field.select();
	try {
		await navigator.clipboard.writeText(field.value);
	} catch {
		document.execCommand('copy'); // older browsers
	}
	notify(t('shareCopied'), 'success', 1500);
}

/* Import ------------------------------------------------------------------------ */

async function runImport() {
	const input = popup.querySelector('.share-input');
	if (!input.value.trim()) return;
	let players;
	try {
		players = decodeShare(input.value);
	} catch {
		notify(t('shareInvalid'), 'error', 4000);
		return;
	}
	const fresh = players.filter(p => !state.players.has(p.id));
	if (!fresh.length) {
		notify(t('shareNothingNew'), 'info', 3000);
		return;
	}
	input.value = '';
	notify(t('shareImported', { n: fresh.length }), 'success', 3000);
	close();
	// Two players at the same time: not too many requests at once.
	const queue = [...fresh];
	const worker = async () => {
		while (queue.length) {
			const next = queue.shift();
			await addPlayer(next.id, next.t, { quiet: true });
		}
	};
	await Promise.all([worker(), worker()]);
}
