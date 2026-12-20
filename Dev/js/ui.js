/*********************************************************************************/
/* User interface: sidebar, search, player list, settings, item popup            */
/*********************************************************************************/

import * as C from './config.js';
import * as db from './db.js';
import { state, playerList, setDefs, whenDefs } from './state.js';
import { t, setLanguage, applyTranslations } from './i18n.js';
import { api } from './bungie.js';
import { loadPlayer, isCollected, catalystProgress } from './player.js';
import { renderPlayer, renderEmpty, renderItemPopup, esc, imgUrl, PLACEHOLDER, relativeTime } from './render.js';
import { checkDefinitions, updateDefinitions, cancelUpdate } from './manifest.js';
import { notify } from './notify.js';
import * as auth from './auth.js';
import * as fireteam from './fireteam.js';
import * as nav from './nav.js';
import * as people from './people.js';
import * as share from './sharepopup.js';
import * as itemSearch from './itemsearch.js';
import { matchKnown, mergeKnown, splitName } from './knownplayers.js';
import { renderScreen, rerenderCurrent, setMatrixGroup } from './screens.js';
import { EFFECT_NAMES, ParticleField, setBackgroundEffect, setAnimationsEnabled, setEffectAlt } from './effects.js';

const $ = (selector, root = document) => root.querySelector(selector);

const el = {};
let searchTimer = 0;
let searchSeq = 0;

/*********************************************************************************/
/* Init                                                                          */
/*********************************************************************************/

export function initUI() {
	Object.assign(el, {
		sidebar: $('.sidebar'),
		sidebarBtn: $('#sidebar-btn'),
		main: $('#Main'),
		viewMain: $('#viewMain'),
		searchWrapper: $('.search-input'),
		searchInput: $('#searchAcc'),
		suggBox: $('.autocom-box'),
		playerBucket: $('#playerBucket'),
		settingsSubMenu: $('.settingsSubMenu'),
		langOpt: $('.language-options'),
		langBtn: $('#lang-btn'),
		themes: $('.settingsThemes'),
		anims: $('.settingsAnimations'),
		general: $('.settingsGeneral'),
		noAnim: $('#settingsNoAnim'),
		compact: $('#settingsCompact'),
		godRolls: $('#settingsGodRolls'),
		about: $('.aboutFrameOuter'),
		loginBtn: $('#settingsLogin'),
		logoutBtn: $('#settingsLogout'),
		sizeSlider: $('#settingsIconsizeSlider'),
		popup: $('#itemPopup')
	});

	buildLanguageOptions();
	document.getElementById('appVersion').textContent = C.APP_VERSION;
	initTips();

	document.addEventListener('click', onClick);
	// Easter eggs: double-click the Matrix option (Destiny symbols) or the Hive option (green)
	el.langBtn.addEventListener('dblclick', () => toggleHiveLang());
	el.anims.addEventListener('dblclick', (event) => {
		const anim = event.target.closest('.anim-opt')?.dataset.anim;
		if (anim in EASTER_EGGS) toggleEasterEgg(anim);
	});
	document.addEventListener('keydown', onKeyDown);
	// Activity cards: double-click on the head opens raid.report of that player.
	document.addEventListener('dblclick', (event) => {
		const head = event.target.closest('.act-head[data-raidreport]');
		if (head) window.open(head.dataset.raidreport, '_blank', 'noopener');
	});
	document.addEventListener('mousedown', onOutsidePointer);
	window.addEventListener('resize', placeUpdateBanner);
	// The sidebar opens and closes with a width transition: follow the frame.
	new ResizeObserver(placeUpdateBanner).observe(el.viewMain);
	window.addEventListener('scroll', onScroll, { passive: true });

	// Image fallback and fade-in for all images (also images added later).
	document.addEventListener('error', (event) => {
		const img = event.target;
		if (img.tagName !== 'IMG') return;
		// Small socket icons (archetype, mod, damage type): remove them, no placeholder
		const socket = img.closest('.mod-icon') || (img.matches('.archetype-icon, .itemIconContainerEnergy, .item-popup-icon') ? img : null);
		if (socket) { socket.remove(); return; }
		if (!img.dataset.fallback) {
			img.dataset.fallback = '1';
			img.src = PLACEHOLDER;
		}
	}, true);
	document.addEventListener('load', (event) => {
		if (event.target.tagName === 'IMG') event.target.classList.add('loaded');
	}, true);

	el.searchInput.addEventListener('input', () => { showKnown(el.searchInput.value); scheduleSearch(el.searchInput.value); });
	el.searchInput.addEventListener('keydown', (event) => {
		if (event.key === 'Enter') { clearTimeout(searchTimer); searchPlayer(el.searchInput.value); }
		if (event.key === 'Escape') closeSearch();
	});
	el.searchInput.addEventListener('focus', () => { if (el.suggBox.children.length) el.searchWrapper.classList.add('active'); });

	el.sizeSlider.addEventListener('input', () => applyIconSize(snapIconSize(), false));
	el.sizeSlider.addEventListener('change', () => applyIconSize(snapIconSize(), true));

	el.noAnim.addEventListener('change', () => applyNoAnimations(el.noAnim.checked, true));
	el.compact.addEventListener('change', () => applyCompact(el.compact.checked, true));
	el.godRolls.addEventListener('change', () => applyGodRolls(el.godRolls.checked, true));
	share.init({ addPlayer });
	itemSearch.init();
	nav.init();
	nav.onChange(onScreenChange);
	fireteam.onUpdate(() => { if (nav.isFireteamRow() && nav.current() !== 'fireteam') rerenderCurrent(); });
	people.onSelfChange(() => { if (nav.isBookmarkRow()) rerenderCurrent(); });
	// The shown player loads again when its data is older than 5 minutes (main view only,
	// not in a hidden tab). A manual refresh sets a new time, so the 5 minutes start again.
	setInterval(() => {
		const player = state.currentId && state.players.get(state.currentId);
		if (nav.current() !== 'main' || document.hidden || !player) return;
		if (Date.now() - (player.updatedAt || 0) > C.PLAYER_STALE_MS) refreshPlayer(player.membershipId, { silent: true });
	}, 30000);
	auth.onAuthChange(updateLoginButtons);

	// Keep the "updated ... ago" texts current.
	setInterval(updateTimes, 30000);

	// Balloons: move up while the settings menu is open, so they do not cover it.
	new MutationObserver(placeNotifications).observe(el.settingsSubMenu, { attributes: true, attributeFilter: ['class'] });
	window.addEventListener('resize', placeNotifications);

	window.addEventListener('offline', () => notify(t('offlineNow'), 'warning', 6000));
	window.addEventListener('online', () => notify(t('onlineAgain'), 'success', 3000));

	initSidebarResizer(); // saved width and stage: applySidebarSettings() (app.js, after the players load)
}

