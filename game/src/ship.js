// Starlight Cartographer — steering the survey ship.
// Two ways to fly it: the player's keys (handled by input.js) and the
// autopilot (used by the screenshot scenes), both answering the same
// question — which way to turn, whether to thrust, whether to brake.
import { SHIP } from './config.js';

// Wrap an angle into [-PI, PI] so a turn is always the short way round.
export function angleDifference(from, to) {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

// Which way to turn: -1 for left, 1 for right, 0 when already on course.
// Shared by the autopilot and by mouse steering in main.js.
export function turnToward(currentAngle, targetAngle) {
  const diff = angleDifference(currentAngle, targetAngle);
  if (diff > 0.12) return 1;
  if (diff < -0.12) return -1;
  return 0;
}

// The autopilot's answer for one step: turn toward the target, thrust when
// the nose is near it, brake when close and fast, and hold still when the
// ship is already on top of the target.
export function autopilotInput(ship, targetX, targetY, arriveDist) {
  const dx = targetX - ship.x;
  const dy = targetY - ship.y;
  const dist = Math.hypot(dx, dy);
  const wanted = Math.atan2(dy, dx);
  const diff = angleDifference(ship.angle, wanted);
  const speed = Math.hypot(ship.vx, ship.vy);
  const input = { left: false, right: false, thrust: false, brake: false, scan: false };
  if (dist < (arriveDist || 60)) {
    if (speed > 40) input.brake = true;
    return input;
  }
  const turn = turnToward(ship.angle, wanted);
  if (turn < 0) input.left = true;
  else if (turn > 0) input.right = true;
  // Thrust only while the nose is roughly on the target, and ease off
  // when the ship is already racing toward it.
  if (Math.abs(diff) < 0.5 && speed < SHIP.maxSpeed * 0.85) input.thrust = true;
  if (Math.abs(diff) > 1.2 && speed > 120) input.brake = true;
  return input;
}

// Where the ship will be after `seconds` if it keeps its current velocity:
// the autopilot's look-ahead for choosing a scan target.
export function predictedPosition(ship, seconds) {
  return {
    x: ship.x + ship.vx * seconds,
    y: ship.y + ship.vy * seconds,
  };
}
