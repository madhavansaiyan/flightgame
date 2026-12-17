/**
 * Keyboard + optional mouse-drag flight controls.
 * W / ArrowUp:    Throttle up
 * S / ArrowDown:  Slow down
 * A / ArrowLeft:  Turn left
 * D / ArrowRight: Turn right
 * Q / E:          Pitch up / Pitch down (or hold left mouse button + move vertically)
 * Space:          Boost speed
 */
export function createControls() {
  const keys = new Set();
  let mousePitch = 0;
  let isPointerDown = false;
  let lastPointerY = 0;

  const onKeyDown = (e) => {
    keys.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
  };

  const onKeyUp = (e) => {
    keys.delete(e.code);
  };

  const onPointerDown = (e) => {
    if (e.target.tagName === 'BUTTON') return;
    isPointerDown = true;
    lastPointerY = e.clientY;
  };

  const onPointerMove = (e) => {
    if (!isPointerDown) return;
    const dy = e.clientY - lastPointerY;
    lastPointerY = e.clientY;
    // Dragging mouse down pitches up (pulling back on stick), up pitches down
    mousePitch = Math.max(-1, Math.min(1, mousePitch + dy * 0.025));
  };

  const onPointerUp = () => {
    isPointerDown = false;
    mousePitch = 0;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  return {
    getState() {
      const throttleUp = keys.has('KeyW') || keys.has('ArrowUp');
      const throttleDown = keys.has('KeyS') || keys.has('ArrowDown');
      const turnLeft = keys.has('KeyA') || keys.has('ArrowLeft');
      const turnRight = keys.has('KeyD') || keys.has('ArrowRight');
      const pitchUpKey = keys.has('KeyQ');
      const pitchDownKey = keys.has('KeyE');
      const boost = keys.has('Space');

      let pitchInput = (pitchUpKey ? 1 : 0) - (pitchDownKey ? 1 : 0);
      if (pitchInput === 0 && isPointerDown) {
        pitchInput = mousePitch;
      }

      return {
        throttle: (throttleUp ? 1 : 0) - (throttleDown ? 1 : 0),
        turn: (turnLeft ? 1 : 0) - (turnRight ? 1 : 0),
        pitch: pitchInput,
        boost,
      };
    },
    resetMouse() {
      isPointerDown = false;
      mousePitch = 0;
    },
  };
}
