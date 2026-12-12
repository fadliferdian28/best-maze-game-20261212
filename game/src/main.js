// main.js — Lantern Deep's front door: build a run, wire the input,
// run the clock, and hand each frame to the renderer.
//
// A maze game in five depths. Each depth hides three ember keys; the
// exit gate stays chained until all three are held. Lantern oil is the
// timer, every tile walked is a counted step, and the map at right
// fills in as the keeper explores. Wisps hunt the light and drink oil.

import { newRun, startDepth, update, useFlare, dropChalk, walkTo, say } from "./game-state.js";
import { createInput } from "./input.js";
import { draw, screenToTile } from "./render.js";
import { applyShot } from "./shots.js";
import { hashSeed } from "./rng.js";
import { toggleMute, sfx } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
document.getElementById("fallback").remove();

const params = new URLSearchParams(location.search);
const seed = params.has("seed")
  ? hashSeed(params.get("seed"))
  : (Date.now() % 2147483647) >>> 0;

const run = newRun(seed);
startDepth(run, 0); // a lit maze behind the title screen
if (params.has("shot")) {
  applyShot(run, params.get("shot"));
  // Screenshot scenes render at the canvas's native size, edge to edge.
  canvas.style.width = "1280px";
  canvas.style.height = "720px";
  document.getElementById("stage").style.padding = "0";
}

function beginRun() {
  run.score = 0;
  run.totalSteps = 0;
  run.totalTime = 0;
  run.embersTotal = 0;
  startDepth(run, 0);
  run.screen = "playing";
  sfx.click();
}

function confirm() {
  if (run.screen === "title" || run.screen === "victory") beginRun();
  else if (run.screen === "gameover") {
    // Retry the depth that went dark, keeping the run's score.
    startDepth(run, run.depthIndex);
    run.screen = "playing";
    sfx.click();
  } else if (run.screen === "paused") run.screen = "playing";
  else if (run.screen === "clear") advanceDepth();
}

function advanceDepth() {
  startDepth(run, run.depthIndex + 1);
  run.screen = "playing";
}

const input = createInput(canvas, {
  tileAt: (x, y) => screenToTile(run, x, y),
  onChalk: () => dropChalk(run),
  onFlare: () => useFlare(run),
  onMute: () => say(run, toggleMute() ? "Sound off." : "Sound on.", 1.6),
  onPause: () => {
    if (run.screen === "playing") run.screen = "paused";
    else if (run.screen === "paused") run.screen = "playing";
  },
  onConfirm: confirm,
  onRestart: () => {
    if (run.screen !== "title") beginRun();
  },
  onClick: (x, y) => {
    if (run.screen !== "playing") {
      confirm();
      return;
    }
    const tile = screenToTile(run, x, y);
    if (tile) walkTo(run, tile.x, tile.y);
  },
  onRightClick: (x, y) => {
    const tile = screenToTile(run, x, y);
    if (tile) dropChalk(run, tile.x, tile.y);
  },
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (run.screen === "clear" && run.time >= (run.clearUntil ?? 0)) advanceDepth();
  update(run, dt, input);
  draw(ctx, run, input.hover);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for playtesting in a browser console: inspect the run,
// jump depths, or check the win and lose paths without playing by hand.
window.LanternDeep = {
  run,
  start: beginRun,
  gotoDepth: (index) => {
    startDepth(run, index);
    run.screen = "playing";
  },
  collectAllKeys: () => {
    for (const key of run.depth.keys) {
      if (!key.taken) {
        key.taken = true;
        run.depth.keysHeld++;
      }
    }
  },
  walkToExit: () => walkTo(run, run.depth.exit.x, run.depth.exit.y),
  drainOil: () => { run.depth.oil = 0.05; },
};
