/*********************************************************************************/
/* Screens around the main view: exotic matrix, item filter matrix, activities   */
/* (see nav.js for the grid). Each screen renders into its .screen-content.      */
/*********************************************************************************/

import { state } from './state.js';
import { t } from './i18n.js';
import * as C from './config.js';
import { esc, imgUrl, itemTitle, relativeTime, exoticWeaponTile, exoticArmorTile, itemTile, renderPlayer, renderBookmarkCard } from './render.js';
import { copiesByName } from './filterlist.js';
import { groupActivities } from './activities.js';
import * as actStats from './activitystats.js';
import * as nav from './nav.js';
import * as fireteam from './fireteam.js';
import * as people from './people.js';

const content = (id) => document.querySelector(`#screen-${id} .screen-content`);

/** Players of a screen: the fireteam members (fireteam row) or the bookmarks (bookmark row). */
export function playersFor(id) {
	if (nav.isFireteamRow(id)) {
		// The logged-in user is a member: that row moves to the top.
		const selfId = fireteam.getSelfId();
		return fireteam.getMembers().sort((a, b) => (b.membershipId === selfId) - (a.membershipId === selfId));
	}
	return people.bookmarkRows();
}

/** Row of the logged-in user (first row, lightly dimmed). */
export function isSelfRow(player) {
	return people.isSelf(player) || player.membershipId === fireteam.getSelfId();
}

export function note(text, icon = 'bx-info-circle') {
	return `<div class="screen-note"><i class="bx ${icon}"></i>${esc(text)}</div>`;
}

const RENDERERS = {};
const AFTER = {}; // kind -> layout step after the HTML is in the page (needs sizes)

/** Render a screen (not main / fireteam: they have their own renderers). */
export function renderScreen(id) {
	const box = content(id);
	if (!box || !state.defs) return;
	const players = playersFor(id);
	if (!players.length) {
		box.innerHTML = note(nav.isFireteamRow(id) ? fireteam.statusText() || t('noFireteam') : t('noPlayers'));
		return;
	}
	const scroll = window.scrollY;
	box.innerHTML = RENDERERS[id.slice(2)]?.(players, id) ?? '';
	AFTER[id.slice(2)]?.(id);
	window.scrollTo({ top: scroll });
}

/** Render the current screen again, if it is one of these screens. */
export function rerenderCurrent() {
	const id = nav.current();
	if (id !== 'main' && id !== 'fireteam') renderScreen(id);
}

export function register(kind, renderer) { RENDERERS[kind] = renderer; }

/*********************************************************************************/
/* Shared: player cell (left column of a matrix)                                 */
/*********************************************************************************/

function playerCell(player, extra = '') {
	const bookmarked = state.players.has(player.membershipId);
	const avatar = player.avatar ? `<img class="mx-avatar" src="${esc(imgUrl(player.avatar))}" alt="">` : '<span class="mx-avatar"></span>';
	return `<th class="mx-player" scope="row"><div class="mx-player-in"${bookmarked ? ` data-action="show-player" data-pid="${esc(player.membershipId)}" role="button" tabindex="0" title="${esc(t('showPlayer'))}"` : ''}>` +
		avatar + `<span class="mx-name">${esc(player.bungieName || player.displayName)}` +
		`<small>${esc(relativeTime(player.updatedAt, true))}${extra}</small></span></div></th>`;
}

const rowClass = (player) => 'mx-row' + (isSelfRow(player) ? ' self' : '');

/*********************************************************************************/
/* Exotic matrix: rows = players, columns = exotics (weapons by slot, armor by   */
/* class). The chips above select one group, so the table is not too wide.      */
/*********************************************************************************/

const matrixGroup = {}; // screen id -> group key

function exoticGroups(defs) {
	const groups = C.WEAPON_BUCKETS.map(bucket => ({
		key: 'w' + bucket, label: defs.buckets[bucket] || '', kind: 'w',
		items: defs.exoticWeapons.filter(w => w.b === bucket)
	}));
	for (const classType of C.CLASS_ORDER) {
		groups.push({
			key: 'c' + classType, label: defs.classes[classType] || '', kind: 'a', cls: classType,
			items: defs.exoticArmor.filter(a => a.c === classType)
				.sort((a, b) => C.ARMOR_BUCKETS.indexOf(a.b) - C.ARMOR_BUCKETS.indexOf(b.b) || a.n.localeCompare(b.n))
		});
	}
	return groups.filter(g => g.items.length);
}

