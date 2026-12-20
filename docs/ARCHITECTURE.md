# Architecture

The app is a static single page. The browser loads plain ES modules; there is no
build step, no framework and no npm package.

## 1. Start sequence

```
index.html
 ├─ js/early.js      (classic script in <head>) reads "noAnimations" from IndexedDB
 ├─ api.js           (classic script) sets the global API key "akey"
 └─ js/app.js        (module) start():
      1. db.openDatabase()
      2. loadSettings()            language, theme, icon size, animations
      3. auth.initAuth()           stored token, redirect result
      4. checkDefinitions(lang)    fast: compare manifest version with stored data
      5. loadStoredPlayers()       show the sidebar list and the last player
      6. hide loading screen
      7. startDefinitionsUpdate()  background download if the data is old (3px bar)
```

Only step 4 waits for the network. A first start shows the page at once with
"Loading game data"; player loads wait for the data (`whenDefs()`).

## 2. Modules (`Dev/js/`)

| Module | Task |
|---|---|
| `app.js` | Start sequence, settings load, migration of old data |
| `config.js` | Constants: API, components, buckets, themes, languages, version |
| `state.js` | Shared state: settings, players, current player, definitions (`setDefs`, `whenDefs`) |
| `db.js` | IndexedDB wrapper (stores: settings, meta, defs, players, oauth) |
| `bungie.js` | `request()` with retries, throttling, error class; endpoint list `api` |
| `auth.js` | OAuth login (popup, state check, token in IndexedDB, expiry) |
| `oauth-callback.js` | Runs on `oauthGetPost.html`: code → token, `postMessage` to the app |
| `manifest.js` | Manifest version check and background update (cancelable job) |
| `manifest-worker.js` | Web Worker: downloads the manifest tables, builds slim definitions |
| `wishlist.js` | Loads the god-roll wishlist summary; refresh every 3 days |
| `wishlist-worker.js` | Web Worker: streams the DIM wishlist (30 MB, 2.3 MB gzip), counts perks per weapon |
| `player.js` | Loads a profile, builds the slim player model, collection and catalyst logic |
| `render.js` | HTML for the player view, item tiles and the item popup |
| `ui.js` | Events, sidebar, search, player list, settings, popups, manifest bar |
| `fireteam.js` | Fireteam view, refresh timer, scroll / touch / key gestures |
| `effects.js` | Canvas particle engine for the background effects and previews |
| `loading.js` | Loading screen |
| `notify.js` | Message balloons |
| `i18n.js` | Interface texts in 12 languages, `t(key, values)` |

## 3. Data

### IndexedDB `Destiny2TeamInventory` (version 2)

| Store | Key | Content |
|---|---|---|
| `settings` | `key` | lang, theme, sizeMultiplier, animation, noAnimations, currentPlayer |
| `meta` | `key` | oauthState, oauthResult (redirect login), cleared (message flag), wishlist (`{ fetchedAt, rolls, items: { itemHash: { perkHash: count } } }`, about 400 KB) |
| `defs` | `'current'` | Slim definitions `{ version, lang, items, exoticWeapons, exoticArmor, ... }` |
| `players` | `membershipId` | Slim player model (see below) |
| `oauth` | `'token'` | `{ access_token, membership_id, expires_at }` |

The app uses no localStorage and no cookies. Old localStorage keys of version 2.x
are moved and removed at start.

### Slim definitions

The worker reads `DestinyInventoryItemDefinition` and other tables (about 200 MB)
and keeps only what the views need: names, icons, buckets, tier, flavor text,
stat groups (order and maximum of each stat), socket categories, plugs (perks,
mods, cosmetics with type, perk effect and stat bonuses; empty, default and
upgrade plugs get the flag `e`), collectible and
catalyst record hashes. The result is a few MB and loads fast
from IndexedDB. `DEFS_MODEL_VERSION` in `config.js` forces a rebuild when the
worker changes.

### Player model

`buildPlayer()` in `player.js` keeps: names, platform, characters (stats, equipment,
inventory; each item with its stat values `st` and socket plugs `pl`), vault, collectible states of the exotic collection, catalyst records,
`updatedAt` and `dv` (manifest version the model was built with).
`PLAYER_MODEL_VERSION` forces a reload when the model changes.

### Collected or not

An exotic counts as collected when one of these is true:

1. A collectible of the item is acquired.
2. The item is on a character, equipped, or in the vault.
3. Its catalyst record is unlocked (not obscured or invisible).

Bungie keeps some old collectible entries hidden and "not acquired" for owned items;
checks 2 and 3 cover them.

## 4. Bungie API

| Endpoint | Use |
|---|---|
| `GET /Destiny2/Manifest/` | Manifest version and table paths |
| `POST /User/Search/GlobalName/{page}/` | Search by name prefix |
| `POST /Destiny2/SearchDestinyPlayerByBungieName/-1/` | Exact search `Name#1234` |
| `GET /Destiny2/{type}/Profile/{id}/LinkedProfiles/` | Find the Destiny profile of an account |
| `GET /Destiny2/{type}/Profile/{id}/?components=…` | Profile: 100, 102, 200, 201, 205, 300, 304 (item stats), 305, 800, 900 |
| `GET …/Profile/{id}/?components=1000` | Fireteam (transitory data, login needed) |
| `POST /App/OAuth/Token/` | OAuth code → token (public client) |
| `raw.githubusercontent.com/48klocs/dim-wish-list-sources/…/voltron.txt` | God-roll wishlist (not Bungie) |

Requests send no `Content-Type` header: the body goes as `text/plain`, which is
CORS-safe; Bungie reads it as JSON.

## 5. Security

- Content-Security-Policy in `Dev/_headers`: scripts only from the own origin,
  connections only to the own origin, `www.bungie.net` and `raw.githubusercontent.com`
  (wishlist), no inline scripts.
- The OAuth result is accepted only from the own origin and with the matching
  random `state`.
- All text from the API goes through `esc()` before it goes into HTML.

## 6. Styles

- `css/style.css` imports the base files (`conf.css` has the colours and themes;
  each theme has the colours A (light), M (middle) and B (dark)).
- `css/app.css` has the styles of the 3.0 rebuild; later rules there win.
- `html.no-anim` (Disable Animations) stops all animations and transitions and
  makes all backgrounds solid.
