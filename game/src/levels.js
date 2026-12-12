// levels.js — the five depths of Lantern Deep. Each depth is a bigger
// maze with less oil per step, more wisps, and its own stone and light.

export const DEPTHS = [
  {
    name: "Mossgate",
    motto: "The shallow dark, where the moss still glows.",
    cols: 13, rows: 9, oil: 95, wisps: 1, loops: 0.10, thorns: 4, mire: 5,
    palette: {
      floorA: "#1d2b2a", floorB: "#182423", wallTop: "#3d5a52", wallFace: "#2a403a",
      wallEdge: "#57a08a", accent: "#7fe7c4", water: "#1b3a44", glow: "#ffd98a",
    },
  },
  {
    name: "Ember Hollow",
    motto: "Old forges sleep here. Their coals remember.",
    cols: 15, rows: 10, oil: 105, wisps: 2, loops: 0.09, thorns: 7, mire: 6,
    palette: {
      floorA: "#2c211c", floorB: "#241a16", wallTop: "#5a4034", wallFace: "#3f2c22",
      wallEdge: "#c47a4a", accent: "#ffb066", water: "#33231c", glow: "#ffe3a3",
    },
  },
  {
    name: "The Violet Deep",
    motto: "Crystals hum a note just below hearing.",
    cols: 17, rows: 11, oil: 115, wisps: 2, loops: 0.08, thorns: 9, mire: 8,
    palette: {
      floorA: "#241e33", floorB: "#1c1729", wallTop: "#483a66", wallFace: "#322747",
      wallEdge: "#8f6fd8", accent: "#c9a7ff", water: "#241d3d", glow: "#ffe9b0",
    },
  },
  {
    name: "Frostvein",
    motto: "The lantern flame leans away from the cold.",
    cols: 19, rows: 12, oil: 125, wisps: 3, loops: 0.07, thorns: 12, mire: 9,
    palette: {
      floorA: "#1a2634", floorB: "#141e2a", wallTop: "#38506b", wallFace: "#27394e",
      wallEdge: "#6fb7d8", accent: "#a8e6ff", water: "#17303f", glow: "#ffdf9e",
    },
  },
  {
    name: "Heart of the Dark",
    motto: "Five depths down, the way out is up — through fire.",
    cols: 21, rows: 13, oil: 140, wisps: 4, loops: 0.06, thorns: 15, mire: 10,
    palette: {
      floorA: "#2e1a1e", floorB: "#251418", wallTop: "#61333a", wallFace: "#452329",
      wallEdge: "#d86a6a", accent: "#ffd166", water: "#331d22", glow: "#fff0b8",
    },
  },
];

export const KEYS_PER_DEPTH = 3;
export const TILE = 58;          // pixels per maze tile in the viewport
export const VIEW = { x: 16, y: 16, w: 884, h: 688 };
export const PANEL = { x: 916, y: 16, w: 348, h: 688 };