function renderMatrix(players, id) {
	const defs = state.defs;
	const all = exoticGroups(defs);
	const valid = (key) => key === 'all' || all.some(g => g.key === key);
	const selected = valid(matrixGroup[id]) ? matrixGroup[id] : all[0].key;
	matrixGroup[id] = selected;
	const groups = selected === 'all' ? all : all.filter(g => g.key === selected);
	const allCount = all.reduce((sum, g) => sum + g.items.length, 0);
	const chips = '<div class="mx-chips" role="tablist">' +
		`<button type="button" class="mx-chip${selected === 'all' ? ' act' : ''}" data-action="matrix-group" data-screen="${id}" data-group="all" role="tab">${esc(t('all'))} <small>${allCount}</small></button>` +
		all.map(g =>
		`<button type="button" class="mx-chip${g.key === selected ? ' act' : ''}${g.cls !== undefined ? ' cls-' + g.cls : ''}" data-action="matrix-group" data-screen="${id}" data-group="${g.key}" role="tab">` +
		`${esc(g.label)} <small>${g.items.length}</small></button>`).join('') + '</div>';

	const items = groups.flatMap(g => g.items.map(item => ({ item, kind: g.kind })));
	const heads = items.map(({ item }) => `<th class="mx-col" title="${esc(itemTitle(item))}"><img src="${esc(imgUrl(item.i))}" alt="" loading="lazy"></th>`);
	const rows = players.map(player => {
		let have = 0;
		const cells = items.map(({ item, kind }) => {
			const tile = kind === 'w' ? exoticWeaponTile(player, item) : exoticArmorTile(player, item);
			if (tile.collected) have++;
			return `<td>${tile.html}</td>`;
		});
		const lock = player.collectiblesHidden ? ` <i class="bx bx-lock-alt" title="${esc(t('privateCollections'))}"></i>` : '';
		return { cls: rowClass(player), name: playerCell(player, ` · ${have}/${items.length}${lock}`), cells };
	});
	matrixData[id] = { heads, rows, sig: '' };
	return chips + `<div class="mx-blocks">${matrixBlock(matrixData[id], 0, heads.length)}</div>`;
}

/** One table of the exotic matrix with the columns from..to (player column repeats). */
function matrixBlock(data, from, to) {
	const head = '<thead><tr><th class="mx-corner"></th>' + data.heads.slice(from, to).join('') + '</tr></thead>';
	const body = data.rows.map(r => `<tr class="${r.cls}">${r.name}${r.cells.slice(from, to).join('')}</tr>`).join('');
	return `<div class="mx-wrap"><table class="matrix exo-matrix">${head}<tbody>${body}</tbody></table></div>`;
}

const matrixData = {}; // screen id -> { heads, rows, sig }
const BLOCK_GAP = 12; // px between the blocks (same as .mx-blocks gap)

/**
 * Free space below the matrix: break the columns into more blocks, one below the
 * other, so there is less sideways scrolling. Each block shows as many columns as
 * fit in the width. When the blocks do not fit in the height, the last block holds
 * all remaining columns and scrolls sideways.
 */
