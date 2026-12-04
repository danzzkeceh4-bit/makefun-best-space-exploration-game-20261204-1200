// Starlight Salvage — keyboard and mouse input. The game reads a Set of
// currently-held key codes; `consume` lets one press act exactly once (dock,
// sell, refuel). A mouse click drops a waypoint marker in sector space.

/** Create input state bound to a canvas and the camera it is drawn with. */
export function createInput(canvas, camera) {
  const state = {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, inside: false },
    waypoint: null,
    // One-shot key presses: true only on the frame the key went down.
    consume(code) {
      if (this.pressed.has(code)) {
        this.pressed.delete(code);
        return true;
      }
      return false;
    },
    clearFrame() {
      this.pressed.clear();
    },
  };

  const isGameKey = (code) =>
    code.startsWith('Arrow') ||
    code === 'Enter' ||
    code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD' ||
    code === 'KeyE' || code === 'KeyQ' || code === 'KeyR' || code === 'KeyM';

  function onKeyDown(event) {
    if (!isGameKey(event.code)) return;
    event.preventDefault();
    if (!state.keys.has(event.code)) state.pressed.add(event.code);
    state.keys.add(event.code);
  }

  function onKeyUp(event) {
    state.keys.delete(event.code);
  }

  function onBlur() {
    state.keys.clear();
    state.pressed.clear();
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = event.clientX - rect.left;
    state.mouse.y = event.clientY - rect.top;
    state.mouse.inside = true;
  }

  function onMouseLeave() {
    state.mouse.inside = false;
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    // Screen point -> sector point through the camera, so the waypoint
    // lands where the player actually clicked in the world.
    const world = camera.screenToWorld(px, py);
    state.waypoint = { x: world.x, y: world.y };
  }

  // A double-click clears the waypoint again.
  function onDoubleClick() {
    state.waypoint = null;
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseleave', onMouseLeave);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('dblclick', onDoubleClick);
  canvas.addEventListener('contextmenu', onContextMenu);

  state.detach = () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mouseleave', onMouseLeave);
    canvas.removeEventListener('click', onClick);
    canvas.removeEventListener('dblclick', onDoubleClick);
    canvas.removeEventListener('contextmenu', onContextMenu);
  };

  return state;
}

/** A minimal camera: the world is bigger than the screen, so the view follows
 *  the ship. Kept here because input needs the same transform the renderer
 *  uses to turn a click into a sector coordinate. */
export function createCamera(viewWidth, viewHeight) {
  const camera = {
    x: 0,
    y: 0,
    viewWidth,
    viewHeight,
    follow(targetX, targetY, sectorWidth, sectorHeight) {
      this.x = Math.max(0, Math.min(sectorWidth - this.viewWidth, targetX - this.viewWidth / 2));
      this.y = Math.max(0, Math.min(sectorHeight - this.viewHeight, targetY - this.viewHeight / 2));
    },
    screenToWorld(px, py) {
      return { x: px + this.x, y: py + this.y };
    },
    worldToScreen(wx, wy) {
      return { x: wx - this.x, y: wy - this.y };
    },
  };
  return camera;
}
