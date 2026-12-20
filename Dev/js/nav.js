/*********************************************************************************/
/* Screen grid and navigation                                                    */
/*                                                                               */
/*              col -1          col 0          col 1                             */
/*   row -2                     ftMatrix                                         */
/*   row -1     ftFilter        fireteam       ftActivities                      */
/*   row  0                     main                                             */
/*   row  1     bmFilter        bmMatrix       bmActivities                      */
/*                                                                               */
/* Rows below 0 use the fireteam members, rows 1 and 2 the bookmarked players.  */
/* Move with the edge arrows, the arrow keys (only navigation, no scrolling),    */
/* or a scroll / pull at the top or the end of the page (up and down only).      */
/* The left neighbour of the main view stays free (later: a DIM screen).        */
/*********************************************************************************/

import { t } from './i18n.js';

export const GRID = {
	ftMatrix: [0, -2],
	ftFilter: [-1, -1], fireteam: [0, -1], ftActivities: [1, -1],
	main: [0, 0],
	bmFilter: [-1, 1], bmPlayers: [0, 1], bmActivities: [1, 1],
	bmMatrix: [0, 2]
};

const TITLE_KEYS = {
	main: 'screenMain', fireteam: 'fireteamView', ftMatrix: 'screenFtMatrix', ftFilter: 'screenFtFilter',
	ftActivities: 'screenFtActivities', bmPlayers: 'screenBmPlayers', bmMatrix: 'screenBmMatrix', bmFilter: 'screenBmFilter', bmActivities: 'screenBmActivities'
};

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

let currentId = 'main';
const listeners = [];
const scrollPos = {};

export const current = () => currentId;
export const row = (id = currentId) => GRID[id][1];
export const title = (id) => t(TITLE_KEYS[id]);
/** Fireteam row (rows below 0): the fireteam members are the players. */
export const isFireteamRow = (id = currentId) => row(id) < 0;
/** Bookmark rows (rows above 0): the bookmarked players (and the logged-in user). */
export const isBookmarkRow = (id = currentId) => row(id) > 0;

/** Screen next to id in a direction (up, down, left, right), or null. */
export function neighbour(direction, id = currentId) {
	const [x, y] = GRID[id];
	const [dx, dy] = DIRS[direction];
	return Object.keys(GRID).find(key => GRID[key][0] === x + dx && GRID[key][1] === y + dy) || null;
}

/** listener(id, previousId) runs after each screen change. */
export function onChange(listener) { listeners.push(listener); }

const node = (id) => document.getElementById(id === 'main' ? 'viewMain' : id === 'fireteam' ? 'viewFireteam' : 'screen-' + id);

export function go(id) {
	if (!GRID[id] || id === currentId) return false;
	const previous = currentId;
	scrollPos[previous] = window.scrollY;
	node(previous).classList.remove('open');
	currentId = id;
	node(id).classList.add('open');
	document.body.dataset.screen = id;
	updateEdges();
	for (const listener of listeners) listener(id, previous);
	// Fireteam data changes often: always start at the top there; else keep the old place.
	window.scrollTo({ top: isFireteamRow(id) ? 0 : scrollPos[id] || 0 });
	return true;
}

export function move(direction) {
	const next = neighbour(direction);
	return next ? go(next) : false;
}

/* Edge arrows: one fixed zone per edge; shown only if a neighbour exists. */
function updateEdges() {
	for (const direction of Object.keys(DIRS)) {
		const next = neighbour(direction);
		document.body.classList.toggle('has-' + direction, !!next);
		const zone = document.getElementById('edge-' + direction);
		if (zone) zone.title = next ? title(next) : '';
	}
}

const atTop = () => window.scrollY <= 0;
const atBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;

/**
 * Arrow keys are only for the screen navigation: they never scroll the page.
 * Each key moves to the neighbour screen at once (no move if there is none).
 */
export function handleKey(event) {
	const direction = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[event.key];
	if (!direction) return false;
	event.preventDefault();
	return move(direction);
}

