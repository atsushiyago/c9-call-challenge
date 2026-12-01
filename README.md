# CALL / CLUTCH

An event mini game for the **Cloud9 x JetBrains Hackathon — Category 3: Event Mini Game**. Players review five tactical situations from NRG vs Cloud9 match data and make a call using the map, player positions, CORE status, remaining time, and team economy.

The interface is available in English and Japanese. Desktop browsers are recommended for play.

## Features

- **15-second tactical decisions:** Observe each situation for three seconds, then choose one of four calls within 15 seconds. Players may answer during observation; replaying the map does not reset either timer.
- **Four-tier evaluation:** Each call is rated `OPTIMAL`, `VIABLE`, `RISKY`, or `BLUNDER`. `OPTIMAL` and `VIABLE` are both valid calls and count toward accuracy; valid calls can also earn a speed bonus.
- **Language selection:** English and Japanese can be selected in the UI or from the URL with `#en`, `#jp`, `?lang=en`, or `?lang=jp`.
- **Booth display:** Open `#leaderboard` or `?view=leaderboard` in another tab or monitor for a large local leaderboard. It updates across tabs in the same browser and origin using local browser storage; it does not upload scores to a server. The display also supports English and Japanese.
- **Clean booth reset:** The results screen returns to the title after 30 seconds without activity by default. The countdown can be extended by activity or disabled with its toggle.
- **Tie-breaker:** Scores are ranked by score (higher first), average decision time (shorter first), and then recorded time. Average times are stored and displayed to two decimal places.
- **Keyboard controls:** `1`–`4` (including the numpad) answer, `R` replays the map, and `Enter` or `Space` advances after an answer.
- **Local result registration:** The top five scores are stored in the current browser. No network connection is needed for leaderboard storage or cross-tab updates.

## Run locally

Requirements: Node.js 22.12 or later and npm.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Validate the project with:

```sh
npm run build
npm run lint
node --experimental-strip-types --test tests/*.test.mjs
```

## Data notes

The app uses normalized scenarios in `src/data/scenarios.ts`; it does not import or fetch GRID source data or `src/data/grid-extracted.json` at runtime. The game can be run without GRID data.

The optional `scripts/extract-grid-scenarios.mjs` script is for local development only. It requires the GRID data files (`val/series.csv`, `meta/games.csv`, and match events) and the `zstd` command. By default, it looks for `../stl-hackathon-2026-grid-starter`; set `STL_DATA_DIR` to use another data directory:

```sh
STL_DATA_DIR=/path/to/stl-hackathon-2026-grid-starter node scripts/extract-grid-scenarios.mjs
```

Do not commit, publish, or redistribute GRID source data or generated intermediate files. The repository ignores `src/data/grid-extracted.json`, JSONL/Zstandard files, and the listed GRID CSV files.

## Built with

React, TypeScript, and Vite. The project uses **JetBrains WebStorm** and **Junie** during development, Oxlint for linting, and Node.js's built-in test runner.

## License

This project is released under the [MIT License](LICENSE).
