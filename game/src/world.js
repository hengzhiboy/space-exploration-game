// Starlight Cartographer — the survey sector: its stars, worlds, the ship's
// state and the rules that move a mission forward (thrust, fuel, scanning,
// the clock, winning and losing).
import { ANOMALY_DEFS, DEPOT, MISSION, PLANET_DEFS, SHIP, WORLD } from './config.js';
import { intBetween, makeRng, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

export const END_WIN = 'win';
export const END_TIME = 'time';
export const END_STRANDED = 'stranded';

export const EVENT_NONE = 0;
export const EVENT_SCANNED = 1;
export const EVENT_OVER = 2;

// Build the sector's background: three parallax layers of stars and a few
// soft nebulae, all placed by the seeded generator so seed 1 always looks
// the same.
export function buildSky(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = 260 - layer * 70;
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: rng() * WORLD.width,
        y: rng() * WORLD.height,
        layer,
        size: layer === 0 ? range(rng, 0.6, 1.2) : range(rng, 1.0, 2.2),
        twinkle: range(rng, 0, Math.PI * 2),
      });
    }
  }
  const nebulae = [];
  const hues = [222, 268, 190, 320, 24];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      radius: range(rng, 320, 620),
      hue: hues[i % hues.length],
      alpha: range(rng, 0.05, 0.11),
    });
  }
  return { stars, nebulae };
}

// A fresh mission: the ship at the depot, full fuel, the clock running,
// nothing catalogued yet.
export function createState(seed) {
  const planets = PLANET_DEFS.map((def) => ({
    ...def,
    kind: 'planet',
    scanned: false,
    detail: intBetween(makeRng(seed + def.x), 0, 999),
  }));
  const anomalies = ANOMALY_DEFS.map((def) => ({
    ...def,
    kind: 'anomaly',
    radius: 34,
    scanned: false,
    phase: range(makeRng(seed + def.x), 0, Math.PI * 2),
  }));
  return {
    seed,
    screen: SCREEN_TITLE,
    timeLeft: MISSION.durationSeconds,
    elapsed: 0,
    fuel: MISSION.startFuel,
    credits: MISSION.startCredits,
    discovered: 0,
    ship: {
      x: DEPOT.x + DEPOT.radius + 60,
      y: DEPOT.y,
      vx: 0,
      vy: 0,
      angle: 0,
      thrusting: false,
      braking: false,
    },
    planets,
    anomalies,
    log: [
      { text: 'Survey window open — 6:00 on the clock.', tone: 'info' },
      { text: `Launch from ${DEPOT.name}. Catalogue ${MISSION.discoveriesToWin} sites to win.`, tone: 'info' },
      { text: 'Fly with W / arrows, scan with E or Space near a world.', tone: 'hint' },
    ],
    scanning: null,       // { target, progress } while a scan channels
    endReason: null,
    endStats: null,
    flashes: [],          // transient rings drawn when a discovery lands
    fuelWarned: false,    // whether the low-fuel warning has been logged
    best: 0,
  };
}

export function allSites(state) {
  return state.planets.concat(state.anomalies);
}

export function nearestSite(state, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const site of allSites(state)) {
    const dx = site.x - x;
    const dy = site.y - y;
    const dist = Math.hypot(dx, dy) - site.radius;
    if (dist < bestDist) {
      bestDist = dist;
      best = site;
    }
  }
  return { site: best, edgeDist: bestDist };
}

function addLog(state, text, tone) {
  state.log.push({ text, tone: tone || 'info' });
  if (state.log.length > 9) state.log.splice(0, state.log.length - 9);
}

function finishMission(state, reason) {
  state.screen = SCREEN_END;
  state.endReason = reason;
  state.endStats = {
    discovered: state.discovered,
    credits: state.credits,
    timeLeft: Math.max(0, state.timeLeft),
    fuel: Math.max(0, Math.round(state.fuel)),
  };
  if (reason === END_WIN) {
    addLog(state, `Survey complete — ${state.discovered} sites charted. The Guild pays out.`, 'good');
  } else if (reason === END_TIME) {
    addLog(state, 'The survey window closed. The sector keeps its secrets.', 'bad');
  } else {
    addLog(state, 'Fuel exhausted, drifting cold. A rescue tug is coming.', 'bad');
  }
  return EVENT_OVER;
}

