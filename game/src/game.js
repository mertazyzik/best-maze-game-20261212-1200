// LANTERNFALL — game state and rules.
// Light every star-lantern to unbar the exit gate, then escape before the
// wisps snuff your heart out. The map fills in as your lantern explores.
import { levelSpec } from './config.js';
import { generateMaze, placeLandmarks, findPath, isWall } from './maze.js';
import { makeRng } from './random.js';
import { sfx, unlockAudio, toggleMute } from './audio.js';

export const G = {
  phase: 'title',            // title | play | pause | win | over
  level: 1, seed: 1, t: 0,
  maze: null, spec: null, start: null, exit: null, lanterns: [], solution: [],
  explored: null, exploredCount: 0, exploredTiles: 0, floorCount: 0,
  player: { x: 1.5, y: 1.5, vx: 0, vy: 0, face: 1, moving: false, invuln: 0 },
  wisps: [], particles: [], trail: [], fireflies: [],
  keys: new Set(), mouse: { x: 0, y: 0, tile: null },
  path: [], pathTarget: null,
  time: 0, totalTime: 0, steps: 0, distance: 0, score: 0,
  hearts: 3, stamina: 100, oil: 100, flare: 0, flareCd: 0,
  message: '', messageT: 0, shake: 0, mapOverlay: false, muted: false,
  started: false, bumpCd: 0, stepAcc: 0, best: null, lastWin: null,
};

try { G.best = JSON.parse(localStorage.getItem('lanternfall-best') || 'null'); } catch { G.best = null; }

export const litCount = () => G.lanterns.filter((l) => l.lit).length;
export const gateOpen = () => litCount() >= G.lanterns.length;
export const exploredPct = () => G.floorCount ? Math.round(100 * G.exploredCount / G.floorCount) : 0;

export function say(text, seconds = 3.2) { G.message = text; G.messageT = seconds; }

export function newLevel(level, seed) {
  G.level = level;
  G.seed = seed;
  G.spec = levelSpec(level);
  G.maze = generateMaze(G.spec.cols, G.spec.rows, seed * 7919 + level * 104729);
  const placed = placeLandmarks(G.maze, G.spec);
  G.start = placed.start; G.exit = placed.exit;
  G.lanterns = placed.lanterns; G.solution = placed.solution;
  G.explored = new Uint8Array(G.maze.tw * G.maze.th);
  G.exploredCount = 0; G.exploredTiles = 0;
  G.floorCount = 0;
  for (const v of G.maze.tiles) if (v === 0) G.floorCount++;
  G.player = { x: G.start.x + 0.5, y: G.start.y + 0.5, vx: 0, vy: 0, face: 1, moving: false, invuln: 0 };
  G.wisps = placed.wisps.map((w, i) => ({
    x: w.x + 0.5, y: w.y + 0.5, path: [], repath: i * 0.23, wobble: i * 1.7, home: { ...w },
  }));
  const rng = makeRng(seed * 31 + level);
  G.fireflies = Array.from({ length: 42 }, () => ({
    x: rng() * G.maze.tw, y: rng() * G.maze.th, p: rng() * Math.PI * 2, s: 0.4 + rng() * 0.9,
  }));
  G.particles = []; G.trail = []; G.path = []; G.pathTarget = null;
  G.time = 0; G.steps = 0; G.distance = 0; G.hearts = 3;
  G.stamina = 100; G.oil = 100; G.flare = 0; G.flareCd = 0;
  G.started = false; G.mapOverlay = false; G.shake = 0;
  reveal(G.player.x, G.player.y, 3.4);
}

export function startRun(seed = G.seed) {
  G.totalTime = 0; G.score = 0;
  newLevel(1, seed);
  G.phase = 'play';
  say('Light every star-lantern, then run for the gate.', 4);
}

export function reveal(cx, cy, radius) {
  const m = G.maze;
  const r = Math.ceil(radius);
  for (let y = Math.floor(cy) - r; y <= Math.floor(cy) + r; y++) {
    for (let x = Math.floor(cx) - r; x <= Math.floor(cx) + r; x++) {
      if (x < 0 || y < 0 || x >= m.tw || y >= m.th) continue;
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > radius) continue;
      const i = y * m.tw + x;
      if (!G.explored[i]) {
        G.explored[i] = 1; G.exploredTiles++;
        if (m.tiles[i] === 0) G.exploredCount++;
      }
    }
  }
}

export function burst(x, y, colour, n = 22, speed = 2.6) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    G.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7,
      life: 0.7 + Math.random() * 0.8, age: 0, colour, size: 0.05 + Math.random() * 0.09 });
  }
}

