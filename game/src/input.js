// input.js — keyboard and mouse, translated into plain intentions the
// game state understands. Held keys move; single presses act.

import { wakeAudio } from "./audio.js";

export function createInput(canvas, handlers) {
  const held = new Set();
  const input = { x: 0, y: 0, dash: false, hover: null };

  const refresh = () => {
    input.x = (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
    input.y = (held.has("down") ? 1 : 0) - (held.has("up") ? 1 : 0);
    input.dash = held.has("dash");
  };

  const KEYMAP = {
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
    ArrowUp: "up", KeyW: "up",
    ArrowDown: "down", KeyS: "down",
    ShiftLeft: "dash", ShiftRight: "dash",
  };

  window.addEventListener("keydown", (event) => {
    wakeAudio();
    if (KEYMAP[event.code]) {
      held.add(KEYMAP[event.code]);
      refresh();
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === "Space") {
      event.preventDefault();
      handlers.onChalk();
    } else if (event.code === "KeyF") handlers.onFlare();
    else if (event.code === "KeyM") handlers.onMute();
    else if (event.code === "KeyP" || event.code === "Escape") handlers.onPause();
    else if (event.code === "Enter") handlers.onConfirm();
    else if (event.code === "KeyR") handlers.onRestart();
  });

  window.addEventListener("keyup", (event) => {
    if (KEYMAP[event.code]) {
      held.delete(KEYMAP[event.code]);
      refresh();
    }
  });
  window.addEventListener("blur", () => {
    held.clear();
    refresh();
  });

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  canvas.addEventListener("mousemove", (event) => {
    const point = toCanvas(event);
    input.hover = handlers.tileAt(point.x, point.y);
  });
  canvas.addEventListener("mouseleave", () => { input.hover = null; });
  canvas.addEventListener("click", (event) => {
    wakeAudio();
    const point = toCanvas(event);
    handlers.onClick(point.x, point.y);
  });
  canvas.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    wakeAudio();
    const point = toCanvas(event);
    handlers.onRightClick(point.x, point.y);
  });

  return input;
}
