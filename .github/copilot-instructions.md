# Copilot Instructions — JC Mahjong Hand Checker

## 🧠 Big picture
This is a **single-page, vanilla JavaScript** Mahjong scoring helper. It renders a tile picker UI, lets you build a 14‑tile hand (plus open/hidden sets and bonus tiles), then calculates scoring using a set of hardcoded hand patterns.

Key entry points:
- `index.html` — page layout + DOM IDs used by the JS.
- `script.js` — all application logic lives here (UI rendering, hand management, scoring rules).
- `style.css` — styling / themes (light/dark/warm) using CSS custom properties.

There is **no build step**, no bundler, and no dependencies. Running the app is as simple as opening `index.html` in your browser (or via a local static server like `python -m http.server`).

## 🧩 Architecture / Data flow
### State model (in `script.js`)
- `hand` — hidden (core) tiles selected by the user.
- `bonusHand` — flower/season bonus tiles (max 1 of each).
- `openSets` / `hiddenSets` — declared melds (peng/chow/gang) extracted from the hidden hand.
- `tileCounts` — tracks how many of each tile has been placed (max 4, except bonus tiles are max 1).
- `winningTile` — the selected tile used for scoring.

Tile representation is consistent everywhere:
```js
{ emoji: '🀇', name: '1m', group: 'man', key: 'man_0' }
```

### Scoring logic (hand evaluation)
- `HANDS` array defines all scoring patterns (name, points, check function).
- Each `check` function receives `h` (an array of tiles) and returns truthy if the hand qualifies.
- `calculateScore()` combines the current hand, open/hidden sets, then runs each `check` to compute points.

**Important convention:** Some checks depend on global arrays like `combineSets` and `pairSets`, which are populated when the winning tile is chosen. Modifying scoring code should respect this flow or update `calculateScore()` accordingly.

## 🔍 Important patterns & file locations
- **Tile picker rendering**: `buildPicker()` builds the tile grid and sets up `addTile(...)` click handlers.
- **Peng/Chow/Gang suggestions**: `renderSuggestions()` scans the current hand and suggests operations (open/hidden set creation).
- **Winning tile picker**: `startPickWinTile()` decomposes the hand into candidate sets and lets the user pick which tile is the winning tile.
- **Hand decomposition / validation**: `decomposeHand()` / `findSetsAndPair()` are the core algorithms that decide if a hidden hand is a valid winning hand.

## 🛠️ Common tasks for an AI agent
### Adding or adjusting scoring rules
- Add or update an entry in the `HANDS` array in `script.js`.
- Implement/check helper functions near other `checkX()` helpers.
- Confirm the new rule runs by exercising the UI and clicking `Calculate`.

### UI changes
- DOM structure is in `index.html`; IDs are referenced directly from `script.js`.
- Styling is controlled by CSS variables in `style.css`; theme changes are applied using the `data-theme` attribute on `<html>`.

### Debugging/validation
- There are no unit tests. The quickest feedback loop is to run the app in a browser and interact with the UI.
- Most state is global; be careful when refactoring to ensure functions that mutate state call the appropriate render/update helpers:
  - `markHandDirty()` clears results and resets the winning tile.
  - `renderHand()`, `renderSuggestions()`, `renderPlayedRow()`, and `updatePickerState()` keep UI in sync.

## ⚠️ Project-specific conventions
- The app uses **emoji glyphs for tiles** and relies on those emoji values for display and scoring.
- `tileCounts` is the single source of truth for how many of each tile is “in play” (hand + bonus + sets). Avoid bypassing it when manipulating tiles.
- The `HANDS` table is intentionally ordered by descending point value; higher‑value hands are checked first.

## ✅ Running locally
No build tools required. Recommended quick approach:
```sh
cd /path/to/MJJC
python -m http.server 8000
```
Then open http://localhost:8000 in a browser.

---

If anything in the “winning tile picker” logic or scoring rules is unclear, let me know and I can add a short section explaining the exact state transformations (e.g., how `pairSets`/`combineSets` are built).