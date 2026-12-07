# Harbour Lights Cup

[![Harbour Lights Cup](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/adzinsyariif/soccer-game-1207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/adzinsyariif/soccer-game-1207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete 5-a-side soccer game that plays offline in a desktop browser from
static files — an original game built for the
[best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

**Harbour Lights FC vs Gull Rock Rovers.** Two minutes on the clock, two
goals, two distinct kits, a ball with real physics, and a crowd that erupts
when the ball crosses the line.

## How to play

Open `game/index.html` through any static server (or run `node serve.ts` and
open http://localhost:8080), then press **Kick off**.

- **WASD / arrow keys** — move your player (gold ring). The game auto-switches
  to the teammate nearest the ball; **Tab** switches manually.
- **Hold Shift** — sprint. Sprinting drains stamina; a tired player slows down.
- **Hold Space, release to shoot** — longer hold, harder and higher shot.
- **X or click** — pass toward a teammate (click near the goal to shoot instead).
- **P** pause, **R** restart, **M** mute.

## What is in the game

- A marked pitch: stripes, halfway line, centre circle, penalty and six-yard
  boxes, penalty spots, corner arcs, and two netted goals.
- Ball physics: friction, wall bounces, rising charged shots, goal detection.
- Team AI: pressing, support shape, keeper tracking and diving, passing under
  pressure, shooting in range — plus stamina that rewards shaping a move
  instead of chasing the ball.
- Match flow: kickoff, goal celebrations with confetti and a roaring crowd,
  a countdown clock, and a full-time result screen with a working replay.
- Synthesised sound (WebAudio, no audio files): kicks, whistles, crowd cheers.

## Structure

- `game/index.html` + `game/style.css` — page, scoreboard, HUD.
- `game/src/config.js` — all tuning numbers in one place.
- `game/src/match.js` — match states, clock, score, shooting and passing.
- `game/src/teams.js` — players, roles, team AI and stamina.
- `game/src/physics.js` — ball movement, friction, bounces, goal detection.
- `game/src/render.js` — pitch, goals, stands and crowd, players, ball, banners.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesised kick, whistle, cheer and click sounds.
- `game/src/main.js` — boot, frame loop, HUD wiring, screenshot states.
- `main.ts` — the make.fun hand-in program (Node 22, standard library only).

## Screenshots

`screenshots/` holds four real renders of the game's own code: kickoff cover,
mid-match play, a goal celebration, and the full-time screen.