function buildLanguageOptions() {
	el.langOpt.innerHTML = C.LANGUAGES.map(lang =>
		`<div class="lang-opt" id="lang-${lang.code}" data-action="set-lang" data-lang="${lang.code}" role="button" tabindex="0">` +
		`<span class="flag-icon flag-icon-${lang.code}"></span>&nbsp; ${esc(lang.name)}</div>`).join('') +
		// Easter egg (double-click the language button): only shown while it is on
		'<div class="lang-opt hive-opt act" id="lang-hive" data-action="toggle-hive-lang" role="button" tabindex="0"><span class="flag-icon flag-icon-hive"></span>&nbsp; Hive</div>';
}

/*********************************************************************************/
/* Event handling                                                                */
/*********************************************************************************/

const actions = {
	'toggle-sidebar': () => cycleSidebar(),
	'anchor': (target, event) => anchorClick(target, event),
	'add-search': (target) => { closeSearch(true); addPlayer(target.dataset.id, Number(target.dataset.type) || -1); },
	'show-player': (target) => {
		nav.go('main');
		showPlayer(target.dataset.pid);
		if (isSmallScreen() && sidebarStage === 'full') setSidebarStage('hidden', false);
	},
	'remove-player': (target, event) => { event.stopPropagation(); removePlayer(target.dataset.pid); },
	'refresh-player': (target, event) => { event.stopPropagation(); refreshPlayer(target.dataset.pid); },
	'save-player': (target, event) => { event.stopPropagation(); bookmarkLoaded(fireteam.getPlayer(target.dataset.pid), target); },
	'toggle-settings': () => { if (el.settingsSubMenu.classList.contains('open')) closePanels(); else togglePanel(el.settingsSubMenu); },
	'toggle-lang': () => togglePanel(el.langOpt),
	'set-lang': (target) => setLang(target.dataset.lang),
	'toggle-hive-lang': () => toggleHiveLang(),
	'toggle-general': () => { closeAnims(); el.themes.classList.remove('open'); togglePanel(el.general); },
	'toggle-themes': () => { closeAnims(); el.general.classList.remove('open'); togglePanel(el.themes); },
	'toggle-anims': () => { el.themes.classList.remove('open'); el.general.classList.remove('open'); toggleAnims(); },
	'set-anim': (target) => setAnimation(target.dataset.anim),
	'set-theme': (target) => setTheme(target.dataset.theme),
	'toggle-about': () => el.about.classList.toggle('closed'),
	'clear-cache': () => clearCache(),
	'show-login': () => auth.login(), // opens the Bungie login popup at once
	'logout': () => { closePanels(); auth.logout(); },
	'open-fireteam': () => { closePanels(); nav.go('fireteam'); },
	'open-bookmarks': () => { closePanels(); window.scrollTo(0, 0); nav.go('bmPlayers'); },
	'close-fireteam': () => nav.go('main'),
	'nav': (target) => nav.move(target.dataset.dir),
	'toggle-filter': (target) => toggleFilter(target),
	'remove-filter': (target, event) => { event.stopPropagation(); removeFilter(target.dataset.name); },
	'open-share': () => { closePanels(); share.toggle(); },
	'matrix-group': (target) => setMatrixGroup(target.dataset.screen, target.dataset.group),
	'refresh-fireteam': () => fireteam.refresh(),
	'close-popup': () => hidePopup(),
	'toggle-godroll': () => toggleGodRoll()
};

function onClick(event) {
	const actionEl = event.target.closest('[data-action]');
	if (actionEl && actions[actionEl.dataset.action]) {
		actions[actionEl.dataset.action](actionEl, event);
		return;
	}
	const tile = event.target.closest('.itemIconContainer[data-kind]');
	if (tile) {
		showPopup(tile);
		return;
	}
	if (!event.target.closest('#itemPopup')) hidePopup();
}

function onKeyDown(event) {
	// Text fields get the keys (a check box with focus does not).
	const typing = !!document.activeElement?.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, select');
	if (event.key === 'Escape') {
		hidePopup();
		closePanels();
		if (share.isOpen()) { share.close(); return; }
		if (nav.current() !== 'main') nav.go('main');
		return;
	}
	if ((event.key === 'Enter' || event.key === ' ') && !typing) {
		const focused = document.activeElement;
		if (focused?.matches('[data-action][role="button"], .itemIconContainer[data-kind]')) {
			event.preventDefault();
			focused.click();
			return;
		}
	}
	const menuOpen = [el.settingsSubMenu, el.langOpt, el.themes, el.anims, el.general].some(node => node.classList.contains('open')) ||
		!el.about.classList.contains('closed');
	const overlay = menuOpen || !el.popup.hidden || share.isOpen() || !document.getElementById('loadingFrame').classList.contains('closed');
	if (typing || overlay) return;
	if (/^[0-9]$/.test(event.key) && !event.ctrlKey && !event.altKey && !event.metaKey) { digitKey(Number(event.key)); return; }
	nav.handleKey(event);
}

/**
 * Digit keys. Main view: 1 Exotics, 2 Characters, 3 Vault (like the sidebar anchors).
 * Other screens: digit n scrolls to player n (row, card or inventory; 0 = 10).
 */
function digitKey(digit) {
	const behavior = animationsOff() ? 'auto' : 'smooth';
	if (nav.current() === 'main') {
		const anchor = ANCHORS[digit - 1];
		if (!anchor) return;
		document.getElementById(anchor.section)?.scrollIntoView({ behavior, block: 'start' });
		setAnchor(anchor.anchor);
		return;
	}
	const index = (digit === 0 ? 10 : digit) - 1;
	const screen = document.querySelector('#Main > .open');
	const targets = screen?.querySelectorAll('.matrix tbody tr, .act-card, #contentFireteam .playerMain');
	const target = targets?.[index];
	if (!target) return;
	target.scrollIntoView({ behavior, block: target.matches('.playerMain') ? 'start' : 'nearest' });
	target.classList.remove('key-flash');
	void target.offsetWidth; // restart the animation
	target.classList.add('key-flash');
}

/*********************************************************************************/
/* Item filter list (funnel icon in the item popup -> filter matrix)             */
/*********************************************************************************/

const filterList = () => (Array.isArray(state.settings.filterItems) ? state.settings.filterItems : []);

async function saveFilters(list) {
	state.settings.filterItems = list;
	await db.setSetting('filterItems', list);
	if (nav.current().endsWith('Filter')) rerenderCurrent();
}

async function toggleFilter(icon) {
	const name = icon.dataset.name;
	const has = filterList().includes(name);
	await saveFilters(has ? filterList().filter(n => n !== name) : [...filterList(), name]);
	icon.classList.toggle('bx-filter-alt', has);
	icon.classList.toggle('bxs-filter-alt', !has);
	icon.classList.toggle('act', !has);
	icon.title = t(has ? 'filterAdd' : 'filterRemove');
	notify(t(has ? 'filterRemoved' : 'filterAdded', { name }), 'info', 2000);
}

async function removeFilter(name) {
	await saveFilters(filterList().filter(n => n !== name));
}

/*********************************************************************************/
/* Screen changes (nav.js)                                                       */
/*********************************************************************************/

