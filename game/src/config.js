// Every tuning number, colour and name in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule in the
// race depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60; // fixed simulation step, seconds

// Road geometry (classic segment racer units).
export const SEG_LEN = 200; // world units per road segment
export const RUMBLE = 3; // segments per red/white rumble stripe
export const ROAD_W = 2100; // half-width of the paved road
export const CAM_H = 1080; // camera height above the road
export const CAM_DEPTH = 0.84; // 1 / tan(field-of-view / 2)
export const DRAW_DIST = 96; // segments drawn ahead
export const FOG_DENSITY = 5;

export const LAPS = 3;
export const MAX_SPEED = 10200; // world units per second, flat out
export const BOOST_SPEED = 13200; // while a boost is burning
export const OFFROAD_SPEED = 4200; // grass caps you here
export const ACCEL = 4300;
export const BRAKE = 9000;
export const DECEL = 1600; // coasting drag
export const CENTRIFUGAL = 0.185; // how hard curves throw you outward
export const STEER_RATE = 2.75; // lateral units per second at full speed

// The eight racers. You are YOU (sun-yellow); the seven rivals each keep one
// colour everywhere: kart, helmet, name tag, standings row and minimap dot.
export const RACERS = [
  { name: 'YOU', body: '#ffc21f', dark: '#d98e00', helmet: '#ff5a3c', skill: 1 },
  { name: 'MILO', body: '#3c8bff', dark: '#1c5fc4', helmet: '#ffffff', skill: 0.88 },
  { name: 'SANA', body: '#ff4f9a', dark: '#c41c6e', helmet: '#ffe14d', skill: 0.868 },
  { name: 'BRAM', body: '#37c978', dark: '#1d8f4e', helmet: '#173a5e', skill: 0.856 },
  { name: 'PIP', body: '#9b5cff', dark: '#6d34d6', helmet: '#7df2d0', skill: 0.844 },
  { name: 'OTTO', body: '#ff7a2f', dark: '#c44e0d', helmet: '#2f6dff', skill: 0.832 },
  { name: 'LUNE', body: '#29c7d8', dark: '#12879a', helmet: '#ff4f9a', skill: 0.82 },
  { name: 'FERN', body: '#e64545', dark: '#a81f1f', helmet: '#37c978', skill: 0.808 },
];

// Items. Trailing racers draw stronger comebacks; the leader mostly gets a peel
// to defend with. Weights are [rocket, boost, shield, peel] by position band.
export const ITEMS = {
  rocket: { label: 'SUN ROCKET', hint: 'SPACE: fire ahead — spins the kart it hits, once' },
  boost: { label: 'PETAL BOOST', hint: 'SPACE: burn it for a burst of speed' },
  shield: { label: 'BUBBLE SHIELD', hint: 'SPACE: 6s bubble — rockets and peels bounce off' },
  peel: { label: 'SLIPPERY PEEL', hint: 'SPACE: drop it behind you — spinners spin once' },
};
export const ITEM_WEIGHTS = [
  [0, 1, 2, 6], // 1st: defend
  [2, 3, 2, 3], // 2nd-3rd
  [4, 4, 2, 1], // 4th-6th: comeback
  [6, 5, 1, 0], // 7th-8th: big comeback
];

export const SKY = { top: '#5ec8f2', mid: '#a8e4fa', low: '#e8f9ff' };
export const GRASS = ['#7ed957', '#6fca4a'];
export const ROAD = ['#8d99b5', '#8490ab'];
export const RUMBLE_COL = ['#ff5a3c', '#ffffff'];
export const LANE = '#f7fbff';
export const INK = '#17324f'; // HUD text on white panels
export const PANEL = 'rgba(255,255,255,0.92)';
