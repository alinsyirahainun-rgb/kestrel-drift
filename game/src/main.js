// Kestrel Drift: the entry point. Sets up the canvas, the loop, and the small test hook the
// screenshot scenes use to place the game in a known state and freeze it for the frame.
import { STEP, VIEW } from './config.js';
import { makeCamera, trackCamera } from './camera.js';
import { drawSector } from './draw-sector.js';
import { drawShip } from './draw-ship.js';
import { drawEffects } from './draw-effects.js';
import { drawHud } from './hud.js';
import { drawStarMap } from './star-map.js';
import { drawTitle } from './title.js';
import { makeInput } from './input.js';
import { playEvents } from './audio.js';
import {
  makeGame, stepGame, sendScan, logSite, startJump, tryDock, pickJumpTarget,
  PHASE_FLY, PHASE_DONE, EVENT_SCAN,
} from './rules.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW.width * ratio;
  canvas.height = VIEW.height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

let game = makeGame(7);
let camera = makeCamera(game.sector);
let input = makeInput();
let screen = 'title';       // 'title' | 'play'
let frozen = false;         // set by the screenshot hook: the world stops, the drawing does not
let accumulator = 0;
let lastTime = performance.now();
let titleSeed = 7;

/** Press the key the rules need for whatever the pilot asked for. */
function handleActions(actions) {
  for (const action of actions) {
    if (screen === 'title') {
      screen = 'play';
      announce('Helm taken. Fly with W and A or D, scan with Space.');
      continue;
    }
    if (action === 'restart') {
      startRun(game.seed + 1);
      announce('New sector laid out.');
      continue;
    }
    if (action === 'map') {
      // The chart is always on screen; the key exists so the map is discoverable from the list.
      continue;
    }
    if (action === 'dock') {
      playEvents(tryDock(game));
      continue;
    }
    if (game.phase !== PHASE_FLY) continue;
    if (action === 'scan') {
      if (!scanOrLog()) playEvents(EVENT_SCAN);
    } else if (action === 'jump') {
      const target = pickJumpTarget(game) || game.sector.home;
      playEvents(startJump(game, target));
    }
  }
}

/** Space does double duty: scan a site not yet read, log one that has been. */
function scanOrLog() {
  const reach = nearestReach(game);
  if (reach && reach.scanned && !reach.visited) {
    playEvents(logSite(game));
    return true;
  }
  playEvents(sendScan(game));
  return true;
}

function nearestReach(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of state.sector.sites) {
    const distance = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
    if (distance <= 430 && distance < bestDistance) {
      bestDistance = distance;
      best = site;
    }
  }
  return best;
}

function startRun(seed) {
  game = makeGame(seed);
  camera = makeCamera(game.sector);
  input.clear();
  input.dispose();
  input = makeInput();
  screen = 'play';
}

function announce(text) {
  if (status) status.textContent = text;
}

/** One simulated step plus the camera, shared by the live loop and the screenshot scenes. */
function advance(dt) {
  const controls = input.controls();
  handleActions(input.takeActions());
  const events = stepGame(game, controls, dt);
  playEvents(events);
  trackCamera(camera, game.ship, game.ship.vx, game.ship.vy, dt);
}

function render() {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSector(ctx, camera, game);
  if (screen !== 'title') {
    drawShip(ctx, camera, game);
    drawEffects(ctx, camera, game);
    drawStarMap(ctx, game);
    drawHud(ctx, game);
  } else {
    drawShip(ctx, camera, game);
    drawEffects(ctx, camera, game);
    drawTitle(ctx, game);
  }
}

function frame(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (!frozen) {
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= STEP && guard < 8) {
      advance(STEP);
      accumulator -= STEP;
      guard += 1;
    }
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/**
 * The screenshot hook. `window.kestrel` lets a scene drive the real rules forward and then hold
 * the frame: the world stops (no tick) but the render keeps drawing, so effects do not die
 * between staging and capture.
 */
window.kestrel = {
  game() {
    return game;
  },
  /** Begin a run on `seed` and jump the title screen out of the way. */
  begin(seed) {
    titleSeed = seed;
    startRun(seed);
  },
  /** Advance `seconds` of game time at a fixed step, using `controls` throughout. */
  run(seconds, controls = { turn: 0, thrust: 0 }) {
    const steps = Math.round(seconds / STEP);
    const held = { turn: 0, thrust: 0 };
    input.clear();
    for (let index = 0; index < steps; index += 1) {
      const events = stepGame(game, { turn: controls.turn || 0, thrust: controls.thrust || 0 }, STEP);
      playEvents(events);
      trackCamera(camera, game.ship, game.ship.vx, game.ship.vy, STEP);
    }
    return held;
  },
  /** Call one of the game's verbs directly, as a keypress would. */
  act(name) {
    if (name === 'scan') sendScan(game);
    else if (name === 'log') logSite(game);
    else if (name === 'dock') tryDock(game);
    else if (name === 'jump') startJump(game, pickJumpTarget(game) || game.sector.home);
  },
  /** Put the ship somewhere with a given heading and speed, for staging a scene. */
  place(x, y, angle = -Math.PI / 2, speed = 0) {
    game.ship.x = x;
    game.ship.y = y;
    game.ship.angle = angle;
    game.ship.vx = Math.sin(angle) * speed;
    game.ship.vy = -Math.cos(angle) * speed;
    camera.x = x;
    camera.y = y;
  },
  /** Line the camera up on a point at once, with no easing. */
  look(x, y, zoom = 1) {
    camera.x = x;
    camera.y = y;
    camera.zoom = zoom;
  },
  freeze() {
    frozen = true;
    accumulator = 0;
  },
  unfreeze() {
    frozen = false;
    lastTime = performance.now();
  },
  screen() {
    return screen;
  },
  title(seed) {
    titleSeed = seed;
    screen = 'title';
    game = makeGame(seed);
    camera = makeCamera(game.sector);
    camera.y = game.sector.home.y - 40;
  },
  step(n = 1) {
    for (let index = 0; index < n; index += 1) advance(STEP);
  },
  zoom(value) {
    camera.zoom = value;
  },
};

announce(`Kestrel Drift ready. Sector seed ${titleSeed}. Press any key to take the helm.`);
