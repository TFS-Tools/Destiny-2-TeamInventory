# User guide

## 1. Add a player

1. Type a Bungie name in the search field at the top of the sidebar.
   - `Name#1234` finds this exact player.
   - A full name without the code (`Name`) shows all players with this name.
   - A part of a name shows at once the players the app knows (bookmarks, fireteam
     members, earlier search results; small clock icon). Bungie itself finds new
     players only by their full name.
2. Click a result. The app loads the player and shows a progress bar in the list.

The player stays in the sidebar list, also after a reload. The app loads the data
of the shown player again when it is older than 5 minutes.

## 2. The player view

| Part | Content |
|---|---|
| Header | Bungie name, platform name with logo. The banner at the top left corner of the player frame shows when the data was loaded; click its arrow to load it again. When you scroll, it stays at the top of the window. |
| Exotic Weapons | All exotic weapons by slot (side by side on wide screens). Grey = not collected. Ring = catalyst progress (orange part = progress, gold ring = complete). The numbers show collected/total. |
| Exotic Armor | A grid: one column per class, one row per slot (the slot name shows when you hold the mouse over a row). |
| Characters | One column per character: emblem, class, power level and the six stats (hold the mouse over a stat for its name). Each row is one slot: the equipped item first, then a thin line, then the inventory of that slot. |
| Vault | Weapons by slot; armor in a grid with one column per class. The numbers show the item count. |

Click an item for its details. The popup shows, from top to bottom:

1. Type, rarity, power, tier, damage type or energy, and the state (equipped,
   masterwork, crafted). For exotics in the collection: collected or not, and the
   catalyst progress.
2. **Stats** (bright panel): each stat with a bar like in the game (value of the
   maximum). Numbers only for stats like Rounds Per Minute or Magazine. Armor shows
   the total of the six stats.
3. **Sockets** by group: intrinsic trait, perks, mods (also masterwork and
   catalyst) and cosmetics (shader, ornament). Empty sockets, defaults and upgrade
   entries are not shown.
   Hold the mouse over a perk, trait, mod or stat to see its details as a tooltip:
   description, effect and stat bonuses (for example +10 Handling). On a phone,
   tap the row.

**God roll (weapons only):** the app uses the community wishlist "voltron" (the
same list as DIM). For each perk column, it takes the perk that the most
recommended rolls use.
- Blue bar part or blue number: the stat value with the god roll. A blue line
  means that the god roll has a lower value than your roll.
- Blue thumb: this perk of your weapon is in a recommended roll.
- Shader tooltip: the last line shows where to get the shader.
- Armor set pieces: the section "Set bonus" shows the perks for 2 and 4 equipped
  pieces and how many pieces the character wears (for example 2/4). Active perks are
  bright; hold the mouse over a perk to see its effect.
- Eye icon (top right of the stats): show or hide all blue parts of this item card.
  This is only temporary: the next item card shows them again. For a 90 % or 80 % god
  roll, the level shows in front of the eye (for example "God roll: 90 %"). Hold the
  mouse over the eye to see the god-roll perks.
- The wishlist has no armor, so armor has no god roll.

The popup only shows data. You cannot change items with this app.
4. **Flavor text** (black panel at the bottom).

An exotic in the collection shows the details of your own copy, if you have one on
a character or in the vault. Click outside or press `Esc` to close the popup.

The three buttons below the search field jump to the exotics, the characters and
the vault.

The layout follows the window width. In a narrow window or on a phone, each class
or character becomes its own block, and each slot shows its name.

### Sidebar

The menu button at the top of the sidebar switches between 3 stages:

1. **Full**: search, anchors, player list and all buttons. Drag the right edge to
   change the width (double-click it for the default width).
2. **Small**: only the profile pictures of your players (click one to show it) and
   the gear for the settings. Only when there are players in the list.
3. **Hidden**: only the menu button.

The app saves the stage and the width.

## 3. Screens

The main view has more screens around it. Move between them with:
- the arrows at the screen edges (move the mouse to an edge, then click the arrows),
- the arrow keys (they only change the screen; they do not scroll the page),
- a scroll up at the top or a scroll down at the end of the page (also a pull on
  touch screens).

| | left | middle | right |
|---|---|---|---|
| top | | Fireteam: exotic matrix | |
| | Fireteam: item filter | **Fireteam view** | Fireteam: activities |
| middle | | **Main view** | |
| below | Bookmarks - Item Filter | Bookmarks - Players | Bookmarks - Activities |
| bottom | | Bookmarks - Exotics | |

The screens of the top rows use the members of your fireteam (login needed); the
sidebar is hidden there. The bottom screens use your bookmarked players; the sidebar
is small there, but you can open it. When you are logged in, your own player is
always the first row (lightly dimmed). `Esc` goes back to the main view.

### Fireteam view

The fireteam view shows the inventories of all members of your current in-game
fireteam.

