/*********************************************************************************/
/* Fireteam view                                                                 */
/*                                                                               */
/* Shows the inventory of all members of the live party of the logged-in user.  */
/* Opens with the button in the sidebar, or with a scroll up / pull down at the  */
/* top of the main view, or Arrow Up at the top. Closes with the bottom arrows,  */
/* Escape, a scroll down or Arrow Down at the end of the fireteam view.          */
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

const $ = (selector) => document.querySelector(selector);

export function isOpen() { return opened; }
export function getPlayer(id) { return members.get(id); }

export function open() {
	if (opened) return;
	opened = true;
	document.body.classList.add('fireteam-mode');
	$('#viewMain').classList.remove('open');
	$('#viewFireteam').classList.add('open');
	window.scrollTo({ top: 0 });
	status = 'loading';
	renderBar();
	refresh();
	clearInterval(timer);
	timer = setInterval(tick, 1000);
}

export function close() {
	if (!opened) return;
	opened = false;
	clearInterval(timer);
	document.body.classList.remove('fireteam-mode');
	$('#viewFireteam').classList.remove('open');
	$('#viewMain').classList.add('open');
	$('#contentFireteam').innerHTML = '';
	window.scrollTo({ top: 0 });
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
		if (opened) renderBar();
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
	const profile = await api.profile(me.membershipType, me.membershipId, [TRANSITORY_COMPONENT]);
	const transitory = profile.profileTransitoryData?.data;
	if (!opened) return;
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
	if (!opened) return;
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
	$('#contentFireteam').innerHTML = [...members.values()].map(player => renderPlayer(player, state.defs, { anchors: false })).join('') ||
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

function renderBar() {
	const bar = $('.timerBar');
	if (!bar) return;
	let label;
	let dot = '';
	if (status === 'notLoggedIn') label = t('statusNotLoggedIn');
	else if (status === 'live') { label = t('statusLive'); dot = '<span id="livedot">&#9679;</span>'; }
	else if (status === 'loading') label = t('fireteamView');
	else { label = t('statusOffline'); dot = '<span id="offdot">&#9679;</span>'; }
	const countdown = busy ? '<span class="loader-inline small"></span>'
		: status === 'notLoggedIn' ? '' : esc(t('refreshIn', { s: remaining }));
	bar.innerHTML = `${dot}<span class="timer-label">${esc(label)}</span>` +
		`<i class="bx bx-sync${busy ? ' bx-spin' : ''}" data-action="refresh-fireteam" title="${esc(t('refresh'))}" role="button" tabindex="0"></i>` +
		(countdown ? `<span class="timer-count">${countdown}</span>` : '');
}

/*********************************************************************************/
/* Gestures: scroll / pull to open and close                                     */
/*********************************************************************************/

const DISTANCE = 100;   // px of scroll or pull
const HOLD_MS = 500;    // minimum gesture time
const IDLE_MS = 400;    // gesture resets after this pause

function indicator(id, direction) {
	let node = document.getElementById(id);
	if (!node) {
		node = document.createElement('div');
		node.id = id;
		node.className = `gesture-indicator ${direction}`;
		const points = direction === 'up' ? '5,13 24,4 43,13' : '5,3 24,12 43,3';
		const arrow = `<svg viewBox="0 0 48 16" aria-hidden="true"><polyline points="${points}"/></svg>`;
		node.innerHTML = `<div class="tri-arrow ${direction}">${arrow.repeat(3)}</div>` +
			`<span>${esc(direction === 'up' ? t('scrollToFireteam') : t('scrollDownToExit'))}</span>`;
		document.body.appendChild(node);
	}
	return node;
}

function setIndicator(id, direction, progress) {
	if (progress <= 0 && !document.getElementById(id)) return;
	const node = indicator(id, direction);
	node.style.opacity = String(Math.min(1, Math.max(0, progress)));
	node.classList.toggle('ready', progress >= 1);
	if (progress <= 0) setTimeout(() => { if (node.style.opacity === '0') node.remove(); }, 300);
}

const atTop = () => window.scrollY <= 0;

/** Arrow Up at the top opens the fireteam view; Arrow Down at the end closes it. */
export function handleArrowKey(event) {
	if (event.key === 'ArrowUp' && !opened && atTop()) { event.preventDefault(); open(); return true; }
	if (event.key === 'ArrowDown' && opened && atBottom()) { event.preventDefault(); close(); return true; }
	return false;
}
const atBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;

export function initGestures() {
	let distance = 0;
	let start = 0;
	let idleTimer = 0;

	const reset = () => {
		distance = 0;
		start = 0;
		setIndicator('pull-indicator', 'up', 0);
		setIndicator('scroll-down-indicator', 'down', 0);
	};

	const advance = (delta, mode) => {
		if (!start) start = Date.now();
		distance += Math.abs(delta);
		const progress = Math.min(distance / DISTANCE, 1) * 0.5 + Math.min((Date.now() - start) / HOLD_MS, 1) * 0.5;
		if (mode === 'open') setIndicator('pull-indicator', 'up', progress);
		else setIndicator('scroll-down-indicator', 'down', progress);
		clearTimeout(idleTimer);
		idleTimer = setTimeout(reset, IDLE_MS);
		if (distance >= DISTANCE && Date.now() - start >= HOLD_MS) {
			reset();
			if (mode === 'open') open(); else close();
		}
	};

	// Do not start a gesture from overlays (popups, menus, sidebar).
	const blocked = (target) => target.closest?.('.sidebar, #itemPopup, .aboutFrameOuter, .loadingFrame:not(.closed)');

	document.addEventListener('wheel', (event) => {
		if (blocked(event.target) || !document.getElementById('loadingFrame').classList.contains('closed')) return;
		if (!opened && event.deltaY < 0 && atTop()) {
			event.preventDefault();
			advance(event.deltaY, 'open');
		} else if (opened && event.deltaY > 0 && atBottom()) {
			event.preventDefault();
			advance(event.deltaY, 'close');
		} else if (distance) {
			reset();
		}
	}, { passive: false });

	let touchY = 0;
	let touchStart = 0;
	document.addEventListener('touchstart', (event) => {
		if (blocked(event.target)) return;
		touchY = event.touches[0].clientY;
		touchStart = Date.now();
		distance = 0;
		start = 0;
	}, { passive: true });

	document.addEventListener('touchmove', (event) => {
		if (!touchStart) return;
		const dy = event.touches[0].clientY - touchY;
		if (!opened && dy > 0 && atTop()) {
			event.preventDefault();
			setIndicator('pull-indicator', 'up', Math.min(dy / DISTANCE, 1) * 0.5 + Math.min((Date.now() - touchStart) / HOLD_MS, 1) * 0.5);
		} else if (opened && dy < 0 && atBottom()) {
			event.preventDefault();
			setIndicator('scroll-down-indicator', 'down', Math.min(-dy / DISTANCE, 1) * 0.5 + Math.min((Date.now() - touchStart) / HOLD_MS, 1) * 0.5);
		}
	}, { passive: false });

	document.addEventListener('touchend', (event) => {
		if (!touchStart) return;
		const dy = (event.changedTouches[0]?.clientY ?? touchY) - touchY;
		const held = Date.now() - touchStart >= HOLD_MS;
		touchStart = 0;
		if (!opened && dy >= DISTANCE && held && atTop()) open();
		else if (opened && -dy >= DISTANCE && held && atBottom()) close();
		reset();
	});
}
