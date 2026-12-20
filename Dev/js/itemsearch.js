/*********************************************************************************/
/* Item search (magnifier in the upper right corner)                             */
/*                                                                               */
/* Click: the search field opens. Typing shows up to 3 item names of the current */
/* screen. Enter, a second click on the magnifier or a click on a suggestion     */
/* dims all items that do not match. The X clears the search.                    */
/*********************************************************************************/

import { state } from './state.js';
import { esc } from './render.js';

let box = null;
let input = null;
let sugg = null;
let applied = '';      // active search text (lower case), '' = no dimming
let observerTimer = 0;

const tileName = (tile) => {
	const h = tile.dataset.h;
	return state.defs?.items[h]?.n || (tile.title || '').replace(/\s*\(.*\)$/, '');
};

/*
 * On the fireteam screens the status banner (.timerBar) is in the upper right
 * corner: the search moves to its left side (CSS variable --search-shift).
 */
function placeBesideBanner() {
	const banner = [...document.querySelectorAll('.timerBar')].find(node => node.checkVisibility() && node.getBoundingClientRect().width); // fixed: no offsetParent
	const shift = banner ? Math.ceil(banner.getBoundingClientRect().width) + 4 : 0;
	document.documentElement.style.setProperty('--search-shift', shift + 'px');
}

export function init() {
	const bannerObserver = new ResizeObserver(placeBesideBanner);
	document.querySelectorAll('.timerBar').forEach(node => bannerObserver.observe(node));
	new MutationObserver(placeBesideBanner).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-screen'] });
	box = document.getElementById('itemSearch');
	input = box.querySelector('.item-search-input');
	sugg = box.querySelector('.item-search-sugg');
	box.querySelector('.item-search-toggle').addEventListener('click', () => {
		if (!box.classList.contains('open')) { box.classList.add('open'); input.focus(); return; }
		if (input.value.trim()) apply(input.value); else close();
	});
	box.querySelector('.item-search-clear').addEventListener('click', clear);
	input.addEventListener('input', suggest);
	input.addEventListener('keydown', (event) => {
		if (event.key === 'Enter') { event.preventDefault(); apply(input.value); }
		if (event.key === 'Escape') { event.stopPropagation(); clear(); }
	});
	sugg.addEventListener('click', (event) => {
		const item = event.target.closest('[data-name]');
		if (!item) return;
		input.value = item.dataset.name;
		apply(item.dataset.name);
	});
	// Focus leaves the search (click outside, Tab): collapse it. With an active
	// search it stays open (sticky, with the X), only the suggestions go away.
	document.addEventListener('pointerdown', (event) => {
		if (box.classList.contains('open') && !box.contains(event.target)) collapse();
	});
	box.addEventListener('focusout', (event) => {
		if (event.relatedTarget && !box.contains(event.relatedTarget)) collapse();
	});
	// New content (screen change, refresh, new player): dim again.
	new MutationObserver(() => {
		if (!applied) return;
		clearTimeout(observerTimer);
		observerTimer = setTimeout(dim, 50);
	}).observe(document.getElementById('Main'), { childList: true, subtree: true });
}

/** Item names of the tiles that show now (current screen). */
function visibleNames() {
	const screen = document.querySelector('#Main > .open');
	const names = new Set();
	screen?.querySelectorAll('.itemIconContainer[data-h]').forEach(tile => {
		const name = tileName(tile);
		if (name) names.add(name);
	});
	return [...names];
}

function suggest() {
	const q = input.value.trim().toLowerCase();
	if (!q) { sugg.innerHTML = ''; return; }
	const names = visibleNames();
	const starts = names.filter(n => n.toLowerCase().startsWith(q)).sort();
	const contains = names.filter(n => !n.toLowerCase().startsWith(q) && n.toLowerCase().includes(q)).sort();
	sugg.innerHTML = [...starts, ...contains].slice(0, 3)
		.map(n => `<div class="item-search-option" data-name="${esc(n)}" role="option">${esc(n)}</div>`).join('');
}

function apply(text) {
	applied = text.trim().toLowerCase();
	sugg.innerHTML = '';
	box.classList.toggle('active', !!applied);
	dim();
}

function dim() {
	document.querySelectorAll('#Main .itemIconContainer[data-h]').forEach(tile => {
		tile.classList.toggle('search-dim', !!applied && !tileName(tile).toLowerCase().includes(applied));
	});
}

function collapse() {
	if (applied) { sugg.innerHTML = ''; return; }
	input.value = '';
	close();
}

function close() {
	box.classList.remove('open');
	sugg.innerHTML = '';
}

export function clear() {
	input.value = '';
	apply('');
	close();
}

export const isActive = () => !!applied;
