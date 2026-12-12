// render-hud.js — the keeper's ledger on the right of the screen: oil,
// steps, keys, score, the compass, and the map that fills as you walk.

import { PANEL, KEYS_PER_DEPTH } from "./levels.js";
import { distanceField, isWall } from "./maze-gen.js";
import { exploredShare, formatTime } from "./game-state.js";

const INK = "#e8eef6";
const DIM = "#93a7bd";
const GOLD = "#ffd166";

function panelBox(ctx, x, y, w, h, fill = "rgba(13,19,30,0.92)") {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.28)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function label(ctx, text, x, y, color = DIM, size = 12) {
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px Verdana, Geneva, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, y);
}

function keyIcon(ctx, x, y, held, t) {
  const bob = held ? Math.sin(t * 3 + x) * 1.5 : 0;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.strokeStyle = held ? GOLD : "rgba(147,167,189,0.45)";
  ctx.fillStyle = held ? GOLD : "rgba(147,167,189,0.25)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-7, 0, 6.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.lineTo(13, 0);
  ctx.moveTo(8, 0);
  ctx.lineTo(8, 6);
  ctx.moveTo(13, 0);
  ctx.lineTo(13, 7);
  ctx.stroke();
  if (held) {
    ctx.beginPath();
    ctx.arc(0, 0, 15 + Math.sin(t * 4 + x) * 2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,209,102,0.10)";
    ctx.fill();
  }
  ctx.restore();
}

