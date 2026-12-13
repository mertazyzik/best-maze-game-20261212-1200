// LANTERNFALL bootstrap: canvas, input (keyboard + mouse), main loop.
import { W, H } from './config.js';
import { G, newLevel, startRun, update, onKey, clickToWalk, castFlare } from './game.js';
import { render, tileAtPixel } from './render.js';
import { stageShot } from './shots.js';
import { unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;
const shot = params.get('shot');

if (shot) stageShot(shot, seed);
else { newLevel(1, seed); G.phase = 'title'; }

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
  if (!e.repeat) onKey(e.code, true);
  else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) onKey(e.code, true);
});
window.addEventListener('keyup', (e) => onKey(e.code, false));
window.addEventListener('blur', () => G.keys.clear());

function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener('mousemove', (e) => {
  const p = canvasPoint(e);
  G.mouse.x = p.x; G.mouse.y = p.y;
  G.mouse.tile = tileAtPixel(p.x, p.y);
});
canvas.addEventListener('mousedown', (e) => {
  unlockAudio();
  const p = canvasPoint(e);
  if (G.phase === 'title') { startRun(seed); return; }
  if (G.phase === 'win' || G.phase === 'over') { onKey('Enter', true); return; }
  if (e.button === 2) { castFlare(); return; }
  if (e.button === 0) clickToWalk(tileAtPixel(p.x, p.y));
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
  for (let i = 0; i < steps; i++) update(dt / steps);
  render(canvas);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Playtest hook (also handy in devtools): inspect/drive the real game state.
window.__lantern = { G, startRun, newLevel, clickToWalk, castFlare, onKey };
