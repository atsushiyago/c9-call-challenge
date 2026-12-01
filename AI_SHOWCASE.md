# AI-Powered Workflow Story: Building CALL / CLUTCH with WebStorm and Junie

## Overview
CALL / CLUTCH is a 2-minute tactical mini-game built for Category 3 (Event Mini Game) of the Cloud9 x JetBrains: Sky's The Limit Hackathon 2026. Using official Cloud9 vs NRG match telemetry from GRID, the game turns real pro match moments into a fast, booth-ready browser experience with an offline-capable dual-screen leaderboard.

Throughout the build, JetBrains WebStorm and the AI Coding Agent Junie served as our core development loop—allowing us to iterate rapidly from raw match data to a verified, booth-ready product backed by 42 automated unit tests and 0 lint warnings.

## Workflow: Guardrailed Iteration Inside WebStorm
Rather than asking an AI agent to generate everything in one opaque pass, we paired WebStorm with Junie in a strict, test-driven local cycle:

1. Define a concrete product or compliance goal (e.g., policy-safe terminology, offline second-monitor sync, tie-breaker ranking, or UI polish).
2. Delegate scoped multi-file edits and unit test creation to Junie inside WebStorm, with explicit guardrails prohibiting external deploys or pushes.
3. Verify every iteration locally using the integrated terminal (`node --experimental-strip-types --test tests/*.test.mjs`, `npm run build`, `npm run lint`, and `git diff --check`).
4. Visually inspect the running app in the browser, spot real UX friction, and feed focused follow-up adjustments back into Junie.

## Four Key Challenges Solved with Junie

### 1. Policy-Compliant Refactoring with Automated Regression Tests (32 Tests Passing)
To strictly satisfy Category 3's requirement to use original names, artwork, and presentation rather than recreating Riot Games content, we needed to replace all game-specific terms across UI components, bilingual scenario scripts, HTML metadata, and extracted JSON outputs (`SECTOR-H`, `CORE`, `Tactical FPS`) without breaking the upstream GRID data parser. Junie executed the cross-file migration cleanly and added an automated regression test to ensure legacy terms cannot accidentally re-enter `src/` or `index.html`.

### 2. Offline-Ready Dual-Screen Booth Leaderboard & Idle Reset (37 Tests Passing)
Event booths frequently have unreliable Wi-Fi and continuous foot traffic. Junie implemented a dedicated `#leaderboard` (`?view=leaderboard`) display route that syncs instantaneously across browser windows via `localStorage`, `BroadcastChannel`, and `storage` events—requiring zero backend infrastructure. In the same pass, Junie built a toggleable 30-second inactivity auto-return state machine on the result screen that cleanly resets answers, timers, and player inputs between sessions.

### 3. Breaking Ties in a Multiple-Choice Format (40 Tests Passing)
During live testing, we noticed that discrete 4-choice rounds could lead to tied scores at the top of the booth leaderboard. Junie extended `src/leaderboard.ts` to store and normalize 2-decimal average decision times (e.g., `1.05s`) as a deterministic tie-breaker (score descending, average time ascending, recorded timestamp), while keeping backward compatibility for older stored entries without timing fields.

### 4. Rapid UX Polish from Visual Inspection (42 Tests Passing)
Reviewing screenshots of the deployed app revealed two booth usability issues: the "Open Booth Display" link sat too close to the main "Start Challenge" button, and submitting a score left the player's name duplicated in both the input box and the ranking list below. In a single focused turn, Junie separated the title-screen actions, replaced the input form with a localized confirmation state guarded by a synchronous single-submit gate, and added explicit rank numbers to the result table.

## Results & Impact
- Automated Verification: Grew from initial prototype checks to 42 passing unit tests covering scenario integrity, map coordinates, URL language/view routing, leaderboard tie-breaking and cross-tab sync, duplicate-submission guards, idle reset timers, and terminology compliance.
- Code Quality: Maintained 0 ESLint errors/warnings and clean production Vite builds on every iteration.
- Speed with Confidence: Using WebStorm alongside Junie cut the time spent on boilerplate wiring, cross-file refactoring, and edge-case test writing, letting us spend our energy on gameplay pacing and real-world booth ergonomics.

## Tools Used
- JetBrains WebStorm (IDE, TypeScript/React editing, integrated terminal, build/lint verification)
- JetBrains Junie (AI Coding Agent for scoped multi-file implementation, refactoring, and automated unit test generation)
- Live Demo: https://c9-call-challenge.vercel.app/
- Booth Leaderboard View: https://c9-call-challenge.vercel.app/#leaderboard