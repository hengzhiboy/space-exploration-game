// Starlight Cartographer — keyboard and mouse input.
// Keys: W / Up thrusts, A D / Left Right turn, S / Down brakes, E or Space
// scans, Enter starts or restarts, M mutes. Clicking the canvas steers the
// ship toward the click; the mouse position is also the scan target's hint.
export function createInput() {
  return {
    left: false,
    right: false,
    thrust: false,
    brake: false,
    scan: false,
    scanPressed: false,   // true on the frame a scan key goes down
    enterPressed: false,  // true on the frame Enter goes down
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    muted: false,
  };
}

const KEYMAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'thrust',
  KeyW: 'thrust',
  ArrowDown: 'brake',
  KeyS: 'brake',
  KeyE: 'scan',
  Space: 'scan',
};

export function bindInput(input, element) {
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter') {
      if (!event.repeat) input.enterPressed = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyM') {
      if (!event.repeat) input.muted = !input.muted;
      return;
    }
    const field = KEYMAP[event.code];
    if (!field) return;
    if (!event.repeat && field === 'scan') input.scanPressed = true;
    input[field] = true;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const field = KEYMAP[event.code];
    if (field) input[field] = false;
  });
  window.addEventListener('blur', () => {
    input.left = false;
    input.right = false;
    input.thrust = false;
    input.brake = false;
    input.scan = false;
  });
  // Switching tabs mid-flight must not leave a key stuck down.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      input.left = false;
      input.right = false;
      input.thrust = false;
      input.brake = false;
      input.scan = false;
      input.mouseDown = false;
    }
  });
  element.addEventListener('mousemove', (event) => {
    const rect = element.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  element.addEventListener('mousedown', (event) => {
    const rect = element.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.mouseDown = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  // Keep the page from scrolling on Space / arrows while playing.
  element.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
}

// A snapshot of the held keys for one simulation step. The one-frame
// presses are cleared by the caller after it reads them.
export function readStepInput(input) {
  return {
    left: input.left,
    right: input.right,
    thrust: input.thrust,
    brake: input.brake,
    scan: input.scan || input.scanPressed,
  };
}

export function clearPressed(input) {
  input.scanPressed = false;
  input.enterPressed = false;
}
