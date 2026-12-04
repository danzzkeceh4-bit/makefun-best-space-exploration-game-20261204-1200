// Starlight Salvage — entry point. Wires the world, input and renderer into
// a fixed-step 60 Hz loop, handles the title screen, the map toggle and
// restart, and freezes a staged scene when ?shot=<name> is given so the
// screenshots are deterministic renders of the game's own code.

import { CONFIG, STEP } from './config.js';
import { createWorld, updateWorld, scoreOf } from './world.js';
import { createInput, createCamera } from './input.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const seed = seedParam === null || seedParam === '' ? 7 : seedParam;
const shotName = params.get('shot');

const canvas = document.getElementById('stage');
canvas.width = CONFIG.canvasWidth;
canvas.height = CONFIG.canvasHeight;
const ctx = canvas.getContext('2d');

const world = createWorld(seed);
const camera = createCamera(CONFIG.canvasWidth, CONFIG.canvasHeight);
const input = createInput(canvas, camera);
const statusLine = document.getElementById('sr-status');

let phase = 'title';
let shotMode = false;

function announce(text) {
  if (statusLine) statusLine.textContent = text;
}

function launch() {
  if (phase !== 'title') return;
  phase = 'playing';
  announce('Survey started. Fly with WASD or arrow keys. Press E near a planet to dock and mine.');
}

if (shotName) {
  shotMode = true;
  phase = applyShot(world, shotName);
  camera.follow(world.ship.x, world.ship.y, CONFIG.sectorWidth, CONFIG.sectorHeight);
  announce(`Screenshot scene: ${shotName}.`);
} else {
  canvas.addEventListener('pointerdown', launch, { once: true });
  announce('Starlight Salvage. Press Enter or click to launch the survey.');
}

let last = performance.now();
let accumulator = 0;

function frame(now) {
  const elapsedMs = Math.min(100, now - last);
  last = now;

  if (!shotMode) {
    accumulator += elapsedMs / 1000;
    // Title screen: Enter launches; M does nothing yet; the world waits.
    if (phase === 'title' && input.pressed.has('Enter')) {
      input.pressed.delete('Enter');
      launch();
    }
    // Restart after a win or a loss.
    if ((phase === 'won' || phase === 'lost') && input.pressed.has('KeyR')) {
      input.pressed.delete('KeyR');
      restart();
    }
    // Sector map toggle, live only while flying.
    if (phase === 'playing' && input.consume('KeyM')) {
      world.mapOpen = !world.mapOpen;
    }
    while (accumulator >= STEP) {
      if (phase === 'playing') updateWorld(world, input, STEP);
      accumulator -= STEP;
    }
    // Keep the camera glued to the ship.
    camera.follow(world.ship.x, world.ship.y, CONFIG.sectorWidth, CONFIG.sectorHeight);
    // The world tracks the player's waypoint on the live input state.
    world.waypoint = input.waypoint;
    // A finished game reports its own phase to the renderer, and the
    // screen-reader line announces the result exactly once.
    if (world.status === 'won' && phase !== 'won') {
      phase = 'won';
      announce(`${world.endReason} Final score ${scoreOf(world)}. Press R to fly again.`);
    }
    if (world.status === 'lost' && phase !== 'lost') {
      phase = 'lost';
      announce(`${world.endReason} Final score ${scoreOf(world)}. Press R to fly again.`);
    }
    input.clearFrame();
  }

  render(ctx, world, camera, phase);
  requestAnimationFrame(frame);
}

function restart() {
  const fresh = createWorld(seed);
  Object.keys(world).forEach((key) => delete world[key]);
  Object.assign(world, fresh);
  input.waypoint = null;
  phase = 'playing';
  announce('New survey started.');
}

requestAnimationFrame(frame);