let stageBeforeBookmarkRow = null;

function onScreenChange(id, previous) {
	hidePopup();
	// Fireteam rows: no sidebar. Bookmark rows: the small sidebar (profile pictures);
	// the user can open it fully. Back on the main view: the stage from before.
	document.body.classList.toggle('fireteam-mode', nav.isFireteamRow(id));
	if (nav.isBookmarkRow(id) && !nav.isBookmarkRow(previous)) {
		stageBeforeBookmarkRow = sidebarStage;
		if (sidebarStage === 'full') setSidebarStage('mini', false);
	} else if (id === 'main' && stageBeforeBookmarkRow !== null) {
		setSidebarStage(stageBeforeBookmarkRow, false);
		stageBeforeBookmarkRow = null;
	}
	if (nav.isFireteamRow(id)) fireteam.activate(); else fireteam.deactivate();
	if (nav.isBookmarkRow(id)) people.loadSelf(); // only loads when older than 5 minutes
	if (id === 'main') renderCurrent(true);
	else if (id !== 'fireteam') renderScreen(id);
}

function onOutsidePointer(event) {
	const inside = [el.langOpt, el.settingsSubMenu, el.themes, el.anims, el.general, el.about].some(node => node.contains(event.target)) ||
		event.target.closest('#settingsBtnCog');
	if (!inside) closePanels();
	if (share.isOpen() && !event.target.closest('#sharePopup, .share-trigger')) share.close();
	if (!el.searchWrapper.contains(event.target)) el.searchWrapper.classList.remove('active');
}

function togglePanel(panel) {
	panel.classList.toggle('open');
}

function updateTimes() {
	document.querySelectorAll('.playerUpdated[data-ts]').forEach(node => {
		const ts = Number(node.dataset.ts);
		if (!ts) return;
		node.querySelector('.upd-time').textContent = relativeTime(ts, true);
		node.title = t('updated', { t: relativeTime(ts) });
	});
}

function placeNotifications() {
	const box = document.getElementById('notificationContainer');
	if (!box) return;
	const menu = el.settingsSubMenu;
	box.style.bottom = menu.classList.contains('open')
		? `${Math.round(window.innerHeight - menu.getBoundingClientRect().top + 8)}px` : '';
}

function closePanels() {
	el.langOpt.classList.remove('open');
	el.settingsSubMenu.classList.remove('open');
	el.themes.classList.remove('open');
	el.general.classList.remove('open');
	closeAnims();
	el.about.classList.add('closed');
}

/*********************************************************************************/
/* Background animations (settings > Animations)                                 */
/*********************************************************************************/

let previews = [];

// Live previews run only while the submenu is open.
function toggleAnims() {
	if (el.anims.classList.contains('open')) { closeAnims(); return; }
	el.anims.classList.add('open');
	previews = [...el.anims.querySelectorAll('canvas.anim-preview')].map(canvas => {
		const field = new ParticleField(canvas, { preview: true });
		field.set(canvas.dataset.anim);
		return field;
	});
}

function closeAnims() {
	el.anims.classList.remove('open');
	previews.forEach(field => field.stop());
	previews = [];
}

export function applyAnimation(name) {
	const anim = EFFECT_NAMES.includes(name) ? name : 'none';
	setBackgroundEffect(anim);
	el.anims.querySelectorAll('.anim-opt').forEach(node => node.classList.toggle('act', node.dataset.anim === anim));
	return anim;
}

const animationsOff = () => document.documentElement.classList.contains('no-anim');

/** "Disable animations" checkbox: stops all CSS animations and the background effect. */
export function applyNoAnimations(on, save) {
	const off = !!on;
	document.documentElement.classList.toggle('no-anim', off);
	setAnimationsEnabled(!off);
	el.noAnim.checked = off;
	state.settings.noAnimations = off;
	if (save) db.setSetting('noAnimations', off);
}

export function applyCompact(on, save) {
	const compact = !!on;
	document.documentElement.classList.toggle('compact', compact);
	el.compact.checked = compact;
	state.settings.compact = compact;
	if (save) db.setSetting('compact', compact);
}

// Easter egg per animation: the setting that stores it
const EASTER_EGGS = { matrix: 'matrixD2', hive: 'hiveGreen' };

export function applyEasterEggs() {
	for (const [anim, key] of Object.entries(EASTER_EGGS)) {
		const on = !!state.settings[key];
		setEffectAlt(anim, on);
		el.anims.querySelector(`.anim-opt[data-anim="${anim}"]`)?.classList.toggle('alt', on);
	}
}

async function toggleEasterEgg(anim) {
	const key = EASTER_EGGS[anim];
	state.settings[key] = !state.settings[key];
	applyEasterEggs();
	await db.setSetting(key, state.settings[key]);
}

async function setAnimation(name) {
	state.settings.animation = applyAnimation(name);
	await db.setSetting('animation', state.settings.animation);
}

/*********************************************************************************/
/* Sidebar and anchors                                                           */
/*********************************************************************************/

/*
 * Three stages: full (resizable), mini (profile pictures of the players and the
 * gear; only with players in the list) and hidden (only the menu button).
 * The menu button goes full -> mini -> hidden -> full.
 */
let sidebarStage = 'full';
const SIDEBAR_MIN = 200; // px
const SIDEBAR_MAX = 480;
const isSmallScreen = () => window.matchMedia('(max-width: 899px)').matches;

function setSidebarStage(next, save = true) {
	if (next === 'mini' && !state.players.size) next = 'hidden';
	sidebarStage = next;
	el.sidebar.classList.toggle('open', next === 'full');
	el.sidebar.classList.toggle('mini', next === 'mini');
	el.main.classList.toggle('sidebar-open', next === 'full');
	el.main.classList.toggle('sidebar-mini', next === 'mini');
	el.sidebarBtn.classList.toggle('bx-menu-alt-right', next === 'full');
	el.sidebarBtn.classList.toggle('bx-chevron-left', next === 'mini');
	el.sidebarBtn.classList.toggle('bx-menu', next === 'hidden');
	if (next === 'hidden') closePanels();
	// The update banner follows the frame while the sidebar width changes.
	placeUpdateBanner();
	setTimeout(placeUpdateBanner, 350);
	if (save) {
		state.settings.sidebarStage = next;
		db.setSetting('sidebarStage', next);
	}
}

/** Saved sidebar width and stage. On small screens the sidebar is an overlay: start with it closed. */
export function applySidebarSettings() {
	applySidebarWidth(state.settings.sidebarWidth);
	setSidebarStage(isSmallScreen() ? 'hidden' : state.settings.sidebarStage || 'full', false);
}

function cycleSidebar() {
	setSidebarStage({ full: 'mini', mini: 'hidden', hidden: 'full' }[sidebarStage]);
}

/** Width of the full sidebar in px (null = default width of conf.css). */
function applySidebarWidth(px) {
	const root = document.documentElement.style;
	if (!Number.isFinite(px)) { root.removeProperty('--sidebar-width'); return null; }
	const width = Math.round(Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, px)));
	root.setProperty('--sidebar-width', width + 'px');
	return width;
}

