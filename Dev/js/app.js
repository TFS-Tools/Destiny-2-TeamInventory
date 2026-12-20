/*********************************************************************************/
/* Start-up sequence                                                             */
/*********************************************************************************/

import * as C from './config.js';
import * as db from './db.js';
import { state, setDefs } from './state.js';
import { t } from './i18n.js';
import { loading } from './loading.js';
import { notify } from './notify.js';
import { initAuth } from './auth.js';
import { checkDefinitions } from './manifest.js';
import { initWishlist } from './wishlist.js';
import {
	initUI, applyLanguageUI, applyTheme, applyIconSize, applyAnimation, applyEasterEggs, applyNoAnimations, applyCompact, applyGodRolls, applySidebarSettings, startDefinitionsUpdate,
	renderPlayerList, renderCurrent, showPlayer, refreshPlayer, rerenderAll
} from './ui.js';

// Data that older versions kept in localStorage: move it to IndexedDB, then remove it.
async function migrateLocalStorage() {
	try {
		const noAnim = localStorage.getItem('d2ti-no-anim');
		if (noAnim !== null && state.settings.noAnimations === C.DEFAULT_SETTINGS.noAnimations && noAnim === '1') {
			state.settings.noAnimations = true;
			await db.setSetting('noAnimations', true);
		}
		for (const key of ['d2ti-no-anim', 'd2ti-oauth-state', 'd2ti-oauth-result']) localStorage.removeItem(key);
	} catch { /* storage not available */ }
}

// Version 1 stored the theme as two colours. Find the theme name.
function migrateTheme(settings) {
	if (settings.theme || !settings.ThemeGrad0) return settings.theme;
	const rootStyle = getComputedStyle(document.documentElement);
	for (const [name, theme] of Object.entries(C.THEMES)) {
		if (rootStyle.getPropertyValue(`--theme${theme.css}A`).trim() === String(settings.ThemeGrad0).trim()) return name;
	}
	return C.DEFAULT_THEME;
}

async function loadSettings() {
	const stored = await db.getAllSettings();
	const theme = migrateTheme(stored);
	state.settings = { ...C.DEFAULT_SETTINGS, ...stored, theme: theme || C.DEFAULT_THEME };
	await migrateLocalStorage();
	if (!C.LANGUAGES.some(l => l.code === state.settings.lang)) state.settings.lang = 'en';
	if (stored.ThemeGrad0 !== undefined) {
		await db.setSetting('theme', state.settings.theme);
		await db.deleteSetting('ThemeGrad0');
		await db.deleteSetting('ThemeGrad1');
		await db.deleteSetting('playerCursor');
	}
	applyLanguageUI(state.settings.lang);
	state.settings.theme = applyTheme(state.settings.theme);
	applyIconSize(state.settings.sizeMultiplier, false);
	applyNoAnimations(state.settings.noAnimations, false);
	applyCompact(state.settings.compact, false);
	applyGodRolls(state.settings.godRolls, false);
	applyEasterEggs();
	state.settings.animation = applyAnimation(state.settings.animation);
}

async function loadStoredPlayers() {
	const players = await db.getAllPlayers();
	players.sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
	state.players = new Map(players.map(p => [p.membershipId, p]));
	renderPlayerList();

	// Players from version 1 of the app have another data model. Load them again.
	const outdated = players.filter(p => p.v !== C.PLAYER_MODEL_VERSION);
	for (const old of outdated) {
		old.membershipType = old.membershipType || (Array.isArray(old.platformType) ? old.platformType[0] : -1);
		old.bungieName = Array.isArray(old.bungieName) ? old.bungieName[0] : old.bungieName;
		old.displayName = Array.isArray(old.platformName) ? old.platformName[0] : (old.displayName || old.bungieName);
		old.addedAt = old.addedAt || 0;
	}
	renderPlayerList();

	const current = state.settings.currentPlayer && state.players.has(state.settings.currentPlayer)
		? state.settings.currentPlayer
		: state.players.keys().next().value;
	if (current) showPlayer(current);
	else renderCurrent();

	for (const old of outdated) {
		if (old.membershipId !== current) refreshPlayer(old.membershipId, { silent: true });
	}
}

async function start() {
	const screen = loading();
	screen.show();
	try {
		screen.setStep(1);
		await db.openDatabase();
		await loadSettings();
		await initAuth();

		// Only the fast version check blocks the start. A download (first start,
		// new manifest version, other language) runs in the background.
		screen.setStep(2);
		const lang = state.settings.lang;
		const check = await checkDefinitions(lang);
		if (check.defs) setDefs(check.defs);

		screen.setStep(3);
		await loadStoredPlayers();
		applySidebarSettings(); // the small stage needs the player list

		screen.setStep(4);
		screen.hide();
		if (check.upToDate) notify(t('appLoaded'), 'success', 2500);
		if (await db.getMeta('cleared')) { // "Clear cache" before the reload
			await db.setMeta('cleared', false);
			notify(t('cacheCleared'), 'success', 4000);
		}
		startDefinitionsUpdate(check, lang);
		initWishlist(rerenderAll); // background, optional; god-roll borders after it is ready
	} catch (error) {
		// Only when Bungie.net is not available and no stored data exists
		console.error('Start-up failed:', error);
		screen.showError(error.message || String(error), () => { screen.show(); start(); });
	}
}

initUI();
start();
