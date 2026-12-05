# Kestrel Drift

**A survey run past the charted stars.** You fly the survey cutter *Kestrel* out of Kestrel Station,
scan the sites you find across a 4400 × 3000 sector, log what they hold, and bring the survey home
before the tank runs dry. Ice moons, rock fields, relic rings, derelicts and old beacons each answer
a scan differently and each pays into a different column of the manifest.

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/alinsyirahainun-rgb/kestrel-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/alinsyirahainun-rgb/kestrel-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An entry for [make.fun](https://make.fun)'s *best space exploration game* bounty.

## Playing

The game is static files under `game/`; it plays offline in a desktop browser with no build step and
no network request.

```
cd game && python -m http.server 8080     # or any static server
# open http://localhost:8080
```

| key | what it does |
| --- | --- |
| `W` / `S` | main drive / retro thrusters |
| `A` / `D` | helm left / right |
| `SPACE` | scan the nearest site in range, then log it |
| `J` | spool the drive and jump to the next unlogged site |
| `E` | dock at Kestrel Station and file the survey |
| `R` | lay out a new sector |

Fuel is spent by the engines and by every jump: a long hop to a rich site costs the tank, a short
hop to a poor one costs time. The compass at the top names the distance to the next site; the chart
in the corner shows the whole sector and what is left unexplored.

## How it is built

`main.ts` (Node 22) hands the entry in: it copies `game/` and `screenshots/` to `/output`, checks
them against the scorer's caps before writing anything, and builds `dossier.json` with the vendored
library.

```
main.ts                 the entrypoint: copies the game and writes the dossier
game/index.html         the page a browser opens
game/src/config.js      ship handling, jump cost, palette
game/src/sector.js      seeded layout of sites, stars and dust
game/src/ship.js        the cutter's own state and how one step moves it
game/src/rules.js       scanning, logging, jumping, docking, the survey log
game/src/camera.js      the view over the sector
game/src/draw-sector.js void, nebula, stars, the station and every site
game/src/draw-ship.js   the hull, exhaust and trail
game/src/draw-effects.js rings, sparks and floating yield text
game/src/hud.js         gauges, manifest, survey log, tally
game/src/star-map.js    the chart in the corner
game/src/title.js       the opening frame
game/src/input.js       keyboard, held keys and single presses
game/src/audio.js       synthesised scan, log, drive and dock sounds
game/src/random.js      seeded generator
vendor/makefun-game.ts  the kit's dossier library, unchanged
screenshots/            four real renders of the game
```

MIT licensed. The art, names and sounds are the entry's own; no library is vendored.
