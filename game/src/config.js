// LANTERNFALL — shared layout constants (1280x720 stage).
export const W = 1280;
export const H = 720;
export const HUD_H = 62;                 // top bar: title, timer, steps, lanterns
export const MAZE_X = 22;                // maze panel origin
export const MAZE_Y = HUD_H + 14;
export const MAZE_W = 884;               // maze panel size
export const MAZE_H = H - MAZE_Y - 16;
export const PANEL_X = MAZE_X + MAZE_W + 16;   // side panel: map that fills in
export const PANEL_W = W - PANEL_X - 22;
export const PANEL_Y = MAZE_Y;
export const PANEL_H = MAZE_H;

// Level table: logical cells, lanterns to light, wisps hunting you, par time.
export const LEVELS = [
  { name: 'The Hedge Rows',    cols: 17, rows: 11, lanterns: 3, wisps: 2, par: 95 },
  { name: 'Mothlight Hollow',  cols: 19, rows: 12, lanterns: 3, wisps: 3, par: 120 },
  { name: 'The Sunken Garden', cols: 21, rows: 13, lanterns: 4, wisps: 3, par: 150 },
  { name: 'Thornwick Deep',    cols: 23, rows: 14, lanterns: 4, wisps: 4, par: 185 },
  { name: 'The Last Lantern',  cols: 25, rows: 15, lanterns: 5, wisps: 5, par: 230 },
];
export const levelSpec = (n) => LEVELS[Math.min(n - 1, LEVELS.length - 1)];

export const COL = {
  ink: '#e9e2cf', dim: '#9db3a8', gold: '#ffc460', goldSoft: '#ffe3a3',
  teal: '#173b3a', panel: 'rgba(10,26,30,0.92)', line: 'rgba(255,196,96,0.35)',
  exit: '#7fe8b0', danger: '#ff8a7a', wisp: '#b79cff',
};
