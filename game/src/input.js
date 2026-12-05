// Nova Drift — keyboard and mouse.
// One job: track which keys are held and which action keys were just
// pressed, so the game loop reads one clean object per frame.

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function createInput() {
  const input = {
    up: false, down: false, left: false, right: false,
    pressed: {}, // action keys pressed since last frame: scan, dock, pause, mute, start
    mouse: { x: 0, y: 0, clicked: false },
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
      const dir = KEYMAP[e.code];
      if (dir) {
        input[dir] = true;
        e.preventDefault();
      }
      if (e.code === 'KeyE' || e.code === 'Space') { input.pressed.scan = true; e.preventDefault(); }
      if (e.code === 'KeyF') input.pressed.dock = true;
      if (e.code === 'KeyP' || e.code === 'Escape') input.pressed.pause = true;
      if (e.code === 'KeyM') input.pressed.mute = true;
      if (e.code === 'Enter') input.pressed.start = true;
    });
    window.addEventListener('keyup', (e) => {
      const dir = KEYMAP[e.code];
      if (dir) input[dir] = false;
    });
    window.addEventListener('blur', () => {
      input.up = input.down = input.left = input.right = false;
    });
  }
  return input;
}

// Call once per frame after the game has read the presses.
export function clearPressed(input) {
  input.pressed = {};
  input.mouse.clicked = false;
}
