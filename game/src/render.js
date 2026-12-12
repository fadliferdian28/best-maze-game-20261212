// render.js — paints the cavern: stone, water, lantern light, the
// keeper, the wisps, and the chained gate. The HUD lives in
// render-hud.js; this file owns the maze viewport and the overlays.

import { TILE, VIEW, KEYS_PER_DEPTH, DEPTHS } from "./levels.js";
import { isWall } from "./maze-gen.js";
import { tileHash } from "./rng.js";
import { formatTime } from "./game-state.js";
import { drawHud } from "./render-hud.js";

let camera = { x: 0, y: 0 };

export function screenToTile(run, px, py) {
  if (px < VIEW.x || py < VIEW.y || px > VIEW.x + VIEW.w || py > VIEW.y + VIEW.h) return null;
  return {
    x: Math.floor((px - VIEW.x) / TILE + camera.x),
    y: Math.floor((py - VIEW.y) / TILE + camera.y),
  };
}

function computeCamera(run) {
  const d = run.depth;
  const vw = VIEW.w / TILE;
  const vh = VIEW.h / TILE;
  const shakeX = d.shake > 0 ? (Math.random() - 0.5) * 0.22 * d.shake : 0;
  const shakeY = d.shake > 0 ? (Math.random() - 0.5) * 0.22 * d.shake : 0;
  camera = {
    x: clamp(d.player.x - vw / 2 + shakeX, 0, Math.max(0, d.maze.w - vw)),
    y: clamp(d.player.y - vh / 2 + shakeY, 0, Math.max(0, d.maze.h - vh)),
  };
  if (d.maze.w < vw) camera.x = (d.maze.w - vw) / 2;
  if (d.maze.h < vh) camera.y = (d.maze.h - vh) / 2;
  return camera;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const sx = (tx) => VIEW.x + (tx - camera.x) * TILE;
const sy = (ty) => VIEW.y + (ty - camera.y) * TILE;

function drawFloor(ctx, run, tx, ty) {
  const d = run.depth;
  const pal = d.cfg.palette;
  const x = sx(tx);
  const y = sy(ty);
  ctx.fillStyle = (tx + ty) % 2 === 0 ? pal.floorA : pal.floorB;
  ctx.fillRect(x, y, TILE + 1, TILE + 1);

  const h1 = tileHash(tx, ty, run.depthIndex);
  const h2 = tileHash(tx, ty, 91 + run.depthIndex);
  if (h1 < 0.16) {
    // A still puddle catching the lantern.
    ctx.fillStyle = pal.water;
    ctx.beginPath();
    ctx.ellipse(x + TILE * (0.3 + h2 * 0.4), y + TILE * 0.62, TILE * 0.30, TILE * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,230,170,0.20)";
    ctx.beginPath();
    ctx.ellipse(x + TILE * (0.3 + h2 * 0.4), y + TILE * 0.58, TILE * 0.16, TILE * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (h1 < 0.30) {
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + TILE * h2, y + 6);
    ctx.lineTo(x + TILE * (0.4 + h2 * 0.3), y + TILE * 0.5);
    ctx.lineTo(x + TILE * (0.2 + h2 * 0.5), y + TILE - 7);
    ctx.stroke();
  }
  if (h2 > 0.86) {
    ctx.fillStyle = pal.accent;
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(run.time * 2 + tx * 3 + ty);
    ctx.beginPath();
    ctx.arc(x + TILE * h1, y + TILE * (1 - h2), 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawWall(ctx, run, tx, ty) {
  const d = run.depth;
  const pal = d.cfg.palette;
  const x = sx(tx);
  const y = sy(ty);
  const exposed = !isWall(d.maze, tx, ty + 1) || !isWall(d.maze, tx, ty - 1)
    || !isWall(d.maze, tx + 1, ty) || !isWall(d.maze, tx - 1, ty);
  if (!exposed) {
    ctx.fillStyle = "#0b0f17";
    ctx.fillRect(x, y, TILE + 1, TILE + 1);
    return;
  }
  // Stone block: a lit top face over a darker front, so corridors read
  // instantly and the maze has height.
  ctx.fillStyle = pal.wallFace;
  ctx.fillRect(x, y, TILE + 1, TILE + 1);
  const grad = ctx.createLinearGradient(x, y, x, y + TILE * 0.72);
  grad.addColorStop(0, pal.wallTop);
  grad.addColorStop(1, pal.wallFace);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, TILE - 4, TILE * 0.70, 7);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 5, y + 4);
  ctx.lineTo(x + TILE - 5, y + 4);
  ctx.stroke();
  if (!isWall(d.maze, tx, ty + 1)) {
    ctx.fillStyle = pal.wallEdge;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(x + 2, y + TILE - 5, TILE - 4, 3);
    ctx.globalAlpha = 1;
  }
  const h1 = tileHash(tx, ty, 7 + run.depthIndex);
  const h2 = tileHash(tx, ty, 53 + run.depthIndex);
  if (h1 < 0.20) {
    // Crystal cluster growing from the stone.
    ctx.fillStyle = pal.accent;
    for (let i = 0; i < 3; i++) {
      const cx = x + TILE * (0.30 + i * 0.19 + h2 * 0.08);
      const base = y + TILE * 0.64;
      const tall = TILE * (0.30 + ((h1 * 10 + i * 0.37) % 0.20));
      const lean = (i - 1) * 4;
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      ctx.moveTo(cx - 3.6, base);
      ctx.lineTo(cx + lean, base - tall);
      ctx.lineTo(cx + 3.6, base);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (h1 < 0.42) {
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(x + TILE * tileHash(tx + i, ty, 31), y + TILE * 0.3 * tileHash(tx, ty + i, 37), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHazards(ctx, run) {
  const d = run.depth;
  for (const id of d.mire) {
    const tx = id % d.maze.w;
    const ty = (id / d.maze.w) | 0;
    const x = sx(tx);
    const y = sy(ty);
    ctx.fillStyle = "rgba(64,84,44,0.75)";
    ctx.beginPath();
    ctx.ellipse(x + TILE / 2, y + TILE / 2, TILE * 0.46, TILE * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(170,200,110,0.5)";
    for (let i = 0; i < 5; i++) {
      const h = tileHash(tx + i * 3, ty, 71);
      ctx.beginPath();
      ctx.arc(x + TILE * (0.2 + h * 0.6), y + TILE * (0.3 + tileHash(tx, ty + i, 73) * 0.4),
        2 + Math.sin(run.time * 2.4 + i + tx) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const id of d.thorns) {
    const tx = id % d.maze.w;
    const ty = (id / d.maze.w) | 0;
    const x = sx(tx);
    const y = sy(ty);
    ctx.strokeStyle = "#7a4a3a";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      const bx = x + TILE * (0.18 + i * 0.16);
      const lean = (tileHash(tx + i, ty, 79) - 0.5) * 14;
      ctx.beginPath();
      ctx.moveTo(bx, y + TILE * 0.86);
      ctx.quadraticCurveTo(bx + lean, y + TILE * 0.5, bx + lean * 1.6, y + TILE * 0.22);
      ctx.stroke();
      ctx.fillStyle = "#c9554a";
      ctx.beginPath();
      ctx.arc(bx + lean * 1.6, y + TILE * 0.22, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Chalk arrows the keeper scratched on the floor.
  ctx.strokeStyle = "rgba(244,247,251,0.92)";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (const id of d.chalk) {
    const tx = id % d.maze.w;
    const ty = (id / d.maze.w) | 0;
    const cx = sx(tx) + TILE / 2;
    const cy = sy(ty) + TILE / 2;
    const r = TILE * 0.26;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
}

function drawPickups(ctx, run) {
  const d = run.depth;
  for (const ember of d.embers) {
    if (ember.taken) continue;
    const cx = sx(ember.x + 0.5);
    const cy = sy(ember.y + 0.5) + Math.sin(run.time * 3 + ember.bob) * 3;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 22);
    glow.addColorStop(0, "rgba(255,176,102,0.55)");
    glow.addColorStop(1, "rgba(255,176,102,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 22, cy - 22, 44, 44);
    ctx.fillStyle = "#ffb066";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 9);
    ctx.quadraticCurveTo(cx + 7, cy + 2, cx, cy + 9);
    ctx.quadraticCurveTo(cx - 7, cy + 2, cx, cy - 9);
    ctx.fill();
    ctx.fillStyle = "#fff3d6";
    ctx.beginPath();
    ctx.arc(cx, cy + 3, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const key of d.keys) {
    if (key.taken) continue;
    const cx = sx(key.x + 0.5);
    const cy = sy(key.y + 0.5) + Math.sin(run.time * 2.6 + key.bob) * 4;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 40);
    glow.addColorStop(0, "rgba(255,209,102,0.65)");
    glow.addColorStop(1, "rgba(255,209,102,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 40, cy - 40, 80, 80);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(run.time * 1.8 + key.bob) * 0.28);
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-11, 0, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2, 0); ctx.lineTo(19, 0);
    ctx.moveTo(12, 0); ctx.lineTo(12, 9);
    ctx.moveTo(19, 0); ctx.lineTo(19, 11);
    ctx.stroke();
    ctx.fillStyle = "#fff3d6";
    ctx.beginPath();
    ctx.arc(-11, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawExit(ctx, run) {
  const d = run.depth;
  const open = d.keysHeld >= KEYS_PER_DEPTH;
  const cx = sx(d.exit.x + 0.5);
  const cy = sy(d.exit.y + 0.5);
  const pulse = 1 + Math.sin(run.time * 3.4) * 0.06;

  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 78 * pulse);
  glow.addColorStop(0, open ? "rgba(125,240,200,0.60)" : "rgba(150,170,200,0.34)");
  glow.addColorStop(1, "rgba(125,240,200,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 84, cy - 84, 168, 168);

  // Stone arch with a swirling portal inside.
  ctx.strokeStyle = open ? "#7df0c8" : "#8fa3b8";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy + 8, 25 * pulse, Math.PI, 0);
  ctx.lineTo(cx + 25 * pulse, cy + 26);
  ctx.moveTo(cx - 25 * pulse, cy + 26);
  ctx.lineTo(cx - 25 * pulse, cy + 8);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = open
      ? `rgba(125,240,200,${0.85 - i * 0.22})`
      : `rgba(160,180,205,${0.6 - i * 0.15})`;
    ctx.lineWidth = 3.4 - i * 0.7;
    ctx.beginPath();
    ctx.arc(cx, cy + 6, (18 - i * 5) * pulse,
      run.time * (1.6 + i * 0.5) + i * 2.1,
      run.time * (1.6 + i * 0.5) + i * 2.1 + Math.PI * 1.25);
    ctx.stroke();
  }

  if (!open) {
    // Chains across the gate, one link per missing key made visible.
    ctx.strokeStyle = "#c8d4e2";
    ctx.lineWidth = 4;
    for (const [y0, y1] of [[-12, 14], [14, -12]]) {
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy + y0);
      ctx.quadraticCurveTo(cx, cy + (y0 + y1) / 2 + 8, cx + 26, cy + y1);
      ctx.stroke();
    }
    ctx.fillStyle = "#2a3444";
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx - 11, cy - 4, 22, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // A label no screenshot can miss: this is the way out.
  ctx.textAlign = "center";
  ctx.font = "700 17px Verdana, Geneva, sans-serif";
  const labelText = open ? "★ EXIT — OPEN ★" : `EXIT — ${d.keysHeld}/${KEYS_PER_DEPTH} KEYS`;
  const w = ctx.measureText(labelText).width + 22;
  ctx.fillStyle = "rgba(7,11,19,0.82)";
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - 58, w, 27, 8);
  ctx.fill();
  ctx.strokeStyle = open ? "#7df0c8" : "#8fa3b8";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = open ? "#7df0c8" : "#d7e3f0";
  ctx.fillText(labelText, cx, cy - 39);
}

function drawKeeper(ctx, run) {
  const d = run.depth;
  const p = d.player;
  if (p.invuln > 0 && Math.floor(run.time * 14) % 2 === 0 && run.screen === "playing") {
    ctx.globalAlpha = 0.45;
  }
  const cx = sx(p.x);
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 4 : Math.sin(run.time * 2.2) * 1.6;
  const cy = sy(p.y) - bob;
  const face = p.facing;

  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.beginPath();
  ctx.ellipse(cx, sy(p.y) + 20, 17, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak.
  const cloak = ctx.createLinearGradient(cx, cy - 26, cx, cy + 24);
  cloak.addColorStop(0, "#2e7f76");
  cloak.addColorStop(1, "#17453f");
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 27);
  ctx.quadraticCurveTo(cx + 19, cy - 12, cx + 16, cy + 22);
  ctx.quadraticCurveTo(cx, cy + 16, cx - 16, cy + 22);
  ctx.quadraticCurveTo(cx - 19, cy - 12, cx, cy - 27);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.65)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Hood and face.
  ctx.fillStyle = "#1d5a52";
  ctx.beginPath();
  ctx.arc(cx, cy - 19, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f2c99a";
  ctx.beginPath();
  ctx.arc(cx + face * 2, cy - 17, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#26303c";
  ctx.beginPath();
  ctx.arc(cx + face * 5, cy - 18, 1.7, 0, Math.PI * 2);
  ctx.fill();
  // Scarf.
  ctx.strokeStyle = "#e4572e";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - 8);
  ctx.quadraticCurveTo(cx, cy - 4, cx + 9, cy - 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - face * 7, cy - 6);
  ctx.quadraticCurveTo(cx - face * 15, cy + 2 + Math.sin(p.walkPhase) * 2, cx - face * 12, cy + 11);
  ctx.stroke();

  // The lantern, swinging as the keeper walks.
  const swing = p.moving ? Math.sin(p.walkPhase) * 0.35 : Math.sin(run.time * 2.2) * 0.08;
  const lx = cx + face * 19 + Math.sin(swing) * 7;
  const ly = cy + 7 + Math.cos(swing) * 3;
  ctx.strokeStyle = "#f2c99a";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx + face * 10, cy + 1);
  ctx.lineTo(lx, ly - 9);
  ctx.stroke();
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
  glow.addColorStop(0, "rgba(255,214,130,0.85)");
  glow.addColorStop(1, "rgba(255,170,70,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 46, ly - 46, 92, 92);
  ctx.fillStyle = "#3a2c18";
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(lx - 7, ly - 9, 14, 19, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffe9b0";
  ctx.beginPath();
  ctx.ellipse(lx, ly + 1, 3.6, 5.6 + Math.sin(run.time * 11) * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawWisps(ctx, run) {
  const d = run.depth;
  for (const wisp of d.wisps) {
    const cx = sx(wisp.x);
    const cy = sy(wisp.y) + Math.sin(wisp.phase) * 4;
    const stunned = wisp.stun > 0;
    const body = stunned ? "#8fa3b8" : wisp.hunting ? "#c9a7ff" : "#9db8ff";
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 42);
    glow.addColorStop(0, stunned ? "rgba(160,175,195,0.4)" : "rgba(140,165,255,0.5)");
    glow.addColorStop(1, "rgba(140,165,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 42, cy - 42, 84, 84);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20);
    ctx.quadraticCurveTo(cx + 15, cy - 4, cx + 11, cy + 12);
    for (let i = 0; i < 4; i++) {
      const fx = cx + 11 - i * 7.3;
      ctx.quadraticCurveTo(fx - 3.6, cy + 12 + Math.sin(wisp.phase * 2 + i * 1.7) * 5, fx - 7.3, cy + 12);
    }
    ctx.quadraticCurveTo(cx - 15, cy - 4, cx, cy - 20);
    ctx.fill();
    ctx.fillStyle = "#101827";
    if (stunned) {
      ctx.font = "700 13px Verdana, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("× ×", cx, cy - 2);
    } else {
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 6, 2.6, 0, Math.PI * 2);
      ctx.arc(cx + 5, cy - 6, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#101827";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy + 3, 4, wisp.hunting ? Math.PI * 1.15 : 0.15, wisp.hunting ? Math.PI * 1.85 : Math.PI - 0.15);
      ctx.stroke();
    }
    if (wisp.hunting && !stunned) {
      ctx.fillStyle = "#ffd166";
      ctx.font = "700 18px Verdana, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("!", cx, cy - 28);
    }
  }
}

function drawDarkness(ctx, run) {
  const d = run.depth;
  const p = d.player;
  const cx = sx(p.x);
  const cy = sy(p.y);
  const flicker = Math.sin(run.time * 9.3) * 7 + Math.sin(run.time * 23.7) * 4;
  const radius = 435 + flicker + d.flareGlow * 330;
  const grad = ctx.createRadialGradient(cx, cy, radius * 0.36, cx, cy, radius);
  grad.addColorStop(0, "rgba(4,6,12,0)");
  grad.addColorStop(0.62, "rgba(4,6,12,0.20)");
  grad.addColorStop(1, "rgba(3,5,10,0.76)");
  ctx.fillStyle = grad;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);

  // Warm lantern tint inside the light.
  const warm = ctx.createRadialGradient(cx, cy, 8, cx, cy, radius * 0.72);
  warm.addColorStop(0, `rgba(255,190,95,${0.16 + d.flareGlow * 0.13})`);
  warm.addColorStop(1, "rgba(255,170,70,0)");
  ctx.fillStyle = warm;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);

  // Low oil: the dark itself starts to pulse at the edges.
  if (run.screen === "playing" && d.oil < 18) {
    ctx.strokeStyle = `rgba(255,90,90,${0.35 + Math.sin(run.time * 6) * 0.2})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(VIEW.x + 5, VIEW.y + 5, VIEW.w - 10, VIEW.h - 10, 14);
    ctx.stroke();
  }
}

function drawFx(ctx, run) {
  const d = run.depth;
  for (const pt of d.particles) {
    ctx.globalAlpha = 1 - pt.age / pt.life;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(sx(pt.x), sy(pt.y), pt.size * TILE, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center";
  for (const fl of d.floaters) {
    ctx.globalAlpha = 1 - fl.age / fl.life;
    ctx.font = "700 17px Verdana, Geneva, sans-serif";
    ctx.strokeStyle = "rgba(5,8,14,0.9)";
    ctx.lineWidth = 4;
    ctx.strokeText(fl.text, sx(fl.x), sy(fl.y));
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, sx(fl.x), sy(fl.y));
  }
  ctx.globalAlpha = 1;
}

function drawMessage(ctx, run) {
  if (!run.message || run.time > run.messageUntil) return;
  ctx.font = "italic 600 19px Georgia, serif";
  const w = Math.min(VIEW.w - 60, ctx.measureText(run.message).width + 44);
  const x = VIEW.x + (VIEW.w - w) / 2;
  const y = VIEW.y + VIEW.h - 58;
  ctx.fillStyle = "rgba(7,11,19,0.86)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, 40, 11);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.45)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "#f3e9d2";
  ctx.textAlign = "center";
  ctx.fillText(run.message, VIEW.x + VIEW.w / 2, y + 27);
}

function overlayPanel(ctx, w, h) {
  const x = VIEW.x + (VIEW.w - w) / 2;
  const y = VIEW.y + (VIEW.h - h) / 2;
  ctx.fillStyle = "rgba(5,8,14,0.55)";
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  ctx.fillStyle = "rgba(10,15,25,0.94)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y };
}

function drawTitle(ctx, run) {
  const { x, y } = overlayPanel(ctx, 700, 560);
  const cx = x + 350;
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166";
  ctx.font = "700 58px Georgia, serif";
  ctx.fillText("LANTERN DEEP", cx, y + 82);
  ctx.fillStyle = "#c9d6e6";
  ctx.font = "italic 19px Georgia, serif";
  ctx.fillText("Five flooded depths. Three ember keys a depth. One chained way out.", cx, y + 118);
  ctx.fillText("Your lantern burns oil the whole way down — and the wisps are thirsty.", cx, y + 146);

  const rows = [
    ["WASD / ←↑↓→", "walk the maze (or click a tile)"],
    ["SHIFT", "dash — watch your stamina"],
    ["F", "flare: reveals the map, stuns wisps"],
    ["SPACE / right-click", "chalk mark, so a wrong turn stays known"],
    ["3 ember keys", "unchain the EXIT gate, then reach it"],
    ["Oil = time", "keys +8s · embers +2s · wisp strike −10s"],
  ];
  ctx.font = "16px Verdana, Geneva, sans-serif";
  rows.forEach(([key, what], i) => {
    const ry = y + 196 + i * 34;
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffd166";
    ctx.font = "700 16px Verdana, Geneva, sans-serif";
    ctx.fillText(key, cx - 16, ry);
    ctx.textAlign = "left";
    ctx.fillStyle = "#e8eef6";
    ctx.font = "16px Verdana, Geneva, sans-serif";
    ctx.fillText(what, cx + 16, ry);
  });

  const pulse = 0.72 + Math.sin(run.time * 3.4) * 0.28;
  ctx.textAlign = "center";
  ctx.globalAlpha = pulse;
  ctx.fillStyle = "#7df0c8";
  ctx.font = "700 24px Verdana, Geneva, sans-serif";
  ctx.fillText("Press ENTER or click to descend", cx, y + 452);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#93a7bd";
  ctx.font = "italic 15px Georgia, serif";
  ctx.fillText(DEPTHS.map((d) => d.name).join("  ·  "), cx, y + 496);
  ctx.fillText("The map at right fills as you walk. Steps and time are counted.", cx, y + 524);
}

function statsLines(run) {
  return [
    `Score  ${run.score.toLocaleString("en-GB")}`,
    `Steps counted  ${run.totalSteps}`,
    `Time in the dark  ${formatTime(run.totalTime)}`,
    `Embers gathered  ${run.embersTotal}`,
  ];
}

function drawEndScreen(ctx, run, won) {
  const { x, y } = overlayPanel(ctx, 680, 470);
  const cx = x + 340;
  ctx.textAlign = "center";
  ctx.fillStyle = won ? "#7df0c8" : "#ff8f8f";
  ctx.font = "700 43px Georgia, serif";
  ctx.fillText(won ? "YOU REACHED THE LIGHT" : "THE LANTERN WENT OUT", cx, y + 84);
  ctx.fillStyle = "#c9d6e6";
  ctx.font = "italic 18px Georgia, serif";
  ctx.fillText(
    won
      ? "Five depths, fifteen keys, one keeper still burning."
      : `The dark kept you at Depth ${run.depthIndex + 1} — ${run.depth.cfg.name}.`,
    cx, y + 122,
  );
  ctx.fillStyle = "#e8eef6";
  ctx.font = "700 21px Verdana, Geneva, sans-serif";
  statsLines(run).forEach((line, i) => ctx.fillText(line, cx, y + 182 + i * 40));
  const pulse = 0.72 + Math.sin(run.time * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = "#ffd166";
  ctx.font = "700 22px Verdana, Geneva, sans-serif";
  ctx.fillText(won ? "Press ENTER to descend again" : "Press ENTER to retry this depth · R for a new run", cx, y + 408);
  ctx.globalAlpha = 1;
}

function drawClearBanner(ctx, run) {
  const { x, y } = overlayPanel(ctx, 600, 250);
  const cx = x + 300;
  ctx.textAlign = "center";
  ctx.fillStyle = "#7df0c8";
  ctx.font = "700 42px Georgia, serif";
  ctx.fillText(`${run.depth.cfg.name} — CLEARED`, cx, y + 78);
  ctx.fillStyle = "#e8eef6";
  ctx.font = "19px Verdana, Geneva, sans-serif";
  ctx.fillText(
    `${run.depth.steps} steps · ${formatTime(run.depth.elapsed)} · oil bonus +${run.clearBonus ?? 0}`,
    cx, y + 126,
  );
  ctx.fillStyle = "#93a7bd";
  ctx.font = "italic 17px Georgia, serif";
  const next = DEPTHS[run.depthIndex + 1];
  ctx.fillText(next ? `Descending to ${next.name}… ${next.motto}` : "", cx, y + 172);
}

export function draw(ctx, run, hoverTile) {
  const d = run.depth;
  ctx.fillStyle = "#07090f";
  ctx.fillRect(0, 0, 1280, 720);
  computeCamera(run);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14);
  ctx.clip();
  ctx.fillStyle = "#0a0e16";
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);

  const tx0 = Math.max(0, Math.floor(camera.x));
  const ty0 = Math.max(0, Math.floor(camera.y));
  const tx1 = Math.min(d.maze.w - 1, Math.ceil(camera.x + VIEW.w / TILE));
  const ty1 = Math.min(d.maze.h - 1, Math.ceil(camera.y + VIEW.h / TILE));
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (!isWall(d.maze, tx, ty)) drawFloor(ctx, run, tx, ty);
    }
  }
  drawHazards(ctx, run);
  drawPickups(ctx, run);

  if (hoverTile && run.screen === "playing" && !isWall(d.maze, hoverTile.x, hoverTile.y)) {
    ctx.strokeStyle = "rgba(255,209,102,0.85)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(sx(hoverTile.x) + 3, sy(hoverTile.y) + 3, TILE - 6, TILE - 6, 8);
    ctx.stroke();
  }
  if (d.player.path) {
    ctx.fillStyle = "rgba(255,209,102,0.55)";
    for (let i = d.player.pathIndex; i < d.player.path.length; i += 2) {
      const node = d.player.path[i];
      ctx.beginPath();
      ctx.arc(sx(node.x + 0.5), sy(node.y + 0.5), 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawWisps(ctx, run);
  drawKeeper(ctx, run);

  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (isWall(d.maze, tx, ty)) drawWall(ctx, run, tx, ty);
    }
  }
  // The gate paints over the stone: its label must never be buried.
  drawExit(ctx, run);
  drawDarkness(ctx, run);
  drawFx(ctx, run);
  ctx.restore();

  ctx.strokeStyle = "rgba(255,209,102,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14);
  ctx.stroke();

  // Depth banner, top-left of the viewport.
  ctx.textAlign = "left";
  ctx.font = "700 16px Verdana, Geneva, sans-serif";
  const banner = `DEPTH ${run.depthIndex + 1} · ${d.cfg.name.toUpperCase()}`;
  const bw = ctx.measureText(banner).width + 28;
  ctx.fillStyle = "rgba(7,11,19,0.82)";
  ctx.beginPath();
  ctx.roundRect(VIEW.x + 14, VIEW.y + 14, bw, 34, 9);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.4)";
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.fillText(banner, VIEW.x + 28, VIEW.y + 37);

  drawMessage(ctx, run);
  drawHud(ctx, run);

  if (run.screen === "title") drawTitle(ctx, run);
  else if (run.screen === "paused") {
    const { x, y } = overlayPanel(ctx, 420, 210);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd166";
    ctx.font = "700 40px Georgia, serif";
    ctx.fillText("PAUSED", x + 210, y + 86);
    ctx.fillStyle = "#c9d6e6";
    ctx.font = "17px Verdana, Geneva, sans-serif";
    ctx.fillText("The oil waits with you. P or Enter to walk on.", x + 210, y + 134);
  } else if (run.screen === "clear") drawClearBanner(ctx, run);
  else if (run.screen === "victory") drawEndScreen(ctx, run, true);
  else if (run.screen === "gameover") drawEndScreen(ctx, run, false);
}
