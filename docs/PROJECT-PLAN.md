# D2 TeamInv – Project Plan (rebuild 2026-12)

This plan uses Simplified Technical English (ASD-STE100 style).

## 1. Scope

The app shows the Destiny 2 inventory of one or more players in a browser:

- Exotic collection (exotic weapons with catalyst progress, exotic armor per class).
- Characters (emblem, class, power, stats) with equipped items and character inventory.
- Vault items, sorted by slot.
- Fireteam view (live party of the logged-in user) with an auto-refresh timer.
- Player list (bookmarks) in the sidebar, account search, quick-add buttons.
- Settings: 13 languages, 8 themes, icon size, clear cache, login/logout, about box.

The app is static HTML, CSS and JavaScript. It runs on any local web server (XAMPP,
`python -m http.server`). It has no build step.

## 2. Analysis of the old app (`Dev/`, commit 42ba4df)

### 2.1 Structure

| File | Lines | Function |
|---|---|---|
| `index.html` | 291 | Layout, inline `onclick` handlers, boot script |
| `js/main.js` | 1517 | Globals, translations, gestures, UI actions |
| `js/functions.js` | 1720 | API calls, manifest, player data, HTML generation |
| `js/indexdb.js` | 498 | IndexedDB wrapper and localStorage migration |
| `js/loadingManager.js` | 173 | Loading screen |
| `js/oauth.js` | 22 | OAuth popup |
| `oauthGetPost.html` | 36 | OAuth redirect target, token exchange |
| `css/*.css` | 10 files | Styles |

`Release/` is an older copy of `Dev/`. `Archive/` contains old PHP versions.

### 2.2 Defects found

Critical (crash, data loss, very high load or security):

1. The fireteam view calls `getDefinitions()` every 60 s. This downloads the full
   item manifest (about 200 MB raw, 61 MB compressed) and more again and again.
2. Mod icons call `getCachedManifestData()`. This downloads the full item manifest
   again (cache time 5 min).
3. `getDefinitions()` downloads `DestinyVendorDefinition` (39 MB) for 3 headline texts only.
4. The OAuth `message` listener accepts a message from any window and any origin and
   stores it as the token. The redirect page sends the token with target origin `"*"`.
   There is no `state` parameter (no CSRF protection). A new listener is added at each login.
5. Player names, Bungie names and search results go into `innerHTML` without escaping
   (HTML injection).
6. The sidebar menu button crashes: `.main-content` does not exist, so
   `mainContent.classList` is `null`. `menuBtnChange()` never runs.
7. A private profile (no inventory components) crashes `getPlayer()`.
8. `getData()` does not check `ErrorCode`, HTTP status or throttle values.
   During maintenance (`SystemDisabled`) the app shows only "An error occured...".

Functional:

9. Armor archetype icons never show. `detectArchetypeFromSockets()` reads
   `socket.data.sockets`, which does not exist. `getArchetypeIconUrl()` reads
   `Definitions.item.displayProperties`, which does not exist.
10. Armor shows an energy type icon. Armor energy type is obsolete (all armor reports "Void"/"Any").
11. Stat names in the mod tooltip are hard-coded in English with old names, and one hash is wrong
    (`424456721` instead of `4244567218`).
