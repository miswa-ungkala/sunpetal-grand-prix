// Keyboard and mouse input. Held keys steer and drive; one-shot presses (use
// item, confirm, pause, restart, mute) are queued as bit flags and taken once
// by the loop, so a press between frames is never lost or counted twice.
// Mouse: hold the left or right third of the screen to steer, click the middle
// (or press Space) to use your item.
export const ACTION_ITEM = 1;
export const ACTION_CONFIRM = 2;
export const ACTION_PAUSE = 4;
export const ACTION_RESTART = 8;
export const ACTION_MUTE = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const DRIFT = new Set(['ShiftLeft', 'ShiftRight', 'KeyX']);
const ITEM = new Set(['Space', 'KeyE', 'Enter']);
const CONFIRM = new Set(['Enter', 'Space']);
const PAUSED = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  const held = { left: false, right: false, up: false, down: false, drift: false };
  let actions = 0;
  let pointerSteer = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (DRIFT.has(event.code)) held.drift = true;
    if (!event.repeat) {
      if (ITEM.has(event.code)) actions |= ACTION_ITEM;
      if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
      if (PAUSED.has(event.code)) actions |= ACTION_PAUSE;
      if (event.code === 'KeyR') actions |= ACTION_RESTART;
      if (event.code === 'KeyM') actions |= ACTION_MUTE;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (DRIFT.has(event.code)) held.drift = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const frac = event.clientX / window.innerWidth;
    if (frac < 0.36) pointerSteer = -1;
    else if (frac > 0.64) pointerSteer = 1;
    else { actions |= ACTION_ITEM | ACTION_CONFIRM; pointerSteer = 0; }
    held.up = true; // mouse players hold to drive, like a pedal
  });
  const release = () => { pointerSteer = 0; held.up = false; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', release);

  return {
    held,
    steer() {
      return ((held.right ? 1 : 0) - (held.left ? 1 : 0)) || pointerSteer;
    },
    frame(useItem) {
      return {
        left: held.left || pointerSteer < 0,
        right: held.right || pointerSteer > 0,
        up: held.up,
        down: held.down,
        drift: held.drift,
        useItem,
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
