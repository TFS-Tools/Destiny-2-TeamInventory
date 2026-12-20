/*********************************************************************************/
/* Bungie.net API access                                                         */
/*********************************************************************************/

import { API_ROOT } from './config.js';

// The API key comes from api.js (classic script, global "akey").
// eslint-disable-next-line no-undef
export const API_KEY = typeof akey !== 'undefined' && akey !== 'YOUR_BUNGIE_API_KEY' ? akey : '';
if (!API_KEY) console.error('No Bungie API key: copy Dev/api.example.js to Dev/api.js and put your key there.');

export class BungieError extends Error {
	constructor(message, { status = '', code = 0, httpStatus = 0 } = {}) {
		super(message);
		this.name = 'BungieError';
		this.status = status;   // ErrorStatus text, e.g. "SystemDisabled"
		this.code = code;       // ErrorCode number
		this.httpStatus = httpStatus;
	}
}

// Error codes that mean "the access token is not valid any more".
const AUTH_ERROR_STATUS = new Set(['WebAuthRequired', 'AccessTokenHasExpired', 'AuthorizationRecordExpired', 'AuthorizationRecordRevoked', 'AuthorizationCodeInvalid']);

let tokenProvider = async () => null;
let authErrorHandler = () => {};

// fn() returns a valid access token or null.
export function setTokenProvider(fn) { tokenProvider = fn; }
// fn() is called when Bungie rejects the token.
export function setAuthErrorHandler(fn) { authErrorHandler = fn; }

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Send a request to the Bungie.net Platform API.
 * Returns the "Response" part. Throws BungieError on an API error.
 */
export async function request(path, { method = 'GET', body, auth = true, retries = 2, signal } = {}) {
	const url = path.startsWith('http') ? path : API_ROOT + path;
	const headers = { 'X-API-Key': API_KEY };
	if (auth) {
		const token = await tokenProvider();
		if (token) headers.Authorization = 'Bearer ' + token;
	}
	// No Content-Type header: Bungie CORS does not allow it for all origins.
	// The body is sent as text/plain (CORS-safe). Bungie parses it as JSON.

	for (let attempt = 0; ; attempt++) {
		let response;
		try {
			response = await fetch(url, {
				method,
				headers,
				body: body !== undefined ? JSON.stringify(body) : undefined,
				mode: 'cors',
				credentials: 'omit',
				referrerPolicy: 'no-referrer',
				cache: 'no-cache',
				signal
			});
		} catch (error) {
			if (error.name === 'AbortError') throw error;
			if (attempt < retries) { await sleep(800 * (attempt + 1)); continue; }
			throw new BungieError('Network error: Bungie.net is not reachable.', { status: 'NetworkError' });
		}

		let data = null;
		try {
			data = await response.json();
		} catch {
			// Bungie sends HTML pages for some errors (for example during maintenance).
		}

		if (!data) {
			if ((response.status === 429 || response.status >= 500) && attempt < retries) {
				await sleep(1000 * (attempt + 1));
				continue;
			}
			throw new BungieError('Invalid response from Bungie.net (HTTP ' + response.status + ').', { httpStatus: response.status });
		}

		if (data.ErrorCode === 1) return data.Response;

		// Throttled: wait and try again.
		if (data.ThrottleSeconds > 0 && attempt < retries) {
			await sleep(data.ThrottleSeconds * 1000);
			continue;
		}
		if (AUTH_ERROR_STATUS.has(data.ErrorStatus)) authErrorHandler(data.ErrorStatus);
		throw new BungieError(data.Message || data.ErrorStatus || 'Unknown error', {
			status: data.ErrorStatus,
			code: data.ErrorCode,
			httpStatus: response.status
		});
	}
}

/* Endpoints */

export const api = {
	manifest: () => request('/Destiny2/Manifest/', { auth: false }),

	// One manifest entity, localized ("lc" = language code).
	entity: (type, hash, lang) => request(`/Destiny2/Manifest/${type}/${hash}/?lc=${encodeURIComponent(lang)}`, { auth: false }),

	linkedProfiles: (membershipType, membershipId) =>
		request(`/Destiny2/${membershipType}/Profile/${membershipId}/LinkedProfiles/?getAllMemberships=true`),

	membershipsById: (membershipId) => request(`/User/GetMembershipsById/${membershipId}/-1/`),

	profile: (membershipType, membershipId, components) =>
		request(`/Destiny2/${membershipType}/Profile/${membershipId}/?components=${components.join(',')}`),

	// Activity stats of one character (completions per activity hash).
	aggregateActivityStats: (membershipType, membershipId, characterId) =>
		request(`/Destiny2/${membershipType}/Account/${membershipId}/Character/${characterId}/Stats/AggregateActivityStats/`),

	// Historical stats of all characters (character 0) for these activity modes.
	historicalStats: (membershipType, membershipId, modes) =>
		request(`/Destiny2/${membershipType}/Account/${membershipId}/Character/0/Stats/?modes=${modes.join(',')}&groups=1`),

	searchByPrefix: (prefix, page = 0) =>
		request(`/User/Search/GlobalName/${page}/`, { method: 'POST', body: { displayNamePrefix: prefix } }),

	searchExact: (displayName, displayNameCode) =>
		request('/Destiny2/SearchDestinyPlayerByBungieName/-1/', { method: 'POST', body: { displayName, displayNameCode } })
};
