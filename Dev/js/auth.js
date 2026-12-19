/*********************************************************************************/
/* OAuth login (Bungie.net public client)                                        */
/*                                                                               */
/* Flow: popup -> Bungie authorize page -> oauthGetPost.html (token exchange)    */
/* -> postMessage to this window (same origin only, state must match).           */
/* A public client gets no refresh token. The access token is valid for 1 hour.  */
/*********************************************************************************/

import { CLIENT_ID, OAUTH_AUTHORIZE_URL } from './config.js';
import * as db from './db.js';
import { setTokenProvider, setAuthErrorHandler } from './bungie.js';
import { t } from './i18n.js';
import { notify } from './notify.js';

// IndexedDB "meta" keys. The state must survive a full page redirect (popup blocked).
const STATE_KEY = 'oauthState';
const RESULT_KEY = 'oauthResult';
let pendingState = null; // the same state in memory, for the popup flow
const EXPIRY_MARGIN_MS = 60 * 1000;

let token = null;
let popupTimer = 0;
const listeners = new Set();

function isValid(tok) {
	return Boolean(tok && tok.access_token && tok.expires_at && Date.now() < tok.expires_at - EXPIRY_MARGIN_MS);
}

function emit() {
	for (const fn of listeners) fn(isLoggedIn());
}

export function onAuthChange(fn) {
	listeners.add(fn);
}

export function isLoggedIn() {
	return isValid(token);
}

// Bungie.net membership id of the logged-in user.
export function getMembershipId() {
	return isLoggedIn() ? token.membership_id : null;
}

async function expire(showMessage) {
	if (!token) return;
	token = null;
	await db.deleteOAuthToken().catch(() => {});
	if (showMessage) notify(t('loginExpired'), 'warning');
	emit();
}

async function handleResult(result) {
	const expected = pendingState || await db.getMeta(STATE_KEY).catch(() => null);
	pendingState = null;
	await db.setMeta(STATE_KEY, null).catch(() => {});
	clearInterval(popupTimer);
	if (!expected || !result || result.state !== expected) {
		notify(t('loginFailed'), 'error');
		return;
	}
	const raw = result.token;
	if (result.error || !raw || !raw.access_token) {
		console.warn('OAuth error:', result.error || raw);
		notify(t('loginFailed'), 'error');
		return;
	}
	token = {
		access_token: raw.access_token,
		token_type: raw.token_type,
		membership_id: raw.membership_id,
		expires_at: Date.now() + (Number(raw.expires_in) || 3600) * 1000
	};
	await db.saveOAuthToken(token);
	notify(t('loginSuccess'), 'success');
	emit();
}

function onMessage(event) {
	if (event.origin !== window.location.origin) return;
	const data = event.data;
	if (!data || data.type !== 'd2ti-oauth') return;
	handleResult(data);
}

export async function initAuth() {
	token = await db.getOAuthToken();
	if (token && !isValid(token)) {
		token = null;
		await db.deleteOAuthToken();
	}
	setTokenProvider(async () => {
		if (token && !isValid(token)) await expire(true);
		return isValid(token) ? token.access_token : null;
	});
	setAuthErrorHandler(() => expire(true));
	window.addEventListener('message', onMessage);

	// Fallback: the redirect page stored the result (no popup window).
	const stored = await db.getMeta(RESULT_KEY).catch(() => null);
	if (stored) {
		await db.setMeta(RESULT_KEY, null).catch(() => {});
		try { await handleResult(stored); } catch { /* ignore */ }
	}
	emit();
}

export function login() {
	const stateValue = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
	pendingState = stateValue;
	db.setMeta(STATE_KEY, stateValue).catch(() => {});
	const url = `${OAUTH_AUTHORIZE_URL}?client_id=${CLIENT_ID}&response_type=code&state=${stateValue}`;
	// Small browser popup in the middle of the app window. The browser shows the real
	// address bar (bungie.net) at its top. Bungie does not allow its login page in a frame.
	// Minimal window: address bar only (no tabs, toolbar, menu or status bar).
	const width = 480, height = 640;
	const left = Math.round(window.screenX + (window.outerWidth - width) / 2);
	const top = Math.round(window.screenY + (window.outerHeight - height) / 2);
	const features = [
		'popup=yes', `width=${width}`, `height=${height}`, `left=${left}`, `top=${top}`,
		'location=yes', 'toolbar=no', 'menubar=no', 'status=no', 'scrollbars=yes', 'resizable=yes'
	].join(',');
	const popup = window.open(url, 'd2ti-oauth', features);
	if (!popup) {
		// Popup blocked: use a full page redirect.
		window.location.href = url;
		return;
	}
	clearInterval(popupTimer);
	popupTimer = setInterval(() => {
		if (!popup.closed) return;
		clearInterval(popupTimer);
		if (pendingState) {
			pendingState = null;
			db.setMeta(STATE_KEY, null).catch(() => {});
			if (!isLoggedIn()) notify(t('loginCancelled'), 'info');
		}
	}, 700);
}

export async function logout() {
	token = null;
	await db.deleteOAuthToken();
	notify(t('logoutSuccess'), 'info');
	emit();
}