function drawMinimap(ctx, run, x, y, w, h) {
  const d = run.depth;
  const maze = d.maze;
  const cell = Math.min(w / maze.w, h / maze.h);
  const ox = x + (w - cell * maze.w) / 2;
  const oy = y + (h - cell * maze.h) / 2;
  const pal = d.cfg.palette;

  ctx.fillStyle = "#070b13";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(147,167,189,0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();

  for (let ty = 0; ty < maze.h; ty++) {
    for (let tx = 0; tx < maze.w; tx++) {
      const id = ty * maze.w + tx;
      if (!d.explored[id]) continue;
      ctx.fillStyle = isWall(maze, tx, ty) ? pal.wallEdge : "rgba(126,196,214,0.30)";
      ctx.globalAlpha = isWall(maze, tx, ty) ? 0.75 : 1;
      ctx.fillRect(ox + tx * cell, oy + ty * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  ctx.globalAlpha = 1;

  // Chalk marks the keeper left for themselves.
  ctx.strokeStyle = "#f4f7fb";
  ctx.lineWidth = 1.6;
  for (const id of d.chalk) {
    const cx = ox + ((id % maze.w) + 0.5) * cell;
    const cy = oy + (((id / maze.w) | 0) + 0.5) * cell;
    const r = Math.max(2.4, cell * 0.34);
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }

  for (const key of d.keys) {
    if (key.taken || !d.explored[key.y * maze.w + key.x]) continue;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(ox + (key.x + 0.5) * cell, oy + (key.y + 0.5) * cell, Math.max(3, cell * 0.42), 0, Math.PI * 2);
    ctx.fill();
  }

  // The way out: a star once seen, and always once the gate is open.
  if (d.seenExit || d.keysHeld >= KEYS_PER_DEPTH) {
    const cx = ox + (d.exit.x + 0.5) * cell;
    const cy = oy + (d.exit.y + 0.5) * cell;
    const r = Math.max(5, cell * 0.85) * (1 + Math.sin(run.time * 4) * 0.12);
    ctx.fillStyle = "#7df0c8";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  for (const wisp of d.wisps) {
    const wx = Math.floor(wisp.x);
    const wy = Math.floor(wisp.y);
    if (!d.explored[wy * maze.w + wx]) continue;
    ctx.fillStyle = "#9db8ff";
    ctx.beginPath();
    ctx.arc(ox + wisp.x * cell, oy + wisp.y * cell, Math.max(2.6, cell * 0.36), 0, Math.PI * 2);
    ctx.fill();
  }

  // The keeper, pulsing gold.
  const px = ox + d.player.x * cell;
  const py = oy + d.player.y * cell;
  ctx.fillStyle = "rgba(255,209,102,0.30)";
  ctx.beginPath();
  ctx.arc(px, py, 8 + Math.sin(run.time * 5) * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = "#3a2a08";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(px, py, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

export function drawHud(ctx, run) {
  const d = run.depth;
  const { x, y, w, h } = PANEL;
  panelBox(ctx, x, y, w, h);
  const left = x + 20;
  const right = x + w - 20;
  let cy = y + 38;

  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = "700 25px Georgia, serif";
  ctx.fillText("LANTERN DEEP", left, cy);
  cy += 24;
  ctx.fillStyle = INK;
  ctx.font = "italic 15px Georgia, serif";
  ctx.fillText(`Depth ${run.depthIndex + 1} of 5 — ${d.cfg.name}`, left, cy);
  cy += 30;

  // Oil is the clock: big, readable, and it turns red as it dies.
  const oilFrac = Math.max(0, Math.min(1, d.oil / d.oilMax));
  const oilColor = d.oil < 18 ? "#ff7b7b" : d.oil < 35 ? "#ffb066" : GOLD;
  label(ctx, "LANTERN OIL  (TIME LEFT)", left, cy);
  ctx.textAlign = "right";
  ctx.fillStyle = oilColor;
  ctx.font = "700 34px Verdana, Geneva, sans-serif";
  ctx.fillText(formatTime(d.oil), right, cy + 8);
  ctx.textAlign = "left";
  cy += 16;
  ctx.fillStyle = "rgba(147,167,189,0.25)";
  ctx.beginPath();
  ctx.roundRect(left, cy, right - left, 13, 6);
  ctx.fill();
  const grad = ctx.createLinearGradient(left, 0, right, 0);
  grad.addColorStop(0, "#ff9d4d");
  grad.addColorStop(1, oilColor);
  ctx.fillStyle = grad;
  if (oilFrac > 0.01) {
    ctx.beginPath();
    ctx.roundRect(left, cy, (right - left) * oilFrac, 13, 6);
    ctx.fill();
  }
  cy += 38;

  // The run, counted: steps and elapsed time side by side.
  const half = (right - left) / 2;
  label(ctx, "STEPS", left, cy);
  label(ctx, "RUN TIME", left + half, cy);
  ctx.fillStyle = INK;
  ctx.font = "700 27px Verdana, Geneva, sans-serif";
  ctx.fillText(String(d.steps), left, cy + 30);
  ctx.fillText(formatTime(d.elapsed), left + half, cy + 30);
  cy += 58;

  label(ctx, `EMBER KEYS  ${d.keysHeld}/${KEYS_PER_DEPTH}`, left, cy);
  label(ctx, `FLARES  ${d.flares}`, left + half, cy);
  for (let i = 0; i < KEYS_PER_DEPTH; i++) {
    keyIcon(ctx, left + 22 + i * 46, cy + 22, i < d.keysHeld, run.time);
  }
  ctx.font = "20px Verdana, Geneva, sans-serif";
  ctx.fillStyle = "#ffe9b0";
  ctx.fillText("✦".repeat(Math.max(0, d.flares)) || "—", left + half, cy + 29);
  cy += 56;

  label(ctx, "SCORE", left, cy);
  label(ctx, "MAP FOUND", left + half, cy);
  ctx.fillStyle = INK;
  ctx.font = "700 24px Verdana, Geneva, sans-serif";
  ctx.fillText(run.score.toLocaleString("en-GB"), left, cy + 28);
  ctx.fillText(`${Math.round(exploredShare(d) * 100)}%`, left + half, cy + 28);
  cy += 48;

  // Compass: honest about direction, silent until the gate opens or the
  // exit has actually been seen.
  label(ctx, "COMPASS TO THE WAY OUT", left, cy);
  cy += 8;
  const p = d.player;
  if (d.keysHeld >= KEYS_PER_DEPTH || d.seenExit) {
    const dist = distanceField(d.maze, Math.floor(p.x), Math.floor(p.y));
    const steps = dist[d.exit.y * d.maze.w + d.exit.x];
    const angle = Math.atan2(d.exit.y + 0.5 - p.y, d.exit.x + 0.5 - p.x);
    ctx.save();
    ctx.translate(left + 16, cy + 16);
    ctx.rotate(angle);
    ctx.fillStyle = "#7df0c8";
    ctx.beginPath();
    ctx.moveTo(15, 0); ctx.lineTo(-9, -7); ctx.lineTo(-4, 0); ctx.lineTo(-9, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#7df0c8";
    ctx.font = "700 17px Verdana, Geneva, sans-serif";
    ctx.fillText(
      d.keysHeld >= KEYS_PER_DEPTH ? `EXIT OPEN — ${steps} steps` : `exit seen — ${steps} steps, gate chained`,
      left + 42, cy + 22,
    );
  } else {
    ctx.fillStyle = DIM;
    ctx.font = "italic 15px Georgia, serif";
    ctx.fillText("Find all 3 ember keys to wake the compass.", left, cy + 22);
  }
  cy += 52;

  label(ctx, "MAP — FILLS AS YOU WALK", left, cy);
  cy += 10;
  drawMinimap(ctx, run, left, cy, right - left, 196);
  cy += 216;

  ctx.fillStyle = DIM;
  ctx.font = "13px Verdana, Geneva, sans-serif";
  const lines = [
    "WASD / arrows move · click a tile to walk",
    "Shift dash · F flare · Space chalk mark",
    "Right-click chalk · P pause · M mute",
    "Wisps steal 10s oil. Thorns cost 3s.",
  ];
  for (const line of lines) {
    ctx.fillText(line, left, cy);
    cy += 19;
  }
}