// Circle-vs-wall-tiles collision, axis separated so you slide along hedges.
function moveActor(a, dx, dy, radius) {
  const m = G.maze;
  const hit = (x, y) => {
    for (let ty = Math.floor(y - radius); ty <= Math.floor(y + radius); ty++) {
      for (let tx = Math.floor(x - radius); tx <= Math.floor(x + radius); tx++) {
        if (!isWall(m, tx, ty)) continue;
        const cx = Math.max(tx, Math.min(x, tx + 1));
        const cy = Math.max(ty, Math.min(y, ty + 1));
        if (Math.hypot(x - cx, y - cy) < radius) return true;
      }
    }
    return false;
  };
  let bumped = false;
  if (dx && !hit(a.x + dx, a.y)) a.x += dx; else if (dx) bumped = true;
  if (dy && !hit(a.x, a.y + dy)) a.y += dy; else if (dy) bumped = true;
  return bumped;
}

function followPath(a, path, speed, dt, radius) {
  if (!path.length) return true;
  const target = path[0];
  const tx = target.x + 0.5, ty = target.y + 0.5;
  const dx = tx - a.x, dy = ty - a.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.09) { path.shift(); return path.length === 0; }
  const step = Math.min(d, speed * dt);
  moveActor(a, dx / d * step, dy / d * step, radius);
  return false;
}

export function clickToWalk(tile) {
  if (G.phase !== 'play' || !tile || isWall(G.maze, tile.x, tile.y)) return false;
  const from = { x: Math.floor(G.player.x), y: Math.floor(G.player.y) };
  const path = findPath(G.maze, from.x, from.y, tile.x, tile.y);
  if (!path || path.length < 2) return false;
  G.path = path.slice(1);
  G.pathTarget = { ...tile };
  G.started = true;
  sfx.click();
  return true;
}

export function castFlare() {
  if (G.phase !== 'play' || G.flareCd > 0) return false;
  if (G.oil < 25) { say('Not enough lantern oil for a flare. Light a star-lantern.'); sfx.locked(); return false; }
  G.oil -= 25; G.flare = 2.6; G.flareCd = 1.2; G.started = true;
  reveal(G.player.x, G.player.y, 8.5);
  burst(G.player.x, G.player.y, '#ffc460', 30, 3.4);
  sfx.flare();
  return true;
}

function hurt(wisp) {
  G.hearts -= 1;
  G.time += 5;
  G.player.invuln = 2.2;
  G.shake = 0.45;
  burst(G.player.x, G.player.y, '#b79cff', 26, 3);
  sfx.hurt();
  // The wisp recoils to its haunt so one touch cannot chain into three.
  wisp.x = wisp.home.x + 0.5; wisp.y = wisp.home.y + 0.5; wisp.path = [];
  if (G.hearts <= 0) {
    G.phase = 'over';
    sfx.lose();
    say('The wisps snuffed your lantern out.', 6);
  } else {
    say(`A wisp grazed you! +5s — ${G.hearts} heart${G.hearts === 1 ? '' : 's'} left.`);
  }
}

function winLevel() {
  const par = G.spec.par;
  const timeBonus = Math.max(0, Math.round((par - G.time) * 12));
  const exploreBonus = exploredPct() * 4;
  const heartBonus = G.hearts * 150;
  const gained = 600 + timeBonus + exploreBonus + heartBonus + litCount() * 200;
  G.score += gained;
  G.totalTime += G.time;
  const stars = G.time <= par * 0.75 && G.hearts === 3 ? 3 : G.time <= par * 1.15 ? 2 : 1;
  G.lastWin = { level: G.level, name: G.spec.name, time: G.time, steps: G.steps,
    explored: exploredPct(), hearts: G.hearts, gained, score: G.score, stars, par };
  G.phase = 'win';
  burst(G.exit.x + 0.5, G.exit.y + 0.5, '#7fe8b0', 60, 4);
  burst(G.player.x, G.player.y, '#ffc460', 40, 3.4);
  sfx.win();
  if (!G.best || G.score > G.best.score) {
    G.best = { score: G.score, level: G.level };
    try { localStorage.setItem('lanternfall-best', JSON.stringify(G.best)); } catch { /* file:// */ }
  }
}

