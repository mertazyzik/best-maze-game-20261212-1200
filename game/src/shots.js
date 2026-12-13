// Screenshot staging: ?shot=cover|title|map|win&seed=1 poses the real game
// (real maze, real explored map, real HUD) for the entry screenshots.
import { G, newLevel, reveal, say, exploredPct } from './game.js';

// Walk the solution path part-way, exploring as a player would, and leave
// the keeper standing there with the map filled in behind them.
function poseAlongSolution(fraction, radius) {
  const path = G.solution;
  let upto = Math.max(2, Math.floor(path.length * fraction));
  if (fraction > 0.4 && fraction < 0.7) {
    // Cover pose: stand near the middle of the maze, map filled behind you.
    let best = upto, bestD = 1e9;
    for (let i = Math.floor(path.length * 0.3); i < path.length * 0.78; i++) {
      const d = Math.hypot(path[i].x - G.maze.tw / 2, path[i].y - G.maze.th / 2);
      if (d < bestD) { bestD = d; best = i; }
    }
    upto = best + 1;
  }
  for (let i = 0; i < upto; i++) {
    reveal(path[i].x + 0.5, path[i].y + 0.5, radius);
    if (i % 2 === 0) G.trail.push({ x: path[i].x + 0.5, y: path[i].y + 0.5, age: (upto - i) * 0.18 });
  }
  // A couple of explored side-branches so the map looks honestly earned.
  for (const l of G.lanterns) reveal(l.x + 0.5, l.y + 0.5, 2.6);
  const here = path[upto - 1];
  G.player.x = here.x + 0.5;
  G.player.y = here.y + 0.5;
  G.player.face = 1;
  G.started = true;
}

export function stageShot(name, seed) {
  newLevel(1, seed);
  G.best = null;   // staged shots show a fresh keeper, not a test profile
  if (name === 'title') {
    G.phase = 'title';
    G.time = 0; G.steps = 0;
    return;
  }
  if (name === 'cover') {
    G.phase = 'play';
    poseAlongSolution(0.58, 4.5);
    G.lanterns[0].lit = true;
    if (G.lanterns[1]) G.lanterns[1].lit = true;
    G.time = 47.3; G.steps = 138; G.score = 0; G.hearts = 3;
    G.stamina = 78; G.oil = 64;
    say('Two lanterns lit — one more unbars the EXIT gate.', 30);
    return;
  }
  if (name === 'map') {
    G.phase = 'play';
    poseAlongSolution(0.82, 3.8);
    G.lanterns.forEach((l, i) => { l.lit = i < 2; });
    G.time = 68.9; G.steps = 204; G.oil = 82; G.stamina = 91;
    G.mapOverlay = true;
    return;
  }
  if (name === 'win') {
    G.phase = 'play';
    poseAlongSolution(1, 3.8);
    G.lanterns.forEach((l) => { l.lit = true; });
    G.player.x = G.exit.x + 0.5;
    G.player.y = G.exit.y + 0.5;
    G.time = 83.4; G.steps = 216; G.hearts = 3;
    const gained = 600 + Math.round((G.spec.par - G.time) * 12) + exploredPct() * 4 + 450 + 600;
    G.score = gained;
    G.lastWin = { level: 1, name: G.spec.name, time: G.time, steps: G.steps,
      explored: exploredPct(), hearts: 3, gained, score: gained, stars: 3, par: G.spec.par };
    G.phase = 'win';
  }
}
