// Starlight Cartographer — the screenshot scenes behind ?shot=start|play|end.
// Each scene plays the real rules forward from a fresh sector with the same
// seed, steered by the autopilot, so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { DEPOT, MISSION, SHIP } from './config.js';
import { autopilotInput } from './ship.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_TITLE, allSites, nearestSite, stepWorld } from './world.js';

const STEP = 1 / 60;
// Seconds of autopilot flight before each scene's frame is taken. The play
// scene stops mid-survey — the autopilot is quick enough to win inside
// half a minute, so 12 seconds keeps the frame in the middle of the game.
const PLAY_SECONDS = 12;
const END_LIMIT_SECONDS = 600;

// Pick the autopilot's next destination: the nearest unscanned site, or the
// depot when the tanks are low and the ship is far from home.
function chooseTarget(state) {
  const ship = state.ship;
  if (state.fuel < 35) {
    const depotDist = Math.hypot(ship.x - DEPOT.x, ship.y - DEPOT.y);
    if (depotDist > 400) return { x: DEPOT.x, y: DEPOT.y, scan: false };
  }
  let best = null;
  let bestDist = Infinity;
  for (const site of allSites(state)) {
    if (site.scanned) continue;
    const dist = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = site;
    }
  }
  if (!best) return null;
  return { x: best.x, y: best.y, scan: true, site: best };
}

// One autopilot step: fly at the target, and scan when a site is in range.
function autopilotStep(state) {
  const target = chooseTarget(state);
  if (!target) return { left: false, right: false, thrust: false, brake: true, scan: false };
  const arrive = target.scan ? target.site.radius + SHIP.scanRange * 0.45 : 90;
  const input = autopilotInput(state.ship, target.x, target.y, arrive);
  if (target.scan) {
    const { edgeDist } = nearestSite(state, state.ship.x, state.ship.y);
    input.scan = edgeDist < SHIP.scanRange;
  }
  return input;
}

/**
 * Set `state` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, state) {
  if (name === 'play' || name === 'end') {
    state.screen = SCREEN_PLAY;
    const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
    for (let t = 0; t < limit; t += STEP) {
      if (state.screen !== SCREEN_PLAY) break;
      stepWorld(state, STEP, autopilotStep(state));
    }
    return { screen: state.screen === SCREEN_END ? SCREEN_END : SCREEN_PLAY };
  }
  // The start scene: the title over a live sector, the ship parked in a
  // photogenic spot — Tessell to its left, the Whisper Beacon above it —
  // with its engine lit.
  state.screen = SCREEN_TITLE;
  state.ship.x = 1400;
  state.ship.y = 1650;
  state.ship.angle = -2.1;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.thrusting = true;
  return { screen: SCREEN_TITLE, best: 0 };
}

// The mission's target, for the title screen's reminder line.
export function missionTarget() {
  return MISSION.discoveriesToWin;
}
