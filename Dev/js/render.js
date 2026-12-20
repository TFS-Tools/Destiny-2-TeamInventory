/*********************************************************************************/
/* HTML generation                                                               */
/*********************************************************************************/

import * as C from './config.js';
import { t, getLanguage } from './i18n.js';
import { isCollected, catalystProgress } from './player.js';

export const PLACEHOLDER = 'css/images/placeholder.png';

const ESCAPE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(value) {
	return String(value ?? '').replace(/[&<>"']/g, ch => ESCAPE[ch]);
}

export function imgUrl(path) {
	if (!path) return PLACEHOLDER;
	return path.startsWith('http') ? path : C.BNET + path;
}

function itemTitle(def) {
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
function itemTile(item, player, defs) {
	const def = defs.items[item.h];
	if (!def) return '';
	const isArmor = C.ARMOR_BUCKETS.includes(def.b);
	const classes = ['itemIconContainer'];
	if (item.eq) classes.push('equipped');
	if (item.mw) classes.push('master');
	if (def.r === 6) classes.push('exotic');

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

/* Exotic collection */
function exoticWeaponsHtml(player, defs, anchors) {
	let html = `<div class="item-list"><div ${anchors ? 'id="anch-exos" ' : ''}class="heading">${esc(defs.vendors?.exoticWeapons || 'Exotic Weapons')}</div>`;
	for (const bucket of C.WEAPON_BUCKETS) {
		const weapons = defs.exoticWeapons.filter(w => w.b === bucket);
		if (weapons.length === 0) continue;
		html += `<div class="exo-weapons"><div class="headline-weapon-bucket">${esc(defs.buckets[bucket])}</div>`;
		for (const weapon of weapons) {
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
			html += `<div class="${classes.join(' ')}" data-kind="exotic" data-pid="${esc(player.membershipId)}" data-h="${weapon.h}" data-progress="${progress ?? ''}" tabindex="0" title="${esc(title)}"${style}>` +
				`<img src="${esc(imgUrl(weapon.i))}" alt="" loading="lazy">` +
				'<div class="catalyst-border"></div>' +
				'</div>';
		}
		html += '</div>';
	}
	return html + '</div>';
}

function exoticArmorHtml(player, defs) {
	let html = `<div class="item-list"><div class="heading">${esc(defs.vendors?.exoticArmor || 'Exotic Armor')}</div>`;
	C.ARMOR_BUCKETS.forEach((bucket, bucketIndex) => {
		html += '<div class="exo-armor-bucket">';
		C.CLASS_ORDER.forEach((classType, classIndex) => {
			const pieces = defs.exoticArmor.filter(a => a.b === bucket && a.c === classType);
			html += '<div class="exo-armor-class">';
			if (bucketIndex === 0) html += `<div class="headline-armor-class">${esc(defs.classes[classType] || '')}</div>`;
			html += `<div class="headline-armor-bucket">${classIndex === 0 ? esc(defs.buckets[bucket]) : '&emsp;'}</div>`;
			for (const piece of pieces) {
				const collected = isCollected(player, piece);
				html += `<div class="itemIconContainer${collected ? '' : ' unavailable'}" data-kind="exotic" data-pid="${esc(player.membershipId)}" data-h="${piece.h}" tabindex="0" title="${esc(itemTitle(piece))}">` +
					`<img src="${esc(imgUrl(piece.i))}" alt="" loading="lazy"></div>`;
			}
			html += '</div>';
		});
		html += '</div>';
	});
	return html + '</div>';
}

/* Characters */
function charactersHtml(player, defs, anchors) {
	// .charSection scrolls sideways on narrow screens, so the 3 columns stay aligned
	let html = `<div class="charSection"><div ${anchors ? 'id="anch-equip" ' : ''}class="charList">`;
	for (const character of player.characters) {
		html += '<div class="charEmblemImg">' +
			`<img src="${esc(imgUrl(character.emblem))}" alt="">` +
			`<div class="charEmblemClass">${esc(defs.classes[character.c] || '')}</div>` +
			`<div class="charEmblemLvl">&#10023;${esc(character.light)}</div>` +
			'<div class="charStats">';
		for (const statHash of C.CHAR_STAT_ORDER) {
			const stat = defs.stats[statHash];
			const value = character.stats[statHash] ?? 0;
			const tip = stat ? `${stat.n}: ${value}${stat.d ? ' – ' + stat.d : ''}` : String(value);
			html += `<div class="charStatsItem" title="${esc(tip)}"><img src="${esc(imgUrl(stat?.i))}" alt=""><span>${esc(value)}</span></div>`;
		}
		html += '</div></div>';
	}
	html += '</div><br style="clear:left"><br>';

	for (const bucket of C.BUCKETS) {
		html += '<div class="charItemBucket">';
		for (const character of player.characters) {
			html += '<div class="charItems"><div class="charItemsEquip">';
			for (const item of character.equipped) {
				if (defs.items[item.h]?.b === bucket) html += itemTile(item, player, defs);
			}
			html += '</div><div class="charItemsInv">';
			const inventory = sortItems(character.inventory.filter(item => defs.items[item.h]?.b === bucket), defs);
			for (const item of inventory) html += itemTile(item, player, defs);
			html += '</div></div>';
		}
		html += '</div>';
	}
	return html + '</div>';
}

/* Vault */
function vaultHtml(player, defs, anchors) {
	let html = `<br style="clear:left"><br><div ${anchors ? 'id="anch-vault" ' : ''}class="heading">${esc(defs.vendors?.vault || 'Vault')}</div>`;
	for (const bucket of C.BUCKETS) {
		const items = sortItems(player.vault.filter(item => defs.items[item.h]?.b === bucket), defs);
		if (items.length === 0) continue;
		html += `<div class="vaultItems"><div class="headline-vault-bucket">${esc(defs.buckets[bucket])} <span>${items.length}</span></div>`;
		for (const item of items) html += itemTile(item, player, defs);
		html += '</div>';
	}
	return html;
}

/* Player header */
function headerHtml(player) {
	const logo = C.PLATFORM_LOGOS.includes(player.membershipType)
		? `<img class="platformLogo" src="css/images/logo${player.membershipType}.svg" alt="">` : '';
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
		`<i class="bx bx-refresh" data-action="refresh-player" data-pid="${esc(player.membershipId)}" title="${esc(t('refresh'))}" role="button" tabindex="0"></i></div>` +
		'</div><br>';
}

/**
 * Full player view. anchors = false for the fireteam view (no duplicate ids).
 */
export function renderPlayer(player, defs, { anchors = true } = {}) {
	let html = `<div class="playerMain" data-player="${esc(player.membershipId)}">`;
	html += headerHtml(player);
	if (player.privateInventory) html += `<div class="private-note"><i class="bx bx-lock-alt"></i> ${esc(t('privateInventory'))}</div>`;
	html += exoticWeaponsHtml(player, defs, anchors);
	html += exoticArmorHtml(player, defs);
	html += '<br style="clear:left"><br>';
	html += charactersHtml(player, defs, anchors);
	html += vaultHtml(player, defs, anchors);
	html += '</div><br><br>';
	return html;
}

export function renderEmpty() {
	return `<div class="no-players"><i class="bx bx-user-plus"></i><p>${esc(t('noPlayers'))}</p></div>`;
}

/* Item details popup */
// Stat rows like in the game: name, bar (value of maximum) and value; numeric stats
// (for example Rounds Per Minute, Magazine) show only the number.
const WEAPON_PERKS_CAT = 4241085061;

// Community god roll of a weapon (DIM wishlist summary: perk -> number of rolls).
// For each perk socket: the most recommended perk of the same type (barrel, magazine,
// trait ...). Returns the perks, the stat change against the current roll and the
// names of all recommended perks; null when the wishlist has no entry.
function godRoll(def, item, defs, wishlist) {
	const entry = wishlist?.[item?.h];
	const cat = def.sc?.find(([hash]) => hash === WEAPON_PERKS_CAT);
	if (!entry || !item.pl || !cat) return null;
	const wished = Object.entries(entry).map(([hash, count]) => ({ plug: defs.plugs[hash], count }))
		.filter(w => w.plug?.n).sort((a, b) => b.count - a.count);
	if (!wished.length) return null;
	const names = new Set(wished.map(w => w.plug.n));
	const used = new Set();
	const picks = [];
	const delta = {};
	const add = (plug, sign) => { for (const [hash, value] of plug.s || []) delta[hash] = (delta[hash] || 0) + sign * value; };
	for (const index of cat[1]) {
		const current = defs.plugs[item.pl[index]];
		if (!current || current.e || !current.y) continue;
		const sameType = w => !used.has(w.plug.n) && w.plug.y === current.y;
		// Enhanced perks have their own type ("Enhanced Trait"); the wishlist lists the base perk.
		const similarType = w => !used.has(w.plug.n) && w.plug.y && (current.y.endsWith(w.plug.y) || w.plug.y.endsWith(current.y));
		let best = wished.find(sameType) || wished.find(similarType);
		if (!best) continue;
		const own = wished.find(w => w.plug.n === current.n);
		if (own && own.count === best.count) best = own; // keep the current perk on a tie
		used.add(best.plug.n);
		picks.push(best.plug);
		if (best.plug.n !== current.n) { add(current, -1); add(best.plug, 1); }
	}
	return picks.length ? { picks, delta, names } : null;
}

function godRollHeadHtml(god) {
	const list = god.picks.map(p => esc(p.n)).join('<br>');
	return `<div class="ips-head"><span class="ips-head-label gr-only">${esc(t('godRoll'))}</span>` +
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
	return `<div class="item-popup-stats">${god ? godRollHeadHtml(god) : ''}${rows.join('')}</div>`;
}

const COSMETIC_SOCKET_CATS = new Set([2048875504, 1926152773]); // Weapon cosmetics, armor cosmetics

// Tooltip content of a plug (perk, trait, mod, cosmetic). The page shows it on hover.
function plugTipHtml(plug, defs) {
	let html = `<div class="tip-name">${esc(plug.n)}</div>`;
	if (plug.y) html += `<div class="tip-type">${esc(plug.y)}</div>`;
	if (plug.d) html += `<div class="tip-text">${esc(plug.d)}</div>`;
	if (plug.x) html += `<div class="tip-text">${esc(plug.x)}</div>`;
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

		const god = C.WEAPON_BUCKETS.includes(def.b) ? godRoll(def, item, defs, info.wishlist) : null;
		const sockets = socketsHtml(def, item, defs, god);
		if (!sockets) { // old player model without socket data: short armor rows
			for (const [key, label] of [['arch', t('archetype')], ['mod', t('mod')], ['tune', t('mod')]]) {
				const plug = item[key] ? defs.plugs[item[key]] : null;
				if (!plug || plug.e) continue;
				rows.push(`<div class="item-popup-row plug has-tip">${plug.i ? `<img class="item-popup-icon" src="${esc(imgUrl(plug.i))}" alt="">` : '<span class="item-popup-icon"></span>'}<div><span class="label">${esc(label)}</span> ${esc(plug.n)}</div><div class="tip-content" hidden>${plugTipHtml(plug, defs)}</div></div>`);
			}
		}
		details = statsHtml(def, item, defs, god) + sockets;
	} else if (kind === 'exotic') {
		rows.push(`<div class="item-popup-row note">${esc(t('noInstance'))}</div>`);
	}

	const flavor = def.f ? `<div class="item-popup-flavor">${esc(def.f)}</div>` : '';
	return `<div class="item-popup-head${def.r === 6 ? ' exotic' : ''}">` +
		`<img src="${esc(imgUrl(def.i))}" alt=""><div class="item-popup-name">${esc(def.n)}</div>` +
		`<i class="bx bx-x" data-action="close-popup" role="button" tabindex="0"></i></div>` +
		`<div class="item-popup-body"><div class="item-popup-info">${rows.join('')}</div>${details}${flavor}</div>`;
}
