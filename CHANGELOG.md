# Changelog

**English** | [Polski](CHANGELOG.pl.md)

## [v1.1.2] - 2026-12-30

### Changes

- Marked the first player in One Device mode with a crown (`👑`) to indicate the host.
- Removed clockwise seating references and replaced them with order-added wording.
- Added tabs (`Overview`, `Categories`, `Presets`) and percentage bars for categories and presets in the Global Stats modal.
- Enlarged the close (`×`) icon inside modal headers.
- Displayed the newest round first in Players' Suggestions.
- Added sound cues for discussion, voting, vote results, new rounds, special alerts, and leaving.

## [v1.1.1] - 2026-12-30

### Changes

- Interactive changelog modal opened by clicking the footer version.

### Fixes

- Fixed stale tab content bleeding underneath when switching tabs in How to Play.

## [v1.1.0] - 2026-12-29

### Changes

- Added 5 role presets and flexible base/special role configuration.
- Unified live Players' Suggestions across both modes (players edit their own current-round clue; host edits all).
- Added tabbed How to Play modal (Rules, Flow, Roles, Packs) and cleaner role selection tiles.
- Added global stats modal (modes, faction wins, top categories, and top presets).
- Added responsive mobile top bar with reordered icons and custom slim scrollbars.
- Replaced the vote details checkbox with a Secret voting toggle (enabled by default) and refined the create-game button label.
- Removed the hardcoded 5-impostor cap and enforced the 20-player limit in one-device mode.

### Fixes

- Added max-height scrolling and auto-scroll while dragging in the player order list.
- Justified text in Rules and Flow tabs and moved role disclaimers into the Help modal.
- Added automatic non-breaking spaces to prevent hanging single-letter words in Polish UI copy.
- Made Paranoid decoy word and playtime badges more prominent on the end-game card.

## [v1.0.0] - 2026-12-29

### Introduced Roles

- **Civilians:** Civilian, Inquisitor, Lawyer, Inspector, Analyst
- **Impostors:** Impostor, Provoker, Demagogue, Infiltrator, Spy
- **Unique:** Paranoid, Assassin, Crown Witness, Time Master, Copycat, Phantom

### Changes

- Online multi-device mode and Pass & Play (One Device) with full refresh persistence.
- 9 built-in word packs plus custom words with optional Paranoid decoys after `|`.
- Blue theme (dark & light), sound effects, and automatic SQLite word seeding.
- Colored winner banner with confetti and live game log.

### Fixes

- Fixed-height swipe card and moved ability buttons inside the revealed role card.
- Adding notes no longer hides other players' revealed role cards.
