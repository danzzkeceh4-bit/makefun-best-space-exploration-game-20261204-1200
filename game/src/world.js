// Starlight Salvage — the game state: ship, sites, resources, discovery log,
// random events and the win/lose rules. Pure logic, no drawing here; the
// renderer reads this state and the loop calls updateWorld every fixed step.

import { CONFIG, SITES } from './config.js';
import { makeRng, range, pick } from './random.js';

const EVENT_LINES = [
  'Mystery signal: a repeating prime-number burst from deep space.',
  'Asteroid storm warning: debris crossing the sector.',
  'Faint distress call on an old frequency. No answer when hailed.',
  'Solar flare: sensors dazzled, navigation briefly unreliable.',
  'A comet crosses the sector, tail glittering with ice.',
];

function freshShip() {
  return {
    x: CONFIG.sectorWidth / 2,
    y: CONFIG.sectorHeight / 2 + 130,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
  };
}

/** Build a new game state for a seed. Everything random flows from it. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const stars = [];
  for (let i = 0; i < CONFIG.starCount; i++) {
    stars.push({
      x: rng() * CONFIG.sectorWidth,
      y: rng() * CONFIG.sectorHeight,
      size: range(rng, 0.6, 2.4),
      twinkle: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
    });
  }
  const nebulae = [];
  for (let i = 0; i < CONFIG.nebulaCount; i++) {
    nebulae.push({
      x: rng() * CONFIG.sectorWidth,
      y: rng() * CONFIG.sectorHeight,
      radius: range(rng, 180, 420),
      hue: pick(rng, [222, 265, 285, 200, 320]),
      alpha: range(rng, 0.05, 0.11),
    });
  }
  const asteroids = [];
  for (let i = 0; i < CONFIG.asteroidCount; i++) {
    asteroids.push({
      x: rng() * CONFIG.sectorWidth,
      y: rng() * CONFIG.sectorHeight,
      radius: range(rng, 6, 18),
      spin: range(rng, -1, 1),
      angle: range(rng, 0, Math.PI * 2),
    });
  }
  const sites = SITES.map((s) => ({
    ...s,
    oreLeft: s.ore,
    visited: false,
    salvaged: false,
  }));
  return {
    seed,
    rng,
    stars,
    nebulae,
    asteroids,
    sites,
    ship: freshShip(),
    fuel: CONFIG.fuelMax,
    ore: 0,
    oreMined: 0,
    credits: 0,
    hull: CONFIG.hullMax,
    log: [],
    logCount: 0,
    time: 0,
    elapsed: 0,
    status: 'playing', // 'playing' | 'won' | 'lost'
    endReason: '',
    docked: null,      // site id the ship is docked at, or null
    mining: false,
    storm: 0,          // seconds of storm remaining (0 = none)
    stormWarn: 0,      // seconds of warning before the storm hits
    nextEventAt: 25,
    eventCount: 0,
    waypoint: null,    // { x, y } in sector coordinates, or null
    mapOpen: false,
    message: '',
    messageAt: -99,
  };
}

export function addLog(world, text) {
  world.logCount += 1;
  world.log.unshift({ n: world.logCount, at: formatClock(world.elapsed), text });
  if (world.log.length > 6) world.log.length = 6;
}

export function flashMessage(world, text) {
  world.message = text;
  world.messageAt = world.elapsed;
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

/** The nearest site within `radius` of the ship, or null. */
export function siteNear(world, radius) {
  let best = null;
  let bestD = Infinity;
  for (const site of world.sites) {
    const d = Math.hypot(site.x - world.ship.x, site.y - world.ship.y);
    if (d < radius && d < bestD) {
      best = site;
      bestD = d;
    }
  }
  return best;
}

function markVisited(world, site) {
  if (site.visited) return;
  site.visited = true;
  const points = site.kind === 'derelict' ? CONFIG.derelictScore : CONFIG.discoveryScore;
  if (site.kind === 'derelict') {
    addLog(world, `Discovered ${site.name} — ${site.blurb}`);
    world.credits += CONFIG.salvageBonus;
    site.salvaged = true;
    flashMessage(world, `Salvage recovered: +${CONFIG.salvageBonus} credits`);
  } else if (site.kind === 'base') {
    addLog(world, `Returned to ${site.name} — home anchorage.`);
  } else {
    addLog(world, `Discovered ${site.name} — ${site.blurb}`);
  }
  world.scoreBonus = (world.scoreBonus ?? 0) + points;
}