/* Drag handle at the right edge of the full sidebar; double-click = default width. */
function initSidebarResizer() {
	const handle = el.sidebar.querySelector('.sidebar-resizer');
	if (!handle) return;
	let dragging = false;
	let width = null;
	handle.addEventListener('pointerdown', (event) => {
		if (sidebarStage !== 'full' || event.button !== 0) return;
		event.preventDefault();
		dragging = true;
		width = null;
		document.body.classList.add('sidebar-resizing');
		try { handle.setPointerCapture(event.pointerId); } catch { /* no capture: the move events still come while over the handle */ }
	});
	handle.addEventListener('pointermove', (event) => {
		if (dragging) width = applySidebarWidth(event.clientX);
	});
	const end = () => {
		if (!dragging) return;
		dragging = false;
		document.body.classList.remove('sidebar-resizing');
		if (width === null) return; // a click without a move
		state.settings.sidebarWidth = width;
		db.setSetting('sidebarWidth', width);
	};
	handle.addEventListener('pointerup', end);
	handle.addEventListener('pointercancel', end);
	handle.addEventListener('dblclick', () => {
		applySidebarWidth(null);
		state.settings.sidebarWidth = null;
		db.setSetting('sidebarWidth', null);
	});
}

const ANCHORS = [
	{ section: 'anch-exos', anchor: 'anchorExo' },
	{ section: 'anch-equip', anchor: 'anchorInv' },
	{ section: 'anch-vault', anchor: 'anchorVault' }
];

function anchorClick(target, event) {
	event.preventDefault();
	const scroll = () => {
		const section = document.getElementById(target.dataset.section);
		if (section) section.scrollIntoView({ behavior: animationsOff() ? 'auto' : 'smooth', block: 'start' });
		setAnchor(target.id);
	};
	// The sections are in the main view: on another screen, go there first.
	if (nav.current() !== 'main') {
		nav.go('main');
		// The view renders and grows while its images load: jump, then correct once
		// the height has not changed for 300 ms (at most 3 s).
		const section = () => document.getElementById(target.dataset.section);
		let last = -1;
		let timer = 0;
		const started = performance.now();
		const observer = new ResizeObserver(() => {
			clearTimeout(timer);
			timer = setTimeout(settle, 300);
		});
		const settle = () => {
			const height = el.viewMain.offsetHeight;
			if (height !== last && performance.now() - started < 3000) { last = height; timer = setTimeout(settle, 300); return; }
			observer.disconnect();
			section()?.scrollIntoView({ behavior: 'auto', block: 'start' });
		};
		requestAnimationFrame(() => requestAnimationFrame(() => {
			section()?.scrollIntoView({ behavior: 'auto', block: 'start' });
			setAnchor(target.id);
			observer.observe(el.viewMain);
			timer = setTimeout(settle, 300);
		}));
	} else scroll();
}

function setAnchor(id) {
	for (const a of ANCHORS) document.getElementById(a.anchor)?.classList.toggle('selected', a.anchor === id);
}

let scrollRaf = 0;
// The update banner starts at the top left corner of the player frame and sticks to
// the top of the window when the page scrolls.
function placeUpdateBanner() {
	const banner = el.viewMain.querySelector('.playerUpdated');
	const frame = el.viewMain.querySelector('.playerMain');
	if (!banner || !frame) return;
	const rect = frame.getBoundingClientRect();
	// Hidden sidebar: the menu button is in the upper left corner; the banner goes below it.
	const button = sidebarStage === 'hidden' ? el.sidebarBtn.getBoundingClientRect() : null;
	const minTop = button && button.right > rect.left ? Math.round(button.bottom) + 4 : 0;
	banner.style.left = Math.round(rect.left) + 'px';
	banner.style.top = Math.max(minTop, Math.round(rect.top)) + 'px';
	banner.classList.toggle('stuck', rect.top <= minTop);
	banner.classList.toggle('below-menu', minTop > 0 && rect.top <= minTop);
}

function onScroll() {
	if (scrollRaf) return;
	scrollRaf = requestAnimationFrame(() => {
		scrollRaf = 0;
		hidePopup();
		placeUpdateBanner();
		let current = ANCHORS[0].anchor;
		for (const a of ANCHORS) {
			const section = document.getElementById(a.section);
			if (section && section.getBoundingClientRect().top < window.innerHeight * 0.35) current = a.anchor;
		}
		setAnchor(current);
	});
}

/*********************************************************************************/
/* Search                                                                        */
/*********************************************************************************/

function scheduleSearch(value) {
	clearTimeout(searchTimer);
	searchTimer = setTimeout(() => searchPlayer(value), 500);
}

function closeSearch(clearInput = false) {
	el.searchWrapper.classList.remove('active');
	if (clearInput) {
		el.searchInput.value = '';
		el.suggBox.innerHTML = '';
	}
}

// Cross Save: an account has one membership per platform, but only the main one is
// active (crossSaveOverride = its own type). The others are not shown.
const activeMembership = (m) => !m.crossSaveOverride || m.crossSaveOverride === m.membershipType;

function resultItem(name, code, membership, known = false) {
	const type = membership.membershipType;
	const logo = C.PLATFORM_LOGOS.includes(type) ? `<img class="platformLogo" src="${C.platformLogo(type)}" alt="">` : '<i class="bx bx-user"></i>';
	const fullName = code ? `${name}#${String(code).padStart(4, '0')}` : name;
	const mark = known ? `<i class="bx bx-history sresult-known" title="${esc(t('searchKnown'))}"></i>` : '';
	return `<li><div class="sresult${known ? ' known' : ''}" data-action="add-search" data-id="${esc(membership.membershipId)}" data-type="${type}" role="button" tabindex="0">${logo}${esc(fullName)}${mark}</div></li>`;
}

/*
 * Known players (local suggestions). Bungie finds only full names, so a part of a
 * name is matched against players the app knows: bookmarks, fireteam members and
 * earlier search results (IndexedDB meta "knownPlayers", at most 500).
 */
let knownStore = null;
let knownSaveTimer = 0;

async function loadKnown() {
	if (!knownStore) knownStore = (await db.getMeta('knownPlayers').catch(() => null)) || [];
	return knownStore;
}

function rememberPlayers(entries) {
	if (!entries.length) return;
	knownStore = mergeKnown(knownStore || [], entries);
	clearTimeout(knownSaveTimer);
	knownSaveTimer = setTimeout(() => db.setMeta('knownPlayers', knownStore), 1000);
}

const knownEntry = (player) => ({ id: player.membershipId, type: player.membershipType, ...splitName(player.bungieName || player.displayName) });

function knownList() {
	const live = [...playerList(), ...fireteam.getMembers()].filter(p => p?.membershipId).map(knownEntry);
	return mergeKnown(knownStore || [], live);
}