function layoutMatrix(id) {
	const data = matrixData[id];
	const box = content(id)?.querySelector('.mx-blocks');
	if (!data || !box || !box.offsetParent) return;
	const first = box.querySelector('.mx-wrap');
	const table = first.querySelector('table');
	const colW = table.querySelector('.mx-col')?.getBoundingClientRect().width;
	if (!colW) return;
	const playerW = table.querySelector('.mx-corner').getBoundingClientRect().width;
	const cs = getComputedStyle(first);
	const border = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
	const scrollbar = Math.max(0, first.offsetHeight - first.clientHeight - border); // only the last block can have one
	const blockH = table.getBoundingClientRect().height + border + BLOCK_GAP;
	const total = data.heads.length;
	const perBlock = Math.max(1, Math.floor((first.clientWidth - playerW) / colW));
	const top = box.getBoundingClientRect().top + window.scrollY;
	const freeH = window.innerHeight - top - 16;
	const maxBlocks = Math.max(1, Math.floor((freeH - scrollbar + BLOCK_GAP) / blockH));
	const blocks = Math.min(Math.ceil(total / perBlock), maxBlocks);
	const sig = `${blocks}/${perBlock}/${total}`;
	if (sig === data.sig) return;
	data.sig = sig;
	let html = '';
	for (let b = 0; b < blocks; b++) {
		const from = b * perBlock;
		const to = b === blocks - 1 ? total : from + perBlock; // last block: all the rest
		html += matrixBlock(data, from, to);
	}
	box.innerHTML = html;
	box.classList.toggle('multi', blocks > 1);
}

register('Matrix', renderMatrix);

/*********************************************************************************/
/* Player cards of the bookmarks: the same cards as the fireteam view (current   */
/* equipment, characters, collection), in the same 6 / 3 / 1 column grid.        */
/*********************************************************************************/

function renderPlayers(players) {
	// all items of each player; the class blocks line up across the cards
	return '<div class="team-cards eq-cards">' + players.map(player =>
		renderBookmarkCard(player, state.defs)).join('') + '</div>';
}

register('Players', renderPlayers);
AFTER.Matrix = layoutMatrix;

// Width of a matrix screen changes (window size, sidebar opens or closes): lay out again.
const lastWidth = {};
const resizeTimers = {};
const observer = new ResizeObserver(entries => {
	for (const entry of entries) {
		const id = entry.target.closest('.screen')?.dataset.screen;
		const width = Math.round(entry.contentRect.width);
		if (!id || !width || lastWidth[id] === width) continue;
		lastWidth[id] = width;
		clearTimeout(resizeTimers[id]);
		resizeTimers[id] = setTimeout(() => relayoutMatrix(id), 120);
	}
});
for (const id of ['ftMatrix', 'bmMatrix']) {
	const box = content(id);
	if (box) observer.observe(box);
}

function relayoutMatrix(id) {
	const data = matrixData[id];
	const box = content(id)?.querySelector('.mx-blocks');
	if (!data || !box || !box.offsetParent) return;
	data.sig = '';
	box.innerHTML = matrixBlock(data, 0, data.heads.length); // measure from one block
	layoutMatrix(id);
}

/** Chip click: show another group of the exotic matrix. */
export function setMatrixGroup(id, group) {
	matrixGroup[id] = group;
	renderScreen(id);
}

/*********************************************************************************/
/* Filter matrix: columns = item names from the filter list, rows = players,     */
/* cells = the item icons of every copy of that player (click = item popup).    */
/*********************************************************************************/

let nameIndex = null; // item name -> definition (icon for the column head)
let nameIndexDefs = null;

function defByName(name) {
	const defs = state.defs;
	if (nameIndexDefs !== defs) {
		nameIndex = new Map();
		const gear = new Set([...C.WEAPON_BUCKETS, ...C.ARMOR_BUCKETS]);
		for (const def of Object.values(defs.items)) {
			if (!def.n || !def.i) continue;
			const known = nameIndex.get(def.n);
			if (!known || (!gear.has(known.b) && gear.has(def.b))) nameIndex.set(def.n, def);
		}
		nameIndexDefs = defs;
	}
	return nameIndex.get(name) || null;
}