function maybeEvent(world) {
  if (world.elapsed < world.nextEventAt) return;
  world.nextEventAt = world.elapsed + range(world.rng, 28, 55);
  world.eventCount += 1;
  const line = EVENT_LINES[Math.floor(world.rng() * EVENT_LINES.length)];
  addLog(world, line);
  if (line.includes('Asteroid storm')) {
    world.stormWarn = CONFIG.stormWarningSeconds;
    flashMessage(world, 'WARNING: asteroid storm inbound');
  } else {
    flashMessage(world, 'New signal logged');
  }
}

function collideAsteroids(world, dt) {
  const ship = world.ship;
  for (const rock of world.asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < rock.radius + CONFIG.shipRadius) {
      // A glancing hit costs hull every second of contact; the push below
      // guarantees one rock cannot drain the hull inside a single frame.
      world.hull = Math.max(0, world.hull - 24 * dt);
      // Push the ship clear so one rock cannot drain the hull in a frame.
      const push = (rock.radius + CONFIG.shipRadius - d) || 1;
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.x += nx * push;
      ship.y += ny * push;
      ship.vx = nx * 60;
      ship.vy = ny * 60;
      flashMessage(world, 'Hull impact — asteroid strike!');
    }
  }
}

/** The seven survey targets: five planets and two derelicts. Meridian is home,
 *  not a target, so it never counts toward the 7. */
export function surveySites(world) {
  return world.sites.filter((s) => s.kind !== 'base');
}

/** Score: ore mined, discoveries, credits and a time bonus for finishing fast. */
export function scoreOf(world) {
  const discoveries = surveySites(world).filter((s) => s.visited).length;
  const timeBonus = world.status === 'won' ? Math.max(0, 600 - Math.floor(world.elapsed)) : 0;
  return world.oreMined * CONFIG.oreScore + discoveries * 50 + world.credits + timeBonus;
}

/** Advance the world one fixed step. `input` is the input state from input.js:
 *  `input.keys` is the Set of held key codes, `input.consume(code)` fires once. */
