// input.js — keyboard, mouse and touch input for SLIPSTREAM CUP.
//
// createInput(canvas, onClick) returns a live input object:
//   { left, right, up, down, nitro, drift,
//     confirmPressed, mutePressed, mouseX, mouseY,
//     consumeConfirm(), consumeMute() }
// confirmPressed / mutePressed are edge-triggered: they latch true on keydown
// and stay true until main consumes them.

export function pointInRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function createInput(canvas, onClick) {
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    nitro: false,
    drift: false,
    confirmPressed: false,
    mutePressed: false,
    mouseX: 0,
    mouseY: 0,
    consumeConfirm() {
      const v = this.confirmPressed;
      this.confirmPressed = false;
      return v;
    },
    consumeMute() {
      const v = this.mutePressed;
      this.mutePressed = false;
      return v;
    },
  };

  function toCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = rect.width > 0 ? canvas.width / rect.width : 1;
    const sy = rect.height > 0 ? canvas.height / rect.height : 1;
    return { x: (clientX - rect.left) * sx, y: (clientY - rect.top) * sy };
  }

  // Returns true when the key belongs to the game (so we preventDefault it
  // and the page never scrolls on arrows/space).
  function setKey(code, down) {
    switch (code) {
      case 'ArrowLeft':
      case 'KeyA':
        input.left = down;
        return true;
      case 'ArrowRight':
      case 'KeyD':
        input.right = down;
        return true;
      case 'ArrowUp':
      case 'KeyW':
        input.up = down;
        return true;
      case 'ArrowDown':
      case 'KeyS':
        input.down = down;
        return true;
      case 'Space':
        input.nitro = down;
        return true;
      case 'ShiftLeft':
      case 'ShiftRight':
        input.drift = down;
        return true;
      case 'Enter':
        if (down) input.confirmPressed = true;
        return true;
      case 'KeyM':
        if (down) input.mutePressed = true;
        return true;
      default:
        return false;
    }
  }

  window.addEventListener('keydown', (e) => {
    if (setKey(e.code, true)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    if (setKey(e.code, false)) e.preventDefault();
  });

  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e.clientX, e.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });

  canvas.addEventListener('click', (e) => {
    const p = toCanvas(e.clientX, e.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
    if (onClick) onClick(p.x, p.y);
  });

  // Touch steering: left/right thirds steer, top strip fires nitro,
  // anywhere else holds the throttle while the finger is down.
  function handleTouch(e) {
    e.preventDefault();
    const t = e.touches[0];
    if (!t) return;
    const p = toCanvas(t.clientX, t.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
    const fx = p.x / canvas.width;
    const fy = p.y / canvas.height;
    input.left = fx < 0.4;
    input.right = fx > 0.6;
    input.nitro = fy < 0.35;
    input.up = !input.nitro;
    input.down = false;
  }

  function clearTouch(e) {
    e.preventDefault();
    input.left = false;
    input.right = false;
    input.up = false;
    input.down = false;
    input.nitro = false;
    input.drift = false;
  }

  canvas.addEventListener('touchstart', handleTouch, { passive: false });
  canvas.addEventListener('touchmove', handleTouch, { passive: false });
  canvas.addEventListener('touchend', clearTouch, { passive: false });
  canvas.addEventListener('touchcancel', clearTouch, { passive: false });

  // Stuck-key guard: if the window loses focus mid-press the matching keyup
  // never arrives, so clear every held control on blur/hide.
  input.reset = () => {
    input.left = false;
    input.right = false;
    input.up = false;
    input.down = false;
    input.nitro = false;
    input.drift = false;
    input.confirmPressed = false;
    input.mutePressed = false;
  };
  window.addEventListener('blur', input.reset);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) input.reset();
  });

  return input;
}
