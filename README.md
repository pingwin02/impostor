# Impostor

![Impostor](./public/og-image-en.png)

🎭 Mobile-first social deduction party game built with Node.js, Express, Socket.IO, and SQLite (`node:sqlite`). Supports online multiplayer rooms with 6-digit codes & shareable invite links as well as a single-device Pass & Play mode.

## Features

- **Online Multiplayer**: 6-digit room codes, one-tap Copy Link invites (`?code=XXXXXX`) with dynamic `og:image` previews (`/og-image/<CODE>.png`), automatic join-lock once a game begins, automatic reconnect, and host migration on disconnect.
- **Pass & Play (One Device)**: Add players in your chosen order (the first player is marked with a crown as the host, drag-and-drop reorder; roles are shown in the order added), pass the device around with a fixed-height swipe-up reveal card, track one spoken clue per player per round (with full refresh persistence), run a 3-minute discussion timer, vote on one device, and reveal roles at the end.
- **Role Reveal Cards**: Tap-to-reveal with a `Show`/`Hide` button in online multiplayer (ability buttons stay hidden inside the card), and swipe-up-to-peek / release-to-hide in Pass & Play mode.
- **Bilingual UI & Word Packs**: Polish (default) and English with 9 built-in categories (`Holidays`, `Wildlife`, `Food`, `Daily Life`, `Body & Health`, `Fashion & Clothes`, `Sports`, `Technology`, `Transport`) loaded directly into memory from `src/db/words.pl.json` and `src/db/words.en.json`, plus Custom Words, multi-select checkboxes, and matched decoy words for the Paranoid role. SQLite stores match history and global statistics.
- **Timers & Statistics**: Configurable discussion timer (default 3 min countdown, or unlimited count-up) and voting timer (default 15 s). Active gameplay duration pauses between rounds and is revealed in end-of-match statistics.
- **Special Roles (optional, off by default)**:
  - **Civilian Roles**: Civilian, Inquisitor, Lawyer, Inspector, Analyst
  - **Impostor Roles**: Impostor, Provoker, Demagogue, Infiltrator, Spy
  - **Unique Roles (max 1 per game)**: Paranoid, Assassin, Crown Witness, Time Master, Copycat, Phantom

## Local Development & Verification

1. Install dependencies:

   ```bash
   npm install
   ```

2. Run the test suite:

   ```bash
   npm test
   ```

3. Run the linter:

   ```bash
   npm run lint
   ```

4. Start the server:

   ```bash
   npm start
   ```

## Environment Variables

| Variable  | Default              | Description               |
| --------- | -------------------- | ------------------------- |
| `PORT`    | `3000`               | HTTP server port          |
| `DB_PATH` | `./data/impostor.db` | SQLite database file path |

## Changelog

See the [changelog](CHANGELOG.md) (also available in [Polish](CHANGELOG.pl.md)) for the full release history.

## License

Impostor is released under the [MIT License](LICENSE).

## Credits

Impostor was created by pingwin02.
