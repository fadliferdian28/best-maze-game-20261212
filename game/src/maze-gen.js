// maze-gen.js — carves a maze on a tile grid, then reasons about it:
// distances, dead ends, and shortest paths for wisps and click-to-walk.
//
// Tiles: 1 = wall, 0 = floor. Cell centres sit on odd coordinates, so a
// cols x rows maze becomes a (2*cols+1) x (2*rows+1) tile grid.

export function generateMaze(cols, rows, rng, loopChance) {
  const w = cols * 2 + 1;
  const h = rows * 2 + 1;
  const tiles = new Uint8Array(w * h).fill(1);
  const at = (x, y) => y * w + x;
  const visited = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  visited[0] = 1;
  tiles[at(1, 1)] = 0;

  // Recursive-backtracker carve, iterative so big mazes cannot overflow.
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!visited[ny * cols + nx]) options.push([nx, ny, dx, dy]);
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [nx, ny, dx, dy] = rng.pick(options);
    tiles[at(cx * 2 + 1 + dx, cy * 2 + 1 + dy)] = 0; // knock the wall between
    tiles[at(nx * 2 + 1, ny * 2 + 1)] = 0;
    visited[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }

  // Braid in a few loops: a pure tree maze punishes one wrong turn with a
  // full backtrack; loops let a chased player circle a wisp.
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (tiles[at(x, y)] !== 1) continue;
      const horiz = tiles[at(x - 1, y)] === 0 && tiles[at(x + 1, y)] === 0;
      const vert = tiles[at(x, y - 1)] === 0 && tiles[at(x, y + 1)] === 0;
      if ((horiz !== vert) && rng.chance(loopChance)) tiles[at(x, y)] = 0;
    }
  }

  return { tiles, w, h, cols, rows };
}

export const isWall = (maze, x, y) =>
  x < 0 || y < 0 || x >= maze.w || y >= maze.h || maze.tiles[y * maze.w + x] === 1;

// Breadth-first distances from one floor tile; -1 where unreachable.
export function distanceField(maze, sx, sy) {
  const dist = new Int32Array(maze.w * maze.h).fill(-1);
  const queue = [sy * maze.w + sx];
  dist[sy * maze.w + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % maze.w;
    const cy = (cur / maze.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (isWall(maze, nx, ny)) continue;
      const ni = ny * maze.w + nx;
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[cur] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

// Shortest floor path as a list of tile centres, start excluded.
export function findPath(maze, sx, sy, tx, ty) {
  if (isWall(maze, tx, ty)) return null;
  const prev = new Int32Array(maze.w * maze.h).fill(-2);
  const queue = [sy * maze.w + sx];
  prev[sy * maze.w + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === ty * maze.w + tx) break;
    const cx = cur % maze.w;
    const cy = (cur / maze.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (isWall(maze, nx, ny)) continue;
      const ni = ny * maze.w + nx;
      if (prev[ni] !== -2) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  const target = ty * maze.w + tx;
  if (prev[target] === -2) return null;
  const path = [];
  for (let cur = target; cur !== -1; cur = prev[cur]) {
    path.push({ x: cur % maze.w, y: (cur / maze.w) | 0 });
  }
  path.reverse();
  path.shift();
  return path;
}

export function floorTiles(maze) {
  const out = [];
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      if (!isWall(maze, x, y)) out.push({ x, y });
    }
  }
  return out;
}

// Dead ends make the best hiding places: a key there rewards exploring a
// wrong turn instead of only punishing it.
export function deadEnds(maze) {
  return floorTiles(maze).filter(({ x, y }) => {
    let open = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!isWall(maze, x + dx, y + dy)) open++;
    }
    return open === 1;
  });
}

// Pick spread-out floor tiles at least `minDist` (BFS steps) from the
// start and from each other, preferring dead ends when asked.
export function scatter(maze, dist, rng, count, minDist, preferDeadEnds) {
  const dead = new Set(deadEnds(maze).map((t) => t.y * maze.w + t.x));
  const candidates = floorTiles(maze)
    .filter((t) => dist[t.y * maze.w + t.x] >= minDist)
    .sort((a, b) => {
      const da = dead.has(a.y * maze.w + a.x) ? 1 : 0;
      const db = dead.has(b.y * maze.w + b.x) ? 1 : 0;
      return (preferDeadEnds ? db - da : 0) || rng.next() - 0.5;
    });
  const chosen = [];
  for (const tile of candidates) {
    if (chosen.length >= count) break;
    const far = chosen.every(
      (c) => Math.abs(c.x - tile.x) + Math.abs(c.y - tile.y) >= 7,
    );
    if (far) chosen.push(tile);
  }
  // Relax the spacing rather than ever returning fewer than asked.
  for (const tile of candidates) {
    if (chosen.length >= count) break;
    if (!chosen.includes(tile)) chosen.push(tile);
  }
  return chosen;
}
