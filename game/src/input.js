// Keyboard and pointer input. Held keys give a steering direction; one-shot presses (start,
// shoot, pass, pause) are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice. The pointer's position is kept in canvas
// coordinates, so a click can aim a pass.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT_PRESS = 8;
export const ACTION_SHOOT_RELEASE = 16;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const PASS = new Set(['KeyX']);
const SHOOT = new Set(['Space']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let sprint = false;
  let actions = 0;
  let pointer = null;
  let pointerClicked = false;

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SPRINT.has(event.code)) sprint = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (PASS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS;
    } else if (SHOOT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SHOOT_PRESS;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SPRINT.has(event.code)) sprint = false;
    else if (SHOOT.has(event.code)) actions |= ACTION_SHOOT_RELEASE;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    sprint = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    pointer = toCanvas(event);
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointer = toCanvas(event);
    pointerClicked = true;
    // A click also confirms: it kicks off from the title and full-time screens, and
    // resumes from pause. During play the confirm flag is ignored by the loop.
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Normalised steering direction from the held keys: {x, y}, each -1, 0 or 1. */
    steer() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        return { x: x * inv, y: y * inv };
      }
      return { x, y };
    },
    sprinting() {
      return sprint;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The pointer's last canvas position, or null before it ever moved. */
    pointer() {
      return pointer;
    },
    /** True once when the pointer was pressed since the last call. */
    takePointerClick() {
      const clicked = pointerClicked;
      pointerClicked = false;
      return clicked;
    },
  };
}
