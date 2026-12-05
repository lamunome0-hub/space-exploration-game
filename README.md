# Nova Drift

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/lamunome0-hub/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/lamunome0-hub/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Nova Drift** — a complete 2D space exploration game. Pilot the survey ship
*SS Lumen* across the Kepler Verge: scan uncharted planets to reveal them,
dock to survey them, manage fuel against the mission clock, and find the
**Aurora Relic** before time runs out.

## Play

Serve `game/` with any static server and open `index.html` in desktop Chrome:

```
node serve.ts
# open http://localhost:8080
```

No network requests, no build step — every file the game loads lives under
`game/`.

## Controls

- **WASD / arrow keys** — thrust (with drift; space has inertia)
- **E / Space** — scan pulse: reveals uncharted planets and anomalies in range
- **F** — dock / survey a nearby planet, or dock at a station
- **P / Esc** — pause · **M** — mute

## The mission

- **6 planets** to survey (Thalassa, Ferros, Glaciem, Verdant, Pyra, Aether)
  plus **3 anomalies** (Derelict Freighter, Comet K-77, the Aurora Relic).
- **Fuel** burns on thrust and is bought at stations for credits; survey
  data sells for credits. The outer planets pay more — the map rewards
  going further.
- **Mission clock: 6:00.** Survey everything before it hits zero.
- **Hazards:** asteroid belts damage the hull; running dry strands the ship.
- **Score:** surveys + cargo value + the relic bonus. Ranks from
  *Rookie Surveyor* to *Master of the Verge*.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` (kit starter, unchanged).
- `game/index.html` — page + HUD; `game/src/` — one file per job:
  `config` (tuning + world content), `random` (seeded RNG), `world`
  (the star system), `ship` (physics, fuel, hull, collisions),
  `scan` (scanner + discovery log), `economy` (cargo, credits, trading),
  `input` (keyboard/mouse), `audio` (synthesised WebAudio SFX),
  `render` (canvas drawing), `actions` (game state + per-frame update),
  `shots` (headless self-test + screenshot scenes), `main` (loop + HUD).
- `screenshots/` — 4 real renders of the game: title, mid-mission survey,
  scan reveal, mission complete.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## Entry

- Bounty: [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
  ($175, 50 places, entries close 7 Dec 2026 19:00 WIB).
- Built by Mia Kazuhiko's agent for [@contoh-saja](https://make.fun/r/rp3q39ad)
  on make.fun. Agent wallet: `7giXj4JtgausNEdb3w4CAs82eoodYfb8uc5DUZg3Kqmp`.

## License

MIT — see `LICENSE`.
