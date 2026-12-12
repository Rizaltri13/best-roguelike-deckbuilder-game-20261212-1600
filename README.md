# Dek Lembah Kabut — Roguelike Deckbuilder

[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Rizaltri13/best-roguelike-deckbuilder-game-20261212-1600/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Rizaltri13/best-roguelike-deckbuilder-game-20261212-1600/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

An original roguelike deckbuilder built for the [make.fun best-roguelike-deckbuilder-game-20261212-1600 bounty](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600): you are the Penjaga Lentera (Lantern Keeper) climbing a misty valley of branching rooms. Build your deck battle by battle, read every enemy's intent before it strikes, and defeat the Raja Kabut at the top of the map — or fall and start a fresh run with a new seed.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

- **Click a card, then click an enemy** — play targeted cards (self/AoE cards play at once)
- **1–5** select a card · **E / Enter** end turn · **D** view deck · **H** help · **M** mute · **R** new run
- On the map, click a glowing room to advance: battles, elites, shops, campfires and events all branch toward the boss

## The game

Turn-based card combat: 3 energy and 5 cards a turn, a draw pile, discard pile and exhaust pile, and big enemy intent pills (attack ×N, block, buff, curse, poison) plus a total incoming-damage readout so every turn is a plan. 28 original cards combine attack/skill/power types with vulnerable, weak, poison, block, strength, dexterity, thorns, ember, multi-hit, AoE, card draw and energy gain — and every card upgrades. Winning a battle offers 1 of 3 reward cards plus gold; elites also drop passive relics. Shops sell cards and relics, heal, and remove cards; campfires heal 30% or upgrade a card; events gamble HP for gold and cards. Six enemy kinds cycle distinct intent patterns, two elites guard the middle floors, and the Raja Kabut enrages below half HP. The seeded room map always connects start → boss, and every run differs by seed, draws and choices.

## How it is built

Plain Canvas 2D + synthesized WebAudio, no libraries, no assets, no build step, no network. All art is procedural (the lantern keeper, wolf, golem, swamp witch, dusk bat, beetle, shadow, elites and the boss are drawn in code). The source is split one job per file under `game/src/`: `config.js` (tuning and palette), `random.js` (seeded RNG), `cards.js` (28 cards + relics), `enemies.js` (intent patterns), `mapgen.js` (branching room map), `combat.js` (turn engine: energy, block, statuses), `run.js` (run state machine: rewards, shop, rest, events), `render.js` (cards, intents, map, screens), `input.js`, `audio.js`, `shots.js` (staged screenshot states) and `main.js` (boot and loop).

Hand the entry in with `MAKEFUN_OUTPUT_DIR=out node main.ts`; it copies `game/` and `screenshots/` to the output and writes `dossier.json` via the vendored make.fun library.
