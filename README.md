# Starlight Salvage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/danzzkeceh4-bit/makefun-best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/danzzkeceh4-bit/makefun-best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![License: MIT](https://img.shields.io/github/license/danzzkeceh4-bit/makefun-best-space-exploration-game-20261204-1200)](LICENSE)
[![Repo size](https://img.shields.io/github/repo-size/danzzkeceh4-bit/makefun-best-space-exploration-game-20261204-1200)](https://github.com/danzzkeceh4-bit/makefun-best-space-exploration-game-20261204-1200)
[![Last commit](https://img.shields.io/github/last-commit/danzzkeceh4-bit/makefun-best-space-exploration-game-20261204-1200)](https://github.com/danzzkeceh4-bit/makefun-best-space-exploration-game-20261204-1200/commits)

A 2D space exploration game built for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200) — *Make the best space exploration game*.

Pilot the survey ship **Kestrel-9** across sector 7: chart **5 planets** and **2 derelict stations**, mine ore, salvage the silent stations, and make it home to Meridian Anchorage before the fuel runs out.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests — plain static files under `game/`.

| Key | Action |
| --- | --- |
| W / ↑ | Thrust (burns fuel) |
| A D / ← → | Steer |
| S / ↓ | Brake |
| E | Dock / scan — hold E while docked to mine ore |
| Q | Sell ore at Meridian |
| R | Refuel at Meridian (1 credit per 2 fuel) / restart after win or loss |
| M | Sector map |
| Click | Set a waypoint |

## The game

- **Fuel is the clock.** Thrust burns it, mining sips it, only Meridian refills it.
- **Ore pays the bills.** Dock at a planet, hold E, sell at home for 3 credits a unit.
- **Discoveries change the next move.** Derelict stations pay salvage; every first visit is logged in the Discovery Log.
- **Hazards.** Seeded asteroid storms and drifting rocks cost hull; hull 0 or fuel 0 far from home ends the run.
- **Win:** visit all 7 sites and dock back at Meridian. **Score:** ore mined, discoveries, credits, and a time bonus.

## Structure

```
game/
  index.html        canvas page, no external requests
  src/
    config.js       tuning, colours, the sector's 8 named sites
    random.js       seeded RNG (mulberry32) — ?seed=N, default 7
    world.js        state, resources, events, win/lose rules
    input.js        keyboard + mouse, waypoint, camera transform
    render.js       canvas drawing: sector, ship, HUD, log, minimap
    shots.js        deterministic ?shot= scenes for screenshots
    main.js         fixed-step 60 Hz loop, title / play / end phases
main.ts             hands the game in: copies game/ + screenshots/ to
                    /output and writes dossier.json (vendor/makefun-game.ts)
serve.ts            local static server (localhost:8080)
screenshots/        4 real renders of the game's own code
```

Deterministic screenshots: `?shot=start|planet|discovery|return&seed=7` stages a fixed scene.

## License

MIT — see [LICENSE](LICENSE).
