// Maze generation (recursive backtracker + braiding), BFS distances and A*.
import { makeRng } from './random.js';

export const WALL = 1;
export const FLOOR = 0;

// Build a tile maze from logical cells. Tiles are (2*cols+1) x (2*rows+1);
// odd/odd tiles are cell centres, even tiles are walls or carved passages.
export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const tw = cols * 2 + 1;
  const th = rows * 2 + 1;
  const tiles = new Uint8Array(tw * th).fill(WALL);
  const idx = (x, y) => y * tw + x;
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, rows - 1]];               // start cell: bottom-left
  seen[(rows - 1) * cols] = 1;
  tiles[idx(1, th - 2)] = FLOOR;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = dirs.filter(([dx, dy]) => {
      const nx = cx + dx, ny = cy + dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const [dx, dy] = options[Math.floor(rng() * options.length)];
    const nx = cx + dx, ny = cy + dy;
    tiles[idx(cx * 2 + 1 + dx, cy * 2 + 1 + dy)] = FLOOR;   // passage
    tiles[idx(nx * 2 + 1, ny * 2 + 1)] = FLOOR;             // next cell
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braid: knock out some dead-end walls so the maze has loops to escape wisps.
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      if (rng() > 0.16) continue;
      const [dx, dy] = dirs[Math.floor(rng() * 4)];
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      tiles[idx(cx * 2 + 1 + dx, cy * 2 + 1 + dy)] = FLOOR;
    }
  }
  return { tiles, tw, th, cols, rows, seed };
}

export const isWall = (m, x, y) =>
  x < 0 || y < 0 || x >= m.tw || y >= m.th || m.tiles[y * m.tw + x] === WALL;

// BFS distance field over floor tiles from (sx, sy); -1 = unreachable.
export function bfsField(m, sx, sy) {
  const dist = new Int32Array(m.tw * m.th).fill(-1);
  const queue = [sy * m.tw + sx];
  dist[sy * m.tw + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const x = cur % m.tw, y = (cur / m.tw) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (isWall(m, nx, ny) || dist[ny * m.tw + nx] !== -1) continue;
      dist[ny * m.tw + nx] = dist[cur] + 1;
      queue.push(ny * m.tw + nx);
    }
  }
  return dist;
}

// A* path of tile centres from (sx,sy) to (tx,ty), or null. Used by mouse
// click-to-walk and by the wisps hunting the player.
export function findPath(m, sx, sy, tx, ty) {
  if (isWall(m, tx, ty)) return null;
  const key = (x, y) => y * m.tw + x;
  const open = [{ x: sx, y: sy, g: 0, f: Math.abs(tx - sx) + Math.abs(ty - sy) }];
  const came = new Map();
  const gScore = new Map([[key(sx, sy), 0]]);
  const closed = new Set();
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    const ck = key(cur.x, cur.y);
    if (cur.x === tx && cur.y === ty) {
      const path = [{ x: cur.x, y: cur.y }];
      let k = ck;
      while (came.has(k)) { k = came.get(k); path.push({ x: k % m.tw, y: (k / m.tw) | 0 }); }
      return path.reverse();
    }
    if (closed.has(ck)) continue;
    closed.add(ck);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (isWall(m, nx, ny)) continue;
      const nk = key(nx, ny);
      const g = cur.g + 1;
      if (gScore.has(nk) && gScore.get(nk) <= g) continue;
      gScore.set(nk, g);
      came.set(nk, ck);
      open.push({ x: nx, y: ny, g, f: g + Math.abs(tx - nx) + Math.abs(ty - ny) });
    }
  }
  return null;
}

// Pick spread-out landmark cells: exit = farthest cell from start; lanterns =
// far dead ends, kept apart; wisps = far cells that are not landmarks.
export function placeLandmarks(m, spec) {
  const start = { x: 1, y: m.th - 2 };
  const dist = bfsField(m, start.x, start.y);
  const cells = [];
  for (let cy = 0; cy < m.rows; cy++) {
    for (let cx = 0; cx < m.cols; cx++) {
      const x = cx * 2 + 1, y = cy * 2 + 1;
      let degree = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!isWall(m, x + dx, y + dy)) degree++;
      cells.push({ x, y, d: dist[y * m.tw + x], degree });
    }
  }
  const byFar = [...cells].sort((a, b) => b.d - a.d);
  const exit = byFar[0];
  const far = (a, b, gap) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) >= gap;
  const lanterns = [];
  const deadEnds = byFar.filter((c) => c.degree === 1 && far(c, exit, 6) && far(c, start, 8));
  for (const c of [...deadEnds, ...byFar]) {
    if (lanterns.length >= spec.lanterns) break;
    if (far(c, exit, 5) && far(c, start, 8) && lanterns.every((l) => far(c, l, 9))) {
      lanterns.push({ x: c.x, y: c.y, lit: false });
    }
  }
  const wisps = [];
  for (const c of byFar) {
    if (wisps.length >= spec.wisps) break;
    if (c.d > 26 && far(c, exit, 4) && lanterns.every((l) => far(c, l, 4)) && wisps.every((w) => far(c, w, 10))) {
      wisps.push({ x: c.x, y: c.y });
    }
  }
  const solution = findPath(m, start.x, start.y, exit.x, exit.y) || [];
  return { start, exit: { x: exit.x, y: exit.y }, lanterns, wisps, solution };
}
