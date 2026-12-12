// game-state.js — the rules of Lantern Deep: build a depth, move the
// keeper, burn the oil, hunt the ember keys, and let the wisps hunt back.
// Rendering only reads this state; input only asks it to move.

import { DEPTHS, KEYS_PER_DEPTH } from "./levels.js";
import { generateMaze, distanceField, findPath, isWall, scatter } from "./maze-gen.js";
import { makeRng } from "./rng.js";
import { sfx } from "./audio.js";

export function newRun(seed) {
  return {
    seed,
    screen: "title",        // title | playing | paused | clear | victory | gameover
    depthIndex: 0,
    score: 0,
    totalSteps: 0,
    totalTime: 0,
    embersTotal: 0,
    message: "",
    messageUntil: 0,
    time: 0,
    depth: null,
  };
}

export function startDepth(run, depthIndex) {
  const cfg = DEPTHS[depthIndex];
  const rng = makeRng(run.seed + depthIndex * 7919);
  const maze = generateMaze(cfg.cols, cfg.rows, rng, cfg.loops);
  const start = { x: 1, y: 1 };
  const dist = distanceField(maze, start.x, start.y);

  // The exit is the floor tile farthest from the entrance by walking
  // distance, so the way out is always a real journey.
  let exit = start;
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      if (dist[y * maze.w + x] > dist[exit.y * maze.w + exit.x]) exit = { x, y };
    }
  }

  const taken = new Set([start.y * maze.w + start.x, exit.y * maze.w + exit.x]);
  const claim = (tiles) => tiles.filter((t) => {
    const id = t.y * maze.w + t.x;
    if (taken.has(id)) return false;
    taken.add(id);
    return true;
  });

  const keys = claim(scatter(maze, dist, rng, KEYS_PER_DEPTH, 12, true))
    .map((t) => ({ ...t, taken: false, bob: rng.range(0, 6.28) }));
  const embers = claim(scatter(maze, dist, rng, 14, 5, false))
    .map((t) => ({ ...t, taken: false, bob: rng.range(0, 6.28) }));
  const thorns = new Set(claim(scatter(maze, dist, rng, cfg.thorns, 7, false))
    .map((t) => t.y * maze.w + t.x));
  const mire = new Set(claim(scatter(maze, dist, rng, cfg.mire, 6, false))
    .map((t) => t.y * maze.w + t.x));
  const wispSpawns = claim(scatter(maze, dist, rng, cfg.wisps, 16, false));

  const depth = {
    cfg, maze, start, exit, keys, embers, thorns, mire,
    oil: cfg.oil,
    oilMax: cfg.oil,
    steps: 0,
    elapsed: 0,
    keysHeld: 0,
    flares: 2,
    chalk: new Set(),
    explored: new Uint8Array(maze.w * maze.h),
    seenExit: false,
    player: {
      x: start.x + 0.5, y: start.y + 0.5,
      tileX: start.x, tileY: start.y,
      facing: 1, moving: false, walkPhase: 0,
      invuln: 0, stamina: 1, path: null, pathIndex: 0,
    },
    wisps: wispSpawns.map((t, i) => ({
      x: t.x + 0.5, y: t.y + 0.5, home: t,
      path: null, repath: i * 0.3, stun: 0, phase: rng.range(0, 6.28),
      hunting: false,
    })),
    particles: [],
    floaters: [],
    flareGlow: 0,
    shake: 0,
    thornCooldown: new Map(),
    rng,
  };
  run.depth = depth;
  run.depthIndex = depthIndex;
  revealAround(run, 4.6);
  say(run, `Depth ${depthIndex + 1} — ${cfg.name}. Find ${KEYS_PER_DEPTH} ember keys.`, 4.2);
  return depth;
}

export function say(run, text, seconds = 3) {
  run.message = text;
  run.messageUntil = run.time + seconds;
}

