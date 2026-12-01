// Keyboard and mouse, read fresh every frame. Movement keys are held state;
// action keys and clicks are edge-triggered queues the world drains once per step,
// so a fast click is never lost between frames.
export const ACTION_EAT_BERRY = 'eat-berry';
export const ACTION_EAT_MEAT = 'eat-meat';
export const ACTION_CRAFT_FIRE = 'craft-fire';
export const ACTION_CRAFT_FENCE = 'craft-fence';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_CONFIRM = 'confirm';

const KEY_ACTIONS = {
  KeyE: ACTION_EAT_BERRY,
  KeyQ: ACTION_EAT_MEAT,
  Digit1: ACTION_CRAFT_FIRE,
  Digit2: ACTION_CRAFT_FENCE,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
};

export function createInput(canvas) {
  const held = new Set();
  const actions = [];
  // Mouse position in canvas pixels, updated on every move.
  const mouse = { x: 0, y: 0, inside: false };
  const clicks = [];

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) {
      actions.push(action);
      event.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onMouseMove(event) {
    const point = canvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
  }
  function onMouseDown(event) {
    const point = canvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
    clicks.push(point);
    event.preventDefault();
  }
  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    mouse,
    moveVector() {
      let x = 0;
      let y = 0;
      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const length = Math.hypot(x, y);
        x /= length;
        y /= length;
      }
      return { x, y };
    },
    drainActions() {
      return actions.splice(0, actions.length);
    },
    drainClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
