// Starlight Salvage — every tunable number and colour in one place.
// The survey ship Kestrel-9 explores one star sector: five planets, two
// derelict stations and the home anchorage Meridian. Fuel is the clock:
// thrust burns it, mining sips it, and only Meridian refills it.

export const CONFIG = {
  // World geometry (sector units; the camera follows the ship).
  sectorWidth: 4200,
  sectorHeight: 3200,
  starCount: 340,
  nebulaCount: 7,

  // Ship handling.
  shipTurnRate: 3.4,        // radians per second
  shipThrust: 260,          // acceleration units/s^2
  shipDrag: 0.55,           // velocity damping per second
  shipMaxSpeed: 420,
  shipRadius: 14,

  // Resources.
  fuelMax: 100,
  fuelThrustDrain: 7.0,     // per second of thrust
  fuelMineDrain: 1.5,       // per second while mining
  fuelDockTrickle: 0,       // docked but idle: no drain
  hullMax: 100,
  oreMineRate: 7,           // ore per second while the beam runs
  orePrice: 3,              // credits per ore sold at Meridian
  oreScore: 2,              // score points per unit of ore mined
  refuelPrice: 1,           // credits per 2 fuel
  salvageBonus: 25,         // credits found in a derelict station

  // Sites and discovery.
  dockRadius: 92,           // distance at which E docks
  visitRadius: 150,         // distance that counts as "visited"
  discoveryScore: 50,       // score per site first visited
  derelictScore: 80,
  winBonus: 200,

  // Hazards.
  stormWarningSeconds: 4,
  stormDamagePerSecond: 6,
  asteroidCount: 26,

  // Presentation.
  canvasWidth: 1280,
  canvasHeight: 720,
  minimapWidth: 210,
  minimapHeight: 160,
};

// The sector's named places. Home first, then the five planets, then the
// two derelict stations. `kind` drives the drawing style and the log text.
export const SITES = [
  { id: 'meridian', name: 'Meridian Anchorage', kind: 'base', x: 2100, y: 1600, radius: 46, color: '#ffd166', ore: 0, blurb: 'Home base. Sell ore, refuel, restock.' },
  { id: 'cinder', name: 'Cinder', kind: 'planet', x: 640, y: 520, radius: 64, color: '#ff6b35', ore: 60, blurb: 'A volcanic world, rivers of slow lava.' },
  { id: 'thalassa', name: 'Thalassa', kind: 'planet', x: 3480, y: 560, radius: 78, color: '#4cc9f0', ore: 45, blurb: 'An ocean world under a thin blue sky.' },
  { id: 'vermilion', name: 'Vermilion', kind: 'planet', x: 820, y: 2640, radius: 58, color: '#e07a5f', ore: 55, blurb: 'Rust-red dunes, iron-rich and wind-scoured.' },
  { id: 'glacier', name: 'Glacier', kind: 'planet', x: 3380, y: 2520, radius: 70, color: '#bde0fe', ore: 50, blurb: 'A frozen world; ore glints under the ice.' },
  { id: 'mycelis', name: 'Mycelis', kind: 'planet', x: 2100, y: 380, radius: 60, color: '#80ed99', ore: 40, blurb: 'A fungal jungle that glows at night.' },
  { id: 'choir', name: 'Hollow Choir', kind: 'derelict', x: 420, y: 1600, radius: 40, color: '#c77dff', ore: 0, blurb: 'A silent station. Its choir of beacons still hums.' },
  { id: 'silence', name: 'The Long Silence', kind: 'derelict', x: 3780, y: 1600, radius: 40, color: '#e0aaff', ore: 0, blurb: 'A station dead for a century. Something kept the lights on.' },
];

// Palette used by the renderer.
export const COLORS = {
  spaceTop: '#04060f',
  spaceBottom: '#0a1030',
  hudPanel: 'rgba(6, 12, 28, 0.78)',
  hudBorder: 'rgba(120, 160, 255, 0.35)',
  hudText: '#dbe7ff',
  hudDim: '#8fa3c8',
  fuel: '#ffb703',
  ore: '#e07a5f',
  credits: '#80ed99',
  hull: '#4cc9f0',
  danger: '#ef476f',
  waypoint: '#ffd166',
  logTitle: '#ffd166',
};

// Fixed-step loop timing.
export const STEP = 1 / 60;