export function revealAround(run, radius) {
  const d = run.depth;
  const p = d.player;
  const r = Math.ceil(radius);
  for (let y = Math.floor(p.y) - r; y <= Math.floor(p.y) + r; y++) {
    for (let x = Math.floor(p.x) - r; x <= Math.floor(p.x) + r; x++) {
      if (x < 0 || y < 0 || x >= d.maze.w || y >= d.maze.h) continue;
      const dx = x + 0.5 - p.x;
      const dy = y + 0.5 - p.y;
      if (dx * dx + dy * dy <= radius * radius) {
        d.explored[y * d.maze.w + x] = 1;
        if (x === d.exit.x && y === d.exit.y) d.seenExit = true;
      }
    }
  }
}

function burst(d, x, y, color, count, speed = 2.2) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    d.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7,
      life: 0.55 + Math.random() * 0.6, age: 0, color,
      size: 0.035 + Math.random() * 0.05,
    });
  }
}

function floater(d, x, y, text, color) {
  d.floaters.push({ x, y, text, color, age: 0, life: 1.5 });
}

// Circle-versus-wall collision, resolved one axis at a time so the
// keeper slides along corridor walls instead of sticking to them.
function moveActor(d, actor, dx, dy, radius) {
  const hits = (x, y) => {
    for (const [ox, oy] of [[-radius, -radius], [radius, -radius], [-radius, radius], [radius, radius]]) {
      if (isWall(d.maze, Math.floor(x + ox), Math.floor(y + oy))) return true;
    }
    return false;
  };
  if (!hits(actor.x + dx, actor.y)) actor.x += dx;
  if (!hits(actor.x, actor.y + dy)) actor.y += dy;
}

export function update(run, dt, input) {
  run.time += dt;
  const d = run.depth;
  if (!d || run.screen !== "playing") {
    if (d) updateFx(d, dt);
    return;
  }
  const p = d.player;
  d.elapsed += dt;
  run.totalTime += dt;
  d.oil -= dt;
  p.invuln = Math.max(0, p.invuln - dt);
  d.flareGlow = Math.max(0, d.flareGlow - dt * 0.55);
  d.shake = Math.max(0, d.shake - dt * 2.4);

  if (d.oil <= 0) {
    d.oil = 0;
    run.screen = "gameover";
    sfx.gameOver();
    return;
  }

  // --- movement: held keys win; otherwise follow a clicked path ---
  let mx = input.x;
  let my = input.y;
  if (mx !== 0 || my !== 0) {
    p.path = null;
  } else if (p.path && p.pathIndex < p.path.length) {
    const node = p.path[p.pathIndex];
    const dx = node.x + 0.5 - p.x;
    const dy = node.y + 0.5 - p.y;
    if (Math.hypot(dx, dy) < 0.09) p.pathIndex++;
    else { mx = dx; my = dy; }
  } else {
    p.path = null;
  }

  const tileId = Math.floor(p.y) * d.maze.w + Math.floor(p.x);
  const inMire = d.mire.has(tileId);
  const wantDash = input.dash && p.stamina > 0.02 && (mx !== 0 || my !== 0);
  p.stamina = Math.min(1, Math.max(0, p.stamina + (wantDash ? -dt * 0.42 : dt * 0.30)));
  const speed = (wantDash ? 6.6 : 4.35) * (inMire ? 0.55 : 1);
  const len = Math.hypot(mx, my);
  p.moving = len > 0.01;
  if (p.moving) {
    const vx = (mx / len) * speed * dt;
    const vy = (my / len) * speed * dt;
    const beforeX = p.x;
    moveActor(d, p, vx, vy, 0.30);
    if (Math.abs(p.x - beforeX) > 0.001) p.facing = Math.sign(p.x - beforeX);
    p.walkPhase += dt * (wantDash ? 15 : 10.5);
  }

  // --- counting the run: every new tile is a step ---
  const tileX = Math.floor(p.x);
  const tileY = Math.floor(p.y);
  if (tileX !== p.tileX || tileY !== p.tileY) {
    p.tileX = tileX;
    p.tileY = tileY;
    d.steps++;
    run.totalSteps++;
    sfx.step();
    revealAround(run, 4.6);
    onEnterTile(run, tileX, tileY);
    if (run.screen !== "playing") return;
  }

  updateWisps(run, dt);
  updateFx(d, dt);
}

