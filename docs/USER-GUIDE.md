# User guide

## 1. Add a player

1. Type a Bungie name in the search field at the top of the sidebar.
   - `Name#1234` finds this exact player.
   - Only the start of a name (`Name`) shows a list of matches.
2. Click a result. The app loads the player and shows a progress bar in the list.

The player stays in the sidebar list, also after a reload. The app loads the data
of a player again when it is older than 15 minutes.

## 2. The player view

| Part | Content |
|---|---|
| Header | Bungie name, platform name with logo. The banner in the top right corner shows when the data was loaded; click its arrow to load it again. |
| Exotic Weapons | All exotic weapons by slot. Grey = not collected. Ring = catalyst progress (orange part = progress, gold ring = complete). |
| Exotic Armor | All exotic armor by class and slot. |
| Characters | Emblem, class, power level and the six stats (hold the mouse over a stat for its name). Below: equipment and inventory. |
| Vault | All vault items by weapon slot and armor type. |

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
- Eye icon (top right of the stats): show or hide all blue parts. Hold the mouse
  over it to see the god-roll perks.
- The wishlist has no armor, so armor has no god roll.

The popup only shows data. You cannot change items with this app.
4. **Flavor text** (black panel at the bottom).

An exotic in the collection shows the details of your own copy, if you have one on
a character or in the vault. Click outside or press `Esc` to close the popup.

The three buttons below the search field jump to the exotics, the characters and
the vault.

## 3. Fireteam view

The fireteam view shows the inventories of all members of your current in-game
fireteam.

1. Log in: the login button at the bottom of the sidebar (or in the fireteam view)
   opens the Bungie.net login in a small window.
2. Open the fireteam view:
   - the fireteam button at the bottom of the sidebar, or
   - move the mouse to the top edge of the page and click the arrows, or
   - scroll up at the top of the page, or
   - press `Arrow Up` at the top of the page.
3. Go back: click the arrows at the bottom edge, scroll down or press `Arrow Down`
   at the end of the page, or press `Esc`.

The view refreshes every 60 seconds. The banner in the top right corner shows the
status and the time to the next refresh.

## 4. Settings

Click the gear at the bottom of the sidebar.

| Setting | Function |
|---|---|
| Flag | Language of the interface and of the game data. New game data downloads in the background. |
| (i) | About: developers, links, version. |
| Disable Animations | Stops all animations and removes all transparency. |
| Animations | Background effect: None, Rising light, Snow, Rain, Shooting stars, Fire, Cyberpunk, Matrix, Fireflies, Void vortex. |
| Themes | 8 colour themes. |
| Magnifier slider | Icon size, 50 % to 200 %. The mark is 100 %; the slider snaps to it. |
| Clear cache | Deletes all stored data (players, settings, game data, login) and reloads the app. |

## 5. Keyboard

| Key | Function |
|---|---|
| `Arrow Left` / `Arrow Right` | Previous / next player in the list |
| `Arrow Up` (at the top) | Open the fireteam view |
| `Arrow Down` (at the end) | Close the fireteam view |
| `Esc` | Close popups, menus and the fireteam view |
| `Tab`, `Enter`, `Space` | Move to buttons and items, and use them |

## 6. Messages

Short messages show at the bottom left, above the settings button. They move up
when the settings menu is open. Examples: player added, login complete, new game
data, offline.

## 7. Questions

**Why is a weapon grey that I own?**
The app counts an item as collected when the collection says so, when the item is
on a character or in the vault, or when its catalyst is unlocked. Bungie keeps some
old collection entries hidden; then none of these checks can find the item.

**Why does the login open a window?**
Bungie.net does not allow its login page inside another page (security). The small
window shows the real Bungie.net address, so you can check it.

**Where is my data?**
Only in your browser (IndexedDB). "Clear cache" deletes it.