12. A player added from the search list does not appear in the sidebar list.
13. `showPlayer()` is defined two times. The arrow keys use `playerCursor`, the sidebar does not.
14. `refreshTimer()` writes to an undefined global `time`. `countDown()` calls itself recursively.
15. `getInverseThemeColor()` looks up `--grad1` in a table of `--grad0` values. It always returns red.
16. The platform logo always uses `platformType[0]`. This is wrong for cross-save accounts.
17. Exotic weapons with two collectibles (for example Dead Man's Tale) show two times.
18. 19 exotic weapons have no catalyst link (new exotics and duplicates).
19. A language change reloads all players before the page reload, then downloads the full manifest.
20. The theme selection is found by a compare of colour strings. This is fragile.
21. CSS: `calc(var(--iconSize) + 16)` has no unit (invalid). `--sidbar-width` is a typo.
    `* { transition: 1s }` animates all elements. `.loadingFrame` is defined two times.
22. `calculateArmorProgress()` is a placeholder (always 75 %). `showItemDetails()` is empty.

## 3. Verification against the current Bungie API (2026-12-19)

Checked with live calls (manifest version `245114.26.10.13.2000-1-bnet.66137`).

| Topic | Result | Action |
|---|---|---|
| `GET /Destiny2/Manifest/` | `version` and `jsonWorldComponentContentPaths` exist | Compare `version`, do not probe a 404 |
| Item manifest size | 199 MB raw, 61 MB compressed | Download one time per version in a Web Worker, keep a slim table (~1.5 MB) |
| Stat hashes | Same hashes, new names: Weapons, Health, Class, Grenade, Super, Melee | Read names and icons from `DestinyStatDefinition` |
| Armor archetypes | 12 plugs with `plugCategoryIdentifier = "armor_archetypes"` | Find the archetype in the item sockets |
| Gear tier | `DestinyItemInstanceComponent.gearTier` (1–5) on weapons and armor | Show tier pips |
| General armor mod | Socket 0, `enhancements.v2_general` | Show mod icon from slim plug table |
| Damage type | `damageTypeHash` and `transparentIconPath` | Use manifest icons |
| Collectible state | Bit 1 = `NotAcquired` | Use `state & 1` |
| Catalyst records | 141 records below presentation node `2744330515` | Link by plug objectives, then by name |
| Record state | Bit 4 = `ObjectiveNotCompleted` | Use bits, not `% 2` |
| `User/Search/GlobalName/{page}/` | Prefix search gives few results now | Add exact search `SearchDestinyPlayerByBungieName` for `Name#1234` |
| `LinkedProfiles`, `GetMembershipsById` | Work with type `-1`/`254` | Keep, use primary (cross-save) membership |
| Transitory (1000) | Needs OAuth, `partyMembers` | Keep for fireteam view |
| Per-entity manifest | `/Manifest/{type}/{hash}/?lc=de` works | Use for the 3 vendor headline texts |
| OAuth | Public client, no refresh token, `expires_in` = 3600 | Store expiry, log out on expiry |

## 4. Target architecture

```
Dev/
  index.html            same layout, no inline handlers
  oauthGetPost.html     checks state, sends token to own origin only
  api.js                API key (unchanged)
  js/
    app.js              start-up sequence
    config.js           constants (hashes, buckets, client id, quick-add list)
    i18n.js             UI texts, 13 languages
    db.js               IndexedDB v2 (stores: settings, meta, defs, players, oauth)
    bungie.js           fetch wrapper (API key, token, ErrorCode, throttle, retry)
    manifest.js         version check, worker start, slim definitions
    manifest-worker.js  download and reduce manifest tables
    player.js           load and normalize a player (slim model)
    render.js           HTML generation with escaping
    ui.js               sidebar, search, settings, themes, notifications, item popup
    fireteam.js         fireteam view, timer, gestures
    auth.js             OAuth login, logout, expiry
    loading.js          loading screen
  css/                  same files, defects corrected, new parts added
```

Rules:

- ES modules. Event delegation with `data-action` attributes.
- All text from the API goes through `escapeHtml()`.
- The full manifest is never kept in memory after the slim table is built.
- A player is stored as a slim model (items, collectible states, catalyst records only).

## 5. Work packages

| No. | Package | Result |
|---|---|---|
| WP1 | Core: config, db, bungie fetch wrapper, i18n | Stable base, error messages |
| WP2 | Manifest worker and slim definitions | One download per version and language |
| WP3 | Player model and loader | Private profiles, cross-save, parallel fetch |
| WP4 | Render: collection, characters, vault | Same layout, archetype icons, tier pips, catalyst rings |
| WP5 | UI: sidebar, search, player list, settings, themes, about, item popup | All old functions, defects corrected |
| WP6 | Auth: OAuth with state, expiry | Secure login |
| WP7 | Fireteam view: timer, gestures, button | No manifest reload, parallel members |
| WP8 | CSS clean-up | Valid CSS, less animation load |
| WP9 | Test in browser (local server) | Start-up, add player, switch, language, theme, fireteam message |
| WP10 | Docs: README update, suggestions | |

## 6. Test plan

1. Start a local server in `Dev/`. Open `http://localhost:8080/` (not port 8000, see README).
2. First start: the loading screen shows, the manifest downloads, no console errors.
3. Add a player with a quick-add button. The sidebar shows progress, then the player.
4. Search `quaithemerald#5091`. The exact result shows. Add the player.
5. Switch players with the sidebar and with the arrow keys.
6. Check exotic collection, catalyst rings, archetype icons, tier pips, vault.
7. Click an item. The item popup shows name, type, power, tier, archetype and mod.
8. Change theme and icon size. Reload. The settings stay.
9. Change language. The texts and item names change without a page reload.
10. Open the fireteam view without login. The view shows the "not logged in" message.
11. Second start: no manifest download (same version).

## 7. Risks

| Risk | Control |
|---|---|
| The API key has an origin restriction | Test from `localhost`; README tells how to set the origin |
| The OAuth redirect URL is registered at Bungie | Keep file name `oauthGetPost.html` |
| Manifest download is large on first start | Worker, progress text, one time per version |
| Bungie changes socket layouts | Find plugs by `plugCategoryIdentifier`, not by index (except general mod fallback) |
| Bungie CORS for `localhost:8000` allows only `X-API-Key` | Dev server on port 8080; requests send no `Content-Type` header |

## 8. Test result (2026-12-19)

All 11 test steps passed in the browser (desktop 1024 px and mobile 375 px).
Defects found and fixed during the test:

| # | Defect | Fix |
|---|---|---|
| T1 | Search (POST) failed with a network error | Bungie CORS does not allow `Content-Type` for all origins. The body is now sent as `text/plain`. Dev port changed to 8080. |
| T2 | Gold catalyst background showed through transparent weapon icons | Dark slot background behind the item image |
| T3 | General mod icon showed at 96 px in a 12 px box | Mod image fills its box |
| T4 | Fireteam countdown ran when not logged in | No countdown and no auto refresh without login; view refreshes on login |
| T5 | Mobile: page 1024 px wide (3 × 200 px columns) | Character section and exotic armor rows scroll sideways inside the page |
| T6 | Mobile: sidebar covered the content at start | Sidebar starts closed below 900 px and closes after a player is selected |
| T7 | Long player names hid the refresh / remove icons | Name gets an ellipsis |

Not tested: login and the fireteam view with a real party (needs a Bungie
account login in the browser).

## 9. Suggestions for more features and changes

### 9.1 High value

1. **Exotic comparison across the team.** One table: exotic rows × player
   columns. Show who has which exotic and catalyst. Good for raid planning.
2. **Item search and filters.** Filter field above the player view: name,
   damage type, archetype, tier, "has catalyst open", "not collected".
3. **Armor 3.0 stat view.** Show the six stat values (Weapons, Health, Class,
   Grenade, Super, Melee) per armor piece from component 304, plus set bonus.
   Needs component 304 in the profile call (about +40 % data).
4. **Weapon perks.** Show the perks of a weapon in the item popup
   (component 305 is already loaded; only the render part is missing).
5. **Shareable link.** `index.html#p=<type>-<id>,<type>-<id>` adds players at
   start. Team members can share one link for the same view.

### 9.2 Medium value

6. **Catalyst detail.** Show the open objectives with text and numbers in the
   popup, not only the ring.
7. **Loadouts / subclass.** Show the equipped subclass, aspects and fragments
   per character (bucket 3284755031, sockets).
8. **Seasonal / reputation progress.** Ranks per vendor from component 202.
9. **PWA.** Manifest file and service worker: install on phone, start offline
   with the cached data.
10. **Auto refresh of the shown player** every few minutes, with the same
    countdown bar as the fireteam view.

### 9.3 Technical changes

11. **Move the API key out of git.** `Dev/api.js` is public in the repository.
    Bungie keys are bound to an origin, but a new key and a
    `api.example.js` template are safer.
12. **Replace `Release/` with a build step** (for example a copy script or a
    GitHub Pages workflow), so that there is only one source.
13. **Automatic tests.** Small Node tests for `buildDefinitions` and
    `buildPlayer` with saved API answers (the scratch test from this rebuild
    can be the start).
14. **Token refresh.** Public clients get no refresh token. A confidential
    client (with a small server) would keep the login longer than one hour.
15. **Delete old notes.** `setup-local.md` describes the old code and is now
    wrong in many places.
