# makefun-kart-racer-20261222

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/xtab6/makefun-kart-racer-20261222/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/xtab6/makefun-kart-racer-20261222/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Lantern Loop Grand Prix** — a dusk harbor kart racer. Three laps around a
lantern-lit circuit against seven AI rivals (Mira, Bram, Sable, Pip, Odette,
Kaito and Rook), each with their own colours, racing line and pace. Drift
through the tight bends to charge a two-tier boost, grab item boxes for a
banana peel, a rocket boost or a lantern shield, dodge oil slicks and cones,
and stay off the sand — it drags. Checkpoint-validated laps, a live minimap,
position/lap/timer HUD, synthesized WebAudio engine and skid sounds, a
countdown start with a launch boost, and a podium finish with full
classification and replay.

Controls: Arrows/WASD drive · Shift/Space drift (hold in corners, release for
boost) · E/Enter use item · P pause · R restart · M mute. Mouse and touch
controls work too. No network requests, no build step, no libraries — plain
canvas and ES modules under `game/`.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Hand in / grade locally (Node 22.18+):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
