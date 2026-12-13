# LANTERNFALL — a maze that remembers your light

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/mertazyzik/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/mertazyzik/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**LANTERNFALL** is an original maze game built for the
[make.fun bounty](https://make.fun/bounty/best-maze-game-20261212-1200).
You are the lantern-keeper in a hedge maze at night: light every
star-lantern to unbar the EXIT gate, then escape before the wisps snuff
your three hearts out. Your parchment map fills in as your lantern
explores, and every run is timed with every stride counted.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` in a desktop browser. No build step, no
network requests, no libraries — plain static files.

| Input | Action |
|---|---|
| W A S D / Arrows | Walk the maze |
| Mouse click | Path-walk to that tile (A* route drawn for you) |
| SHIFT (hold) | Sprint — drains stamina |
| SPACE / right-click | Lantern flare — reveals the maze, costs oil |
| TAB / Q | Big parchment map |
| ENTER | Start / next level |
| P / M / R | Pause / mute / restart level |

## The game

- **A maze you can see** — procedurally grown hedge mazes (seeded
  recursive backtracker, braided with loops), five levels of growing
  size, cobble paths, moss, fireflies and a lantern light pool with
  fog of war: unexplored hedges stay in deep night.
- **A way out worth finding** — the EXIT gate throws a green beacon
  over the hedges, but it stays barred until every star-lantern is lit.
  A compass needle over the keeper points at your current objective.
- **A map that fills as you go** — the side-panel parchment map (and
  the TAB big map) only draws tiles your lantern has actually seen,
  with explored %, lantern and exit markers, and a pulsing you-are-here.
- **Timed and counted** — HUD clock against par, stride counter,
  lanterns lit, hearts, sprint stamina and flare oil; the escape
  screen scores time, strides, exploration and hearts with stars.
- **Wisps** — purple ghosts hunt you by A* when you come close; a
  touch costs a heart and +5 seconds, then the wisp recoils home.
- **Sound** — synthesised WebAudio only (steps, lantern chimes, flare,
  wisp sting, escape fanfare); no audio files. `M` mutes.
- **Staging** — `?shot=cover|title|map|win&seed=1` poses the real game
  for screenshots.

## Layout

- `game/` — the static game: `index.html` plus one-job modules in
  `src/` (`config`, `random`, `maze`, `audio`, `game`, `render`,
  `shots`, `main`).
- `main.ts` — the make.fun entrypoint (Node 22, stdlib only): copies
  `game/` + `screenshots/` to `/output` and writes `dossier.json`. It
  clears only the contents of the output directory, never the
  directory itself (the grader mounts `/output`).
- `screenshots/` — four real renders of the game in a browser.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
