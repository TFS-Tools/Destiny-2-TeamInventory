# Changelog

All notable changes. Version numbers follow [Semantic Versioning](https://semver.org).

## [3.5.0] – 2026-12-20

### Added
- **Screen grid** around the main view. Move with the arrows at the screen edges, the
  arrow keys, or a scroll / pull at the top or the end of the page:

  | | left | middle | right |
  |---|---|---|---|
  | 2 up | | Fireteam - Exotics | |
  | 1 up | Fireteam - Item Filter | Fireteam View | Fireteam - Activities |
  | | | **Main View** | |
  | 1 down | Bookmarks - Item Filter | Bookmarks - Players | Bookmarks - Activities |
  | 2 down | | Bookmarks - Exotics | |

  - The fireteam screens use the members of your fireteam (login needed); the sidebar
    is hidden there. The bookmark screens use your bookmarks; the sidebar is closed
    there, but you can open it.
  - With login, your own player is always the first row (lightly dimmed). Without
    login it does not show.
  - `Esc` goes back to the main view.
- **Bookmarks - Players**: the player cards of the fireteam view (current equipment,
  characters, collection), for your bookmarked players.
- **Exotic matrix**: one row per player, one column per exotic, with group chips (All,
  Kinetic, Energy, Power, Titan, Hunter, Warlock), catalyst rings and a lock for
  private collections. When there is free space below the table, the columns break
  into more blocks below each other; the last block holds the rest and scrolls
  sideways.
- **Item filter**: the funnel below the X of the item popup adds the item name to a
  list. The filter screens show the item icons of every copy of each player, like in
  the main view; a click opens the item popup. The X on the item image at the top
  removes the item from the list.
- **Activity cards**: one card per player with raids, dungeons, PvP modes, Gambit and
  the Trials (wins). A bar fills up to 10 runs; from 10 runs it is golden and shows
  the total. A double-click on the card head opens raid.report of that player.
- **Import / export of players**: the bookmark icon above the player list opens a
  popup. Export: select players of your fireteam and your bookmarks; the short player
  code changes at once and copies with a click. Import: paste a code; the players
  that are not in your list load (2 at the same time).
- **Diskette icon** in the fireteam view: saves that player to the bookmarks without
  a new download.
- **Item search**: the magnifier in the upper right corner opens a search field with 3
  suggestions. `Enter` dims all items that do not match; the X clears the search. A click
  outside closes the field when no search is active; with an active search it stays
  open. The screen arrows show no text, only the arrows.
- **God-roll borders**: blue ring for a 100 % god roll (all perks and the masterwork
  match the DIM wishlist), dimmer blue for 90 % (1 mismatch) and 80 % (2 mismatches).
- **Settings panel**: the settings menu has a new item "Settings" with Compact Mode
  (less space between items), Disable Animations and Clear Cache.
- **Sidebar stages**: the menu button switches between 3 stages: full → small (only
  the profile pictures of the players and the gear; only when players are in the
  list) → hidden (only the menu button) → full. The bookmark screens use the small
  stage. The stage is saved.
- **Resizable sidebar**: drag the right edge of the full sidebar (200 to 480 px);
  double-click it for the default width. The width is saved. The default width is
  25 % smaller (240 px instead of 320 px).
- **Bookmark button** at the bottom of the sidebar, next to the fireteam button: opens
  "Bookmarks - Players".
- Very light class colours on the class columns (Titan, Hunter, Warlock).
- **Digit keys**: on the main view `1` Exotics, `2` Characters, `3` Vault; on the other
  screens digit `n` goes to player `n` (`0` = 10).
- **Automatic tests** (`npm test`, Node 24, no dependencies) for the player code, the
  god-roll levels, the activity grouping, the item filter and the slim game data
  (`buildDefinitions` and `buildPlayer` with saved API answers).
- New background animations "Hive" and "SIVA" (see below), and easter eggs for Matrix
  and Hive.

- **Player search with parts of names**: the Bungie search finds only full names
  (all `#codes` of one name; Bungie changed this, the old prefix search is gone). Now a
  part of a name shows at once the matching known players: bookmarks, fireteam members
  and earlier search results (stored in IndexedDB, at most 500; marked with a small
  clock). The Bungie results for the full name follow below.

- **Dark Reader**: the page tells Dark Reader that it is dark already
  (`<meta name="color-scheme" content="dark">` and `<meta name="darkreader-lock">`),
  so Dark Reader keeps the app colours and does not add its own dark mode. Native
  scrollbars and form controls are dark too (`color-scheme: dark`).

### Changed
- **Arrow keys** are only for the screen navigation: they move to the next screen at
  once and do not scroll the page. `Arrow Left` / `Arrow Right` do nothing on the main
  view (they no longer switch players).
- **Refresh**: the shown player loads again when its data is older than 5 minutes
  (before: 15), on a manual refresh, or when you open a player with older data. Other
  bookmarks do not refresh in the background. The fireteam still refreshes every 60
  seconds.
- **Team layout**: the fireteam view, the bookmark player cards and the activity cards
  use a grid for 3 or 6 players: 6 columns in wide windows, 3 in medium windows, 1 on
  phones. The cards have smaller icons, and the update badge has its own line. The
  fireteam view uses the full window width.
- Bookmarks - Players: each card shows all items (exotic collection, characters,
  vault) with one block per class (Titan, Hunter, Warlock). The blocks line up
  across all cards; a class without a character gets an empty block ("No Hunter")
  of the same height.
- Player search: all rows have the same height (known players were taller).
- Epic Games accounts show the favicon of the Epic Games Store (before: a person icon).
- Cross Save accounts show only once: the main platform, not one row per platform.
- Sidebar: the selected player has no coloured bar on the left any more.
- Armor sets (Armor 3.0): the item card of a set piece has a "Set bonus" section with
  the 2-piece and 4-piece perks (tooltip with the effect). For an item on a character,
  it shows how many pieces of the set the character wears, and the active perks are
  bright. The game data model is now version 11 (the app builds it again once).
- Shader tooltips show where to get the shader (source text of the game data). When
  the game data has no source, a short general hint shows. The game data model is
  now version 10: the app builds the game data again once.
- Equipped items have a thicker white border (4 px). The masterwork, catalyst and
  god-roll frames lie on its inner part; 2 px of white stay visible.
- Main view: the player frame starts at the top edge of the window (no gap).
- Reload of a bookmarked player: its sidebar row shows a progress bar and the step
  count, like a new player.
- Character stats: the tooltip has the same look as in the item card (icon, name,
  value, a bar from 0 to 200 with a mark at 100, description).
- **God rolls:**
  - New setting "God Rolls" in the Settings submenu: blue rings and blue values on or off.
  - The eye in the item card hides the blue values only for this card; each new card
    shows them again.
  - A 90 % or 80 % god roll shows its level in front of the eye.
  - The blue ring is on top of the other frames (masterwork, catalyst, equipped);
    the gold masterwork frame then shows inside the icon.
  - The 90 % and 80 % rings are stronger (they looked missing before).
- Exotics have no thin gold frame any more: gold frames are only for masterworks and
  completed catalysts.
- Hidden sidebar: the refresh timer moves below the menu button.
- Main view: the refresh button is above the click zone of the up arrows.
- **New animation "Pyramid ships"**: one dark pyramid ship at a time flies on a
  horizontal line, with a thin rim in the theme colour. It fades in and out at random
  while it travels and never touches the screen edges. The preview grid now has rows
  of 7 (5 on small screens).
- **Easter egg "Hive"**: double-click the language button. All English texts show in
  Hive runes, and the button and the language list show "Hive" with its own flag.
- The animation "Shooting stars" is now "Fireworks" (all languages).
- The Hive runes fade out twice as fast.
- Item lists: the background is 10 % less transparent.
- German: all animation previews have the same size (long words broke the grid).
- **Divider** below the headline of every screen (main view: below the player
  header). The item search sits above it; on the fireteam screens it sits left of the
  status banner.
- **Sidebar anchors** (Exotics, Characters, Vault) also work on the other screens:
  they go to the main view and jump to the section.
- **Headlines** in the form "Bookmarks - Exotics"; each word starts with a capital
  letter.
- **Colour themes**: the page is a dark gradient (nearly black at the top left) in all
  themes. The theme colour is only a highlight that grows from the bottom right
  corner of the window, with a small glow at the middle of the top edge. The side
  menu has a very dim tint of the theme colour; panels and menus are nearly neutral
  dark with only a trace of the theme. The theme icons in the settings use the
  gradient style again.
- **API key**: the Bungie API key is no longer in git. Copy `Dev/api.example.js` to
  `Dev/api.js`. Cloudflare Pages writes `api.js` from the secret `BUNGIE_API_KEY` at
  build time.
- **Game data**: + raid and dungeon names, activity mode names, weapon masterwork
  plugs (the game data downloads again once).
- **Layout of the exotic collection, characters and vault**:
  - one grid system: item slots as rows, classes or characters as columns; the rows
    align across the columns. No vertical slot labels: the slot name shows as a
    tooltip on each cell
  - weapon slots side by side on wide screens
  - vault armor split by class
  - counts on each group (collected/total, number of items)
  - narrow windows and phones: one block per class or character, each slot with its
    own label; no sideways scrolling, no hidden items
- **Loading screen**: it shows in the saved theme from the first frame (background
  and progress bar).
- Interface text (headlines, labels, menus) cannot be selected; the browser search
  still finds it. Account names, inputs and item details stay selectable.
- **Background animation "Hive"**: dark brown Hive runes move like the Matrix trails.
  New font `fonts/hive_runes.ttf` (30 runes on A-Y and 1-5), traced from slides 4 and
  6 of the community "Hive Language Project"; build scripts and source slides in
  `tools/hive-font/`.
- **Background animation "SIVA"**: dark metal octahedrons of one size stand on their
  lower point in a row along the bottom of the page and touch only at their left and
  right corners. The row is an arc, like the inside of a circle: the edges come in
  towards the viewer (lower and bigger), the middle goes back (higher and smaller),
  with small pyramid studs and a soft red glow.
  The floor is a mass of bundled SIVA tentacle strands, like muscle fibres. Each block
  goes into a small black hole in it, and the strands pass it like water around a
  post: each one moves aside by its own amount, so they pass the block (in front of or
  behind it) without a break, cross and tangle, and come together again after it. It
  is drawn once and only warped a little for movement, so it costs little. All red
  tentacles come out of the muscle fibres (their base has the colour of the fibres):
  they first flow sideways with the fibres and then bend upwards. Some grab the blocks
  from below (in front of or behind a block), long ones reach for the top and sway,
  jiggle and search.
- Animations menu: 12 animations in 2 even rows of 6 (3 rows of 4 on small screens).
- Matrix and Hive trails move 25 % slower.
- Easter eggs (double-click the option in the animations menu, again to go back; the
  choice is saved):
  - Matrix: the characters change to 146 Destiny symbols (elements, abilities, supers,
    weapon types, vehicles, champions, activities) from the bundled Destiny symbol
    font (`fonts/destiny_symbols_common.otf`). No controller, keyboard, mouse or emoji
    glyphs.
  - Hive: the runes turn Matrix green.
- Character banners: they fill the column, but are not bigger than half the emblem
  image plus 25 % (296 px times the icon size); in wide columns they are centred.
- Player header: bigger profile picture, same height as the two names.
- Update banner: at the top left corner of the player frame; it sticks to the top of
  the window when you scroll.

## [3.1.0] – 2026-12-20

### Added
- Tooltips for perks, traits, mods and stats: description, effect and stat bonuses.
- God-roll overlay for weapons from the DIM wishlist "voltron" (MIT): blue stat
  values, marks on recommended perks, eye icon to show or hide (saved).

### Changed
- Item details: compact rows for perks and mods; no upgrade, empty or default entries.
- Colour themes: new gradients with one colour family each; the red tint in all
  themes is removed.
- X icon instead of the Twitter icon in the about section.
- Smaller element icons on item tiles.

## [3.0.0] – 2026-12-19

Full rebuild of the app as static ES modules, with the layout and functions of 2.x.

### Added
- Background game data update: the app starts with the stored data; a new manifest
  version or language downloads in the background (3px progress bar).
- Fireteam view: open and close with arrows at the top / bottom edge, scroll
  gestures and the arrow keys; small status banner with refresh.
- Background animations with live previews: Rising light, Snow, Rain, Shooting
  stars, Fire, Cyberpunk, Matrix, Fireflies, Void vortex.
- "Disable Animations": stops all animations and removes all transparency.
- Icon-size slider with a mark at 100 % and a snap to it.
- Catalyst progress ring around exotic weapons (gold when complete).
- Full item details: all stats with bars (value of maximum, like in the game),
  intrinsic trait, perks, mods, masterwork, catalyst, cosmetics and flavor text.
- Message balloons at the bottom left, with more messages (offline, new game data,
  search failed, player already in the list, data deleted).
- 12 interface languages for all new texts; 13 game data languages.
- Version number and changelog link in the about section.
- Local server `tools/serve.py` that applies the security headers.
- Cloudflare Pages support with `Dev/_headers` (Content-Security-Policy and more).
- Documentation: README, user guide, architecture.

### Changed
- Login opens the Bungie.net login directly in a small popup window.
- Player header: Bungie name first, platform name centred below; the update status
  is a small banner in the top right corner and updates itself.
- Character stats: icon row with the values below.
- Settings menu: new order and icons; compact themes panel; dimmer colour themes.
- All data in IndexedDB (no localStorage, no cookies).
- Sharp logo images; new logo animation on the loading screen.

### Fixed
- Exotic items counted as "not collected" although the player owns them (hidden
  collection entries of Bungie).
- Items shown three times.
- Search failed on some origins (CORS `Content-Type`).
- Broken socket icons: sockets without an image are removed.
- A player deleted during a refresh came back.
- Hover and sidebar animations were missing when the system setting "reduce motion"
  was on.
- Very fast loading animation.
- Language change during a download stored the wrong language.

### Removed
- Quick-add buttons in the sidebar.
- Old in-page login dialog.
- Unused files (`close.html`, `loginFrame.css`).

## [2.0] – 2025

Version 2.x (see `Release/` and the git history).