export function update(dt) {
  G.t += dt;
  if (G.messageT > 0) G.messageT -= dt;
  if (G.shake > 0) G.shake -= dt;
  for (const p of G.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 1.6 * dt;
    p.vx *= (1 - 1.8 * dt);
  }
  G.particles = G.particles.filter((p) => p.age < p.life);
  if (G.phase !== 'play') return;

  const p = G.player;
  if (p.invuln > 0) p.invuln -= dt;
  if (G.flare > 0) G.flare -= dt;
  if (G.flareCd > 0) G.flareCd -= dt;
  if (G.bumpCd > 0) G.bumpCd -= dt;

  let dx = (G.keys.has('right') ? 1 : 0) - (G.keys.has('left') ? 1 : 0);
  let dy = (G.keys.has('down') ? 1 : 0) - (G.keys.has('up') ? 1 : 0);
  const sprinting = (G.keys.has('shift')) && G.stamina > 1 && (dx || dy || G.path.length);
  if (dx || dy) { G.path = []; G.pathTarget = null; G.started = true; }
  const speed = sprinting ? 7.6 : 5.3;
  const before = { x: p.x, y: p.y };
  if (dx || dy) {
    const len = Math.hypot(dx, dy);
    const bumped = moveActor(p, dx / len * speed * dt, dy / len * speed * dt, 0.31);
    if (bumped && G.bumpCd <= 0) { sfx.bump(); G.bumpCd = 0.35; }
    if (dx) p.face = Math.sign(dx);
  } else if (G.path.length) {
    if (followPath(p, G.path, speed, dt, 0.31)) G.pathTarget = null;
    p.face = p.x >= before.x ? 1 : -1;
  }
  const moved = Math.hypot(p.x - before.x, p.y - before.y);
  p.moving = moved > 0.001;
  if (p.moving) {
    G.distance += moved;
    G.steps = Math.floor(G.distance * 2);          // counted in half-tiles = strides
    G.stepAcc += moved;
    if (G.stepAcc > 0.55) { G.stepAcc = 0; sfx.step(); }
    G.trail.push({ x: p.x, y: p.y, age: 0 });
    if (G.trail.length > 240) G.trail.shift();
  }
  for (const t of G.trail) t.age += dt;
  G.trail = G.trail.filter((t) => t.age < 14);
  G.stamina = Math.max(0, Math.min(100, G.stamina + (sprinting && p.moving ? -34 : 22) * dt));
  G.oil = Math.min(100, G.oil + 1.6 * dt);
  if (G.started) G.time += dt;
  reveal(p.x, p.y, G.flare > 0 ? 7.5 : 3.4);

  // Star-lanterns
  for (const l of G.lanterns) {
    if (!l.lit && Math.hypot(p.x - (l.x + 0.5), p.y - (l.y + 0.5)) < 0.72) {
      l.lit = true;
      G.oil = 100;
      burst(l.x + 0.5, l.y + 0.5, '#ffc460', 34, 3);
      sfx.lantern();
      if (gateOpen()) { say('Every lantern is lit — the exit gate is OPEN! Run!'); sfx.unlock(); }
      else say(`Star-lantern lit (${litCount()}/${G.lanterns.length}). Oil refilled.`);
    }
  }
  // Exit gate
  if (Math.floor(p.x) === G.exit.x && Math.floor(p.y) === G.exit.y) {
    if (gateOpen()) { winLevel(); return; }
    if (G.bumpCd <= 0) {
      say(`The gate is barred. Light ${G.lanterns.length - litCount()} more star-lantern(s) first.`);
      sfx.locked(); G.bumpCd = 1.4;
    }
  }
  // Wisps hunt by A* when close, drift home when far.
  for (const w of G.wisps) {
    w.wobble += dt * 3;
    w.repath -= dt;
    const distP = Math.hypot(p.x - w.x, p.y - w.y);
    if (w.repath <= 0) {
      w.repath = 0.65;
      const target = distP < 10
        ? { x: Math.floor(p.x), y: Math.floor(p.y) }
        : w.home;
      w.path = (findPath(G.maze, Math.floor(w.x), Math.floor(w.y), target.x, target.y) || []).slice(1);
    }
    followPath(w, w.path, 2.45 + G.level * 0.22, dt, 0.28);
    if (distP < 0.58 && p.invuln <= 0) hurt(w);
    if (G.phase !== 'play') return;
  }
}

export function onKey(code, down) {
  unlockAudio();
  const map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ShiftLeft: 'shift', ShiftRight: 'shift' };
  if (map[code]) { down ? G.keys.add(map[code]) : G.keys.delete(map[code]); return true; }
  if (!down) return false;
  if (code === 'Enter' || code === 'NumpadEnter') {
    if (G.phase === 'title' || G.phase === 'over') startRun(G.seed);
    else if (G.phase === 'win') { newLevel(G.level + 1, G.seed); G.phase = 'play'; say(`Level ${G.level} — ${G.spec.name}.`); }
    return true;
  }
  if (code === 'Space') { if (G.phase === 'play') castFlare(); else if (G.phase === 'title') startRun(G.seed); return true; }
  if (code === 'KeyP' || code === 'Escape') {
    if (G.phase === 'play') G.phase = 'pause';
    else if (G.phase === 'pause') G.phase = 'play';
    return true;
  }
  if (code === 'KeyM') { G.muted = toggleMute(); say(G.muted ? 'Sound off.' : 'Sound on.'); return true; }
  if (code === 'KeyR' && (G.phase === 'play' || G.phase === 'pause' || G.phase === 'over')) {
    newLevel(G.level, G.seed); G.phase = 'play'; say('Level restarted. The maze remembers nothing.');
    return true;
  }
  if (code === 'Tab' || code === 'KeyQ') { G.mapOverlay = !G.mapOverlay; return true; }
  return false;
}

export const fmtTime = (s) => {
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(1)}`;
};