export function updateWorld(world, input, dt) {
  if (world.status !== 'playing') return;
  world.time += dt;
  world.elapsed += dt;
  const ship = world.ship;

  // Storm lifecycle: warning first, then damage while it lasts.
  if (world.stormWarn > 0) {
    world.stormWarn -= dt;
    if (world.stormWarn <= 0) world.storm = range(world.rng, 6, 10);
  } else if (world.storm > 0) {
    world.storm -= dt;
    world.hull = Math.max(0, world.hull - CONFIG.stormDamagePerSecond * dt);
    if (world.hull <= 0) {
      world.status = 'lost';
      world.endReason = 'Hull torn apart by the asteroid storm.';
      addLog(world, 'Kestrel-9 lost in the storm.');
      return;
    }
  }

  maybeEvent(world);

  const turningLeft = input.keys.has('ArrowLeft') || input.keys.has('KeyA');
  const turningRight = input.keys.has('ArrowRight') || input.keys.has('KeyD');
  const thrusting = (input.keys.has('ArrowUp') || input.keys.has('KeyW')) && world.fuel > 0 && !world.docked;
  const braking = input.keys.has('ArrowDown') || input.keys.has('KeyS');

  if (turningLeft) ship.angle -= CONFIG.shipTurnRate * dt;
  if (turningRight) ship.angle += CONFIG.shipTurnRate * dt;
  ship.thrusting = thrusting;

  if (thrusting) {
    ship.vx += Math.cos(ship.angle) * CONFIG.shipThrust * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.shipThrust * dt;
    world.fuel = Math.max(0, world.fuel - CONFIG.fuelThrustDrain * dt);
  }
  if (braking) {
    ship.vx *= Math.max(0, 1 - 2.4 * dt);
    ship.vy *= Math.max(0, 1 - 2.4 * dt);
  }
  const drag = Math.max(0, 1 - CONFIG.shipDrag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.shipMaxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.shipMaxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.shipMaxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(20, Math.min(CONFIG.sectorWidth - 20, ship.x));
  ship.y = Math.max(20, Math.min(CONFIG.sectorHeight - 20, ship.y));

  // Docking: E near a site docks; E again undocks. Mining runs while docked
  // at a planet and E is held.
  const near = siteNear(world, CONFIG.dockRadius);
  if (input.consume('KeyE') && near) {
    if (world.docked === near.id) {
      world.docked = null;
      world.mining = false;
      flashMessage(world, `Undocked from ${near.name}.`);
    } else {
      world.docked = near.id;
      ship.vx = 0;
      ship.vy = 0;
      markVisited(world, near);
      flashMessage(world, `Docked at ${near.name}. Hold E to mine.`);
    }
  }
  world.mining = false;
  if (world.docked) {
    const site = world.sites.find((s) => s.id === world.docked);
    if (site) {
      ship.x = site.x + Math.cos(world.elapsed * 0.4) * (site.radius + 26);
      ship.y = site.y + Math.sin(world.elapsed * 0.4) * (site.radius + 26);
      if (site.kind === 'planet' && input.keys.has('KeyE') && site.oreLeft > 0 && world.fuel > 0) {
        world.mining = true;
        const gained = Math.min(CONFIG.oreMineRate * dt, site.oreLeft);
        site.oreLeft -= gained;
        world.ore += gained;
        world.oreMined += gained;
        world.fuel = Math.max(0, world.fuel - CONFIG.fuelMineDrain * dt);
        if (site.oreLeft <= 0) {
          addLog(world, `${site.name} mined out — vein exhausted.`);
          flashMessage(world, `${site.name} mined out.`);
        }
      }
      if (site.kind === 'base' && input.consume('KeyQ')) {
        sellOre(world);
      }
      if (site.kind === 'base' && input.consume('KeyR')) {
        refuel(world);
      }
    }
  }

  // Visiting a site's wider radius counts as a discovery even without docking.
  const visited = siteNear(world, CONFIG.visitRadius);
  if (visited) markVisited(world, visited);

  collideAsteroids(world, dt);

  // Lose: out of fuel far from home, or hull gone.
  if (world.hull <= 0) {
    world.status = 'lost';
    world.endReason = 'Hull integrity lost. Kestrel-9 is adrift.';
    addLog(world, 'Kestrel-9 lost — hull failure.');
    return;
  }
  const home = world.sites[0];
  const homeDist = Math.hypot(home.x - ship.x, home.y - ship.y);
  if (world.fuel <= 0 && homeDist > CONFIG.dockRadius && !world.docked) {
    world.status = 'lost';
    world.endReason = 'Fuel exhausted far from Meridian Anchorage.';
    addLog(world, 'Fuel exhausted — Kestrel-9 drifts dark.');
    return;
  }

  // Win: every survey site visited and back home, docked.
  const allVisited = surveySites(world).every((s) => s.visited);
  if (allVisited && world.docked === 'meridian') {
    world.status = 'won';
    world.endReason = 'All seven sites charted. Survey complete.';
    world.credits += CONFIG.winBonus;
    addLog(world, `Survey complete — mission bonus +${CONFIG.winBonus} credits.`);
  }
}

/** Sell all carried ore at Meridian. Returns credits earned. */
export function sellOre(world) {
  const units = Math.floor(world.ore);
  if (units <= 0) {
    flashMessage(world, 'No ore to sell.');
    return 0;
  }
  const earned = units * CONFIG.orePrice;
  world.ore -= units;
  world.credits += earned;
  addLog(world, `Sold ${units} ore at Meridian for ${earned} credits.`);
  flashMessage(world, `Sold ${units} ore — +${earned} credits.`);
  return earned;
}

/** Refuel at Meridian: 1 credit buys 2 fuel. Returns fuel bought. */
export function refuel(world) {
  const missing = CONFIG.fuelMax - world.fuel;
  if (missing <= 0.5) {
    flashMessage(world, 'Fuel tanks already full.');
    return 0;
  }
  const affordable = Math.floor(world.credits / CONFIG.refuelPrice) * 2;
  const bought = Math.min(missing, affordable);
  if (bought <= 0) {
    flashMessage(world, 'Not enough credits to refuel — sell ore first (Q).');
    return 0;
  }
  world.fuel += bought;
  world.credits -= Math.ceil(bought / 2) * CONFIG.refuelPrice;
  addLog(world, `Refuelled ${Math.floor(bought)} fuel for ${Math.ceil(bought / 2)} credits.`);
  flashMessage(world, `Refuelled +${Math.floor(bought)} fuel.`);
  return bought;
}