function knownItems(input) {
	return matchKnown(knownList(), input).map(p => ({ id: p.id, html: resultItem(p.name, p.code, { membershipId: p.id, membershipType: p.type }, true) }));
}

/** At once while typing: the known players that match (the Bungie search follows). */
async function showKnown(raw) {
	const input = (raw || '').trim();
	if (!input) return;
	await loadKnown();
	if (input !== el.searchInput.value.trim()) return;
	const items = knownItems(input);
	el.suggBox.innerHTML = items.map(i => i.html).join('') + `<li class="sresult-info">${esc(t('searching'))}</li>`;
	el.searchWrapper.classList.add('active');
}

async function searchPlayer(raw) {
	const input = (raw || '').trim();
	const seq = ++searchSeq;
	if (!input) {
		closeSearch(true);
		return;
	}
	await loadKnown();
	const local = knownItems(input);
	el.suggBox.innerHTML = local.map(i => i.html).join('') + `<li class="sresult-info">${esc(t('searching'))}</li>`;
	el.searchWrapper.classList.add('active');

	const match = input.match(/^(.+)#(\d{1,4})$/);
	const results = [];
	const seen = new Set(local.map(i => i.id));
	const found = [];
	try {
		if (match) {
			const memberships = await api.searchExact(match[1].trim(), Number(match[2]));
			for (const m of memberships.filter(activeMembership)) {
				found.push({ id: m.membershipId, type: m.membershipType, name: m.bungieGlobalDisplayName || m.displayName, code: m.bungieGlobalDisplayNameCode });
				if (seen.has(m.membershipId)) continue;
				seen.add(m.membershipId);
				results.push(resultItem(m.bungieGlobalDisplayName || m.displayName, m.bungieGlobalDisplayNameCode, m));
			}
		}
		// Bungie: all players with exactly this name (any #code)
		const prefix = match ? match[1].trim() : splitName(input).name;
		const response = prefix ? await api.searchByPrefix(prefix, 0) : {};
		for (const user of response.searchResults || []) {
			const membership = user.destinyMemberships?.find(activeMembership) || user.destinyMemberships?.[0];
			if (membership) found.push({ id: membership.membershipId, type: membership.membershipType, name: user.bungieGlobalDisplayName, code: user.bungieGlobalDisplayNameCode });
			if (!membership || seen.has(membership.membershipId)) continue;
			seen.add(membership.membershipId);
			results.push(resultItem(user.bungieGlobalDisplayName, user.bungieGlobalDisplayNameCode, membership));
		}
	} catch (error) {
		if (seq !== searchSeq) return;
		el.suggBox.innerHTML = local.map(i => i.html).join('') + `<li class="sresult-info error">${esc(error.message)}</li>`;
		notify(t('searchFailed', { msg: error.message }), 'error', 5000);
		return;
	}
	rememberPlayers(found);
	if (seq !== searchSeq) return; // a newer search runs
	const all = [...local.map(i => i.html), ...results];
	const hint = !results.length && !match ? `<li class="sresult-info">${esc(t(local.length ? 'searchFullName' : 'searchNoPartial'))}</li>` : '';
	el.suggBox.innerHTML = all.length ? all.join('') + hint : (hint || `<li class="sresult-info">${esc(t('noResults'))}</li>`);
}

/*********************************************************************************/
/* Player list                                                                   */
/*********************************************************************************/

export function renderPlayerList() {
	const rows = playerList().map(player => {
		const id = esc(player.membershipId);
		const active = player.membershipId === state.currentId ? ' active' : '';
		const busy = state.loading.has(player.membershipId) ? ' refreshing' : '';
		const progress = refreshSteps.get(player.membershipId);
		const name = esc(player.bungieName || player.displayName);
		return `<li class="player-item${active}${busy}" id="acc-${id}" data-action="show-player" data-pid="${id}" role="button" tabindex="0">` +
			(player.avatar ? `<img class="player-avatar" src="${esc(imgUrl(player.avatar))}" alt="" title="${name}">` : `<span class="player-avatar" title="${name}">${name.slice(0, 1)}</span>`) +
			`<div class="player-info"><span class="player-name" title="${esc(player.bungieName || player.displayName)}">${esc(player.bungieName || player.displayName)}</span>` +
			(progress ? `<span class="player-steps">${progress.step}/${progress.total}</span>` : '') + '</div>' +
			(progress ? `<div class="button-progress-bar" style="width:${(progress.step / progress.total) * 100}%;background:${C.THEMES[state.settings.theme]?.inverse || '#ff0000'}"></div>` : '') +
			'<div class="player-actions">' +
			`<i class="bx bx-refresh" data-action="refresh-player" data-pid="${id}" title="${esc(t('refresh'))}" role="button" tabindex="0"></i>` +
			`<i class="bx bx-trash" data-action="remove-player" data-pid="${id}" title="${esc(t('remove'))}" role="button" tabindex="0"></i>` +
			'</div></li>';
	});
	// Keep rows of players that load now.
	const pending = [...el.playerBucket.querySelectorAll('.loading-player')];
	el.playerBucket.innerHTML = rows.join('');
	pending.forEach(row => el.playerBucket.appendChild(row));
	// The small sidebar shows players; without players it collapses fully.
	if (sidebarStage === 'mini' && !state.players.size) setSidebarStage('hidden', false);
}

function addLoadingRow(id) {
	const row = document.createElement('li');
	row.className = 'player-item loading-player';
	row.id = `loading-player-${id}`;
	row.innerHTML = '<div class="player-info"><span class="player-name"></span></div><div class="button-progress-bar"></div>';
	row.querySelector('.button-progress-bar').style.background = C.THEMES[state.settings.theme]?.inverse || '#ff0000';
	el.playerBucket.appendChild(row);
	updateLoadingRow(row, 0, 6);
	return row;
}

function updateLoadingRow(row, step, total) {
	row.querySelector('.player-name').textContent = `${t('loadingPlayer')} (${step}/${total})`;
	row.querySelector('.button-progress-bar').style.width = `${(step / total) * 100}%`;
}

function sortedInsert(player) {
	// Keep the original order (addedAt) when a player is loaded again.
	const old = state.players.get(player.membershipId);
	player.addedAt = old?.addedAt || player.addedAt || Date.now();
	state.players.set(player.membershipId, player);
	const sorted = [...state.players.values()].sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
	state.players = new Map(sorted.map(p => [p.membershipId, p]));
}

// quiet = true (import of many players): the shown player does not change.
export async function addPlayer(membershipId, membershipType, { quiet = false } = {}) {
	if (!membershipId) return;
	if (state.players.has(membershipId)) {
		if (!quiet) showPlayer(membershipId);
		return;
	}
	if (state.loading.has(membershipId)) return;
	state.loading.add(membershipId);
	const row = addLoadingRow(membershipId);
	try {
		const defs = await whenDefs(); // first start: wait for the background manifest download
		const player = await loadPlayer(membershipId, membershipType, defs, {
			onStep: (step, total) => updateLoadingRow(row, step, total)
		});
		// The requested id can be an old (cross-save) id. Use the id of the loaded profile.
		if (state.players.has(player.membershipId)) {
			row.remove();
			if (quiet) return;
			showPlayer(player.membershipId);
			notify(t('playerAlreadyAdded', { name: player.bungieName || player.displayName }), 'info', 3000);
			return;
		}
		sortedInsert(player);
		await db.savePlayer(player);
		row.remove();
		renderPlayerList();
		if (nav.isBookmarkRow()) rerenderCurrent();
		if (!quiet || !state.currentId) showPlayer(player.membershipId);
		notify(t('playerAdded', { name: player.bungieName || player.displayName }), 'success', 2500);
	} catch (error) {
		console.error('Error adding player:', error);
		row.remove();
		notify(t('playerLoadFailed', { msg: error.message }), 'error', 6000);
	} finally {
		state.loading.delete(membershipId);
	}
}

/** Save a player that is already loaded (fireteam member) to the bookmarks: no new request. */
export async function bookmarkLoaded(player, icon) {
	if (!player) return;
	const name = player.bungieName || player.displayName;
	if (!state.players.has(player.membershipId)) {
		sortedInsert(player);
		await db.savePlayer(player);
		renderPlayerList();
		notify(t('playerAdded', { name }), 'success', 2500);
	} else {
		notify(t('playerAlreadyAdded', { name }), 'info', 2500);
	}
	if (icon) {
		icon.classList.replace('bx-save', 'bxs-save');
		icon.classList.add('saved');
		icon.title = t('bookmarked');
	}
}

// Reload progress per player (step / total): shown in the sidebar row, like a new player
const refreshSteps = new Map();

function updateRefreshRow(membershipId, step, total) {
	refreshSteps.set(membershipId, { step, total });
	const row = document.getElementById(`acc-${membershipId}`);
	if (!row) return;
	const bar = row.querySelector('.button-progress-bar');
	const steps = row.querySelector('.player-steps');
	if (!bar || !steps) { renderPlayerList(); return; }
	bar.style.width = `${(step / total) * 100}%`;
	steps.textContent = `${step}/${total}`;
}

export async function refreshPlayer(membershipId, { silent = false } = {}) {
	const old = state.players.get(membershipId);
	if (!old || state.loading.has(membershipId)) return;
	state.loading.add(membershipId);
	refreshSteps.set(membershipId, { step: 0, total: 6 });
	renderPlayerList();
	try {
		const defs = await whenDefs();
		const player = await loadPlayer(old.membershipId, old.membershipType, defs, {
			onStep: (step, total) => updateRefreshRow(membershipId, step, total)
		});
		if (!state.players.has(membershipId)) return; // removed while it loaded: do not add it again
		player.membershipId = old.membershipId; // keep the key stable
		sortedInsert(player);
		await db.savePlayer(player);
		if (state.currentId === membershipId && nav.current() === 'main') renderCurrent(true);
		if (nav.isBookmarkRow()) rerenderCurrent();
		if (!silent) notify(t('playerUpdated', { name: player.bungieName || player.displayName }), 'success', 2000);
	} catch (error) {
		console.error('Error refreshing player:', error);
		if (!silent) notify(t('playerLoadFailed', { msg: error.message }), 'error', 6000);
	} finally {
		state.loading.delete(membershipId);
		refreshSteps.delete(membershipId);
		renderPlayerList();
	}
}

async function removePlayer(membershipId) {
	const player = state.players.get(membershipId);
	if (!player) return;
	state.players.delete(membershipId);
	await db.deletePlayer(membershipId);
	if (state.currentId === membershipId) {
		const first = state.players.keys().next().value || null;
		if (first) showPlayer(first);
		else { state.currentId = null; renderCurrent(); db.setSetting('currentPlayer', null); }
	}
	renderPlayerList();
	if (nav.isBookmarkRow()) rerenderCurrent();
	notify(t('playerRemoved', { name: player.bungieName || player.displayName }), 'info', 2500);
}

export function showPlayer(membershipId) {
	const player = state.players.get(membershipId);
	if (!player) return;
	const changed = state.currentId !== membershipId;
	state.currentId = membershipId;
	state.settings.currentPlayer = membershipId;
	db.setSetting('currentPlayer', membershipId);
	renderCurrent(!changed);
	renderPlayerList();
	if (changed) window.scrollTo({ top: 0 });
	const builtWithOldManifest = state.defs && player.dv !== state.defs.version;
	if (Date.now() - (player.updatedAt || 0) > C.PLAYER_STALE_MS || player.v !== C.PLAYER_MODEL_VERSION || builtWithOldManifest) {
		refreshPlayer(membershipId, { silent: true });
	}
}

/** Render all views again (new wishlist, new game data). */
export function rerenderAll() {
	renderCurrent(true);
	fireteam.rerender();
	rerenderCurrent();
}

// Render the current player in the main view.
export function renderCurrent(keepScroll = false) {
	const scroll = window.scrollY;
	const player = state.currentId ? state.players.get(state.currentId) : null;
	if (!state.defs) {
		// First start: the manifest downloads in the background (bar at the top)
		el.viewMain.innerHTML = `<div class="no-players"><div class="loader-inline"></div><p>${esc(t('loadingGameData'))}</p></div>`;
		return;
	}
	if (!player) {
		el.viewMain.innerHTML = renderEmpty();
		return;
	}
	if (player.v !== C.PLAYER_MODEL_VERSION) {
		// Old model from version 1 of the app: wait for the reload.
		el.viewMain.innerHTML = `<div class="no-players"><div class="loader-inline"></div><p>${esc(t('loadingPlayer'))}</p></div>`;
		return;
	}
	el.viewMain.innerHTML = renderPlayer(player, state.defs);
	if (keepScroll) window.scrollTo({ top: scroll });
	onScroll();
}

/*********************************************************************************/
/* Item popup                                                                    */
/*********************************************************************************/

function findItem(player, instanceId) {
	if (!instanceId) return null;
	for (const character of player.characters) {
		const found = character.equipped.find(i => i.id === instanceId) || character.inventory.find(i => i.id === instanceId);
		if (found) return found;
	}
	return player.vault.find(i => i.id === instanceId) || null;
}

function findOwnedCopy(player, group) {
	const sameItem = (item) => item.h === group.h || state.defs.items[item.h]?.n === group.n && state.defs.items[item.h]?.b === group.b;
	const all = [
		...player.characters.flatMap(c => c.equipped),
		...player.characters.flatMap(c => c.inventory),
		...player.vault
	];
	return all.find(sameItem) || null;
}

function showPopup(tile) {
	const player = people.findPlayer(tile.dataset.pid, fireteam.getPlayer);
	const hash = Number(tile.dataset.h);
	if (!player || !state.defs) return;
	let info;
	if (tile.dataset.kind === 'exotic') {
		const group = state.defs.exoticWeapons.find(w => w.h === hash) || state.defs.exoticArmor.find(a => a.h === hash);
		if (!group) return;
		// Details of an owned copy (equipped first, then inventory, then vault), if any.
		const owned = findOwnedCopy(player, group);
		info = {
			kind: 'exotic',
			def: { ...(state.defs.items[owned?.h] || state.defs.items[group.h] || {}), ...group, r: 6 },
			item: owned,
			collected: isCollected(player, group),
			progress: group.cat ? catalystProgress(player, group.cat) : null
		};
	} else {
		const def = state.defs.items[hash];
		if (!def) return;
		info = { kind: 'item', def, item: findItem(player, tile.dataset.iid) };
	}
	hideTip();
	info.wishlist = state.wishlist;
	info.player = player;
	info.filtered = filterList().includes(info.def?.n);
	el.popup.innerHTML = renderItemPopup(info, state.defs);
	popupGodRoll = true;
	applyGodRollState();
	el.popup.hidden = false;

	// Position next to the tile, inside the window.
	const rect = tile.getBoundingClientRect();
	const popupRect = el.popup.getBoundingClientRect();
	let left = rect.right + 8;
	if (left + popupRect.width > window.innerWidth - 8) left = rect.left - popupRect.width - 8;
	left = Math.max(8, left);
	let top = Math.min(rect.top, window.innerHeight - popupRect.height - 8);
	top = Math.max(8, top);
	el.popup.style.left = left + 'px';
	el.popup.style.top = top + 'px';
}

function hidePopup() {
	hideTip();
	if (el.popup && !el.popup.hidden) el.popup.hidden = true;
}

/* God-roll stats on or off (eye icon in the stats panel) */

// The eye in the item card hides the god-roll values only for this card: each new
// card starts with them shown again (not saved).
let popupGodRoll = true;

function applyGodRollState() {
	const show = popupGodRoll;
	el.popup.classList.toggle('gr-off', !show);
	const eye = el.popup.querySelector('.gr-eye');
	if (eye) { eye.classList.toggle('bx-show', show); eye.classList.toggle('bx-hide', !show); }
}

function toggleGodRoll() {
	popupGodRoll = !popupGodRoll;
	applyGodRollState();
}

/** Settings submenu "God Rolls": blue rings on the tiles and blue values in the item card. */
export function applyGodRolls(on, save) {
	const show = on !== false;
	document.documentElement.classList.toggle('no-godroll', !show);
	el.godRolls.checked = show;
	state.settings.godRolls = show;
	if (save) { db.setSetting('godRolls', show); hidePopup(); }
}

/* Tooltip for perks, traits, mods and stats in the item popup (hover, focus or tap) */

let tipEl = null;
let tipRow = null;

function showTip(row) {
	const content = row.querySelector('.tip-content');
	if (!content) return;
	if (!tipEl) {
		tipEl = document.createElement('div');
		tipEl.className = 'item-tip';
		tipEl.setAttribute('role', 'tooltip');
		document.body.appendChild(tipEl);
	}
	tipRow = row;
	tipEl.innerHTML = content.innerHTML;
	const statTip = row.classList.contains('charStatsItem');
	tipEl.classList.toggle('stat-tip', statTip);
	tipEl.hidden = false;
	if (statTip) { // character stat: centred below the stat, else above it
		const rowRect = row.getBoundingClientRect();
		const tip = tipEl.getBoundingClientRect();
		let top = rowRect.bottom + 6;
		if (top + tip.height > window.innerHeight - 8) top = rowRect.top - tip.height - 6;
		tipEl.style.left = Math.max(8, Math.min(rowRect.left + rowRect.width / 2 - tip.width / 2, window.innerWidth - tip.width - 8)) + 'px';
		tipEl.style.top = Math.max(8, top) + 'px';
		return;
	}
	// Beside the popup (right, else left); on small screens below or above the row.
	const popup = el.popup.getBoundingClientRect();
	const rowRect = row.getBoundingClientRect();
	const tip = tipEl.getBoundingClientRect();
	let left = popup.right + 8;
	let top = rowRect.top;
	if (left + tip.width > window.innerWidth - 8) left = popup.left - tip.width - 8;
	if (left < 8) {
		left = Math.max(8, Math.min(rowRect.left, window.innerWidth - tip.width - 8));
		top = rowRect.bottom + 4;
		if (top + tip.height > window.innerHeight - 8) top = rowRect.top - tip.height - 4;
	}
	top = Math.max(8, Math.min(top, window.innerHeight - tip.height - 8));
	tipEl.style.left = left + 'px';
	tipEl.style.top = top + 'px';
}

function hideTip() {
	tipRow = null;
	if (tipEl) tipEl.hidden = true;
}

function initTips() {
	const rowOf = target => target.closest?.('#itemPopup .has-tip');
	el.popup.addEventListener('mouseover', (event) => {
		const row = rowOf(event.target);
		if (row && row !== tipRow) showTip(row);
		else if (!row) hideTip();
	});
	el.popup.addEventListener('mouseleave', hideTip);
	el.popup.addEventListener('focusin', (event) => { const row = rowOf(event.target); if (row) showTip(row); });
	// Touch: tap a row to show or hide its tooltip
	el.popup.addEventListener('click', (event) => {
		const row = rowOf(event.target);
		if (!row) return;
		if (row === tipRow && event.pointerType !== 'mouse') hideTip(); else showTip(row);
	});
	el.popup.addEventListener('scroll', hideTip, true);
	// Character stats (banner): hover or focus
	const statOf = target => target.closest?.('.charStatsItem.has-tip');
	document.addEventListener('mouseover', (event) => {
		const stat = statOf(event.target);
		if (stat) { if (stat !== tipRow) showTip(stat); }
		else if (tipRow?.classList.contains('charStatsItem')) hideTip();
	});
	document.addEventListener('focusin', (event) => { const stat = statOf(event.target); if (stat) showTip(stat); });
	document.addEventListener('focusout', (event) => { if (statOf(event.target) === tipRow) hideTip(); });
	window.addEventListener('scroll', () => { if (tipRow?.classList.contains('charStatsItem')) hideTip(); }, { passive: true });
}

/*********************************************************************************/
/* Settings                                                                      */
/*********************************************************************************/

export function applyLanguageUI(lang) {
	setLanguage(lang);
	applyTranslations();
	applyHiveLang(lang);
}

/* Easter egg "Hive": the interface in English, written in Hive runes; the language
   button shows the Hive flag and the language menu shows "Hive" as selected. */
function applyHiveLang(lang = state.settings.lang) {
	const hive = !!state.settings.hiveLang;
	document.documentElement.classList.toggle('hive-lang', hive);
	el.langBtn.className = `flag-icon flag-icon-${hive ? 'hive' : lang} lang-btn`;
	el.langBtn.title = hive ? 'Hive' : '';
	el.langOpt.querySelectorAll('.lang-opt[data-lang]').forEach(node => node.classList.toggle('act', !hive && node.dataset.lang === lang));
}

async function toggleHiveLang() {
	closePanels();
	const on = !state.settings.hiveLang;
	if (on) {
		state.settings.hiveLangPrev = state.settings.lang;
		await db.setSetting('hiveLangPrev', state.settings.lang);
	}
	state.settings.hiveLang = on;
	await db.setSetting('hiveLang', on);
	const target = on ? 'en' : (state.settings.hiveLangPrev || 'en');
	if (target !== state.settings.lang) await setLang(target, true);
	else applyHiveLang();
}

async function setLang(lang, keepHive = false) {
	closePanels();
	// A language from the menu ends the Hive easter egg.
	if (!keepHive && state.settings.hiveLang) {
		state.settings.hiveLang = false;
		db.setSetting('hiveLang', false);
		applyHiveLang();
	}
	if (lang === state.settings.lang) return;
	cancelUpdate(); // stop a download for the old language at once (nothing is stored)
	state.settings.lang = lang;
	await db.setSetting('lang', lang);
	applyLanguageUI(lang);
	renderPlayerList();
	renderCurrent(true); // UI texts change now, item names when the new data is ready
	fireteam.rerender();
	rerenderCurrent();
	try {
		startDefinitionsUpdate(await checkDefinitions(lang), lang);
	} catch (error) {
		console.error('Language change failed:', error);
		notify(t('manifestFailed', { msg: error.message }), 'error', 6000);
	}
}

/*********************************************************************************/
/* Background manifest update with a 3px progress bar at the top                 */
/*********************************************************************************/

const ITEM_TABLE_MB = 200; // the item table is about 200 MB (uncompressed)
let barHideTimer = 0;

function setBar(fraction, title = '') {
	const bar = $('#manifestBar');
	if (!bar) return;
	clearTimeout(barHideTimer);
	if (fraction === null) {
		bar.classList.remove('active');
		barHideTimer = setTimeout(() => { bar.hidden = true; bar.firstElementChild.style.width = '0%'; }, 400);
		return;
	}
	bar.hidden = false;
	bar.classList.add('active');
	const percent = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
	bar.firstElementChild.style.width = percent + '%';
	bar.setAttribute('aria-valuenow', String(percent));
	bar.title = title;
}

function onManifestProgress(msg) {
	if (msg.type === 'progress') {
		setBar(0.02 + Math.min(msg.mb / ITEM_TABLE_MB, 1) * 0.83, t('downloadingManifest', { p: msg.mb }));
	} else if (msg.step === 'processing') {
		setBar(0.9, t('processingManifest'));
	}
}

/**
 * Use the result of checkDefinitions(): show stored definitions at once and,
 * if they are old or in another language, build new ones in the background.
 * The app stays usable; the views render again when the new data is ready.
 */
export async function startDefinitionsUpdate(check, lang) {
	if (check.defs && !state.defs) setDefs(check.defs);
	if (check.offline) notify(t('usingCachedManifest'), 'warning', 6000);
	if (check.upToDate) {
		cancelUpdate(); // for example: back to the stored language during a download
		setBar(null);
		const same = state.defs && state.defs.lang === check.defs?.lang && state.defs.version === check.defs?.version;
		if (check.defs && !same) applyDefs(check.defs, false);
		return;
	}

	const firstStart = !state.defs;
	setBar(0.02, t('downloadingManifest', { p: 0 }));
	notify(t('gameDataDownloading'), 'info', 3500);
	try {
		const defs = await updateDefinitions(check.manifest, lang, onManifestProgress);
		if (lang !== state.settings.lang) return; // an other language was selected meanwhile
		setBar(1);
		setTimeout(() => setBar(null), 300);
		applyDefs(defs, !firstStart);
	} catch (error) {
		if (error.name === 'AbortError') return; // a newer update replaced this one
		console.error('Manifest update failed:', error);
		setBar(null);
		notify(t('manifestFailed', { msg: error.message }), 'error', 8000);
		if (!state.defs) renderManifestError(() => retryDefinitions());
	}
}

function applyDefs(defs, announce) {
	const newVersion = state.defs && state.defs.version !== defs.version;
	setDefs(defs);
	renderPlayerList();
	renderCurrent(true);
	fireteam.rerender();
	rerenderCurrent();
	if (announce) notify(t('gameDataUpdated'), 'success', 2500);
	// Player models refer to manifest lists (exotics, catalysts): reload the shown player
	const current = state.currentId && state.players.get(state.currentId);
	if (current && (newVersion || current.dv !== defs.version)) refreshPlayer(current.membershipId, { silent: true });
}

function renderManifestError(retry) {
	el.viewMain.innerHTML = `<div class="no-players"><i class="bx bx-error"></i><p>${esc(t('manifestFailed', { msg: '' }))}</p>` +
		`<button type="button" class="manifest-retry"><i class="bx bx-refresh"></i> ${esc(t('retry'))}</button></div>`;
	el.viewMain.querySelector('.manifest-retry').addEventListener('click', retry);
}

async function retryDefinitions() {
	renderCurrent();
	try {
		startDefinitionsUpdate(await checkDefinitions(state.settings.lang), state.settings.lang);
	} catch (error) {
		notify(t('manifestFailed', { msg: error.message }), 'error', 8000);
		renderManifestError(() => retryDefinitions());
	}
}

export function applyTheme(name) {
	const theme = C.THEMES[name] ? name : C.DEFAULT_THEME;
	// The colours come from html[data-theme] rules in conf.css (early.js sets the
	// attribute before the loading screen shows).
	document.documentElement.dataset.theme = theme;
	document.documentElement.style.setProperty('--theme-inverse', C.THEMES[theme].inverse || '#ffb000');
	el.themes.querySelectorAll('.theme-opt').forEach(node => node.classList.toggle('act', node.dataset.theme === theme));
	return theme;
}

async function setTheme(name) {
	state.settings.theme = applyTheme(name);
	await db.setSetting('theme', state.settings.theme);
}

// Snap to 100 % (default size) when the thumb is within 3 px of the notch.
function snapIconSize() {
	const slider = el.sizeSlider;
	const min = Number(slider.min), max = Number(slider.max);
	const thumb = 16;
	const px = ((Number(slider.value) - 1) / (max - min)) * (slider.clientWidth - thumb);
	if (Math.abs(px) <= 3) slider.value = 1;
	return slider.value;
}

export function applyIconSize(value, save) {
	const size = Math.min(2, Math.max(0.5, Number(value) || 1));
	document.documentElement.style.setProperty('--sizeMultiplier', size);
	el.sizeSlider.value = size;
	state.settings.sizeMultiplier = size;
	if (save) db.setSetting('sizeMultiplier', size);
}

async function clearCache() {
	if (!window.confirm(t('confirmClear'))) return;
	await db.clearAllData();
	await db.setMeta('cleared', true); // message after the reload
	window.location.reload();
}

function updateLoginButtons(loggedIn) {
	el.loginBtn.classList.toggle('closed', loggedIn);
	el.logoutBtn.classList.toggle('closed', !loggedIn);
	if (fireteam.isOpen()) fireteam.refresh(); // show the fireteam at once after login / logout
	people.loadSelf(); // self row of the screens (null after logout)
}