/*********************************************************************************/
/* Gestures: scroll / pull at the top or the end of the page                     */
/*********************************************************************************/

const DISTANCE = 100;   // px of scroll or pull
const HOLD_MS = 500;    // minimum gesture time
const IDLE_MS = 400;    // gesture resets after this pause

function indicator(direction) {
	const id = 'gesture-' + direction;
	let el = document.getElementById(id);
	if (!el) {
		el = document.createElement('div');
		el.id = id;
		el.className = `gesture-indicator ${direction}`;
		const points = direction === 'up' ? '5,13 24,4 43,13' : '5,3 24,12 43,3';
		const arrow = `<svg viewBox="0 0 48 16" aria-hidden="true"><polyline points="${points}"/></svg>`;
		el.innerHTML = `<div class="tri-arrow ${direction}">${arrow.repeat(3)}</div><span></span>`;
		document.body.appendChild(el);
	}
	el.querySelector('span').textContent = title(neighbour(direction) || currentId);
	return el;
}

function setIndicator(direction, progress) {
	if (progress <= 0 && !document.getElementById('gesture-' + direction)) return;
	const el = indicator(direction);
	el.style.opacity = String(Math.min(1, Math.max(0, progress)));
	el.classList.toggle('ready', progress >= 1);
	if (progress <= 0) setTimeout(() => { if (el.style.opacity === '0') el.remove(); }, 300);
}

export function init() {
	document.body.dataset.screen = currentId;
	updateEdges();
	let distance = 0;
	let start = 0;
	let idleTimer = 0;

	const reset = () => {
		distance = 0;
		start = 0;
		setIndicator('up', 0);
		setIndicator('down', 0);
	};

	const progressOf = (dist, since) => Math.min(dist / DISTANCE, 1) * 0.5 + Math.min((Date.now() - since) / HOLD_MS, 1) * 0.5;

	const advance = (delta, direction) => {
		if (!start) start = Date.now();
		distance += Math.abs(delta);
		setIndicator(direction, progressOf(distance, start));
		clearTimeout(idleTimer);
		idleTimer = setTimeout(reset, IDLE_MS);
		if (distance >= DISTANCE && Date.now() - start >= HOLD_MS) {
			reset();
			move(direction);
		}
	};

	// Do not start a gesture from overlays (popups, menus, sidebar) or inside a matrix box.
	const blocked = (target) => target.closest?.('.sidebar, #itemPopup, .aboutFrameOuter, .share-popup, .loadingFrame:not(.closed)') ||
		!document.getElementById('loadingFrame').classList.contains('closed');

	document.addEventListener('wheel', (event) => {
		if (blocked(event.target)) return;
		if (event.deltaY < 0 && atTop() && neighbour('up')) {
			event.preventDefault();
			advance(event.deltaY, 'up');
		} else if (event.deltaY > 0 && atBottom() && neighbour('down')) {
			event.preventDefault();
			advance(event.deltaY, 'down');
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
	}, { passive: true });

	document.addEventListener('touchmove', (event) => {
		if (!touchStart) return;
		const dy = event.touches[0].clientY - touchY;
		if (dy > 0 && atTop() && neighbour('up')) {
			event.preventDefault();
			setIndicator('up', progressOf(dy, touchStart));
		} else if (dy < 0 && atBottom() && neighbour('down')) {
			event.preventDefault();
			setIndicator('down', progressOf(-dy, touchStart));
		}
	}, { passive: false });

	document.addEventListener('touchend', (event) => {
		if (!touchStart) return;
		const dy = (event.changedTouches[0]?.clientY ?? touchY) - touchY;
		const held = Date.now() - touchStart >= HOLD_MS;
		touchStart = 0;
		if (dy >= DISTANCE && held && atTop()) move('up');
		else if (-dy >= DISTANCE && held && atBottom()) move('down');
		reset();
	});
}