1. Log in: the login button at the bottom of the sidebar (or in the fireteam view)
   opens the Bungie.net login in a small window.
2. Open the fireteam view with the fireteam button at the bottom of the sidebar or
   with one of the ways above. The bookmark button next to it opens "Bookmarks - Players".
3. The diskette next to the refresh icon saves that player to your bookmarks.

The members show side by side: 6 columns in a wide window, 3 in a medium window,
1 on a phone. The activity cards use the same columns.

The fireteam refreshes every 60 seconds. The banner shows the status and the time
to the next refresh.

### Bookmarks - Players

One card for each bookmarked player, in the same columns as the fireteam view
(6 / 3 / 1). A card shows all items: the exotic collection, one block for each class
(Titan, Hunter, Warlock) with the character banner, the equipped items and the
inventory, and the vault. The blocks line up across the cards. A class without a
character shows an empty block ("No Hunter").

### Exotic matrix

One row per player, one column per exotic. When there is free space below the table,
the columns break into more blocks, one below the other (each block repeats the player
names). When the blocks do not fit in the window, the last block holds all remaining
exotics and scrolls sideways. The chips above the table select a group
(All, Kinetic, Energy, Power, Titan, Hunter, Warlock). Grey = not collected; the ring
shows the catalyst. Click an item for its details, or a player name to open that
player in the main view.

### Item filter

1. Click an item, then the funnel below the X of the popup. The item name goes to
   the filter list (the funnel is filled).
2. The filter screens show one column per item and every copy of each player as a
   small card: power, tier, perks and stat bars. Click a card for all details.
3. The X on the item image at the top removes the item from the list.

### Activities

One card per player: raids and dungeons (clears of all characters), PvP modes,
Gambit and the Trials (wins). A bar fills up to 10; from 10 it is golden and shows the
total. Double-click the card head to open raid.report of that player.

## 4. Share players

Click the bookmark icon above the player list.

- **Export**: your fireteam (with login) and your bookmarks, each with a check box,
  plus **All** and **None**. The player code at the right side changes at once. Click
  the code or **Copy** to copy it.
- **Import**: paste a code. The players that are not in your list load.

## 5. Item search and god rolls

- The magnifier in the upper right corner opens a search field. Type a part of an
  item name; click one of the 3 suggestions or press `Enter`. All other items go dim.
  The X clears the search.
- Blue ring on a weapon: 100 % god roll of the DIM wishlist (all perks and the
  masterwork match). Dimmer blue: 90 % (1 mismatch). Dimmest blue: 80 % (2 mismatches).
  The blue ring is on top of the other frames; a gold masterwork frame then shows
  inside the icon. Gold frames are only for masterworks and completed catalysts.

## 6. Settings

Click the gear at the bottom of the sidebar.

| Setting | Function |
|---|---|
| Flag | Language of the interface and of the game data. New game data downloads in the background. |
| (i) | About: developers, links, version. |
| Settings | Opens a small panel with: **Compact Mode** (less space between items and sections), **Disable Animations** (stops all animations and removes all transparency), **God Rolls** (blue rings on the weapons and blue values in the item card on or off), **Clear Cache** (deletes all stored data: players, settings, game data, login, and reloads the app). |
| Animations | Background effect: None, Rising light, Snow, Rain, Fireworks, Fire, Cyberpunk, Matrix, Hive, Fireflies, Void vortex, SIVA, Pyramid ships. Hidden extra: double-click Matrix (Destiny symbols) or Hive (green runes); double-click again to go back. |
| Language | Hidden extra: double-click the language button. The interface changes to English in Hive runes, and the button shows the Hive flag. Double-click again, or select a language, to go back. |
| Themes | 8 colour themes. |
| Magnifier slider | Icon size, 50 % to 200 %. The mark is 100 %; the slider snaps to it. |

## 7. Keyboard

| Key | Function |
|---|---|
| `Arrow Up` / `Arrow Down` | Screen above / below (the arrow keys do not scroll) |
| `Arrow Left` / `Arrow Right` | Screen left / right (nothing on the main view) |
| `1`, `2`, `3` (main view) | Go to Exotics, Characters, Vault |
| `1` … `9`, `0` (other screens) | Go to player 1 … 9, 10 |
| `Esc` | Close popups and menus, then go back to the main view |
| `Tab`, `Enter`, `Space` | Move to buttons and items, and use them |

## 8. Messages

Short messages show at the bottom left, above the settings button. They move up
when the settings menu is open. Examples: player added, login complete, new game
data, offline.

## 9. Questions

**Why is a weapon grey that I own?**
The app counts an item as collected when the collection says so, when the item is
on a character or in the vault, or when its catalyst is unlocked. Bungie keeps some
old collection entries hidden; then none of these checks can find the item.

**Why does the login open a window?**
Bungie.net does not allow its login page inside another page (security). The small
window shows the real Bungie.net address, so you can check it.

**Where is my data?**
Only in your browser (IndexedDB). "Clear cache" deletes it.
