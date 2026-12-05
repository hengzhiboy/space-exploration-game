// Starlight Cartographer — the game loop: boot the canvas, own the screens,
// step the world on a fixed clock, and draw every frame. The ?shot= query
// stages a deterministic screenshot scene instead of the title screen.
import { VIEW } from './config.js';
import { bindInput, clearPressed, createInput, readStepInput } from './input.js';
import { buildSky, createState, stepWorld, EVENT_OVER, EVENT_SCANNED, SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { cameraFor, drawFrame } from './render.js';
import { stageShot } from './shots.js';
import { turnToward } from './ship.js';
import { MISSION } from './config.js';
import { createAudio, playClick, playDiscovery, playLose, playScanTick, playWarning, playWin, setThrustHum, unlockAudio } from './audio.js';

const STEP = 1 / 60;
const SEED = 1;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || SEED) || SEED;

const sky = buildSky(seed);
let state = createState(seed);
const input = createInput();
const audio = createAudio();
bindInput(input, canvas);

let screen = SCREEN_TITLE;
let warnedLowFuel = false;
let lastScanTick = 0;

if (shotName) {
  // Screenshot mode: stage the scene, draw one frame, stop. No loop, no
  // audio, no input — the frame is the same every time for the seed.
  const staged = stageShot(shotName, state);
  screen = staged.screen;
  state.screen = screen;
  drawFrame(ctx, state, sky, shotName === 'end' ? 240 : shotName === 'play' ? 12 : 6);
  const status = document.getElementById('status');
  if (status) status.textContent = `Starlight Cartographer, ${screen} scene, ${state.discovered} sites catalogued, ${state.credits} credits.`;
} else {
  startLoop();
}

function startLoop() {
  let last = performance.now();
  let accumulator = 0;
  let time = 0;

  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += elapsed;

    unlockAudio(audio);
    // Enter launches from the title or restarts after the end screen.
    if (input.enterPressed) {
      if (screen === SCREEN_TITLE || screen === SCREEN_END) {
        state = createState(seed);
        state.screen = SCREEN_PLAY;
        screen = SCREEN_PLAY;
        warnedLowFuel = false;
        playClick(audio);
      }
      clearPressed(input);
    }
    // Mouse steering: hold the button and the ship turns toward the click.
    // The click is converted through the real camera, not an assumed one,
    // so steering stays true at the sector's clamped edges.
    if (input.mouseDown && screen === SCREEN_PLAY) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = VIEW.width / rect.width;
      const scaleY = VIEW.height / rect.height;
      const camera = cameraFor(state);
      const worldX = input.mouseX * scaleX + camera.x;
      const worldY = input.mouseY * scaleY + camera.y;
      const wanted = Math.atan2(worldY - state.ship.y, worldX - state.ship.x);
      const turn = turnToward(state.ship.angle, wanted);
      input.left = turn < 0;
      input.right = turn > 0;
      input.thrust = turn === 0;
    }

    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const event = stepWorld(state, STEP, readStepInput(input));
        if (event & EVENT_SCANNED) {
          playDiscovery(audio);
          lastScanTick = time;
        }
        if (state.scanning && time - lastScanTick > 0.45) {
          playScanTick(audio);
          lastScanTick = time;
        }
        if (state.fuel < MISSION.fuelWarnAt && !warnedLowFuel) {
          warnedLowFuel = true;
          playWarning(audio);
        }
        if (state.fuel > MISSION.fuelWarnAt + 5) warnedLowFuel = false;
        if (event & EVENT_OVER) {
          screen = SCREEN_END;
          if (state.endReason === 'win') playWin(audio);
          else playLose(audio);
        }
      }
      setThrustHum(audio, state.ship.thrusting && state.screen === SCREEN_PLAY);
    } else {
      setThrustHum(audio, false);
    }
    clearPressed(input);

    drawFrame(ctx, state, sky, time);
    const status = document.getElementById('status');
    if (status) {
      status.textContent =
        screen === SCREEN_TITLE
          ? 'Starlight Cartographer: press Enter to launch the survey.'
          : screen === SCREEN_END
            ? `Survey over: ${state.discovered} sites catalogued, ${state.credits} credits. Press Enter to fly again.`
            : `Fuel ${Math.round(state.fuel)} percent, ${state.credits} credits, ${state.discovered} sites catalogued, ${Math.ceil(state.timeLeft)} seconds left.`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