// One simulation step: steer the ship, burn fuel, run the clock, channel a
// scan, refuel at the depot, and check the mission's end conditions.
// `input` is { left, right, thrust, brake, scan } for this step.
export function stepWorld(state, dt, input) {
  if (state.screen !== SCREEN_PLAY) return EVENT_NONE;
  const ship = state.ship;
  let event = EVENT_NONE;

  // Steering: turn, then thrust along the nose; drag bleeds speed away.
  if (input.left) ship.angle -= SHIP.turnSpeed * dt;
  if (input.right) ship.angle += SHIP.turnSpeed * dt;
  ship.thrusting = false;
  ship.braking = false;
  if (input.thrust && state.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
  }
  if (input.brake) {
    ship.vx *= Math.max(0, 1 - 2.2 * dt);
    ship.vy *= Math.max(0, 1 - 2.2 * dt);
    ship.braking = true;
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The sector has edges: bounce softly off them, never leave the map.
  if (ship.x < 30) { ship.x = 30; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 30) { ship.x = WORLD.width - 30; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 30) { ship.y = 30; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 30) { ship.y = WORLD.height - 30; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // The clock only runs while playing.
  state.elapsed += dt;
  state.timeLeft -= dt;

  // One warning as the tanks cross the low mark, so the log — not just the
  // gauge — tells the pilot to head home.
  if (state.fuel < MISSION.fuelWarnAt && !state.fuelWarned) {
    state.fuelWarned = true;
    addLog(state, `Fuel low — ${Math.round(state.fuel)}% left. Return to ${DEPOT.name} to refuel.`, 'bad');
  }
  if (state.fuel > MISSION.fuelWarnAt + 10) state.fuelWarned = false;

  // Docked at the depot, the tanks fill again.
  const depotDist = Math.hypot(ship.x - DEPOT.x, ship.y - DEPOT.y);
  const docked = depotDist < DEPOT.radius + SHIP.dockRange;
  if (docked && state.fuel < MISSION.startFuel) {
    state.fuel = Math.min(MISSION.startFuel, state.fuel + SHIP.refuelRate * dt);
  }

  // Scanning: hold near a site and the scan channels, then lands.
  const { site, edgeDist } = nearestSite(state, ship.x, ship.y);
  const inRange = site && !site.scanned && edgeDist < SHIP.scanRange;
  if (input.scan && inRange) {
    if (!state.scanning || state.scanning.target !== site) {
      state.scanning = { target: site, progress: 0 };
      addLog(state, `Scanning ${site.name}…`, 'scan');
    }
    state.scanning.progress += dt / SHIP.scanSeconds;
    if (state.scanning.progress >= 1) {
      site.scanned = true;
      state.discovered += 1;
      state.credits += site.value;
      state.fuel = Math.max(0, state.fuel - SHIP.scanFuel);
      state.flashes.push({ x: site.x, y: site.y, radius: site.radius, age: 0 });
      addLog(state, `${site.name} catalogued — +${site.value} cr. ${site.kind === 'planet' ? 'World' : 'Signal'} logged.`, 'good');
      state.scanning = null;
      event |= EVENT_SCANNED;
    }
  } else {
    state.scanning = null;
  }
  for (const flash of state.flashes) flash.age += dt;
  state.flashes = state.flashes.filter((f) => f.age < 1.2);

  // End conditions: the survey is complete, the window closes, or the
  // tanks run dry away from the depot.
  if (state.discovered >= MISSION.discoveriesToWin) return finishMission(state, END_WIN) | event;
  if (state.timeLeft <= 0) return finishMission(state, END_TIME) | event;
  if (state.fuel <= 0 && !docked && speed < 12) return finishMission(state, END_STRANDED) | event;
  return event;
}
