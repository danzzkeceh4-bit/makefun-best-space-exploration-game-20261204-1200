// Starlight Salvage — deterministic screenshot scenes. `?shot=<name>&seed=7`
// builds a fixed game state and freezes it, so each screenshot is the same
// render every time: the ship, the resources and the discovery log are all
// staged by hand, never played into by chance.

import { CONFIG } from './config.js';
import { addLog, flashMessage } from './world.js';

function placeShip(world, x, y, angle) {
  world.ship.x = x;
  world.ship.y = y;
  world.ship.vx = 0;
  world.ship.vy = 0;
  world.ship.angle = angle;
  world.ship.thrusting = false;
}

function visit(world, id) {
  const site = world.sites.find((s) => s.id === id);
  if (site) site.visited = true;
}

/** Stage the world for one named shot. Returns the phase to render. */
export function applyShot(world, name) {
  // Freeze the clock: twinkles, blinks and nebulae must not drift between runs.
  const freezeAt = { start: 3.2, planet: 8.7, discovery: 14.1, return: 21.6 }[name] ?? 5;
  world.time = freezeAt;
  world.elapsed = freezeAt;
  world.log = [];
  world.logCount = 0;

  if (name === 'start') {
    const home = world.sites[0];
    placeShip(world, home.x - 40, home.y + 150, -Math.PI / 2);
    world.fuel = 100;
    world.hull = 100;
    world.ore = 0;
    world.credits = 0;
    world.elapsed = 12;
    addLog(world, 'Departed Meridian Anchorage — survey of sector 7 begins.');
    flashMessage(world, 'Survey started — chart all 7 sites, then come home.');
    return 'playing';
  }

  if (name === 'planet') {
    const cinder = world.sites.find((s) => s.id === 'cinder');
    visit(world, 'cinder');
    visit(world, 'thalassa');
    addLog(world, 'Discovered Thalassa — An ocean world under a thin blue sky.');
    addLog(world, 'Discovered Cinder — A volcanic world, rivers of slow lava.');
    addLog(world, 'Mining beam online — ore flowing into the hold.');
    cinder.oreLeft = 26;
    placeShip(world, cinder.x + cinder.radius + 30, cinder.y + 18, Math.PI * 0.7);
    // Docked and mining: the beam does the talking, no engine flame.
    world.ship.thrusting = false;
    world.docked = 'cinder';
    world.mining = true;
    world.fuel = 71;
    world.hull = 96;
    world.ore = 34;
    world.oreMined = 34;
    world.credits = 0;
    world.elapsed = 242;
    flashMessage(world, 'Mining Cinder — hold E to keep the beam on the vein.');
    return 'playing';
  }

  if (name === 'discovery') {
    const choir = world.sites.find((s) => s.id === 'choir');
    visit(world, 'cinder');
    visit(world, 'thalassa');
    visit(world, 'vermilion');
    visit(world, 'choir');
    choir.salvaged = true;
    addLog(world, 'Discovered Hollow Choir — A silent station. Its choir of beacons still hums.');
    addLog(world, 'Salvage recovered: +25 credits from the Hollow Choir.');
    addLog(world, 'Discovered Vermilion — Rust-red dunes, iron-rich and wind-scoured.');
    addLog(world, 'Discovered Thalassa — An ocean world under a thin blue sky.');
    addLog(world, 'Mystery signal: a repeating prime-number burst from deep space.');
    addLog(world, 'Discovered Cinder — A volcanic world, rivers of slow lava.');
    placeShip(world, choir.x + 130, choir.y - 90, Math.PI * 0.25);
    world.fuel = 58;
    world.hull = 88;
    world.ore = 12;
    world.oreMined = 46;
    world.credits = 25;
    world.elapsed = 486;
    flashMessage(world, 'Derelict surveyed — salvage secured.');
    return 'playing';
  }

  if (name === 'return') {
    for (const site of world.sites) visit(world, site.id);
    const home = world.sites[0];
    // Park the ship off-centre so Meridian sits clear of the end screen's
    // centred text and of the discovery-log panel instead of hiding behind them.
    placeShip(world, home.x - 200, home.y + 230, -Math.PI / 2);
    world.docked = 'meridian';
    world.fuel = 22;
    world.hull = 81;
    world.ore = 0;
    world.oreMined = 96;
    world.credits = 313;
    world.elapsed = 912;
    world.status = 'won';
    world.endReason = 'All seven sites charted. Survey complete.';
    addLog(world, 'Survey complete — mission bonus +200 credits.');
    addLog(world, 'Sold 96 ore at Meridian for 288 credits.');
    addLog(world, 'Discovered The Long Silence — A station dead for a century. Something kept the lights on.');
    addLog(world, 'Discovered Glacier — A frozen world; ore glints under the ice.');
    addLog(world, 'Discovered Mycelis — A fungal jungle that glows at night.');
    addLog(world, 'Discovered Hollow Choir — A silent station. Its choir of beacons still hums.');
    return 'won';
  }

  // Unknown shot name: fall back to the opening scene.
  return applyShot(world, 'start');
}
