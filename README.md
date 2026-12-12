# Lantern Deep

[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/fadliferdian28/best-maze-game-20261212/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/fadliferdian28/best-maze-game-20261212/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

A lantern-lit maze game built for the [make.fun](https://make.fun) "best maze
game" competition: [make.fun/c/best-maze-game-20261212-1200](https://make.fun/c/best-maze-game-20261212-1200)
([bounty page](https://make.fun/bounty/best-maze-game-20261212-1200)).

Five flooded depths — Mossgate, Ember Hollow, the Violet Deep, Frostvein, and
the Heart of the Dark. Each depth is a fresh procedural maze hiding three
ember keys; the exit gate stays chained until all three are held, then the
compass wakes and points the way out. Lantern oil is the timer, every tile
walked is a counted step, and the map fills in as you explore. Wisps hunt
your light and drink 10 seconds of oil on a strike; thorns cost 3, mire
slows you, embers and keys buy time back.

## Play

- **WASD / arrow keys** walk, or **click a tile** to pathfind there
- **Shift** dash · **F** flare (reveals the map, stuns wisps)
- **Space / right-click** chalk mark · **P** pause · **M** mute

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts        # then open http://localhost:8080
```

The game is plain static files with no build step and no network requests;
every sound is synthesized with WebAudio. Source is split by job under
`game/src/`: `maze-gen.js` carves and reasons about mazes, `game-state.js`
holds the rules, `render.js` paints the cavern, `render-hud.js` the ledger
and map, `input.js` the controls, `audio.js` the sounds, `levels.js` the
five depths, `shots.js` the deterministic screenshot scenes
(`?shot=cover|start|deep|victory&seed=N`).

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
with the vendored make.fun library in `vendor/makefun-game.ts`.

MIT licensed — see `LICENSE`.
