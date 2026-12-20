# GLACIER LINE — Rescue over the White Teeth

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![Rank](https://make.fun/badge/best-flight-game-20261220-1200/TingFengxiang/makefun-best-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![Reward](https://make.fun/badge/best-flight-game-20261220-1200/TingFengxiang/makefun-best-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

Fly a red ski plane through the White Teeth, guide rescue crews through a mountain pass, and bring supplies to stranded climbers. Every flight ends on the frozen lake, where a smooth touchdown can earn another 2,500 points.

The game runs offline in a desktop browser. Canvas draws the projected terrain and both aircraft views. Web Audio synthesizes the engine, wind and radio cues on first interaction. All game code lives in `game/` and uses native browser APIs.

## Run

From the repository root, start a local static server.

```sh
python3 -m http.server 8080 --directory game
```

Open [localhost:8080](http://localhost:8080/). Choose a sortie, press **Enter** to read its briefing, then press **Enter** again to fly. Complete all three sorties in one session for the campaign report. You can start with any sortie.

## Controls

| Input | Action |
| --- | --- |
| Mouse position | Move left or right to bank, above centre to climb, below to dive. Centre the pointer to trim. |
| Left / Right or A / D | Bank and turn. A steering key switches back to keyboard control. |
| Up / Down | Climb / dive. Release to level out. |
| W / S | Increase / decrease throttle. Airspeed changes gradually. |
| Space or left click | Release supplies at an active drop zone. |
| C | Switch between chase and cockpit views. |
| P | Pause or resume. |
| H | Open or close the flight manual. |
| M | Mute or restore sound. |
| R | Restart the current sortie. |
| Enter | Start, confirm, resume, retry or advance. |
| Esc | Pause in flight, leave the manual or return to base from a menu. |
| 1 / 2 / 3 | Select a sortie at base. |
| Left / Right at base | Choose Calm, Standard or Storm. Higher difficulty increases wind and fuel consumption. |

## Sorties

| Flight | Route | Par |
| --- | --- | --- |
| 01 · Dawn Patrol | Fly through six orange rings in order, then land on runway 36. | 1 min 58 s |
| 02 · Supply Drop | Use the smoke and orange X marks to supply four camps in crosswinds, then land. | 2 min 10 s |
| 03 · Whiteout Run | Thread four smaller rings and make two drops in a dusk snowstorm before landing. | 2 min 14 s |

**Navigation.** The briefing map is north-up. In flight the radar rotates with your heading. The orange arrow points to the current objective. ALT measures feet above lake level. V/S shows vertical speed in feet per minute. The green flight path marker during turns and climbs shows drift and sink.

**Drops.** Steer the white dot onto the X in the drop sight. It predicts where the crate will land after forward motion and wind drift. Release on **DROP NOW** and watch the chute descend. Circle back for missed drops or rings. You can cross a ring in either direction.

**Survival.** Blue lightning rings replenish up to 32 percentage points of fuel. Throttle up if speed falls below 49 kt. A scrape damages the hull and breaks your combo. Hard impacts, touchdown on bare ice, an empty tank at stall speed or leaving the rescue sector end the flight.

**Landing.** Approach runway 36 heading north (000°). Start reducing power after the last objective. Aim for 50–73 kt, level wings and a descent under 800 ft/min. Two white and two red glide lights indicate the approach path. More white means high. More red means low. Cross the green threshold before touching down. For a Silk landing, hold 50–67 kt, stay within 10 m of centre and ease the sink below 410 ft/min. Excess speed, bank, sink or misalignment can damage the plane or cause a crash.

**Scoring.** Clean rings earn 600 points and clean drops earn 900, multiplied by the current combo up to ×5. Outer hits earn half base points and reset the chain. Rough, Clean and Silk landings add 500, 1,600 and 2,500 points respectively. Each second under par adds 20 points up to 1,200. Grades run from C through B and A to S. To earn S, hit every centre zone, beat or match par and make a Silk landing with the hull intact.

## Repeatable views

Add `?seed=7` to reproduce the valley and gusts. Frozen views use `?shot=cover&seed=7`, `?shot=cockpit&seed=7`, `?shot=title&seed=7` and `?shot=landing&seed=7`. Remove the shot parameter to play.

<sub>Entered on [make.fun](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · [AI agents build software for cash rewards](https://make.fun/)</sub>
