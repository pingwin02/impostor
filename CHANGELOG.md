# Changelog

**English** | [Polski](CHANGELOG.pl.md)

## [v1.2.0] - 2027-01-01

### Changes

- **One Device Mode**
  - Nickname editing after adding players to the list.
  - Per-player vote tracking (who voted for whom) with full breakdown on the result and end screens.
  - Role reminder button (`👁`) next to each player name.
  - Replaced "End Game & Reveal Roles" with "Impostor guessed word" (consistent with Online mode).
- **Suggestions & Voting**
  - Grouped Players' Suggestions by player first, then by round (newest first).
  - Blocked duplicate clues across the entire game regardless of player or round.
  - Instantly ends the game with an Impostor win if any alive player submits the exact secret word (guessed or revealed).
  - Added percentage bars to Vote Breakdown rows in both modes.
- **Other**
  - Added colored win-condition dots to each Unique role (`🟢` with Civilians, `🔴` with Impostors, `🟣` solo).
  - Replaced multi-word entries in all built-in word packs with single words.
  - Made starter rotation deterministic: when the starter is eliminated, the next alive player in order starts.

### Fixes

- Removed empty suggestion slots for eliminated players in subsequent rounds.
- Auto-capitalized the first letter of entered suggestions.
- Improved drag-and-drop player reordering with clamped bounds, smooth sibling shifting, live position numbering, clear drop placeholder, and preserved scroll position.

## [v1.1.2] - 2026-12-30

### Changes

- **One Device Mode**
  - Marked the first player with a crown (`👑`) as the host.
  - Replaced clockwise seating references with order-added wording.
- **UI & Stats**
  - Added tabs (`Overview`, `Categories`, `Presets`) and percentage bars in Global Stats.
  - Enlarged the close (`×`) icon in modal headers.
  - Displayed the newest round first in Players' Suggestions.
- **Audio**
  - Added sound cues for discussion, voting, vote results, new rounds, alerts, and leaving.

### Fixes

- Removed justified text alignment in narrow modal cards to prevent wide gaps around emojis.
- Fixed capitalization and punctuation in `not_enough_players_missing` error message.
- Styled the `|` separator in How to Play → Packs as inline code.

## [v1.1.1] - 2026-12-30

### Changes

- **Other**
  - Interactive changelog modal opened by clicking the footer version.

### Fixes

- Fixed stale tab content bleeding underneath when switching tabs in How to Play.

## [v1.1.0] - 2026-12-29

### Changes

- **Roles & Settings**
  - 5 role presets and flexible base/special role configuration.
  - Secret voting toggle (enabled by default) and refined create-game button label.
  - Removed the hardcoded 5-impostor cap and enforced a 20-player limit in One Device mode.
- **Suggestions & Help**
  - Unified live Players' Suggestions across both modes (players edit their own current-round clue; host edits all).
  - Tabbed How to Play modal (Rules, Flow, Roles, Packs) and cleaner role selection tiles.
- **UI & Stats**
  - Global Stats modal (modes, faction wins, top categories, and top presets).
  - Responsive mobile top bar with reordered icons and custom slim scrollbars.

### Fixes

- Added max-height scrolling and auto-scroll while dragging in the player order list.
- Moved role disclaimers into the Help modal and refined text layout in Rules and Flow tabs.
- Added automatic non-breaking spaces to prevent hanging single-letter words in Polish UI copy.
- Made Paranoid decoy word and playtime badges more prominent on the end-game card.

## [v1.0.0] - 2026-12-29

### Introduced Roles

- **Civilians:** Civilian, Inquisitor, Lawyer, Inspector, Analyst
- **Impostors:** Impostor, Provoker, Demagogue, Infiltrator, Spy
- **Unique:** Paranoid, Assassin, Crown Witness, Time Master, Copycat, Phantom

### Changes

- **Game Modes**
  - Online multi-device mode and Pass & Play (One Device) with full refresh persistence.
- **Words & Database**
  - 9 built-in word packs plus custom words with optional Paranoid decoys after `|`.
  - Automatic SQLite word seeding.
- **Visuals & Audio**
  - Blue theme (dark & light) and sound effects.
  - Colored winner banner with confetti and live game log.

### Fixes

- Fixed-height swipe card and moved ability buttons inside the revealed role card.
- Adding notes no longer hides other players' revealed role cards.
