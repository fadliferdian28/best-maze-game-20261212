// shots.js — deterministic scenes for the entry screenshots, reached
// with ?shot=cover|start|deep|victory&seed=N. Each scene is the real
// game state, arranged: a keeper mid-run, keys in hand, map half-found.

import { DEPTHS } from "./levels.js";
import { startDepth, revealAround, say } from "./game-state.js";
import { findPath } from "./maze-gen.js";

function walkPlayerAlong(run, fraction) {
  // Move the keeper partway along the true route to the exit, marking
  // everything the lantern would have revealed on the way.
  const d = run.depth;
  const path = findPath(d.maze, d.start.x, d.start.y, d.exit.x, d.exit.y) || [];
  const upto = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i < upto; i++) {
    d.player.x = path[i].x + 0.5;
    d.player.y = path[i].y + 0.5;
    d.player.tileX = path[i].x;
    d.player.tileY = path[i].y;
    revealAround(run, 4.6);
  }
  d.steps = upto + 17;
  d.elapsed = upto * 1.35 + 21;
  return path;
}

function collectKeys(run, count) {
  const d = run.depth;
  d.keys.forEach((key, i) => {
    if (i < count) {
      key.taken = true;
      // The detour to each key would have lit its corner of the map.
      const keepX = d.player.x;
      const keepY = d.player.y;
      d.player.x = key.x + 0.5;
      d.player.y = key.y + 0.5;
      revealAround(run, 4.6);
      d.player.x = keepX;
      d.player.y = keepY;
    }
  });
  d.keysHeld = count;
  run.score += count * 250;
}

export function applyShot(run, shot) {
  if (shot === "start") {
    startDepth(run, 0);
    run.screen = "title";
    return;
  }
  if (shot === "cover") {
    // The cover: depth 2, all keys held, exit in sight and open, a wisp
    // closing in, the map mostly found, oil and steps on show.
    startDepth(run, 1);
    run.screen = "playing";
    collectKeys(run, 3);
    walkPlayerAlong(run, 0.86);
    const d = run.depth;
    // Close the last stretch so the open gate itself is in frame.
    const rest = findPath(d.maze, Math.floor(d.player.x), Math.floor(d.player.y), d.exit.x, d.exit.y) || [];
    for (const node of rest.slice(0, Math.max(0, rest.length - 5))) {
      d.player.x = node.x + 0.5;
      d.player.y = node.y + 0.5;
      d.player.tileX = node.x;
      d.player.tileY = node.y;
      d.steps++;
      revealAround(run, 4.6);
    }
    d.player.facing = d.exit.x >= d.player.x ? 1 : -1;
    d.oil = 64;
    d.flares = 3;
    run.score += 640;
    run.embersTotal = 6;
    d.embers.slice(0, 6).forEach((e) => { e.taken = true; });
    if (d.wisps[0]) {
      d.wisps[0].x = d.player.x - 2.6;
      d.wisps[0].y = d.player.y + 0.4;
      d.wisps[0].hunting = true;
    }
    d.chalk.add(d.start.y * d.maze.w + d.start.x);
    say(run, "The gate is open — follow the compass star!", 999);
    return;
  }
  if (shot === "deep") {
    // Depth 4: two keys held, flare just fired, map blooming open.
    startDepth(run, 3);
    run.screen = "playing";
    collectKeys(run, 2);
    walkPlayerAlong(run, 0.52);
    const d = run.depth;
    d.oil = 47;
    d.flares = 1;
    d.flareGlow = 0.85;
    revealAround(run, 8.5);
    run.score += 1480;
    run.embersTotal = 9;
    if (d.wisps[0]) {
      d.wisps[0].x = d.player.x + 3.1;
      d.wisps[0].y = d.player.y - 1.2;
      d.wisps[0].stun = 3;
    }
    say(run, "Flare away — the map blooms, the wisps reel.", 999);
    return;
  }
  if (shot === "victory") {
    startDepth(run, DEPTHS.length - 1);
    collectKeys(run, 3);
    walkPlayerAlong(run, 0.97);
    run.screen = "victory";
    run.score += 6850;
    run.totalSteps = 1214;
    run.totalTime = 512;
    run.embersTotal = 41;
    run.depth.oil = 38;
    return;
  }
  if (shot === "gameover") {
    startDepth(run, 2);
    collectKeys(run, 1);
    walkPlayerAlong(run, 0.4);
    run.screen = "gameover";
    run.score += 930;
    run.totalSteps = 388;
    run.totalTime = 204;
    run.embersTotal = 8;
    run.depth.oil = 0;
  }
}