function renderFilter(players) {
	const defs = state.defs;
	const names = Array.isArray(state.settings.filterItems) ? state.settings.filterItems : [];
	if (!names.length) return note(t('filterEmpty'), 'bx-filter-alt');
	let head = '<thead><tr><th class="mx-corner"></th>';
	for (const name of names) {
		const def = defByName(name);
		head += `<th class="fx-col"><div class="fx-head">` +
			`<span class="fx-img"><img src="${esc(imgUrl(def?.i))}" alt="">` +
			`<i class="bx bx-x fx-remove" data-action="remove-filter" data-name="${esc(name)}" title="${esc(t('filterRemove'))}" role="button" tabindex="0"></i></span>` +
			`<span class="fx-name" title="${esc(def ? itemTitle(def) : name)}">${esc(name)}</span></div></th>`;
	}
	head += '</tr></thead>';
	let body = '<tbody>';
	for (const player of players) {
		body += `<tr class="${rowClass(player)}">${playerCell(player)}`;
		for (const name of names) {
			const copies = copiesByName(player, name, defs).sort((a, b) => (b.p || 0) - (a.p || 0));
			const empty = player.privateInventory
				? `<i class="bx bx-lock-alt fx-empty" title="${esc(t('privateInventory'))}"></i>`
				: `<span class="fx-empty">${esc(t('filterNone'))}</span>`;
			// Same item icons as in the main view; a click opens the item popup with all details.
			body += `<td class="fx-cell">${copies.length ? `<div class="sg-tiles">${copies.map(item => itemTile(item, player, defs)).join('')}</div>` : empty}</td>`;
		}
		body += '</tr>';
	}
	body += '</tbody>';
	return `<div class="mx-wrap"><table class="matrix filter-matrix">${head}${body}</table></div>`;
}

register('Filter', renderFilter);

/*********************************************************************************/
/* Activity cards: one card per player; bars fill up to 10 runs (wins for PvP),  */
/* then turn golden and show the total. Double-click on the head: raid.report.   */
/*********************************************************************************/

const RAID_REPORT_PLATFORM = { 1: 'xb', 2: 'ps' }; // all others: pc

export function raidReportUrl(player) {
	return `https://raid.report/${RAID_REPORT_PLATFORM[player.membershipType] || 'pc'}/${encodeURIComponent(player.membershipId)}`;
}

function actRow(name, n) {
	const gold = n >= 10;
	return `<div class="act-row${gold ? ' gold' : ''}"><span class="act-name" title="${esc(name)}">${esc(name)}</span>` +
		`<span class="act-bar"><span style="width:${Math.min(n, 10) * 10}%"></span></span>` +
		`<span class="act-val">${gold ? esc(n) : `${esc(n)}/10`}</span></div>`;
}

function actSection(title, rows) {
	return rows.length ? `<div class="act-section"><div class="act-title">${esc(title)}</div>${rows.join('')}</div>` : '';
}

function activityCard(player, defs) {
	const avatar = player.avatar ? `<img class="mx-avatar" src="${esc(imgUrl(player.avatar))}" alt="">` : '<span class="mx-avatar"></span>';
	const head = `<div class="act-head" data-raidreport="${esc(raidReportUrl(player))}" title="${esc(t('openRaidReport'))}">${avatar}` +
		`<span class="mx-name">${esc(player.bungieName || player.displayName)}<small>${esc(relativeTime(player.updatedAt, true))}</small></span></div>`;
	const data = actStats.get(player);
	let body;
	if (!data) body = `<div class="act-loading"><span class="loader-inline small"></span> ${esc(t('loadingStats'))}</div>`;
	else if (data.error) body = note(t('statsFailed'), 'bx-error');
	else {
		const { raids, dungeons } = groupActivities(data.agg, defs.activities || {});
		const pvp = (data.pvp || []).map(r => actRow(defs.modes?.[r.mode] || r.name, r.wins));
		body = actSection(t('raids'), raids.map(r => actRow(r.name, r.completions))) +
			actSection(t('dungeons'), dungeons.map(r => actRow(r.name, r.completions))) +
			actSection(t('pvpWins'), pvp);
	}
	return `<div class="act-card${isSelfRow(player) ? ' self' : ''}" data-pid="${esc(player.membershipId)}">${head}${body}</div>`;
}

function renderActivities(players, id) {
	const defs = state.defs;
	if (!defs.activities) return note(t('gameDataOld'), 'bx-time');
	actStats.request(players, () => { if (nav.current() === id) renderScreen(id); });
	return `<div class="act-grid">${players.map(p => activityCard(p, defs)).join('')}</div>`;
}

register('Activities', renderActivities);
