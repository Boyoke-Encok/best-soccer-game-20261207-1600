[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Boyoke-Encok/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Boyoke-Encok/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Kampung Kickoff

A complete, original five-a-side soccer game that plays offline in a desktop
browser from its own static files. Built for [make.fun's
best-soccer-game-20261207-1600 bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

## The match

Kampung Rovers (red) host Pantai Strikers (blue) on a village pitch, five
against five, one 90-minute match that runs in about 150 seconds of real time.
Shape the move instead of chasing the ball: pass into space, press in pairs,
shoot when the keeper is off his line — and mind your stamina, because a tired
leg shoots wide and sprints short.

## How to play

- **Move** — WASD or arrow keys. The player nearest the ball is yours; the
  game switches control to the receiver and to the closest defender.
- **Pass** — X or click. Passes are aimed at the teammate in the direction you
  are moving.
- **Shoot** — hold Space to charge, release to shoot. A harder shot rises and
  travels faster, but is easier for the keeper to read — and for a defender to
  block with his body.
- **Sprint** — hold Shift. Sprinting drains stamina; an exhausted player runs
  slow until it recovers.
- **Pause** — P. Enter or Space starts the match from the title screen and from
  full time.

The other team plays its own game: two pressers hunt the ball, the rest hold
their zones, the keeper reads the shot, and the AI shoots from inside 260 px
when the lane is open. Kick off, play, and hear the crowd when the ball
crosses the line.

## Files

- `game/` — the playable game: `index.html` plus `src/` (config, seeded
  random, input, teams, ball physics, players, match clock, synthesized audio,
  rendering, screenshot staging, main), plain Canvas 2D and WebAudio synth, no
  libraries, no network requests.
- `main.ts` — the Node 22 entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game's own code: kickoff, open
  play, a goal with confetti, and the full-time score.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Tech notes

- Static files only; every script, image and sound is a file under `game/` or
  a `data:` URI. Sounds are synthesized with WebAudio — there are no audio
  files.
- `?shot=start|play|goal|end` stages a real, reachable game state for
  screenshots; nothing is drawn only for the camera.
- Screenshots are taken at 1280x800 in a headless browser.
- The match clock runs 90 minutes in 150 seconds; a goal pauses play for a
  short celebration, then kicks off again.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
