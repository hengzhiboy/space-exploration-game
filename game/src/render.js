// Starlight Cartographer — everything the player sees, drawn on one canvas:
// the parallax starfield and nebulae, the planets and anomalies, the ship
// with its thrust flame, and the interface: HUD bar, discovery log,
// minimap, scan ring, title screen and end screen.
import { DEPOT, MISSION, PALETTE, PLANET_COLOURS, SHIP, VIEW, WORLD } from './config.js';
import { END_STRANDED, END_TIME, END_WIN, SCREEN_END, SCREEN_PLAY, SCREEN_TITLE, nearestSite } from './world.js';

const FONT = (px, weight) => `${weight || 400} ${px}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
const MONO = (px) => `${px}px "SF Mono", "Cascadia Code", Consolas, monospace`;

// The camera follows the ship, clamped to the sector's edges. On the title
// screen the ship sits low in the frame, below the title block, instead of
// dead centre behind it.
export function cameraFor(state) {
  const ship = state.ship;
  const anchorY = state.screen === SCREEN_TITLE ? VIEW.height * 0.8 : VIEW.height / 2;
  const x = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2));
  const y = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - anchorY));
  return { x, y };
}

function drawStarfield(ctx, sky, camera, time) {
  ctx.fillStyle = PALETTE.spaceDeep;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const nebula of sky.nebulae) {
    const x = nebula.x - camera.x * 0.85;
    const y = nebula.y - camera.y * 0.85;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, nebula.radius);
    grad.addColorStop(0, `hsla(${nebula.hue}, 70%, 55%, ${nebula.alpha})`);
    grad.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - nebula.radius, y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
  }
  for (const star of sky.stars) {
    const parallax = 1 - star.layer * 0.18;
    const x = star.x - camera.x * parallax;
    const y = star.y - camera.y * parallax;
    if (x < -4 || x > VIEW.width + 4 || y < -4 || y > VIEW.height + 4) continue;
    const alpha = 0.45 + 0.45 * Math.abs(Math.sin(time * 0.7 + star.twinkle));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = star.layer === 2 ? '#fff6d8' : PALETTE.star;
    ctx.beginPath();
    ctx.arc(x, y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, planet, camera, time) {
  const x = planet.x - camera.x;
  const y = planet.y - camera.y;
  if (x < -planet.radius - 40 || x > VIEW.width + planet.radius + 40) return;
  if (y < -planet.radius - 40 || y > VIEW.height + planet.radius + 40) return;
  const colours = PLANET_COLOURS[planet.type];
  const grad = ctx.createRadialGradient(
    x - planet.radius * 0.35, y - planet.radius * 0.4, planet.radius * 0.1,
    x, y, planet.radius,
  );
  grad.addColorStop(0, colours.light);
  grad.addColorStop(0.55, colours.base);
  grad.addColorStop(1, colours.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands, drifting slowly so a world reads as a place.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = colours.band;
  ctx.lineWidth = 5;
  for (let i = -2; i <= 2; i += 1) {
    const by = y + i * planet.radius * 0.34 + Math.sin(time * 0.2 + planet.detail) * 4;
    ctx.beginPath();
    ctx.ellipse(x, by, planet.radius * 0.98, planet.radius * 0.22, 0.08 * i, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Craters seeded from the planet's own detail number.
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = colours.dark;
  let seed = planet.detail;
  for (let i = 0; i < 6; i += 1) {
    seed = (seed * 9301 + 49297) % 233280;
    const cx = x + ((seed / 233280) - 0.5) * planet.radius * 1.4;
    const cy = y + (((seed * 7) % 233280) / 233280 - 0.5) * planet.radius * 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, planet.radius * (0.08 + (seed % 7) * 0.01), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Atmosphere rim, brighter on scanned worlds.
  ctx.strokeStyle = planet.scanned ? PALETTE.fuel : colours.light;
  ctx.globalAlpha = planet.scanned ? 0.9 : 0.45;
  ctx.lineWidth = planet.scanned ? 3 : 2;
  ctx.beginPath();
  ctx.arc(x, y, planet.radius + 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Name tag and a check mark once catalogued.
  ctx.font = FONT(15, 600);
  ctx.textAlign = 'center';
  ctx.fillStyle = planet.scanned ? PALETTE.fuel : PALETTE.text;
  ctx.fillText(planet.scanned ? `✓ ${planet.name}` : planet.name, x, y - planet.radius - 12);
}

function drawAnomaly(ctx, anomaly, camera, time) {
  const x = anomaly.x - camera.x;
  const y = anomaly.y - camera.y;
  if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.2 + anomaly.phase);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.4 + anomaly.phase);
  ctx.strokeStyle = anomaly.scanned ? PALETTE.fuel : PALETTE.scan;
  ctx.globalAlpha = 0.75 * pulse + 0.25;
  ctx.lineWidth = 2;
  for (let ring = 0; ring < 3; ring += 1) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 30 + ring * 9, 12 + ring * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.fillStyle = anomaly.scanned ? PALETTE.fuel : '#bfe9ff';
  ctx.beginPath();
  ctx.arc(x, y, 5 + pulse * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = FONT(14, 600);
  ctx.textAlign = 'center';
  ctx.fillStyle = anomaly.scanned ? PALETTE.fuel : PALETTE.scan;
  ctx.fillText(anomaly.scanned ? `✓ ${anomaly.name}` : `? ${anomaly.name}`, x, y - 52);
}

function drawDepot(ctx, camera, time) {
  const x = DEPOT.x - camera.x;
  const y = DEPOT.y - camera.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(-26, -26, 52, 52);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-18, -18, 36, 36);
  ctx.restore();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = FONT(14, 600);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`${DEPOT.name} — refuel`, x, y - 44);
  ctx.font = FONT(12);
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('dock within range to refill tanks', x, y + DEPOT.radius + 22);
}

function drawShip(ctx, state, camera) {
  const ship = state.ship;
  const x = ship.x - camera.x;
  const y = ship.y - camera.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 14 + Math.random() * 10;
    const grad = ctx.createLinearGradient(-SHIP.radius, 0, -SHIP.radius - flicker - 12, 0);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(0.5, PALETTE.flame);
    grad.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-SHIP.radius + 2, -6);
    ctx.lineTo(-SHIP.radius - flicker - 10, 0);
    ctx.lineTo(-SHIP.radius + 2, 6);
    ctx.closePath();
    ctx.fill();
  }
  // The hull: a dart silhouette with a survey dish on its spine.
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(SHIP.radius + 8, 0);
  ctx.lineTo(-SHIP.radius, -11);
  ctx.lineTo(-SHIP.radius + 6, -4);
  ctx.lineTo(-SHIP.radius + 6, 4);
  ctx.lineTo(-SHIP.radius, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1b2f4d';
  ctx.beginPath();
  ctx.arc(2, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.scan;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(2, 0, 8, -0.9, 0.9);
  ctx.stroke();
  ctx.restore();

  // Scan ring while a scan channels, and the range ring when a site is near.
  const { site, edgeDist } = nearestSite(state, ship.x, ship.y);
  if (state.scanning) {
    const target = state.scanning.target;
    const tx = target.x - camera.x;
    const ty = target.y - camera.y;
    ctx.strokeStyle = PALETTE.scan;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tx, ty, target.radius + 14, -Math.PI / 2, -Math.PI / 2 + state.scanning.progress * Math.PI * 2);
    ctx.stroke();
    ctx.font = FONT(13, 600);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.scan;
    ctx.fillText(`SCANNING ${target.name.toUpperCase()} ${Math.round(state.scanning.progress * 100)}%`, tx, ty - target.radius - 30);
  } else if (site && !site.scanned && edgeDist < SHIP.scanRange && state.screen === SCREEN_PLAY) {
    ctx.strokeStyle = 'rgba(111, 211, 255, 0.5)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(site.x - camera.x, site.y - camera.y, site.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = FONT(13, 600);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.scan;
    ctx.fillText(`Press E / Space to scan ${site.name}`, site.x - camera.x, site.y - camera.y - site.radius - 12);
  }
  // Discovery flash rings.
  for (const flash of state.flashes) {
    const progress = flash.age / 1.2;
    ctx.strokeStyle = `rgba(87, 217, 163, ${1 - progress})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(flash.x - camera.x, flash.y - camera.y, flash.radius + progress * 70, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// The top HUD bar: fuel, credits, the mission clock and the objective.
function drawHud(ctx, state) {
  ctx.fillStyle = 'rgba(7, 12, 26, 0.82)';
  ctx.fillRect(0, 0, VIEW.width, 64);
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 64.5);
  ctx.lineTo(VIEW.width, 64.5);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = FONT(20, 700);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('✦ STARLIGHT CARTOGRAPHER', 18, 27);
  ctx.font = FONT(12);
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Survey Sector K-77  ·  W thrust · A/D turn · S brake · E scan · M mute', 18, 48);

  // Fuel gauge.
  const fuelX = 470;
  const lowFuel = state.fuel < MISSION.fuelWarnAt;
  ctx.font = FONT(13, 600);
  ctx.fillStyle = lowFuel ? PALETTE.warn : PALETTE.text;
  ctx.fillText('FUEL', fuelX, 24);
  ctx.fillStyle = '#13233d';
  ctx.fillRect(fuelX, 32, 150, 14);
  ctx.fillStyle = lowFuel ? PALETTE.warn : PALETTE.fuel;
  ctx.fillRect(fuelX, 32, 150 * Math.max(0, state.fuel / 100), 14);
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.strokeRect(fuelX, 32, 150, 14);
  ctx.fillStyle = PALETTE.text;
  ctx.font = MONO(13);
  ctx.fillText(`${Math.round(state.fuel)}%`, fuelX + 158, 45);

  // Credits.
  ctx.font = FONT(13, 600);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('CREDITS', 680, 24);
  ctx.font = MONO(20);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${state.credits} cr`, 680, 48);

  // Discoveries.
  ctx.font = FONT(13, 600);
  ctx.fillStyle = PALETTE.scan;
  ctx.fillText('CATALOGUED', 830, 24);
  ctx.font = MONO(20);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${state.discovered} / ${MISSION.discoveriesToWin}`, 830, 48);

  // Mission clock.
  const seconds = Math.max(0, Math.ceil(state.timeLeft));
  const mm = String(Math.floor(seconds / 60)).padStart(1, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  ctx.font = FONT(13, 600);
  ctx.fillStyle = state.timeLeft < 60 ? PALETTE.warn : PALETTE.text;
  ctx.fillText('WINDOW', 1000, 24);
  ctx.font = MONO(20);
  ctx.fillText(`${mm}:${ss}`, 1000, 48);

  // Low fuel: a pulsing red frame around the whole view.
  if (state.fuel < MISSION.fuelWarnAt && state.screen === SCREEN_PLAY) {
    const pulse = 0.25 + 0.2 * Math.abs(Math.sin(Date.now() / 300));
    ctx.strokeStyle = `rgba(255, 122, 107, ${pulse})`;
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, VIEW.width - 5, VIEW.height - 5);
  }
}

