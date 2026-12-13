// LANTERNFALL rendering: hedge maze at night, lantern light, fog of war,
// and the parchment map in the side panel that fills as you explore.
import { W, H, HUD_H, MAZE_X, MAZE_Y, MAZE_W, MAZE_H, PANEL_X, PANEL_W, PANEL_Y, COL } from './config.js';
import { G, litCount, gateOpen, exploredPct, fmtTime } from './game.js';
import { tileHash } from './random.js';

let ctx = null;
export const tileSize = () => Math.min(MAZE_W / G.maze.tw, MAZE_H / G.maze.th);
export const mazeOrigin = () => {
  const ts = tileSize();
  return { x: MAZE_X + (MAZE_W - ts * G.maze.tw) / 2, y: MAZE_Y + (MAZE_H - ts * G.maze.th) / 2, ts };
};
export const tileAtPixel = (px, py) => {
  const { x, y, ts } = mazeOrigin();
  const tx = Math.floor((px - x) / ts), ty = Math.floor((py - y) / ts);
  return tx >= 0 && ty >= 0 && tx < G.maze.tw && ty < G.maze.th ? { x: tx, y: ty } : null;
};

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(str, x, y, size, colour = COL.ink, align = 'left', font = 'Georgia, serif', weight = '') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawBackdrop() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0a1a24');
  grad.addColorStop(0.55, '#07141c');
  grad.addColorStop(1, '#050d13');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // faint stars above the hedges
  for (let i = 0; i < 90; i++) {
    const sx = tileHash(G.seed, i, 7, 3) * W;
    const sy = tileHash(G.seed, i, 11, 4) * H;
    ctx.globalAlpha = 0.12 + 0.25 * Math.abs(Math.sin(G.t * 0.7 + i));
    ctx.fillStyle = '#cfe8ff';
    ctx.fillRect(sx, sy, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
}

// The static tile layer is cached offscreen and only redrawn when the
// explored map changes — per-tile gradients every frame would crawl.
let mazeCache = null;
let mazeCacheKey = '';

function drawMaze() {
  const { x: ox, y: oy, ts } = mazeOrigin();
  const m = G.maze;
  const revealAll = G.phase === 'title';
  const key = `${G.seed}|${G.level}|${G.exploredTiles}|${revealAll}`;
  if (key === mazeCacheKey && mazeCache) {
    ctx.drawImage(mazeCache, 0, 0);
  } else {
    if (!mazeCache) { mazeCache = document.createElement('canvas'); mazeCache.width = W; mazeCache.height = H; }
    const mainCtx = ctx;
    ctx = mazeCache.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    drawMazeTiles(ox, oy, ts, m, revealAll);
    ctx = mainCtx;
    mazeCacheKey = key;
    ctx.drawImage(mazeCache, 0, 0);
  }
  drawMazeDynamic(ox, oy, ts);
  return { ox, oy, ts };
}

function drawMazeTiles(ox, oy, ts, m, revealAll) {
  // panel shadow + frame
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 24;
  rr(ox - 8, oy - 8, ts * m.tw + 16, ts * m.th + 16, 14);
  ctx.fillStyle = '#0b1e22';
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = COL.line;
  ctx.lineWidth = 1.5;
  rr(ox - 8, oy - 8, ts * m.tw + 16, ts * m.th + 16, 14);
  ctx.stroke();

  for (let y = 0; y < m.th; y++) {
    for (let x = 0; x < m.tw; x++) {
      const i = y * m.tw + x;
      const wall = m.tiles[i] === 1;
      const seen = revealAll || G.explored[i];
      const px = ox + x * ts, py = oy + y * ts;
      const h1 = tileHash(m.seed, x, y, 1);
      const h2 = tileHash(m.seed, x, y, 2);
      if (!seen) {
        // Unexplored: deep night, only the faintest hedge silhouette.
        ctx.fillStyle = wall ? '#1a3336' : '#12262b';
        ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
        if (wall && h1 > 0.72) {
          ctx.fillStyle = 'rgba(110,170,150,0.34)';
          ctx.beginPath(); ctx.arc(px + ts * h2, py + ts * h1, ts * 0.16, 0, 7); ctx.fill();
        }
        continue;
      }
      if (!wall) {
        // Cobble path, warmer where the lantern has been.
        const checker = (x + y) % 2 === 0;
        ctx.fillStyle = checker ? '#23403c' : '#1f3835';
        ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 1.5, py + 1.5, ts - 3, ts - 3);
        if (h1 > 0.86) {  // tiny pale flowers in the cracks
          ctx.fillStyle = h2 > 0.5 ? '#e8d8ff' : '#ffd9a0';
          ctx.beginPath(); ctx.arc(px + ts * h2, py + ts * (1 - h2), 1.8, 0, 7); ctx.fill();
        }
      } else {
        // Hedge block: layered greens, mossy top, stone foot.
        ctx.fillStyle = '#122e28';
        ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
        const g = ctx.createLinearGradient(px, py, px, py + ts);
        g.addColorStop(0, h1 > 0.5 ? '#2c5f46' : '#27573f');
        g.addColorStop(0.75, '#1a4030');
        g.addColorStop(1, '#102a20');
        ctx.fillStyle = g;
        rr(px + 1, py + 1, ts - 2, ts - 2, ts * 0.28);
        ctx.fill();
        ctx.fillStyle = 'rgba(190,255,205,0.20)';
        rr(px + 2.5, py + 2, ts - 5, ts * 0.3, ts * 0.2);
        ctx.fill();
        for (let s = 0; s < 3; s++) {
          const hx = tileHash(m.seed, x, y, 10 + s), hy = tileHash(m.seed, x, y, 20 + s);
          ctx.fillStyle = s ? 'rgba(120,200,140,0.35)' : 'rgba(255,220,150,0.30)';
          ctx.beginPath(); ctx.arc(px + 3 + hx * (ts - 6), py + 3 + hy * (ts - 6), 1.5 + hx * 1.6, 0, 7); ctx.fill();
        }
      }
    }
  }

}

