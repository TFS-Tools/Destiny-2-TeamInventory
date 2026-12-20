/*********************************************************************************/
/* HTML generation                                                               */
/*********************************************************************************/

import * as C from './config.js';
import { t, getLanguage } from './i18n.js';
import { isCollected, catalystProgress } from './player.js';
import { godRoll, godRollLevel } from './godroll.js';
import { state } from './state.js';

export const PLACEHOLDER = 'css/images/placeholder.png';

const ESCAPE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(value) {
	return String(value ?? '').replace(/[&<>"']/g, ch => ESCAPE[ch]);
}

export function imgUrl(path) {
	if (!path) return PLACEHOLDER;
	return path.startsWith('http') ? path : C.BNET + path;
}

export function itemTitle(def) {
	return def.t ? `${def.n} (${def.t})` : def.n;
}

export function relativeTime(timestamp, short = false) {
	if (!timestamp) return '';
	const seconds = Math.round((Date.now() - timestamp) / 1000);
	try {
		// short: narrow style, for example "14m ago" / "vor 14 Min."
		const rtf = new Intl.RelativeTimeFormat(getLanguage(), { numeric: 'auto', style: short ? 'narrow' : 'long' });
		if (seconds < 60) return rtf.format(-seconds, 'second');
		if (seconds < 3600) return rtf.format(-Math.round(seconds / 60), 'minute');
		if (seconds < 86400) return rtf.format(-Math.round(seconds / 3600), 'hour');
		return rtf.format(-Math.round(seconds / 86400), 'day');
	} catch {
		return new Date(timestamp).toLocaleString();
	}
}

/* Single item tile (character inventory, equipment, vault) */
export function itemTile(item, player, defs) {
	const def = defs.items[item.h];
	if (!def) return '';
	const isArmor = C.ARMOR_BUCKETS.includes(def.b);
	const classes = ['itemIconContainer'];
	if (item.eq) classes.push('equipped');
	if (item.mw) classes.push('master');
	if (def.r === 6) classes.push('exotic');
	// God roll (DIM wishlist): 100 % = blue border, 90 % / 80 % = dimmer blue (1 / 2 mismatches)
	const level = !isArmor && state.wishlist ? godRollLevel(def, item, defs, state.wishlist) : 0;
	if (level) classes.push('godroll', 'gr-' + level);

	let html = `<div class="${classes.join(' ')}" data-kind="item" data-pid="${esc(player.membershipId)}" data-iid="${esc(item.id)}" data-h="${item.h}" tabindex="0" title="${esc(itemTitle(def))}">`;
	html += `<img src="${esc(imgUrl(def.i))}" alt="" loading="lazy">`;

	// Sockets without an icon are not shown (a broken URL is removed in ui.js)
	if (isArmor && item.arch && defs.plugs[item.arch]?.i) {
		const arch = defs.plugs[item.arch];
		html += `<img class="archetype-icon" src="${esc(imgUrl(arch.i))}" alt="${esc(arch.n)}">`;
	}
	if (item.gt > 0) {
		html += `<span class="tier-pips" aria-label="${esc(t('tier'))} ${item.gt}">${'<i></i>'.repeat(Math.min(item.gt, 5))}</span>`;
	}

	html += '<div class="itemIconContainerLvl">';
	if (isArmor) {
		const mod = item.mod ? defs.plugs[item.mod] : null;
		if (mod && !mod.e && mod.i) {
			html += `<span class="itemIconContainerEnergy mod-icon"><img src="${esc(imgUrl(mod.i))}" alt=""></span>`;
		}
	} else {
		const damage = item.dt ? defs.damageTypes[item.dt] : null;
		if (damage && damage.i) {
			html += `<img class="itemIconContainerEnergy" data-damage-type="${damage.e}" src="${esc(imgUrl(damage.i))}" alt="">`;
		}
	}
	html += (item.p || '') + '</div>';
	if (level) html += `<div class="godroll-border" title="${esc(t('godRollLevel', { n: level }))}"></div>`;
	html += '</div>';
	return html;
}

function sortItems(items, defs) {
	return [...items].sort((a, b) => {
		const da = defs.items[a.h];
		const dbb = defs.items[b.h];
		return (dbb.r - da.r) || (b.p - a.p) || da.n.localeCompare(dbb.n);
	});
}

/* Layout helpers ---------------------------------------------------------------
   slotGrid(): rows = item slots, columns = classes or characters.
   Wide frame: a grid with a vertical slot label on the left, rows aligned across the
   columns. Narrow frame (container query in app.css): one block per column; each cell
   then shows its own slot label. "order" keeps the column blocks together. */

function countHtml(have, total) {
	return total === undefined
		? `<span class="grp-count">${esc(have)}</span>`
		: `<span class="grp-count${have === total ? ' full' : ''}">${esc(have)}/${esc(total)}</span>`;
}

// classTypes[c]: class of column c (light class tint), or undefined.
function slotGrid(columns, rows, classTypes = []) {
	const n = columns.length;
	const tint = (c) => (classTypes[c] !== undefined ? ` cls-${classTypes[c]}` : '');
	let html = `<div class="slot-grid" style="--cols:${n}">`; // no vertical slot labels: the slot name is the tooltip of the cell
	columns.forEach((col, c) => {
		html += `<div class="sg-head${tint(c)}" style="--o:${c * 100}">${col}</div>`;
	});
	rows.forEach((row, r) => {
		row.cells.forEach((cell, c) => {
			html += `<div class="sg-cell${r % 2 ? ' odd' : ''}${tint(c)}" style="--o:${c * 100 + r + 1}" title="${esc(row.label)}">` +
				`<div class="sg-cell-label">${esc(row.label)}${cell.count || ''}</div>` +
				`<div class="sg-tiles">${cell.html}</div></div>`;
		});
	});
	return html + '</div>';
}

// Full-width slot rows (weapons): label with count above the tiles
function slotRows(rows) {
	return '<div class="slot-rows">' + rows.map(row =>
		`<div class="sr-row"><div class="sr-label">${esc(row.label)}${row.count || ''}</div><div class="sg-tiles">${row.html}</div></div>`
	).join('') + '</div>';
}

function sectionHead(title, id, extra = '') {
	return `<div ${id ? `id="${id}" ` : ''}class="heading">${esc(title)}${extra}</div>`;
}

/* Exotic collection */
export function exoticArmorTile(player, piece) {
	const collected = isCollected(player, piece);
	return {
		collected,
		html: `<div class="itemIconContainer${collected ? '' : ' unavailable'}" data-kind="exotic" data-pid="${esc(player.membershipId)}" data-h="${piece.h}" tabindex="0" title="${esc(itemTitle(piece))}">` +
			`<img src="${esc(imgUrl(piece.i))}" alt="" loading="lazy"></div>`
	};
}

export function exoticWeaponTile(player, weapon) {
	const collected = isCollected(player, weapon);
	const progress = catalystProgress(player, weapon.cat);
	const classes = ['itemIconContainer'];
	if (!collected) classes.push('unavailable');
	let style = '';
	// progress: null = no catalyst, 0..99 = open (ring shows progress), 100 = done
	if (progress === 100) {
		classes.push('catalyst-progress', 'completed');
	} else if (progress !== null && weapon.cat) {
		classes.push('catalyst-progress');
		style = ` style="--progression-deg: ${(progress * 3.6).toFixed(1)}deg"`;
	}
	let title = itemTitle(weapon);
	if (progress !== null && weapon.cat) title += ` – ${t('catalyst')} ${progress}%`;
	return {
		collected,
		html: `<div class="${classes.join(' ')}" data-kind="exotic" data-pid="${esc(player.membershipId)}" data-h="${weapon.h}" data-progress="${progress ?? ''}" tabindex="0" title="${esc(title)}"${style}>` +
			`<img src="${esc(imgUrl(weapon.i))}" alt="" loading="lazy"><div class="catalyst-border"></div></div>`
	};
}

function exoticCollectionHtml(player, defs, anchors) {
	// Weapons: one row per slot
	let haveW = 0;
	const weaponRows = [];
	for (const bucket of C.WEAPON_BUCKETS) {
		const tiles = defs.exoticWeapons.filter(w => w.b === bucket).map(w => exoticWeaponTile(player, w));
		if (!tiles.length) continue;
		const have = tiles.filter(x => x.collected).length;
		haveW += have;
		weaponRows.push({ label: defs.buckets[bucket], count: countHtml(have, tiles.length), html: tiles.map(x => x.html).join('') });
	}

	// Armor: rows = slots, columns = classes
	let haveA = 0;
	const classHave = C.CLASS_ORDER.map(() => 0);
	const classTotal = C.CLASS_ORDER.map(() => 0);
	const armorRows = C.ARMOR_BUCKETS.map(bucket => ({
		label: defs.buckets[bucket],
		cells: C.CLASS_ORDER.map((classType, c) => {
			const pieces = defs.exoticArmor.filter(a => a.b === bucket && a.c === classType);
			let have = 0;
			const html = pieces.map(piece => {
				const tile = exoticArmorTile(player, piece);
				if (tile.collected) have++;
				return tile.html;
			}).join('');
			haveA += have;
			classHave[c] += have;
			classTotal[c] += pieces.length;
			return { html, count: countHtml(have, pieces.length) };
		})
	}));
	const classHeads = C.CLASS_ORDER.map((classType, c) =>
		`<div class="sg-head-title">${esc(defs.classes[classType] || '')}${countHtml(classHave[c], classTotal[c])}</div>`);

	return '<section class="inv-section exo-section">' +
		sectionHead(defs.vendors?.exoticWeapons || 'Exotic Weapons', anchors ? 'anch-exos' : '', countHtml(haveW, defs.exoticWeapons.length)) +
		slotRows(weaponRows) +
		sectionHead(defs.vendors?.exoticArmor || 'Exotic Armor', '', countHtml(haveA, defs.exoticArmor.length)) +
		slotGrid(classHeads, armorRows, C.CLASS_ORDER) +
		'</section>';
}

/* Characters: rows = slots, columns = characters. Each cell: the equipped item, then
   the inventory of that slot. */
function characterHeadHtml(character, defs) {
	let html = '<div class="charEmblemImg">' +
		`<img src="${esc(imgUrl(character.emblem))}" alt="">` +
		`<div class="charEmblemClass">${esc(defs.classes[character.c] || '')}</div>` +
		`<div class="charEmblemLvl">&#10023;${esc(character.light)}</div></div><div class="charStats">`;
	for (const statHash of C.CHAR_STAT_ORDER) {
		const stat = defs.stats[statHash];
		const value = character.stats[statHash] ?? 0;
		// Tooltip (ui.js, same look as in the item card): icon, name, value, bar (0-200,
		// mark at 100) and the description of the stat
		const tip = stat
			? `<span class="tip-stat-head"><img src="${esc(imgUrl(stat.i))}" alt=""><span class="tip-name">${esc(stat.n)}</span><span class="tip-stat-value">${esc(value)}</span></span>` +
				`<span class="tip-stat-bar"><i style="width:${Math.min(100, Math.max(0, Number(value) || 0) / 2)}%"></i></span>` +
				(stat.d ? `<span class="tip-text">${esc(stat.d)}</span>` : '')
			: `<span class="tip-stat-value">${esc(value)}</span>`;
		html += `<div class="charStatsItem has-tip" tabindex="0"><img src="${esc(imgUrl(stat?.i))}" alt=""><span>${esc(value)}</span><div class="tip-content" hidden>${tip}</div></div>`;
	}
	return html + '</div>';
}

// Slot rows of the given characters: per slot the equipped item, then the inventory
function characterRows(player, defs, characters) {
	return C.BUCKETS.map(bucket => ({
		label: defs.buckets[bucket],
		cells: characters.map(character => {
			const equipped = character.equipped.filter(item => defs.items[item.h]?.b === bucket);
			const inventory = sortItems(character.inventory.filter(item => defs.items[item.h]?.b === bucket), defs);
			const html = equipped.map(item => itemTile(item, player, defs)).join('') +
				(inventory.length ? '<span class="sg-divider"></span>' + inventory.map(item => itemTile(item, player, defs)).join('') : '');
			return { html, count: inventory.length ? countHtml(inventory.length) : '' };
		})
	}));
}

function charactersHtml(player, defs, anchors) {
	const rows = characterRows(player, defs, player.characters);
	const heads = player.characters.map(character => characterHeadHtml(character, defs));
	return `<section ${anchors ? 'id="anch-equip" ' : ''}class="inv-section char-section">${slotGrid(heads, rows, player.characters.map(c => c.c))}</section>`;
}

/* Vault: weapons in full-width slot rows; armor in rows = slots, columns = classes */
function vaultHtml(player, defs, anchors) {
	const inBucket = bucket => sortItems(player.vault.filter(item => defs.items[item.h]?.b === bucket), defs);
	const weaponRows = C.WEAPON_BUCKETS.map(bucket => {
		const items = inBucket(bucket);
		return { label: defs.buckets[bucket], count: countHtml(items.length), html: items.map(item => itemTile(item, player, defs)).join('') };
	}).filter(row => row.html);

	// Armor for all classes (classType 3) goes to the first column
	const classOf = item => {
		const c = defs.items[item.h]?.c;
		return C.CLASS_ORDER.includes(c) ? c : C.CLASS_ORDER[0];
	};
	const classTotal = C.CLASS_ORDER.map(() => 0);
	const armorRows = C.ARMOR_BUCKETS.map(bucket => {
		const items = inBucket(bucket);
		return {
			label: defs.buckets[bucket],
			cells: C.CLASS_ORDER.map((classType, c) => {
				const mine = items.filter(item => classOf(item) === classType);
				classTotal[c] += mine.length;
				return { html: mine.map(item => itemTile(item, player, defs)).join(''), count: countHtml(mine.length) };
			})
		};
	});
	const classHeads = C.CLASS_ORDER.map((classType, c) =>
		`<div class="sg-head-title">${esc(defs.classes[classType] || '')}${countHtml(classTotal[c])}</div>`);

	return '<section class="inv-section vault-section">' +
		sectionHead(defs.vendors?.vault || 'Vault', anchors ? 'anch-vault' : '', countHtml(player.vault.length)) +
		slotRows(weaponRows) + slotGrid(classHeads, armorRows, C.CLASS_ORDER) +
		'</section>';
}

/* Player header */
function headerHtml(player, { save = false, saved = false } = {}) {
	const logo = C.PLATFORM_LOGOS.includes(player.membershipType)
		? `<img class="platformLogo" src="${C.platformLogo(player.membershipType)}" alt="">` : '';
	const avatar = player.avatar ? `<img class="playerAvatar" src="${esc(player.avatar)}" alt="">` : '';
	// Bungie name with the platform name (Steam, PSN, ...) centred below it; the avatar
	// stays left of this block. The update status sits in the top right corner.
	return '<div class="playerHeaderFrame"><div class="playerHeader">' + avatar +
		'<div class="playerNames">' +
		`<div class="playerName">${esc(player.bungieName || player.displayName)}</div>` +
		`<div class="playerHeaderSub">${esc(player.displayName)}${logo}</div>` +
		'</div></div>' +
		`<div class="playerUpdated" data-ts="${Number(player.updatedAt) || 0}" title="${esc(t('updated', { t: relativeTime(player.updatedAt) }))}">` +
		`<span class="upd-time">${esc(relativeTime(player.updatedAt, true))}</span>` +
		(save ? `<i class="bx ${saved ? 'bxs-save saved' : 'bx-save'} save-player" data-action="save-player" data-pid="${esc(player.membershipId)}" title="${esc(t(saved ? 'bookmarked' : 'saveBookmark'))}" role="button" tabindex="0"></i>` : '') +
		`<i class="bx bx-refresh" data-action="refresh-player" data-pid="${esc(player.membershipId)}" title="${esc(t('refresh'))}" role="button" tabindex="0"></i></div>` +
		'</div><br>';
}

/**
 * Bookmark card (screen "Bookmarks - Players"): the full player (exotic collection,
 * characters, vault), but with one block per class in CLASS_ORDER. A class without a
 * character gets an empty block, so the blocks of all cards line up (CSS subgrid:
 * header, exotics, Titan, Hunter, Warlock, vault).
 */
export function renderBookmarkCard(player, defs) {
	let html = `<div class="eq-card" data-player="${esc(player.membershipId)}"><div class="eq-head">${headerHtml(player)}`;
	if (player.privateInventory) html += `<div class="private-note"><i class="bx bx-lock-alt"></i> ${esc(t('privateInventory'))}</div>`;
	html += `</div><div class="eq-block">${exoticCollectionHtml(player, defs, false)}</div>`;
	for (const classType of C.CLASS_ORDER) {
		const character = player.characters.find(c => c.c === classType);
		html += character
			? `<div class="eq-block"><section class="inv-section char-section">${slotGrid([characterHeadHtml(character, defs)], characterRows(player, defs, [character]), [classType])}</section></div>`
			: `<div class="eq-char empty"><span>${esc(t('noCharacter', { c: defs.classes[classType] || '' }))}</span></div>`;
	}
	return html + `<div class="eq-block">${vaultHtml(player, defs, false)}</div></div>`;
}

/**
 * Full player view. anchors = false for the fireteam view (no duplicate ids).
 * save = true shows the diskette (save to bookmarks); saved = already bookmarked.
 */
export function renderPlayer(player, defs, { anchors = true, save = false, saved = false } = {}) {
	let html = `<div class="playerMain" data-player="${esc(player.membershipId)}">`;
	html += headerHtml(player, { save, saved });
	if (player.privateInventory) html += `<div class="private-note"><i class="bx bx-lock-alt"></i> ${esc(t('privateInventory'))}</div>`;
	html += exoticCollectionHtml(player, defs, anchors);
	html += charactersHtml(player, defs, anchors);
	html += vaultHtml(player, defs, anchors);
	html += '</div><br><br>';
	return html;
}

export function renderEmpty() {
	return `<div class="no-players"><i class="bx bx-user-plus"></i><p>${esc(t('noPlayers'))}</p></div>`;
}

/*
 * Armor set (Armor 3.0): the bonus perks for 2 and 4 equipped pieces. When the item
 * is on a character, the perks that its equipped pieces activate are marked.
 */
function setBonusHtml(def, item, defs, player) {
	const set = def.st ? defs.sets?.[def.st] : null;
	if (!set) return '';
	const owner = player?.characters?.find(c => c.equipped.some(i => i.id === item.id) || c.inventory.some(i => i.id === item.id));
	const worn = owner ? owner.equipped.filter(i => defs.items[i.h]?.st === def.st).length : 0;
	let html = `<div class="item-popup-section set-bonus"><div class="item-popup-section-title">${esc(t('setBonus', { name: set.n }))}` +
		(owner ? ` <span class="set-count">${worn}/${Math.max(...set.p.map(p => p[0]))}</span>` : '') + '</div>';
	for (const [pieces, name, text] of set.p) {
		const active = worn >= pieces;
		html += `<div class="item-popup-row plug has-tip small${active ? ' set-active' : ''}" tabindex="0">` +
			`<span class="set-pieces">${esc(t('setPieces', { n: pieces }))}</span><div>${esc(name)}</div>` +
			`<div class="tip-content" hidden><div class="tip-name">${esc(name)}</div><div class="tip-type">${esc(set.n)} · ${esc(t('setPieces', { n: pieces }))}</div>` +
			(text ? `<div class="tip-text">${esc(text)}</div>` : '') +
			`<div class="tip-source">${esc(t(active ? 'setActive' : 'setInactive'))}</div></div></div>`;
	}
	return html + '</div>';
}

/* Item details popup */
// Stat rows like in the game: name, bar (value of maximum) and value; numeric stats
// (for example Rounds Per Minute, Magazine) show only the number.
let godLevel = 0; // god-roll level of the item in the popup (100 / 90 / 80, 0 = none)

function godRollHeadHtml(god, level) {
	const list = god.picks.map(p => esc(p.n)).join('<br>');
	// 90 % or 80 % god roll: the level goes in front of the eye
	const label = level && level < 100 ? t('godRollLevel', { n: level }) : t('godRoll');
	return `<div class="ips-head"><span class="ips-head-label">${esc(label)}</span>` +
		`<i class="bx bx-show gr-eye has-tip" data-action="toggle-godroll" role="button" tabindex="0" aria-label="${esc(t('godRoll'))}">` +
		`<span class="tip-content" hidden><span class="tip-name">${esc(t('godRoll'))}</span><span class="tip-text">${esc(t('godRollTip'))}</span>` +
		`<span class="tip-stats tip-godroll">${list}</span></span></i></div>`;
}

function statsHtml(def, item, defs, god) {
	if (!item?.st) return '';
	const group = def.sg ? defs.statGroups?.[def.sg] : null;
	const isArmor = C.ARMOR_BUCKETS.includes(def.b);
	const rows = [];
	const shown = new Set();
	const addRow = (hash, max, numeric) => {
		const value = item.st[hash];
		const stat = defs.stats[hash];
		if (value === undefined || !stat?.n || shown.has(String(hash))) return;
		shown.add(String(hash));
		const limit = max || (isArmor ? 45 : 100);
		const percent = Math.max(0, Math.min(100, (value / limit) * 100));
		// God-roll value (blue): only when the god roll changes this stat
		const change = god?.delta[hash] || 0;
		const godValue = change ? Math.max(0, Math.min(numeric ? Infinity : limit, value + change)) : null;
		const godPercent = godValue === null ? 0 : Math.max(0, Math.min(100, (godValue / limit) * 100));
		let godBar = '';
		if (godValue !== null && !numeric) {
			godBar = godValue > value
				? `<span class="ips-god-bar gr-only" style="left:${percent.toFixed(1)}%;width:${(godPercent - percent).toFixed(1)}%"></span>`
				: `<span class="ips-god-mark gr-only" style="left:${godPercent.toFixed(1)}%"></span>`;
		}
		const godText = godValue !== null ? ` <span class="ips-god-value gr-only">${esc(godValue)}</span>` : '';
		const tip = stat.d ? `<div class="tip-content" hidden><div class="tip-name">${esc(stat.n)}</div><div class="tip-text">${esc(stat.d)}</div></div>` : '';
		rows.push(`<div class="ips-row${tip ? ' has-tip' : ''}">${tip}<span class="ips-name">${esc(stat.n)}</span>` +
			(numeric ? '<span class="ips-bar none"></span>' : `<span class="ips-bar"><span style="width:${percent.toFixed(1)}%"></span>${godBar}</span>`) +
			`<span class="ips-value">${esc(value)}${godText}</span></div>`);
	};
	for (const [hash, max, numeric] of group || []) addRow(hash, max, numeric);
	for (const hash of Object.keys(item.st)) addRow(hash, 0, 0); // stats that are not in the group
	if (!rows.length) return '';
	if (isArmor) {
		const total = C.CHAR_STAT_ORDER.reduce((sum, hash) => sum + (item.st[hash] || 0), 0);
		if (total) rows.push(`<div class="ips-row total"><span class="ips-name">${esc(t('total'))}</span><span class="ips-bar none"></span><span class="ips-value">${total}</span></div>`);
	}
	return `<div class="item-popup-stats">${god ? godRollHeadHtml(god, godLevel) : ''}${rows.join('')}</div>`;
}

const COSMETIC_SOCKET_CATS = new Set([2048875504, 1926152773]); // Weapon cosmetics, armor cosmetics

// Tooltip content of a plug (perk, trait, mod, cosmetic). The page shows it on hover.
function plugTipHtml(plug, defs) {
	let html = `<div class="tip-name">${esc(plug.n)}</div>`;
	if (plug.y) html += `<div class="tip-type">${esc(plug.y)}</div>`;
	if (plug.d) html += `<div class="tip-text">${esc(plug.d)}</div>`;
	if (plug.x) html += `<div class="tip-text">${esc(plug.x)}</div>`;
	// Shader: where to get it (unknown source: a general hint)
	if (plug.o !== undefined) html += `<div class="tip-source"><i class="bx bx-map-pin"></i> ${esc(plug.o || t('shaderSourceUnknown'))}</div>`;
	if (plug.s) {
		const rows = plug.s.filter(([h]) => defs.stats[h]?.n).map(([h, v]) =>
			`<div class="tip-stat ${v > 0 ? 'up' : 'down'}"><span>${v > 0 ? '+' : ''}${esc(v)}</span> ${esc(defs.stats[h].n)}</div>`);
		if (rows.length) html += `<div class="tip-stats">${rows.join('')}</div>`;
	}
	return html;
}

// Sockets grouped by category (intrinsic, perks, mods, cosmetics): icon and name;
// the details show as a tooltip. Read-only: no buttons to change anything.
function socketsHtml(def, item, defs, god) {
	if (!item?.pl || !def.sc) return '';
	let html = '';
	for (const [catHash, indexes] of def.sc) {
		const cat = defs.socketCats?.[catHash];
		const plugs = indexes.map(i => item.pl[i]).map(h => (h ? defs.plugs[h] : null)).filter(p => p && p.n && !p.e);
		if (!plugs.length) continue;
		const cosmetic = COSMETIC_SOCKET_CATS.has(catHash);
		html += `<div class="item-popup-section">${cat?.n ? `<div class="item-popup-section-title">${esc(cat.n)}</div>` : ''}`;
		for (const plug of plugs) {
			html += `<div class="item-popup-row plug has-tip${cosmetic ? ' small' : ''}" tabindex="0">` +
				(plug.i ? `<img class="item-popup-icon" src="${esc(imgUrl(plug.i))}" alt="">` : '<span class="item-popup-icon"></span>') +
				`<div class="item-popup-plug-text"><div class="item-popup-plug-name">${esc(plug.n)}</div>` +
				(plug.y ? `<div class="item-popup-plug-type">${esc(plug.y)}</div>` : '') + '</div>' +
				(god?.names.has(plug.n) ? '<i class="bx bxs-like gr-mark gr-only"></i>' : '') +
				`<div class="tip-content" hidden>${plugTipHtml(plug, defs)}${god?.names.has(plug.n) ? `<div class="tip-wish gr-only"><i class="bx bxs-like"></i> ${esc(t('wishlistPerk'))}</div>` : ''}</div></div>`;
		}
		html += '</div>';
	}
	return html;
}

export function renderItemPopup(info, defs) {
	const { def, item, collected, progress, kind } = info;
	const rows = [];
	const tierName = defs.tierNames?.[def.r] || '';
	rows.push(`<div class="item-popup-type">${esc(def.t)}${tierName ? ' · ' + esc(tierName) : ''}</div>`);

	if (kind === 'exotic') {
		rows.push(`<div class="item-popup-row ${collected ? 'ok' : 'missing'}"><i class="bx ${collected ? 'bx-check-circle' : 'bx-x-circle'}"></i> ${esc(collected ? t('acquired') : t('notAcquired'))}</div>`);
		if (progress !== null && progress !== undefined) {
			const label = progress === 100 ? t('catalystComplete') : `${t('catalyst')}: ${progress}%`;
			rows.push(`<div class="item-popup-row"><div class="item-popup-bar"><span style="width:${progress}%"></span></div>${esc(label)}</div>`);
		}
	}

	let details = '';
	if (item) {
		if (item.p) rows.push(`<div class="item-popup-row"><span class="label">${esc(t('power'))}</span> &#10023;${esc(item.p)}</div>`);
		if (item.gt) rows.push(`<div class="item-popup-row"><span class="label">${esc(t('tier'))}</span> <span class="tier-pips inline">${'<i></i>'.repeat(Math.min(item.gt, 5))}</span></div>`);
		const damage = item.dt ? defs.damageTypes[item.dt] : null;
		if (damage && damage.i && !C.ARMOR_BUCKETS.includes(def.b)) {
			rows.push(`<div class="item-popup-row"><img class="item-popup-icon" data-damage-type="${damage.e}" src="${esc(imgUrl(damage.i))}" alt=""> ${esc(damage.n)}</div>`);
		}
		if (item.cap) rows.push(`<div class="item-popup-row"><span class="label">${esc(t('energy'))}</span> ${esc(item.cap)}</div>`);
		const flags = [];
		if (item.eq) flags.push(`<i class="bx bx-check"></i> ${esc(t('equipped'))}`);
		if (item.mw) flags.push(`<i class="bx bxs-star"></i> ${esc(t('masterwork'))}`);
		if (item.cr) flags.push(`<i class="bx bx-wrench"></i> ${esc(t('crafted'))}`);
		if (flags.length) rows.push(`<div class="item-popup-row flags">${flags.map(f => `<span>${f}</span>`).join('')}</div>`);

		// God rolls can be switched off in the Settings submenu
		const god = state.settings.godRolls !== false && C.WEAPON_BUCKETS.includes(def.b) ? godRoll(def, item, defs, info.wishlist) : null;
		godLevel = god ? godRollLevel(def, item, defs, info.wishlist) : 0;
		const sockets = socketsHtml(def, item, defs, god);
		if (!sockets) { // old player model without socket data: short armor rows
			for (const [key, label] of [['arch', t('archetype')], ['mod', t('mod')], ['tune', t('mod')]]) {
				const plug = item[key] ? defs.plugs[item[key]] : null;
				if (!plug || plug.e) continue;
				rows.push(`<div class="item-popup-row plug has-tip">${plug.i ? `<img class="item-popup-icon" src="${esc(imgUrl(plug.i))}" alt="">` : '<span class="item-popup-icon"></span>'}<div><span class="label">${esc(label)}</span> ${esc(plug.n)}</div><div class="tip-content" hidden>${plugTipHtml(plug, defs)}</div></div>`);
			}
		}
		details = statsHtml(def, item, defs, god) + sockets + setBonusHtml(def, item, defs, info.player);
	} else if (kind === 'exotic') {
		rows.push(`<div class="item-popup-row note">${esc(t('noInstance'))}</div>`);
	}

	const flavor = def.f ? `<div class="item-popup-flavor">${esc(def.f)}</div>` : '';
	return `<div class="item-popup-head${def.r === 6 ? ' exotic' : ''}">` +
		`<img src="${esc(imgUrl(def.i))}" alt=""><div class="item-popup-name">${esc(def.n)}</div>` +
		'<div class="item-popup-tools"><i class="bx bx-x" data-action="close-popup" role="button" tabindex="0"></i>' +
		(def.n ? `<i class="bx ${info.filtered ? 'bxs-filter-alt act' : 'bx-filter-alt'} item-popup-filter" data-action="toggle-filter" data-name="${esc(def.n)}" title="${esc(t(info.filtered ? 'filterRemove' : 'filterAdd'))}" role="button" tabindex="0"></i>` : '') +
		'</div></div>' +
		`<div class="item-popup-body"><div class="item-popup-info">${rows.join('')}</div>${details}${flavor}</div>`;
}
