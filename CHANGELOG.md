# Changelog

All notable changes. Version numbers follow [Semantic Versioning](https://semver.org).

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
- Tooltips for perks, traits, mods and stats: description, effect and stat bonuses.
- God-roll overlay for weapons from the DIM wishlist "voltron": blue stat values,
  marks on recommended perks, eye icon to show or hide (saved).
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
- Settings menu: new order and icons; compact themes panel.
- Colour themes: new gradients, one colour family each (light, middle, dark); the
  red tint in all themes is removed.
- X icon instead of the Twitter icon in the about section.
- Smaller element icons on item tiles.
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
