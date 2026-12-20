/*********************************************************************************/
/* Constants                                                                     */
/*********************************************************************************/

export const BNET = 'https://www.bungie.net';
export const API_ROOT = BNET + '/Platform';
export const CLIENT_ID = '38180';
export const OAUTH_AUTHORIZE_URL = BNET + '/en/OAuth/Authorize';

// App version (see CHANGELOG.md). Shown in the about section.
export const APP_VERSION = '3.5.0';

// Model version of a stored player. Change it when the player model changes.
export const PLAYER_MODEL_VERSION = 3; // 3: item stats and all socket plugs
// Model version of the slim definitions. Change it when manifest-worker.js changes.
export const DEFS_MODEL_VERSION = 11; // 6: + plug types, perk effects, stat bonuses; 9: + activities, modes, masterwork kind; 10: + shader sources; 11: + armor sets

// Inventory buckets in display order: weapons, then armor.
export const BUCKETS = [
	1498876634, // Kinetic Weapons
	2465295065, // Energy Weapons
	953998645,  // Power Weapons
	3448274439, // Helmet
	3551918588, // Gauntlets
	14239492,   // Chest Armor
	20886954,   // Leg Armor
	1585787867  // Class Armor
];
export const WEAPON_BUCKETS = BUCKETS.slice(0, 3);
export const ARMOR_BUCKETS = BUCKETS.slice(3);

// Character stats (Armor 3.0 names: Weapons, Health, Class, Grenade, Super, Melee).
export const CHAR_STAT_ORDER = [2996146975, 392767087, 1943323491, 1735777505, 144602215, 4244567218];
export const POWER_STAT = 1935470627;

// Class types in display order: Titan, Hunter, Warlock.
export const CLASS_ORDER = [0, 1, 2];

// Vendors. The app reads only their localized names (section headlines).
export const VENDOR_HASHES = {
	vault: 1037843411,
	exoticArmor: 3989934776,
	exoticWeapons: 864211278
};

// Presentation node "Exotic Catalysts" (root of all catalyst records).
export const CATALYST_ROOT_NODE = 2744330515;

// Profile components for a player:
// 100 Profiles, 102 ProfileInventories, 200 Characters, 201 CharacterInventories,
// 205 CharacterEquipment, 300 ItemInstances, 305 ItemSockets, 800 Collectibles, 900 Records
export const PROFILE_COMPONENTS = [100, 102, 200, 201, 205, 300, 304, 305, 800, 900]; // 304: item stats
export const TRANSITORY_COMPONENT = 1000;

// Collectible state bit: not acquired.
export const COLLECTIBLE_NOT_ACQUIRED = 1;
// Record state bits.
export const RECORD_REDEEMED = 1;
export const RECORD_OBJECTIVE_NOT_COMPLETED = 4;
export const RECORD_OBSCURED = 8;
export const RECORD_INVISIBLE = 16;

// Data of a stored player is old after this time. The app then loads it again.
export const PLAYER_STALE_MS = 5 * 60 * 1000; // older data loads again (shown player, self)

// Fireteam view refresh interval (seconds).
export const FIRETEAM_REFRESH_S = 60;

// Platform logos that exist in css/images.
export const PLATFORM_LOGOS = [1, 2, 3, 5, 6]; // Xbox, PlayStation, Steam, Stadia, Epic Games
// Logo file of a platform: SVG, Epic Games uses the favicon of its store (PNG)
export const platformLogo = (type) => `css/images/logo${type}.${type === 6 ? 'png' : 'svg'}`;

export const LANGUAGES = [
	{ code: 'de', name: 'Deutsch' },
	{ code: 'en', name: 'English' },
	{ code: 'es', name: 'Español' },
	{ code: 'es-mx', name: 'Español (México)' },
	{ code: 'fr', name: 'Français' },
	{ code: 'it', name: 'Italiano' },
	{ code: 'ja', name: '日本語' },
	{ code: 'ko', name: '한국어' },
	{ code: 'pl', name: 'Polski' },
	{ code: 'pt-br', name: 'Português (Brasil)' },
	{ code: 'ru', name: 'Русский' },
	{ code: 'zh-chs', name: '简体中文' },
	{ code: 'zh-cht', name: '繁體中文' }
];

// Themes. The colours are CSS variables in conf.css (--theme<Name>A / B).
// "inverse" is the colour of the progress bar in the player list.
export const THEMES = {
	red: { css: 'Red', inverse: '#65e1e7' },
	blue: { css: 'Blue', inverse: '#feea58' },
	green: { css: 'Green', inverse: '#8f66dd' },
	yellow: { css: 'Yellow', inverse: '#04249e' },
	orange: { css: 'Orange', inverse: '#287eda' },
	purple: { css: 'Purple', inverse: '#c6c6a9' },
	black: { css: 'Black', inverse: '#757575' },
	white: { css: 'White', inverse: '#0f0f0f' }
};
export const DEFAULT_THEME = 'purple';

// Community god rolls: DIM wishlist "voltron" (MIT licence, https://github.com/48klocs/dim-wish-list-sources)
export const WISHLIST_URL = 'https://raw.githubusercontent.com/48klocs/dim-wish-list-sources/refs/heads/master/voltron.txt';

export const DEFAULT_SETTINGS = {
	lang: 'en',
	theme: DEFAULT_THEME,
	sizeMultiplier: 1,
	animation: 'none',
	noAnimations: false,
	compact: false,     // compact mode: less space between the items
	godRolls: true,     // god rolls on or off: blue rings and blue values (Settings submenu)
	matrixD2: false,    // easter egg: Destiny symbols in the Matrix animation
	hiveGreen: false,   // easter egg: green runes in the Hive animation
	currentPlayer: null,
	filterItems: [],    // item names for the filter matrix (funnel icon in the item popup)
	hiveLang: false,    // easter egg: interface in Hive runes (English), double-click the language button
	hiveLangPrev: null, // language before the Hive easter egg
	sidebarStage: 'full', // full | mini (profile pictures only) | hidden (only the menu button)
	sidebarWidth: null    // px of the full sidebar (drag handle); null = default width (conf.css)
};
