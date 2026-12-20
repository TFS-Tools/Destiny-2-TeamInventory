# Destiny 2 Team Inventory

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Version](https://img.shields.io/badge/Version-3.5.0-blue.svg)](CHANGELOG.md)
[![Bungie API](https://img.shields.io/badge/Bungie%20API-Destiny%202-orange.svg)](https://bungie-net.github.io/multi/index.html)

A web app that shows the Destiny 2 inventories of you and your team on one page:
exotic collection with catalyst progress, equipment and inventory of each character,
and the vault. More screens around the main view compare your bookmarked players and
the members of your current in-game fireteam: player cards, exotic matrix, item
filter and raid / dungeon / PvP activity cards.

**Live app:** <https://d2-teamventory.de-maal-dev.workers.dev/>

The app is static (HTML, CSS and JavaScript modules). It has no build step and no
server code. All data stays in your browser.

---

## Features

- **Player search**: search by Bungie name (`Name#1234`) or full name; a part of a name
  suggests known players (bookmarks, fireteam, earlier searches).
- **Player list**: keep many players in the sidebar; switch with a click. The sidebar
  is resizable and has 3 stages: full, small (profile pictures only) and hidden.
- **Exotic collection**: all exotic weapons and armor; items you do not have are grey.
  A ring around a weapon shows the catalyst progress (gold ring = complete).
- **Characters**: power level, the six character stats, equipment and inventory with
  perks, mods and masterwork.
- **Vault**: sorted by weapon slot and armor type.
- **Item details**: click an item for all stats, perks, mods and the flavor text.
  Tooltips show the details of each perk and mod.
- **God rolls**: for weapons, blue bars show the stats of the community god roll
  (DIM wishlist "voltron"); recommended perks have a blue thumb. An eye icon
  turns this on or off.
- **Fireteam view**: log in with Bungie.net to see the inventories of all members of
  your current fireteam, side by side (6 / 3 / 1 columns). It refreshes every 60
  seconds. A diskette icon saves a member to your bookmarks.
- **Screen grid** around the main view: move with the edge arrows, the arrow keys or a
  scroll at the top / end of the page.

  | | left | middle | right |
  |---|---|---|---|
  | 2 up | | Fireteam - Exotics | |
  | 1 up | Fireteam - Item Filter | Fireteam View | Fireteam - Activities |
  | | | **Main View** | |
  | 1 down | Bookmarks - Item Filter | Bookmarks - Players | Bookmarks - Activities |
  | 2 down | | Bookmarks - Exotics | |

- **Exotic matrix**: one row per player, one column per exotic; the columns break into
  blocks to fill the window.
- **Item filter**: the funnel in the item popup adds an item; the filter screens show
  the copies of each player.
- **Activity cards**: raid, dungeon, PvP, Gambit and Trials counts as bars (gold from
  10 runs); a double-click opens raid.report.
- **Share players**: export / import of player lists as one short code (bookmark icon
  above the player list).
- **Item search** with 3 suggestions; items that do not match go dim.
- **God-roll borders**: blue ring for 100 %, dimmer for 90 % and 80 % god rolls.
- **Keyboard**: arrow keys change the screen, digits jump to a section or a player,
  `Esc` goes back to the main view.
- **13 languages** for game data (all Bungie languages), 12 for the interface.
- **Themes**: 8 colour themes: dark page with a theme-coloured highlight in the bottom
  right corner.
- **Background animations**: 12 effects, for example snow, fire, Matrix, Hive, SIVA and fireflies.
- **Settings panel**: Compact Mode, Disable Animations (the whole app static and
  solid), Clear Cache.
- **Icon size**: a slider from 50 % to 200 %, with a snap to 100 %.
- **Fast start**: game data and players are stored in IndexedDB. A new game data
  version downloads in the background (thin bar at the top).
- **Works on phones and tablets.**

See the [user guide](docs/USER-GUIDE.md) for all functions and keyboard shortcuts.

---

## Quick start (local)

Requirements: Python 3 and a modern browser (Chrome, Edge, Firefox or Safari).

```bash
git clone https://github.com/TFS-Tools/Destiny-2-TeamInventory.git
cd Destiny-2-TeamInventory
cp Dev/api.example.js Dev/api.js   # then put your Bungie API key in Dev/api.js
python tools/serve.py 8080
```

`Dev/api.js` is not in git (`.gitignore`). Get a key at
<https://www.bungie.net/en/Application> (see "Login on your own host" below).

Open <http://localhost:8080/>.

`tools/serve.py` serves the `Dev/` folder and applies the same security headers as
the live site (`Dev/_headers`).

> **Do not use port 8000.** For the origin `http://localhost:8000`, Bungie.net
> sends a short CORS header list, and the browser then blocks search (POST) and all
> logged-in requests. Port 80, 8080 and `127.0.0.1:8000` work.

### Login on your own host

The login uses the Bungie.net OAuth client of this project (client id `38180`).
Bungie sends the login result only to the redirect URL of that client. For a login
on another address, register your own application at
<https://www.bungie.net/en/Application>:

| Field | Value |
|---|---|
| OAuth client type | Public |
| Redirect URL | `https://<your-host>/oauthGetPost` |
| Scope | Read your Destiny 2 information |
| Origin header | `https://<your-host>` (the API key works only from this origin) |

Then put your API key in `Dev/api.js` (copy of `Dev/api.example.js`) and your client
id in `Dev/js/config.js` (`CLIENT_ID`).

`oauthGetPost.html` must be on the **same origin** as `index.html`: it sends the
token to the app with `postMessage` to its own origin only.

---

## Deploy (Cloudflare Pages, free)

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com) →
   **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select the repository `TFS-Tools/Destiny-2-TeamInventory`.
3. Build settings:

   | Setting | Value |
   |---|---|
   | Production branch | `main` |
   | Framework preset | None |
   | Build command | `printf "const akey = '%s';\n" "$BUNGIE_API_KEY" > Dev/api.js` |
   | Build output directory | `Dev` |

   Under **Settings → Variables and Secrets**, add the secret `BUNGIE_API_KEY` with your
   Bungie API key. The build writes `Dev/api.js` from it, so the key is not in git.

4. Click **Save and Deploy**. Each push to `main` deploys again; other branches get
   preview URLs.
5. At Bungie.net, set the origin header to `https://<project>.pages.dev` and the
   redirect URL to `https://<project>.pages.dev/oauthGetPost`
   (Cloudflare serves `x.html` as `/x`).

`Dev/_headers` sets the security headers (Content-Security-Policy and others) and
the cache rules. Notes:

- If you add a new external host (fonts, images, API), add it to the
  Content-Security-Policy, or the browser blocks it.
- Do not add a `Cross-Origin-Opener-Policy` header: the login popup needs
  `window.opener`.
- Any other static host also works; then set the same headers there.

### Release checklist

1. Update `APP_VERSION` in `Dev/js/config.js` and add an entry to `CHANGELOG.md`.
2. Run `npm test` (Node 24).
3. Test locally with `python tools/serve.py 8080`: search, add player, all screens of
   the grid, login, import / export, language change, Clear cache.
4. Commit and push to `main`. Cloudflare deploys automatically.
5. Create a GitHub release with the tag `v<version>` and the changelog text.

---

## Project structure

```
Destiny-2-TeamInventory/
├── Dev/                     # The app (deploy this folder)
│   ├── index.html           # Single page
│   ├── oauthGetPost.html    # OAuth redirect target
│   ├── api.example.js       # template for api.js (Bungie API key, global "akey"; api.js is not in git)
│   ├── _headers             # Security and cache headers (Cloudflare format)
│   ├── css/                 # Styles, icons, images
│   ├── fonts/               # Destiny symbol font, Hive runes font
│   └── js/                  # ES modules (see docs/ARCHITECTURE.md)
├── docs/
│   ├── USER-GUIDE.md        # How to use the app
│   ├── ARCHITECTURE.md      # How the code works
│   └── PROJECT-PLAN.md      # Analysis and plan of the 3.0 rebuild
├── tests/                   # Automatic tests (npm test, Node 24) and saved API answers
├── tools/serve.py           # Local server that applies Dev/_headers
├── tools/hive-font/         # Build scripts and source slides of the Hive runes font
├── Release/                 # Old 2.x copy (not used for deploys)
├── Archive/                 # Older versions
├── package.json             # only for npm test (no dependencies)
├── CHANGELOG.md
└── LICENSE
```

---

## Privacy

- The app stores all data in the **IndexedDB** of your browser: settings, players,
  game data and the login token. It uses no cookies and no localStorage.
- The app sends requests only to Bungie.net and, for the god-roll wishlist, to
  `raw.githubusercontent.com` (every 3 days, no personal data). There is no
  tracking and no analytics.
- The login token is valid for one hour. "Logout" or "Clear cache" deletes it.

---

## Troubleshooting

| Problem | Solution |
|---|---|
| "Network error" on search | Do not use port 8000 (see above), or check the Bungie.net status. |
| Login window shows an error | The redirect URL of the OAuth client must match your host. |
| Login window does not open | Allow popups for the site. Without popups, the app uses a full-page login. |
| Old data or wrong language | Settings → Clear cache. |
| Bungie.net maintenance | The app shows the stored data; try again later. |

Report bugs at <https://github.com/TFS-Tools/Destiny-2-TeamInventory/issues>.

---

## Credits

- Developers: knighToFdemonS, quaithemerald
- Inspiration: DIM, D2Checklist and DestinyTracker (not affiliated)
- Icons: [Boxicons](https://boxicons.com), flags: [flag-icons](https://flagicons.lipis.dev)
- Game data and images: [Bungie.net API](https://github.com/Bungie-net/api)
- God rolls: [DIM wishlist "voltron"](https://github.com/48klocs/dim-wish-list-sources) by 48klocs and contributors (MIT)
- Destiny symbol font (`Dev/fonts/destiny_symbols_common.otf`, Matrix easter egg): from the Destiny 2 game files, found via [Destiny 2 Font Explorer](https://d2.nathanrsxtn.dev/); © Bungie
- Hive runes font (`Dev/fonts/hive_runes.ttf`, Hive animation): traced from the community [Hive Language Project](https://www.slideshare.net/slideshow/hive-language-project-101722340/101722340) by Certainpersonio; the runes are Destiny art © Bungie. Build scripts and source slides: `tools/hive-font/`

This project is not affiliated with Bungie. Destiny is a registered trademark of
Bungie, Inc.

## License

[MIT](LICENSE)
