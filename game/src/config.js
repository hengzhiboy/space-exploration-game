// Starlight Cartographer — tuning, palette and fiction constants.
// One place for every number the rest of the game reads: the size of the
// survey sector, the ship's handling, the mission clock and the look.
export const VIEW = { width: 1280, height: 800 };
export const WORLD = { width: 4200, height: 2800 };

export const SHIP = {
  radius: 14,
  turnSpeed: 3.4,          // radians per second
  thrust: 260,             // pixels per second squared
  drag: 0.35,              // velocity damping per second
  maxSpeed: 320,
  fuelBurn: 2.4,           // fuel per second of thrust
  scanFuel: 3,             // fuel spent per completed scan
  scanRange: 240,          // pixels from a site to scan it
  scanSeconds: 1.4,        // channel time for one scan
  dockRange: 130,          // pixels from the depot to refuel
  refuelRate: 22,          // fuel per second while docked
};

export const MISSION = {
  durationSeconds: 360,    // the survey window: six minutes
  discoveriesToWin: 6,     // catalogue this many sites to complete the survey
  startFuel: 100,
  startCredits: 0,
  fuelWarnAt: 25,          // below this the HUD flashes and a warning sounds
};

export const PALETTE = {
  space: '#070b1a',
  spaceDeep: '#04060f',
  star: '#dfe8ff',
  hud: '#0b1526',
  hudEdge: '#2b4a73',
  text: '#dce9ff',
  dim: '#8fa8c8',
  gold: '#ffc857',
  fuel: '#57d9a3',
  warn: '#ff7a6b',
  scan: '#6fd3ff',
  ship: '#e8f1ff',
  flame: '#ffb347',
};

// The survey sector's named worlds. Each one is a place worth reaching:
// its type sets its colours, its value sets what a scan of it is worth.
export const PLANET_DEFS = [
  { name: 'Virelia',   type: 'ocean',   x: 640,  y: 520,  radius: 74, value: 120 },
  { name: 'Keth',      type: 'desert',  x: 1560, y: 380,  radius: 58, value: 100 },
  { name: 'Marrow',    type: 'ice',     x: 2350, y: 700,  radius: 66, value: 110 },
  { name: 'Solenne',   type: 'jungle',  x: 3120, y: 430,  radius: 80, value: 140 },
  { name: 'Brume',     type: 'gas',     x: 3720, y: 900,  radius: 104, value: 150 },
  { name: 'Tessell',   type: 'crystal', x: 900,  y: 1650, radius: 52, value: 130 },
  { name: 'Ondine',    type: 'ocean',   x: 1980, y: 1900, radius: 70, value: 120 },
  { name: 'Cinder',    type: 'volcanic',x: 2950, y: 2050, radius: 62, value: 160 },
  { name: 'Hollow',    type: 'barren',  x: 3650, y: 2150, radius: 48, value: 90 },
];

// Drifting signals that are not planets: worth more, harder to reach.
export const ANOMALY_DEFS = [
  { name: 'Whisper Beacon', x: 1250, y: 1050, value: 200 },
  { name: 'Choir Nebula',   x: 2650, y: 1250, value: 220 },
  { name: 'Relic Ring',     x: 3500, y: 1550, value: 240 },
  { name: 'Ghost Signal',   x: 1750, y: 2450, value: 210 },
  { name: 'Lantern Drift',  x: 800,  y: 2350, value: 190 },
];

// Home base: the depot where the ship launches and refuels.
export const DEPOT = { name: 'Meridian Depot', x: 420, y: 1400, radius: 46 };

export const PLANET_COLOURS = {
  ocean:    { base: '#2b6cb0', light: '#63b3ed', dark: '#1a365d', band: '#9fd8ff' },
  desert:   { base: '#c05621', light: '#f6ad55', dark: '#7b341e', band: '#ed8936' },
  ice:      { base: '#a0aec0', light: '#e2e8f0', dark: '#4a5568', band: '#bee3f8' },
  jungle:   { base: '#276749', light: '#68d391', dark: '#1c4532', band: '#9ae6b4' },
  gas:      { base: '#805ad5', light: '#d6bcfa', dark: '#44337a', band: '#b794f4' },
  crystal:  { base: '#319795', light: '#81e6d9', dark: '#234e52', band: '#4fd1c5' },
  volcanic: { base: '#9b2c2c', light: '#fc8181', dark: '#521b1b', band: '#f6ad55' },
  barren:   { base: '#718096', light: '#cbd5e0', dark: '#2d3748', band: '#a0aec0' },
};

export const DISCOVERY_LINES = {
  ocean:    'Liquid seas under a thin sky — a harbour world.',
  desert:   'Dune seas and buried riverbeds. Dry, but not dead.',
  ice:      'A frozen shell over a dark ocean. Something moves below.',
  jungle:   'Canopy from pole to pole. The air sings with spores.',
  gas:      'Storm bands a thousand kilometres wide, lit from within.',
  crystal:  'Prism fields catch the starlight and throw it back in chords.',
  volcanic: 'Fresh lava rivers. The ground is still being written.',
  barren:   'Cratered and quiet. Old, patient, honest rock.',
  anomaly:  'A signal with no sender. It answers the scan in kind.',
};
