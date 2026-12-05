// The ship: a survey cutter with a main drive, retro thrusters and a helm that turns rather than
// strafes. Everything here is the ship's own state and how one fixed step moves it; nothing draws.
import { SHIP, STEP } from './config.js';

export function makeShip(x, y, angle = -Math.PI / 2) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle,
    hull: SHIP.hull,
    fuel: 100,
    cargo: { ice: 0, ore: 0, relics: 0, salvage: 0, data: 0 },
    thrusting: false,
    retro: false,
    // Trail points, newest last: the exhaust read that makes thrust and drift visible.
    trail: [],
    trailClock: 0,
  };
}

const DRAG_PER_STEP = Math.pow(SHIP.drag, STEP);

/**
 * Advance the ship one step under `controls` ({ turn: -1..1, thrust: 0..1 }). Fuel is spent by the
 * engines only; a drifting ship costs nothing but the time it takes.
 */
export function stepShip(ship, controls, dt) {
  const turn = Math.max(-1, Math.min(1, controls.turn));
  ship.angle += turn * SHIP.turnRate * dt;

  let thrust = Math.max(0, Math.min(1, controls.thrust));
  if (thrust > 0 && ship.fuel <= 0) thrust = 0;
  ship.thrusting = thrust > 0;
  ship.retro = false;

  if (thrust > 0) {
    const accel = SHIP.thrust * thrust;
    ship.vx += Math.sin(ship.angle) * accel * dt;
    ship.vy += -Math.cos(ship.angle) * accel * dt;
    // A modest burn rate so a full tank crosses the sector and comes home.
    ship.fuel = Math.max(0, ship.fuel - 0.55 * thrust * dt);
  }

  ship.vx *= DRAG_PER_STEP;
  ship.vy *= DRAG_PER_STEP;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The exhaust trail: a point every few steps while the drive burns, aged out by the renderer.
  ship.trailClock += dt;
  if (ship.thrusting && ship.trailClock >= 0.028) {
    ship.trailClock = 0;
    ship.trail.push({
      x: ship.x - Math.sin(ship.angle) * 14,
      y: ship.y + Math.cos(ship.angle) * 14,
      life: 1,
    });
    if (ship.trail.length > 90) ship.trail.shift();
  }
  for (const point of ship.trail) point.life -= dt * 0.85;
  ship.trail = ship.trail.filter((point) => point.life > 0);

  return ship;
}

/** Speed in px/s, for the HUD's drift readout. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** True when the ship is still enough for a scan to be worth sending. */
export function isSteady(ship) {
  return shipSpeed(ship) < 55;
}
