# 🌊 PASANG — Tidebound Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Kamprett92/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Kamprett92/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Command five **Causeway Wardens** on a reef that floods twice a day. Raiders
toll the drowned causeway, a tide shrine has lost its bell, and Captain Wira
means to keep both. Three missions, three difficulties, one grid that ends.

![PASANG cover](screenshots/1-cover.jpg)

## The game

- **Complete tactics loop** — a 12×8 grid, blue movement range with terrain
  costs, red target brackets, a visible turn order (fastest first), player
  phase then animated enemy phase, and objectives that end every map:
  rout the raiders, seize the shrine, or fell Captain Wira.
- **Five Wardens, ten abilities** — Laras the Spear Warden pierces lines and
  shields allies; Bima the Tide Archer volleys 3×3 patches and pins feet;
  Sinta the Shell Guardian slams foes backward and raises a foam aegis;
  Raka the Storm Caller chains lightning and calls healing monsoon rain;
  Dara the Reef Runner lunges for crits and vanishes into smoke.
- **Positioning that matters** — mangrove cover (−25% to be hit), reef-crest
  high ground (+10% hit, +1 damage), shallows that slow and lower you,
  bridges that funnel the fight, a shrine that mends whoever holds it, and
  flanking (+15% hit, +2 damage) when an ally stands on the far side.
- **An honest forecast** — hover any target while aiming and see hit %,
  damage, crit % and *every modifier named*, so a miss never feels random.
  The battle log repeats the reason after the shot.
- **Foes with a plan** — the AI scores every reachable tile: expected
  damage, kill shots, focus on the wounded, cover and high ground, archers
  who refuse company, hexers who poison, and a captain who rallies his crew.
- **Feel** — path preview, undo move, projectiles, lunges, particles,
  floating damage, status marks (poison, root, stun, veil, shield),
  synthesised gamelan-pluck sound effects, and a victory report with rounds,
  accuracy and damage dealt/taken.
- **Keyboard and mouse** — arrows/WASD + Enter, Tab cycles Wardens, 1–4
  actions, W wait, U undo, Space ends the turn, H help, M mute.

## Run it

Static files, no build step, no network. Serve the folder and open the game:

```sh
node serve.ts        # then open http://localhost:8080
```

Or hand it in the make.fun way — `main.ts` copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

| File | Job |
| --- | --- |
| `game/index.html` | Page shell; loads the module below |
| `game/src/data.js` | Classes, abilities, terrain, missions, difficulties |
| `game/src/engine.js` | Grid rules, movement, line of sight, forecasts, enemy AI |
| `game/src/render.js` | Board, terrain and unit figures, all canvas-drawn |
| `game/src/ui.js` | Turn order, unit card, actions, forecast, title, overlays |
| `game/src/audio.js` | Synthesised sound effects (WebAudio, no audio files) |
| `game/src/main.js` | Input, action resolution, enemy phase, screenshot staging |
| `main.ts` / `vendor/makefun-game.ts` | make.fun hand-in and dossier builder |
| `screenshots/` | Real renders of the game's own code (`?shot=cover` etc.) |

Progress (unlocked missions, difficulty) is saved in `localStorage`.
Everything is original: names, art, sounds and maps were made for this game.

## License

MIT — see `LICENSE`.
