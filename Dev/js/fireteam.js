/*********************************************************************************/
/* Fireteam view                                                                 */
/*                                                                               */
/* Loads the live party of the logged-in user. Active while a screen of the      */
/* fireteam row shows (see nav.js); refreshes every FIRETEAM_REFRESH_S seconds.  */
/* The fireteam view shows the full inventories; the other fireteam screens     */
/* (matrix, filter, activities) get the members with getMembers() / onUpdate().  */
/*********************************************************************************/

import { FIRETEAM_REFRESH_S, TRANSITORY_COMPONENT } from './config.js';
import { state, whenDefs } from './state.js';
import * as auth from './auth.js';
import { api } from './bungie.js';
import { loadPlayer, pickProfile } from './player.js';
import { renderPlayer, esc } from './render.js';
import { t } from './i18n.js';
import { notify } from './notify.js';

let opened = false;
let busy = false;
let timer = 0;
let remaining = FIRETEAM_REFRESH_S;
let status = 'loading'; // loading | notLoggedIn | offline | live | error
let members = new Map();
let selfId = null;
let peeking = false; // one load without an open fireteam screen (export popup) // own Destiny membership id (from the last load)

const $ = (selector) => document.querySelector(selector);

export function isOpen() { return opened; }
export function getPlayer(id) { return members.get(id); }
/** Loaded members (only while the status is live). */
export function getMembers() { return status === 'live' ? [...members.values()] : []; }
export function getStatus() { return status; }
export function getSelfId() { return auth.isLoggedIn() ? selfId : null; }

const listeners = [];
/** listener() runs after each fireteam load (new members or new status). */
export function onUpdate(listener) { listeners.push(listener); }
const emit = () => { for (const listener of listeners) listener(); };

/** Start the party loading and the timer (a screen of the fireteam row shows). */
export function activate() {
	if (opened) return;
	opened = true;
	if (status !== 'live') status = 'loading';
	if (members.size) render();
	renderBar();
	refresh();
	clearInterval(timer);
	timer = setInterval(tick, 1000);
}

/** Stop the timer (no screen of the fireteam row shows). The members stay in memory. */
export function deactivate() {
	if (!opened) return;
	opened = false;
	clearInterval(timer);
	$('#contentFireteam').innerHTML = '';
}

function tick() {
	if (busy || status === 'notLoggedIn') return; // no automatic refresh without login
	remaining--;
	if (remaining <= 0) refresh();
	else renderBar();
}

export async function refresh() {
	if (busy || !opened) return;
	busy = true;
	remaining = FIRETEAM_REFRESH_S;
	renderBar();
	if (!members.size) $('#contentFireteam').innerHTML = warning(t('loadingPlayer'), true);
	try {
		await load();
	} catch (error) {
		console.error('Error loading fireteam:', error);
		status = 'error';
		$('#contentFireteam').innerHTML = warning(`${t('fireteamFailed')} (${error.message})`);
	} finally {
		busy = false;
		remaining = FIRETEAM_REFRESH_S;
		if (opened) { renderBar(); emit(); }
	}
}

async function load() {
	const content = $('#contentFireteam');
	if (!auth.isLoggedIn()) {
		status = 'notLoggedIn';
		members.clear();
		content.innerHTML = '<div class="fireteam-center">' + warning(t('notLoggedIn')) +
			`<div class="warning"><button type="button" class="fireteam-login" data-action="show-login"><i class="bx bx-log-in"></i> ${esc(t('login'))}</button></div></div>`;
		return;
	}
	const linked = await api.linkedProfiles(254, auth.getMembershipId());
	const me = pickProfile(linked.profiles);
	if (!me) throw new Error('No Destiny 2 profile');
	selfId = me.membershipId;
	const profile = await api.profile(me.membershipType, me.membershipId, [TRANSITORY_COMPONENT]);
	const transitory = profile.profileTransitoryData?.data;
	if (!opened && !peeking) return;
	if (!transitory) {
		status = 'offline';
		members.clear();
		content.innerHTML = warning(t('offline'));
		return;
	}
	const party = transitory.partyMembers || [];
	if (party.length === 0) {
		status = 'offline';
		members.clear();
		content.innerHTML = warning(t('noFireteam'));
		return;
	}
	const defs = await whenDefs();
	const results = await Promise.allSettled(party.map(member => loadPlayer(member.membershipId, -1, defs)));
	if (!opened && !peeking) return;
	const next = new Map();
	results.forEach((result, index) => {
		if (result.status === 'fulfilled') next.set(result.value.membershipId, result.value);
		else {
			console.warn('Fireteam member failed:', party[index].displayName, result.reason);
			notify(t('fireteamMemberFailed', { name: party[index].displayName || '?' }), 'warning', 5000);
		}
	});
	members = next;
	status = 'live';
	render();
}

function render() {
	if (!state.defs) return;
	const scroll = window.scrollY;
	$('#contentFireteam').innerHTML = [...members.values()].map(player => renderPlayer(player, state.defs, { anchors: false, save: true, saved: state.players.has(player.membershipId) })).join('') ||
		warning(t('noFireteam'));
	window.scrollTo({ top: scroll });
}

export function rerender() {
	if (opened && status === 'live') render();
	if (opened) renderBar();
}

function warning(text, spinner = false) {
	return `<div class="warning">${spinner ? '<div class="loader-inline"></div>' : ''}<a>${esc(text)}</a></div>`;
}

/** Load the party once without an open fireteam screen (export popup). */
export async function loadOnce() {
	if (opened || busy || status === 'live' && members.size) return getMembers();
	if (!auth.isLoggedIn()) return [];
	busy = true;
	peeking = true;
	try {
		await load();
	} catch (error) {
		console.warn('Fireteam load failed:', error);
		status = 'error';
	} finally {
		busy = false;
		peeking = false;
	}
	return getMembers();
}

/** Text for the other fireteam screens when there are no members. */
export function statusText() {
	return { notLoggedIn: t('notLoggedIn'), offline: t('noFireteam'), error: t('fireteamFailed'), loading: t('loadingPlayer') }[status] || '';
}

function renderBar() {
	const bars = document.querySelectorAll('.timerBar');
	if (!bars.length) return;
	let label;
	let dot = '';
	if (status === 'notLoggedIn') label = t('statusNotLoggedIn');
	else if (status === 'live') { label = t('statusLive'); dot = '<span id="livedot">&#9679;</span>'; }
	else if (status === 'loading') label = t('fireteamView');
	else { label = t('statusOffline'); dot = '<span id="offdot">&#9679;</span>'; }
	const countdown = busy ? '<span class="loader-inline small"></span>'
		: status === 'notLoggedIn' ? '' : esc(t('refreshIn', { s: remaining }));
	const html = `${dot}<span class="timer-label">${esc(label)}</span>` +
		`<i class="bx bx-sync${busy ? ' bx-spin' : ''}" data-action="refresh-fireteam" title="${esc(t('refresh'))}" role="button" tabindex="0"></i>` +
		(countdown ? `<span class="timer-count">${countdown}</span>` : '');
	bars.forEach(bar => { bar.innerHTML = html; });
}