function onEnterTile(run, tx, ty) {
  const d = run.depth;
  const id = ty * d.maze.w + tx;

  for (const key of d.keys) {
    if (!key.taken && key.x === tx && key.y === ty) {
      key.taken = true;
      d.keysHeld++;
      d.oil = Math.min(d.oilMax + 30, d.oil + 8);
      d.flares = Math.min(5, d.flares + 1);
      run.score += 250;
      burst(d, tx + 0.5, ty + 0.5, "#ffd166", 26, 2.8);
      floater(d, tx + 0.5, ty, `EMBER KEY ${d.keysHeld}/${KEYS_PER_DEPTH}  +8s oil`, "#ffd166");
      if (d.keysHeld >= KEYS_PER_DEPTH) {
        say(run, "The exit gate is open — follow the compass star!", 4.5);
        sfx.unlock();
      } else {
        say(run, `Ember key ${d.keysHeld} of ${KEYS_PER_DEPTH}. The gate still holds.`, 3);
        sfx.key();
      }
    }
  }

  for (const ember of d.embers) {
    if (!ember.taken && ember.x === tx && ember.y === ty) {
      ember.taken = true;
      run.embersTotal++;
      run.score += 40;
      d.oil = Math.min(d.oilMax + 30, d.oil + 2);
      burst(d, tx + 0.5, ty + 0.5, "#ffb066", 12, 1.8);
      floater(d, tx + 0.5, ty, "+40  +2s", "#ffb066");
      sfx.ember();
    }
  }

  if (d.thorns.has(id)) {
    const last = d.thornCooldown.get(id) ?? -99;
    if (run.time - last > 3) {
      d.thornCooldown.set(id, run.time);
      d.oil -= 3;
      d.shake = Math.max(d.shake, 0.35);
      floater(d, tx + 0.5, ty, "THORNS  -3s oil", "#ff8f8f");
      sfx.thorn();
    }
  }

  if (tx === d.exit.x && ty === d.exit.y) {
    if (d.keysHeld >= KEYS_PER_DEPTH) {
      const bonus = Math.round(d.oil) * 10 + Math.max(0, 600 - d.steps * 2);
      run.score += 1000 + bonus;
      burst(d, tx + 0.5, ty + 0.5, "#a8e6ff", 60, 3.6);
      sfx.portal();
      if (run.depthIndex >= DEPTHS.length - 1) {
        run.screen = "victory";
        sfx.victory();
      } else {
        run.screen = "clear";
        run.clearBonus = bonus;
        run.clearUntil = run.time + 2.6;
      }
    } else if (!d.exitWarned || run.time - d.exitWarned > 4) {
      d.exitWarned = run.time;
      say(run, `The gate is chained. It needs ${KEYS_PER_DEPTH - d.keysHeld} more ember key(s).`, 3.2);
      sfx.bump();
    }
  }
}

