// The helm: keyboard and mouse, read once per step. Held keys drive the ship; single presses are
// queued as actions so a tap is never lost between frames.
export function makeInput() {
  const held = new Set();
  const actions = [];
  const bindings = {
    scan: ['Space'],
    jump: ['KeyJ'],
    dock: ['KeyE'],
    restart: ['KeyR'],
    map: ['KeyM'],
    reverse: ['KeyS', 'ArrowDown'],
  };

  const onKeyDown = (event) => {
    if (event.repeat) return;
    held.add(event.code);
    for (const [action, codes] of Object.entries(bindings)) {
      if (codes.includes(event.code)) {
        actions.push(action);
        event.preventDefault();
      }
    }
  };
  const onKeyUp = (event) => {
    held.delete(event.code);
  };
  const onBlur = () => held.clear();

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return {
    /** What the pilot is holding right now, as the ship's controls. */
    controls() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      const forward = held.has('KeyW') || held.has('ArrowUp');
      const back = held.has('KeyS') || held.has('ArrowDown');
      return {
        turn: (right ? 1 : 0) - (left ? 1 : 0),
        thrust: forward ? 1 : back ? -1 : 0,
      };
    },
    /** Take the queued single-press actions since the last call. */
    takeActions() {
      const list = actions.slice();
      actions.length = 0;
      return list;
    },
    /** For the screenshot scenes: press a key as if the pilot had. */
    press(code) {
      held.add(code);
      for (const [action, codes] of Object.entries(bindings)) {
        if (codes.includes(code)) actions.push(action);
      }
    },
    release(code) {
      held.delete(code);
    },
    clear() {
      held.clear();
      actions.length = 0;
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}