// The discovery log: the mission's diary, bottom left.
function drawLog(ctx, state) {
  const width = 430;
  const height = 22 + state.log.length * 20 + 10;
  const x = 14;
  const y = VIEW.height - height - 14;
  ctx.fillStyle = 'rgba(7, 12, 26, 0.82)';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.strokeRect(x + 0.5, y + 0.5, width, height);
  ctx.font = FONT(12, 700);
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('— DISCOVERY LOG —', x + 12, y + 20);
  ctx.font = FONT(13);
  state.log.forEach((entry, i) => {
    ctx.fillStyle = entry.tone === 'good' ? PALETTE.fuel : entry.tone === 'bad' ? PALETTE.warn : entry.tone === 'scan' ? PALETTE.scan : PALETTE.text;
    ctx.fillText(entry.text, x + 12, y + 42 + i * 20);
  });
}

// The minimap: the whole sector at a glance, bottom right.
function drawMinimap(ctx, state) {
  const width = 210;
  const height = 140;
  const x = VIEW.width - width - 14;
  const y = VIEW.height - height - 14;
  const sx = width / WORLD.width;
  const sy = height / WORLD.height;
  ctx.fillStyle = 'rgba(7, 12, 26, 0.82)';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.strokeRect(x + 0.5, y + 0.5, width, height);
  ctx.font = FONT(11, 700);
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('SECTOR MAP', x + 8, y + 15);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(x + DEPOT.x * sx - 2, y + DEPOT.y * sy - 2, 4, 4);
  for (const planet of state.planets) {
    ctx.fillStyle = planet.scanned ? PALETTE.fuel : PALETTE.text;
    ctx.beginPath();
    ctx.arc(x + planet.x * sx, y + planet.y * sy, planet.scanned ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const anomaly of state.anomalies) {
    ctx.fillStyle = anomaly.scanned ? PALETTE.fuel : PALETTE.scan;
    ctx.beginPath();
    ctx.arc(x + anomaly.x * sx, y + anomaly.y * sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Viewport rectangle and the ship.
  const camera = cameraFor(state);
  ctx.strokeStyle = 'rgba(220, 233, 255, 0.45)';
  ctx.strokeRect(x + camera.x * sx, y + camera.y * sy, VIEW.width * sx, VIEW.height * sy);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + state.ship.x * sx, y + state.ship.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4, 6, 15, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONT(15, 700);
  ctx.fillText('T H E   C A R T O G R A P H E R S ’   G U I L D   P R E S E N T S', VIEW.width / 2, 218);
  ctx.fillStyle = PALETTE.text;
  ctx.font = FONT(64, 800);
  ctx.fillText('STARLIGHT', VIEW.width / 2, 292);
  ctx.fillText('CARTOGRAPHER', VIEW.width / 2, 362);
  ctx.font = FONT(20);
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Pilot a survey ship across Sector K-77. Chart its worlds,', VIEW.width / 2, 412);
  ctx.fillText('answer its signals, and mind your fuel — the window is six minutes.', VIEW.width / 2, 440);
  ctx.font = FONT(16, 600);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('W thrust · A / D turn · S brake · E or Space scan · Enter to launch', VIEW.width / 2, 500);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONT(22, 700);
  ctx.fillText('— Press Enter to launch —', VIEW.width / 2, 556);
  ctx.font = FONT(14);
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(`Catalogue ${MISSION.discoveriesToWin} sites to complete the survey · dock at ${DEPOT.name} to refuel`, VIEW.width / 2, 600);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(4, 6, 15, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const stats = state.endStats || { discovered: 0, credits: 0, timeLeft: 0, fuel: 0 };
  ctx.textAlign = 'center';
  const won = state.endReason === END_WIN;
  ctx.fillStyle = won ? PALETTE.fuel : PALETTE.warn;
  ctx.font = FONT(52, 800);
  ctx.fillText(
    won ? 'SURVEY COMPLETE' : state.endReason === END_TIME ? 'WINDOW CLOSED' : 'ADRIFT',
    VIEW.width / 2, 280,
  );
  ctx.fillStyle = PALETTE.text;
  ctx.font = FONT(20);
  ctx.fillText(
    won
      ? 'Six sites charted. Sector K-77 is on the Guild’s maps — because of you.'
      : state.endReason === END_TIME
        ? 'The six minutes ran out with the sector half-charted.'
        : 'The tanks ran dry far from the depot. The tug is coming.',
    VIEW.width / 2, 330,
  );
  ctx.font = MONO(22);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`${stats.discovered} sites catalogued   ·   ${stats.credits} credits earned`, VIEW.width / 2, 400);
  ctx.font = FONT(16);
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(`Fuel remaining ${stats.fuel}%   ·   Time left ${Math.floor(stats.timeLeft / 60)}:${String(Math.floor(stats.timeLeft % 60)).padStart(2, '0')}`, VIEW.width / 2, 440);
  ctx.font = FONT(18, 700);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('Press Enter to fly again', VIEW.width / 2, 510);
  ctx.textAlign = 'left';
}

// Draw one frame: the world, then the interface, then the screen overlay.
export function drawFrame(ctx, state, sky, time) {
  const camera = cameraFor(state);
  drawStarfield(ctx, sky, camera, time);
  drawDepot(ctx, camera, time);
  for (const planet of state.planets) drawPlanet(ctx, planet, camera, time);
  for (const anomaly of state.anomalies) drawAnomaly(ctx, anomaly, camera, time);
  drawShip(ctx, state, camera);
  if (state.screen !== SCREEN_TITLE) {
    drawHud(ctx, state);
    drawLog(ctx, state);
    drawMinimap(ctx, state);
  }
  if (state.screen === SCREEN_TITLE) drawTitle(ctx, state);
  if (state.screen === SCREEN_END) drawEnd(ctx, state);
}