function updateWisps(run, dt) {
  const d = run.depth;
  const p = d.player;
  const pTile = { x: Math.floor(p.x), y: Math.floor(p.y) };

  for (const wisp of d.wisps) {
    wisp.phase += dt * 3.2;
    if (wisp.stun > 0) {
      wisp.stun -= dt;
      continue;
    }
    wisp.repath -= dt;
    const wTile = { x: Math.floor(wisp.x), y: Math.floor(wisp.y) };
    const distToPlayer = Math.hypot(p.x - wisp.x, p.y - wisp.y);
    const wasHunting = wisp.hunting;
    wisp.hunting = distToPlayer < 6.5;
    if (wisp.hunting && !wasHunting) sfx.wispNear();

    if (wisp.repath <= 0) {
      wisp.repath = 0.45;
      let goal = pTile;
      if (!wisp.hunting) {
        // Drift: wander toward a random nearby floor tile.
        const options = [];
        for (let y = wTile.y - 5; y <= wTile.y + 5; y++) {
          for (let x = wTile.x - 5; x <= wTile.x + 5; x++) {
            if (!isWall(d.maze, x, y)) options.push({ x, y });
          }
        }
        goal = d.rng.pick(options) || wTile;
      }
      wisp.path = findPath(d.maze, wTile.x, wTile.y, goal.x, goal.y);
      wisp.pathIndex = 0;
    }

    if (wisp.path && wisp.pathIndex < wisp.path.length) {
      const node = wisp.path[wisp.pathIndex];
      const dx = node.x + 0.5 - wisp.x;
      const dy = node.y + 0.5 - wisp.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.08) {
        wisp.pathIndex++;
      } else {
        const speed = wisp.hunting ? 3.05 + run.depthIndex * 0.16 : 1.55;
        moveActor(d, wisp, (dx / len) * speed * dt, (dy / len) * speed * dt, 0.26);
      }
    }

    if (distToPlayer < 0.55 && p.invuln <= 0) {
      p.invuln = 2.2;
      d.oil -= 10;
      d.shake = 1;
      burst(d, p.x, p.y, "#b8c7ff", 30, 3);
      floater(d, p.x, p.y - 0.6, "WISP STRIKE  -10s oil", "#b8c7ff");
      say(run, "A wisp drank your lantern light! -10s oil.", 3);
      sfx.hurt();
      // The wisp spends itself and reforms at its home tile.
      wisp.x = wisp.home.x + 0.5;
      wisp.y = wisp.home.y + 0.5;
      wisp.path = null;
      wisp.stun = 1.2;
    }
  }
}

function updateFx(d, dt) {
  for (const pt of d.particles) {
    pt.age += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 2.6 * dt;
    pt.vx *= 0.92;
  }
  d.particles = d.particles.filter((pt) => pt.age < pt.life);
  for (const fl of d.floaters) {
    fl.age += dt;
    fl.y -= dt * 0.55;
  }
  d.floaters = d.floaters.filter((fl) => fl.age < fl.life);
}

// --- player tools -------------------------------------------------------

export function useFlare(run) {
  const d = run.depth;
  if (run.screen !== "playing" || d.flares <= 0) {
    if (run.screen === "playing") say(run, "No flares left. Ember keys grant one.", 2.4);
    return false;
  }
  d.flares--;
  d.flareGlow = 1;
  revealAround(run, 8.5);
  for (const wisp of d.wisps) {
    if (Math.hypot(wisp.x - d.player.x, wisp.y - d.player.y) < 8) wisp.stun = Math.max(wisp.stun, 4);
  }
  burst(d, d.player.x, d.player.y - 0.4, "#ffe9b0", 44, 3.4);
  floater(d, d.player.x, d.player.y - 0.8, "FLARE — map revealed, wisps stunned", "#ffe9b0");
  sfx.flare();
  return true;
}

export function dropChalk(run, tx = null, ty = null) {
  const d = run.depth;
  if (run.screen !== "playing") return false;
  const x = tx ?? Math.floor(d.player.x);
  const y = ty ?? Math.floor(d.player.y);
  if (isWall(d.maze, x, y)) return false;
  const id = y * d.maze.w + x;
  if (d.chalk.has(id)) d.chalk.delete(id);
  else {
    if (d.chalk.size >= 60) d.chalk.delete(d.chalk.values().next().value);
    d.chalk.add(id);
  }
  sfx.chalk();
  return true;
}

export function walkTo(run, tx, ty) {
  const d = run.depth;
  if (run.screen !== "playing") return false;
  const p = d.player;
  const path = findPath(d.maze, Math.floor(p.x), Math.floor(p.y), tx, ty);
  if (!path || !path.length) return false;
  p.path = path;
  p.pathIndex = 0;
  sfx.click();
  return true;
}

export function exploredShare(d) {
  let seen = 0;
  for (let i = 0; i < d.explored.length; i++) seen += d.explored[i];
  return seen / d.explored.length;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