function drawMazeDynamic(ox, oy, ts) {
  // Breadcrumb trail of lantern light
  for (const t of G.trail) {
    ctx.globalAlpha = Math.max(0, 0.34 * (1 - t.age / 14));
    ctx.fillStyle = COL.gold;
    ctx.beginPath(); ctx.arc(ox + t.x * ts, oy + t.y * ts, ts * 0.09, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Click-to-walk route
  if (G.path.length) {
    ctx.strokeStyle = 'rgba(255,196,96,0.75)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([2, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ox + G.player.x * ts, oy + G.player.y * ts);
    for (const p of G.path) ctx.lineTo(ox + (p.x + 0.5) * ts, oy + (p.y + 0.5) * ts);
    ctx.stroke();
    ctx.setLineDash([]);
    if (G.pathTarget) {
      const tx = ox + (G.pathTarget.x + 0.5) * ts, ty = oy + (G.pathTarget.y + 0.5) * ts;
      ctx.strokeStyle = COL.gold;
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(tx, ty, ts * 0.32 + Math.sin(G.t * 5) * 2, 0, 7); ctx.stroke();
    }
  }
  // Hover tile (mouse affordance)
  if (G.phase === 'play' && G.mouse.tile && !G.mapOverlay) {
    const { x, y } = G.mouse.tile;
    if (G.maze.tiles[y * G.maze.tw + x] === 0) {
      ctx.strokeStyle = 'rgba(255,227,163,0.55)';
      ctx.lineWidth = 1.6;
      rr(ox + x * ts + 2, oy + y * ts + 2, ts - 4, ts - 4, 5);
      ctx.stroke();
    }
  }
}

function glowCircle(x, y, r, colour, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawExit(ox, oy, ts) {
  const ex = ox + (G.exit.x + 0.5) * ts;
  const ey = oy + (G.exit.y + 0.5) * ts;
  const open = gateOpen();
  const pulse = 0.75 + 0.25 * Math.sin(G.t * 3.2);
  // Beacon column so the way out is always worth finding
  const beam = ctx.createLinearGradient(0, ey - ts * 4.4, 0, ey);
  beam.addColorStop(0, 'rgba(127,232,176,0)');
  beam.addColorStop(1, open ? `rgba(127,232,176,${0.34 * pulse})` : 'rgba(127,232,176,0.10)');
  ctx.fillStyle = beam;
  ctx.fillRect(ex - ts * 0.42, ey - ts * 4.4, ts * 0.84, ts * 4.4);
  glowCircle(ex, ey, ts * (open ? 2.6 : 2.0), open ? 'rgba(127,232,176,0.9)' : 'rgba(110,200,165,0.85)', 0.62 * pulse);
  // Stone arch + gate
  ctx.fillStyle = '#3d4a4c';
  rr(ex - ts * 0.62, ey - ts * 0.72, ts * 0.24, ts * 1.3, 4); ctx.fill();
  rr(ex + ts * 0.38, ey - ts * 0.72, ts * 0.24, ts * 1.3, 4); ctx.fill();
  ctx.fillStyle = '#54676a';
  rr(ex - ts * 0.7, ey - ts * 0.86, ts * 1.4, ts * 0.3, 6); ctx.fill();
  ctx.fillStyle = open ? '#b8ffd4' : '#22443a';
  rr(ex - ts * 0.38, ey - ts * 0.56, ts * 0.76, ts * 1.14, ts * 0.3); ctx.fill();
  if (!open) {
    ctx.strokeStyle = '#10181c';
    ctx.lineWidth = Math.max(2, ts * 0.09);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(ex + i * ts * 0.24, ey - ts * 0.56); ctx.lineTo(ex + i * ts * 0.24, ey + ts * 0.58); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(ex - ts * 0.38, ey); ctx.lineTo(ex + ts * 0.38, ey); ctx.stroke();
  }
  // EXIT sign
  ctx.fillStyle = 'rgba(5,18,16,0.88)';
  rr(ex - 30, ey - ts * 1.52, 60, 21, 6); ctx.fill();
  ctx.strokeStyle = open ? COL.exit : 'rgba(127,232,176,0.45)';
  ctx.lineWidth = 1.2; rr(ex - 30, ey - ts * 1.52, 60, 21, 6); ctx.stroke();
  text(open ? 'EXIT ▸' : 'EXIT 🔒', ex, ey - ts * 1.52 + 11, 12.5, open ? COL.exit : '#8fb8a4', 'center', 'Georgia, serif', 'bold');
}

function drawLanternPost(x, y, ts, lit) {
  const bob = Math.sin(G.t * 2.4 + x) * 1.6;
  if (lit) glowCircle(x, y - ts * 0.28 + bob, ts * 1.7, 'rgba(255,196,96,0.9)', 0.55);
  else glowCircle(x, y - ts * 0.28 + bob, ts * 0.95, 'rgba(255,196,96,0.8)', 0.34 + 0.12 * Math.sin(G.t * 4 + x));
  ctx.strokeStyle = '#2a1d12';
  ctx.lineWidth = Math.max(2.4, ts * 0.11);
  ctx.beginPath(); ctx.moveTo(x, y + ts * 0.42); ctx.lineTo(x, y - ts * 0.12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - ts * 0.12); ctx.quadraticCurveTo(x + ts * 0.3, y - ts * 0.34, x + ts * 0.18, y - ts * 0.16 + bob); ctx.stroke();
  const lx = x + ts * 0.18, ly = y - ts * 0.02 + bob;
  ctx.fillStyle = lit ? '#ffe9b0' : '#8a6a3a';
  rr(lx - ts * 0.17, ly - ts * 0.24, ts * 0.34, ts * 0.44, 4); ctx.fill();
  ctx.strokeStyle = '#241708'; ctx.lineWidth = 1.6;
  rr(lx - ts * 0.17, ly - ts * 0.24, ts * 0.34, ts * 0.44, 4); ctx.stroke();
  ctx.fillStyle = lit ? '#fff7dd' : '#5d4a2c';
  ctx.beginPath(); ctx.arc(lx, ly - ts * 0.02, ts * 0.1, 0, 7); ctx.fill();
  if (lit) text('★', lx, ly - ts * 0.52, ts * 0.5, COL.gold, 'center');
}

function drawPlayer(ox, oy, ts) {
  const p = G.player;
  const x = ox + p.x * ts, y = oy + p.y * ts;
  const bob = p.moving ? Math.abs(Math.sin(G.t * 11)) * ts * 0.07 : Math.sin(G.t * 2.2) * ts * 0.025;
  const blink = p.invuln > 0 && Math.floor(G.t * 12) % 2 === 0;
  // lantern light pool
  glowCircle(x, y, ts * (G.flare > 0 ? 6.4 : 3.6), 'rgba(255,190,90,0.95)', G.flare > 0 ? 0.5 : 0.38);
  ctx.save();
  if (blink) ctx.globalAlpha = 0.35;
  // gold ring so the keeper always reads at a glance
  ctx.strokeStyle = 'rgba(255,196,96,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(x, y + ts * 0.38, ts * 0.46, ts * 0.2, 0, 0, 7); ctx.stroke();
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(x, y + ts * 0.36, ts * 0.3, ts * 0.12, 0, 0, 7); ctx.fill();
  // cloak
  const cloak = ctx.createLinearGradient(x, y - ts * 0.5, x, y + ts * 0.42);
  cloak.addColorStop(0, '#c95f38');
  cloak.addColorStop(1, '#7e3320');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(x, y - ts * 0.52 - bob);
  ctx.quadraticCurveTo(x + ts * 0.42, y - ts * 0.05 - bob, x + ts * 0.34, y + ts * 0.4);
  ctx.quadraticCurveTo(x, y + ts * 0.52, x - ts * 0.34, y + ts * 0.4);
  ctx.quadraticCurveTo(x - ts * 0.42, y - ts * 0.05 - bob, x, y - ts * 0.52 - bob);
  ctx.fill();
  // hood + face
  ctx.fillStyle = '#a34a2c';
  ctx.beginPath(); ctx.arc(x, y - ts * 0.34 - bob, ts * 0.27, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(x + p.face * ts * 0.05, y - ts * 0.3 - bob, ts * 0.17, 0, 7); ctx.fill();
  ctx.fillStyle = '#33241a';
  ctx.beginPath(); ctx.arc(x + p.face * ts * 0.12, y - ts * 0.32 - bob, ts * 0.035, 0, 7); ctx.fill();
  // scarf
  ctx.fillStyle = '#ffc460';
  rr(x - ts * 0.2, y - ts * 0.16 - bob, ts * 0.4, ts * 0.13, 4); ctx.fill();
  // hand lantern, swinging as you walk
  const swing = Math.sin(G.t * (p.moving ? 8 : 2.4)) * ts * 0.09;
  const lx = x + p.face * ts * 0.46, ly = y + ts * 0.08 + swing;
  ctx.strokeStyle = '#f2c99a'; ctx.lineWidth = Math.max(2, ts * 0.1); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + p.face * ts * 0.2, y - ts * 0.02 - bob); ctx.lineTo(lx, ly - ts * 0.16); ctx.stroke();
  glowCircle(lx, ly, ts * 1.15, 'rgba(255,210,110,1)', 0.75);
  ctx.fillStyle = '#ffe9b0';
  rr(lx - ts * 0.15, ly - ts * 0.2, ts * 0.3, ts * 0.4, 4); ctx.fill();
  ctx.strokeStyle = '#241708'; ctx.lineWidth = 1.8;
  rr(lx - ts * 0.15, ly - ts * 0.2, ts * 0.3, ts * 0.4, 4); ctx.stroke();
  ctx.fillStyle = '#fff7dd';
  ctx.beginPath(); ctx.arc(lx, ly, ts * 0.085, 0, 7); ctx.fill();
  ctx.restore();
  // compass needle toward the current objective
  if (G.phase === 'play') {
    const target = gateOpen() ? G.exit
      : G.lanterns.filter((l) => !l.lit).sort((a, b) =>
          Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(p.x - b.x, p.y - b.y))[0];
    if (target) {
      const a = Math.atan2(target.y + 0.5 - p.y, target.x + 0.5 - p.x);
      const nx = x + Math.cos(a) * ts * 0.85, ny = y - ts * 0.78 + Math.sin(a) * ts * 0.3;
      ctx.save();
      ctx.translate(nx, ny); ctx.rotate(a);
      ctx.fillStyle = gateOpen() ? COL.exit : COL.gold;
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
}

function drawWisp(w, ox, oy, ts) {
  const x = ox + w.x * ts;
  const y = oy + w.y * ts + Math.sin(w.wobble) * ts * 0.12;
  glowCircle(x, y, ts * 1.5, 'rgba(150,110,255,0.9)', 0.42);
  const body = ctx.createLinearGradient(x, y - ts * 0.5, x, y + ts * 0.55);
  body.addColorStop(0, 'rgba(216,196,255,0.96)');
  body.addColorStop(1, 'rgba(110,80,220,0.55)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(x, y - ts * 0.52);
  ctx.quadraticCurveTo(x + ts * 0.4, y - ts * 0.2, x + ts * 0.3, y + ts * 0.3);
  for (let i = 0; i < 4; i++) {
    const fx = x + ts * 0.3 - i * ts * 0.2;
    ctx.quadraticCurveTo(fx - ts * 0.1, y + ts * (0.58 + 0.1 * Math.sin(w.wobble + i)), fx - ts * 0.2, y + ts * 0.3);
  }
  ctx.quadraticCurveTo(x - ts * 0.4, y - ts * 0.2, x, y - ts * 0.52);
  ctx.fill();
  ctx.fillStyle = '#241243';
  ctx.beginPath(); ctx.arc(x - ts * 0.13, y - ts * 0.14, ts * 0.07, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + ts * 0.13, y - ts * 0.14, ts * 0.07, 0, 7); ctx.fill();
  ctx.strokeStyle = '#241243'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(x, y + ts * 0.1, ts * 0.1, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
}

function drawWorld() {
  const { ox, oy, ts } = drawMaze();
  // start marker
  const sx = ox + (G.start.x + 0.5) * ts, sy = oy + (G.start.y + 0.5) * ts;
  ctx.strokeStyle = 'rgba(233,226,207,0.5)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(sx, sy, ts * 0.34, 0, 7); ctx.stroke();
  text('START', sx, sy + ts * 0.62, 9.5, 'rgba(233,226,207,0.65)', 'center', 'Georgia, serif', 'bold');
  drawExit(ox, oy, ts);
  for (const l of G.lanterns) {
    if (G.phase === 'title' || G.explored[l.y * G.maze.tw + l.x]) {
      drawLanternPost(ox + (l.x + 0.5) * ts, oy + (l.y + 0.5) * ts, ts, l.lit);
    }
  }
  for (const f of G.fireflies) {
    const fx = ox + (f.x + Math.sin(G.t * f.s + f.p) * 0.6) * ts;
    const fy = oy + (f.y + Math.cos(G.t * f.s * 0.8 + f.p) * 0.6) * ts;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(G.t * 1.6 + f.p));
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath(); ctx.arc(fx, fy, 1.9, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const w of G.wisps) {
    if (G.phase === 'title' || G.explored[Math.floor(w.y) * G.maze.tw + Math.floor(w.x)]) drawWisp(w, ox, oy, ts);
  }
  drawPlayer(ox, oy, ts);
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(ox + p.x * ts, oy + p.y * ts, Math.max(1.4, p.size * ts), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Night vignette centred on the lantern (explored maze stays readable)
  if (G.phase !== 'title') {
    const px = ox + G.player.x * ts, py = oy + G.player.y * ts;
    const r = ts * (G.flare > 0 ? 15 : 10.5);
    const vg = ctx.createRadialGradient(px, py, r * 0.32, px, py, r);
    vg.addColorStop(0, 'rgba(3,8,14,0)');
    vg.addColorStop(1, 'rgba(3,8,14,0.36)');
    ctx.fillStyle = vg;
    ctx.fillRect(ox - 8, oy - 8, ts * G.maze.tw + 16, ts * G.maze.th + 16);
  }
}

function drawMinimap(x, y, w, h, big = false) {
  const m = G.maze;
  const ts = Math.min(w / m.tw, h / m.th);
  const ox = x + (w - ts * m.tw) / 2, oy = y + (h - ts * m.th) / 2;
  ctx.fillStyle = '#0a1a1e';
  rr(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = COL.line; ctx.lineWidth = 1.2;
  rr(x, y, w, h, 10); ctx.stroke();
  for (let ty = 0; ty < m.th; ty++) {
    for (let tx = 0; tx < m.tw; tx++) {
      const i = ty * m.tw + tx;
      if (!G.explored[i]) continue;   // map fills as you go
      ctx.fillStyle = m.tiles[i] === 1 ? '#2c5f46' : '#c9b98a';
      ctx.fillRect(ox + tx * ts, oy + ty * ts, ts + 0.4, ts + 0.4);
    }
  }
  const dot = (tx, ty, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(ox + (tx + 0.5) * ts, oy + (ty + 0.5) * ts, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1; ctx.stroke();
  };
  dot(G.start.x, G.start.y, '#e9e2cf', big ? 5 : 3.4);
  for (const l of G.lanterns) if (l.lit || G.explored[l.y * m.tw + l.x]) dot(l.x, l.y, l.lit ? COL.gold : '#8a6a3a', big ? 6 : 4);
  dot(G.exit.x, G.exit.y, COL.exit, big ? 7 : 4.6);
  text('EXIT', ox + (G.exit.x + 0.5) * ts, oy + (G.exit.y + 0.5) * ts - (big ? 14 : 10),
    big ? 13 : 9.5, COL.exit, 'center', 'Georgia, serif', 'bold');
  // player: pulsing gold ring
  const px = ox + G.player.x * ts, py = oy + G.player.y * ts;
  ctx.strokeStyle = COL.gold; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, (big ? 8 : 5.5) + Math.sin(G.t * 5) * 1.4, 0, 7); ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(px, py, big ? 4 : 2.8, 0, 7); ctx.fill();
}

function bar(x, y, w, frac, colour, label) {
  text(label, x, y + 6, 11, COL.dim, 'left', 'Georgia, serif', 'bold');
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  rr(x + 58, y, w - 58, 11, 5); ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.01) { rr(x + 58, y, (w - 58) * Math.max(0.03, frac), 11, 5); ctx.fill(); }
}

function drawPanel() {
  const x = PANEL_X, y = PANEL_Y, w = PANEL_W;
  ctx.fillStyle = COL.panel;
  rr(x, y, w, MAZE_H, 14); ctx.fill();
  ctx.strokeStyle = COL.line; ctx.lineWidth = 1.4;
  rr(x, y, w, MAZE_H, 14); ctx.stroke();
  text('✦  YOUR MAP', x + w / 2, y + 24, 19, COL.goldSoft, 'center', 'Georgia, serif', 'bold');
  text('it fills in as your lantern explores', x + w / 2, y + 45, 12.5, COL.dim, 'center');
  drawMinimap(x + 16, y + 58, w - 32, 182);
  text(`EXPLORED  ${exploredPct()}%`, x + w / 2, y + 262, 16, COL.ink, 'center', 'Georgia, serif', 'bold');
  // explored progress
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  rr(x + 22, y + 276, w - 44, 9, 4); ctx.fill();
  ctx.fillStyle = COL.gold;
  if (exploredPct() > 0) { rr(x + 22, y + 276, (w - 44) * exploredPct() / 100, 9, 4); ctx.fill(); }

  let cy = y + 304;
  text('OBJECTIVE', x + 22, cy, 12, COL.dim, 'left', 'Georgia, serif', 'bold');
  cy += 22;
  for (let i = 0; i < G.lanterns.length; i++) {
    const lit = G.lanterns[i].lit;
    text(lit ? '★' : '☆', x + 30, cy, 19, lit ? COL.gold : '#6d7f78', 'center');
    text(`Star-lantern ${i + 1}`, x + 48, cy, 14.5, lit ? COL.ink : COL.dim);
    text(lit ? 'LIT' : 'dark', x + w - 22, cy, 12, lit ? COL.gold : '#6d7f78', 'right', 'Georgia, serif', 'bold');
    cy += 22;
  }
  text(gateOpen() ? '▸' : '🔒', x + 30, cy, 15, gateOpen() ? COL.exit : '#6d7f78', 'center');
  text('Reach the EXIT gate', x + 48, cy, 14.5, gateOpen() ? COL.exit : COL.dim);
  text(gateOpen() ? 'OPEN' : 'barred', x + w - 22, cy, 12, gateOpen() ? COL.exit : '#6d7f78', 'right', 'Georgia, serif', 'bold');
  cy += 30;
  // hearts
  text('HEARTS', x + 22, cy + 6, 11, COL.dim, 'left', 'Georgia, serif', 'bold');
  for (let i = 0; i < 3; i++) text(i < G.hearts ? '♥' : '♡', x + 96 + i * 26, cy + 6, 21, i < G.hearts ? '#ff8a7a' : '#54655f', 'center');
  cy += 26;
  bar(x + 22, cy, w - 44, G.stamina / 100, '#7fe8b0', 'SPRINT');
  cy += 22;
  bar(x + 22, cy, w - 44, G.oil / 100, COL.gold, 'OIL');
  cy += 32;
  ctx.strokeStyle = 'rgba(255,196,96,0.18)';
  ctx.beginPath(); ctx.moveTo(x + 22, cy - 12); ctx.lineTo(x + w - 22, cy - 12); ctx.stroke();
  const controls = [
    ['WASD / ←↑↓→', 'walk'], ['Click maze', 'path-walk there'],
    ['SHIFT', 'sprint'], ['SPACE / right-click', 'lantern flare'],
    ['TAB', 'big map'], ['P pause · M mute · R retry', ''],
  ];
  for (const [k, v] of controls) {
    text(k, x + 22, cy, 12.5, COL.goldSoft, 'left', 'Georgia, serif', 'bold');
    text(v, x + w - 22, cy, 12.5, COL.dim, 'right');
    cy += 18.5;
  }
}

function drawHud() {
  ctx.fillStyle = 'rgba(7,18,24,0.92)';
  ctx.fillRect(0, 0, W, HUD_H);
  ctx.strokeStyle = COL.line; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, HUD_H); ctx.lineTo(W, HUD_H); ctx.stroke();
  text('🏮 LANTERNFALL', 24, HUD_H / 2, 25, COL.goldSoft, 'left', 'Georgia, serif', 'bold');
  text(`Level ${G.level} · ${G.spec.name}`, 252, HUD_H / 2, 15, COL.dim);
  const stat = (label, value, x, colour = COL.ink) => {
    text(label, x, 18, 10.5, COL.dim, 'center', 'Georgia, serif', 'bold');
    text(value, x, 42, 21, colour, 'center', 'Georgia, serif', 'bold');
  };
  stat('TIME', fmtTime(G.time), 640, G.time > G.spec.par ? COL.danger : COL.ink);
  stat('STEPS', String(G.steps), 742);
  stat('LANTERNS', `${litCount()} / ${G.lanterns.length}`, 856, gateOpen() ? COL.exit : COL.gold);
  stat('MAP', `${exploredPct()}%`, 956);
  stat('SCORE', String(G.score), 1052, COL.goldSoft);
  stat(G.muted ? 'MUTED' : 'PAR', G.muted ? 'M' : fmtTime(G.spec.par), 1180, COL.dim);
  if (G.messageT > 0 && G.phase === 'play') {
    ctx.globalAlpha = Math.min(1, G.messageT);
    const w = Math.min(760, 30 + G.message.length * 8.4);
    ctx.fillStyle = 'rgba(6,16,20,0.88)';
    rr(MAZE_X + MAZE_W / 2 - w / 2, MAZE_Y + 12, w, 36, 10); ctx.fill();
    ctx.strokeStyle = COL.line; rr(MAZE_X + MAZE_W / 2 - w / 2, MAZE_Y + 12, w, 36, 10); ctx.stroke();
    text(G.message, MAZE_X + MAZE_W / 2, MAZE_Y + 31, 16.5, COL.goldSoft, 'center');
    ctx.globalAlpha = 1;
  }
}

function overlayCard(w, h) {
  ctx.fillStyle = 'rgba(4,10,15,0.58)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 40;
  ctx.fillStyle = 'rgba(9,24,28,0.96)';
  rr(x, y, w, h, 20); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = COL.line; ctx.lineWidth = 1.6;
  rr(x, y, w, h, 20); ctx.stroke();
  return { x, y };
}

function drawTitle() {
  const { x, y } = overlayCard(660, 500);
  const cx = W / 2;
  text('🏮', cx, y + 58, 44, COL.gold, 'center');
  text('LANTERNFALL', cx, y + 118, 58, COL.goldSoft, 'center', 'Georgia, serif', 'bold');
  text('a maze that remembers your light', cx, y + 156, 19, COL.dim, 'center');
  const lines = [
    'Light every ★ star-lantern to unbar the EXIT gate,',
    'then escape the hedge maze before the wisps',
    'snuff your three hearts out.',
    '',
    'Your parchment map fills in as you explore.',
    'Every run is timed and every stride is counted.',
  ];
  lines.forEach((l, i) => text(l, cx, y + 202 + i * 27, 17.5, COL.ink, 'center'));
  const pulse = 0.72 + 0.28 * Math.sin(G.t * 4);
  ctx.globalAlpha = pulse;
  text('PRESS ENTER  ·  or click to begin', cx, y + 402, 21, COL.gold, 'center', 'Georgia, serif', 'bold');
  ctx.globalAlpha = 1;
  text('WASD / arrows walk · click path-walks · SHIFT sprint · SPACE flare · TAB map',
    cx, y + 440, 13.5, COL.dim, 'center');
  if (G.best) text(`Best score so far: ${G.best.score} (reached level ${G.best.level})`, cx, y + 468, 13.5, COL.goldSoft, 'center');
  void x;
}

function drawWin() {
  const w = G.lastWin;
  const { y } = overlayCard(600, 470);
  const cx = W / 2;
  text('✦  YOU ESCAPED  ✦', cx, y + 56, 40, COL.exit, 'center', 'Georgia, serif', 'bold');
  text(`Level ${w.level} — ${w.name}`, cx, y + 96, 18, COL.dim, 'center');
  text('★'.repeat(w.stars) + '☆'.repeat(3 - w.stars), cx, y + 140, 42, COL.gold, 'center');
  const rows = [
    ['Escape time', `${fmtTime(w.time)}  (par ${fmtTime(w.par)})`],
    ['Strides counted', String(w.steps)],
    ['Map explored', `${w.explored}%`],
    ['Hearts left', '♥'.repeat(w.hearts)],
    ['Level score', `+${w.gained}`],
    ['Total score', String(w.score)],
  ];
  rows.forEach(([k, v], i) => {
    text(k, cx - 190, y + 196 + i * 34, 17, COL.dim);
    text(v, cx + 190, y + 196 + i * 34, 18, COL.ink, 'right', 'Georgia, serif', 'bold');
  });
  const pulse = 0.72 + 0.28 * Math.sin(G.t * 4);
  ctx.globalAlpha = pulse;
  text(`PRESS ENTER — level ${w.level + 1} is darker`, cx, y + 428, 20, COL.gold, 'center', 'Georgia, serif', 'bold');
  ctx.globalAlpha = 1;
}

function drawOver() {
  const { y } = overlayCard(580, 340);
  const cx = W / 2;
  text('THE LIGHT WENT OUT', cx, y + 72, 38, COL.wisp, 'center', 'Georgia, serif', 'bold');
  text('The wisps drank your lantern dry in the hedges.', cx, y + 118, 17.5, COL.ink, 'center');
  text(`Level ${G.level} · time ${fmtTime(G.time)} · ${G.steps} strides · map ${exploredPct()}% · score ${G.score}`,
    cx, y + 162, 16.5, COL.dim, 'center');
  text('Tip: a SPACE flare reveals the maze — and wisps recoil after one touch.', cx, y + 202, 15, COL.goldSoft, 'center');
  const pulse = 0.72 + 0.28 * Math.sin(G.t * 4);
  ctx.globalAlpha = pulse;
  text('PRESS ENTER to light it again', cx, y + 272, 20, COL.gold, 'center', 'Georgia, serif', 'bold');
  ctx.globalAlpha = 1;
}

function drawMapOverlay() {
  ctx.fillStyle = 'rgba(4,10,15,0.72)';
  ctx.fillRect(0, 0, W, H);
  const w = 860, h = 600, x = W / 2 - w / 2, y = H / 2 - h / 2;
  ctx.fillStyle = 'rgba(9,24,28,0.97)';
  rr(x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = COL.line; ctx.lineWidth = 1.6;
  rr(x, y, w, h, 20); ctx.stroke();
  text('✦  THE MAP SO FAR', W / 2, y + 40, 30, COL.goldSoft, 'center', 'Georgia, serif', 'bold');
  text(`${exploredPct()}% explored · ${litCount()}/${G.lanterns.length} lanterns lit · time ${fmtTime(G.time)} · ${G.steps} strides`,
    W / 2, y + 72, 16, COL.dim, 'center');
  drawMinimap(x + 60, y + 94, w - 120, h - 170, true);
  text('Dark parchment is still unexplored — TAB to return to the maze', W / 2, y + h - 34, 15, COL.dim, 'center');
}

export function render(canvas) {
  ctx = canvas.getContext('2d');
  drawBackdrop();
  ctx.save();
  if (G.shake > 0) {
    const s = G.shake * 14;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawWorld();
  ctx.restore();
  drawPanel();
  drawHud();
  if (G.phase === 'title') drawTitle();
  else if (G.phase === 'win') drawWin();
  else if (G.phase === 'over') drawOver();
  else if (G.phase === 'pause') {
    const { y } = overlayCard(460, 230);
    text('PAUSED', W / 2, y + 78, 40, COL.goldSoft, 'center', 'Georgia, serif', 'bold');
    text(`Time ${fmtTime(G.time)} · ${G.steps} strides · map ${exploredPct()}%`, W / 2, y + 128, 17, COL.ink, 'center');
    text('P to resume · R to restart the level', W / 2, y + 172, 15.5, COL.dim, 'center');
  }
  if (G.mapOverlay && G.phase === 'play') drawMapOverlay();
}
