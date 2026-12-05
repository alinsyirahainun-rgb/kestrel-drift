// The rules of a survey run: what a scan answers, what logging a site yields, what a jump costs
// and when the run is over. This module owns the world state and advances it; the renderer and the
// HUD only read it.
import { JUMP, SCAN, SHIP, STEP, SECTOR } from './config.js';
import { buildSector } from './sector.js';
import { makeShip, stepShip, shipSpeed } from './ship.js';

export const PHASE_FLY = 'fly';
export const PHASE_SPOOL = 'spool';
export const PHASE_ARRIVE = 'arrive';
export const PHASE_DONE = 'done';

/** Game events the renderer and sound turn into effects. */
export const EVENT_SCAN = 1;
export const EVENT_LOG = 2;
export const EVENT_JUMP = 4;
export const EVENT_DOCK = 8;
export const EVENT_OUT_OF_FUEL = 16;

const LOG_LIMIT = 9;

/**
 * A fresh run: the ship at Kestrel Station with a full tank, an empty log and the sector laid out
 * from `seed`.
 */
export function makeGame(seed = 7) {
  const sector = buildSector(seed);
  const ship = makeShip(sector.home.x, sector.home.y + 90, -Math.PI / 2);
  return {
    seed,
    sector,
    ship,
    // Everything happening after the ship itself: rings, sparks, floating text.
    effects: [],
    log: [],
    stats: { scanned: 0, logged: 0, deepest: 0, distance: 0 },
    phase: PHASE_FLY,
    spool: 0,
    arrive: 0,
    destination: null,
    scan: { timer: 0, radius: 0, origin: null },
    fuelWarning: false,
    message: 'Survey cutter Kestrel clear of the station. Scan a site to read it.',
    messageAge: 0,
    time: 0,
  };
}

/** Add a line to the survey log, keeping the newest at the end. */
export function addLog(game, text, tone = 'plain') {
  game.log.push({ text, tone, age: 0 });
  if (game.log.length > LOG_LIMIT) game.log.shift();
}

/** Say something in the comms line above the log. */
export function say(game, text, seconds = 4) {
  game.message = text;
  game.messageAge = seconds;
}

/** Light up the effects list with a ring at the ship. */
function addRing(game, x, y, color, from, to, seconds) {
  game.effects.push({ type: 'ring', x, y, color, from, to, life: seconds, max: seconds });
}

function addSpark(game, x, y, color) {
  game.effects.push({ type: 'spark', x, y, color, life: 0.9, max: 0.9 });
}

function addFloat(game, x, y, text, color) {
  game.effects.push({ type: 'float', x, y, text, color, life: 1.6, max: 1.6 });
}

/** The site within scanning reach of the ship, nearest first, or null. */
export function siteInReach(game) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of game.sector.sites) {
    const distance = Math.hypot(site.x - game.ship.x, site.y - game.ship.y);
    if (distance <= SCAN.range && distance < bestDistance) {
      bestDistance = distance;
      best = site;
    }
  }
  return best === null ? null : { site: best, distance: bestDistance };
}

/**
 * Send a scan ping: the nearest site inside the range answers, revealing its readout for a while.
 * Returns the event mask so the caller knows whether anything answered.
 */
export function sendScan(game) {
  if (game.phase !== PHASE_FLY) return 0;
  if (game.scan.timer > 0) return 0;
  game.scan.timer = SCAN.pingSeconds;
  game.scan.radius = 0;
  game.scan.origin = { x: game.ship.x, y: game.ship.y };
  addRing(game, game.ship.x, game.ship.y, '#6fe3b0', 12, SCAN.range, SCAN.pingSeconds);

  const reach = siteInReach(game);
  if (reach === null) {
    say(game, 'Ping out. Nothing in range — close the distance and try again.', 3.2);
    return EVENT_SCAN;
  }
  reach.site.scanned = true;
  reach.site.reveal = SCAN.revealSeconds;
  game.stats.scanned += 1;
  say(game, `${reach.site.name} answers: ${reach.site.label.toLowerCase()}, ${reach.site.yieldAmount} units of ${reach.site.yieldType}. Press SPACE to log it.`, 5);
  addSpark(game, reach.site.x, reach.site.y, reach.site.color);
  return EVENT_SCAN;
}

/**
 * Log the site the ship is at: bank its yield into the cargo and leave it spent. A site can be
 * logged once; the log line is what the survey is paid for.
 */
export function logSite(game) {
  if (game.phase !== PHASE_FLY) return 0;
  const reach = siteInReach(game);
  if (reach === null) {
    say(game, 'Stand closer to a site before logging it.', 3);
    return 0;
  }
  const site = reach.site;
  if (site.visited) {
    say(game, `${site.name} is already in the log.`, 2.6);
    return 0;
  }
  if (!site.scanned) {
    say(game, `The survey has no read on ${site.name} yet — scan it first.`, 3.2);
    return 0;
  }
  site.visited = true;
  game.ship.cargo[site.yieldType] = (game.ship.cargo[site.yieldType] || 0) + site.yieldAmount;
  game.stats.logged += 1;
  const far = Math.hypot(site.x - game.sector.home.x, site.y - game.sector.home.y);
  game.stats.deepest = Math.max(game.stats.deepest, Math.round(far / 12));
  addFloat(game, site.x, site.y - 18, `+${site.yieldAmount} ${site.yieldType}`, site.color);
  addRing(game, site.x, site.y, site.color, site.radius, site.radius * 2.6, 0.8);
  addLog(game, `${site.name} — ${site.label.toLowerCase()}, ${site.yieldAmount} ${site.yieldType} aboard`, site.yieldType);
  say(game, `${site.name} logged. ${game.stats.logged} of ${game.sector.sites.length} sites in the survey.`, 3.6);
  return EVENT_LOG;
}

/** Total mass aboard, used by the dockside panel and the jump readout. */
export function cargoMass(ship) {
  let total = 0;
  for (const key of Object.keys(ship.cargo)) total += ship.cargo[key];
  return total;
}

/** Fuel burned by a course to `target` and its rough light-year distance from the ship. */
export function jumpCost(game, target) {
  const distance = Math.hypot(target.x - game.ship.x, target.y - game.ship.y);
  const lyc = distance / 90;
  return { distance, lyc, fuel: lyc * JUMP.fuelPerLyc };
}

/**
 * The site the ship would jump to: the nearest unlogged site, or the station when the survey is
 * done or the tank is too low to reach anything further.
 */
export function pickJumpTarget(game) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of game.sector.sites) {
    if (site.visited) continue;
    const distance = Math.hypot(site.x - game.ship.x, site.y - game.ship.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = site;
    }
  }
  return best;
}

/** Begin a spool to `target`; the ship actually moves when the spool completes. */
export function startJump(game, target) {
  if (game.phase !== PHASE_FLY || target == null) return 0;
  const cost = jumpCost(game, target);
  if (cost.fuel > game.ship.fuel) {
    say(game, `Not enough fuel for that course: ${Math.ceil(cost.fuel)} needed, ${Math.floor(game.ship.fuel)} in the tank.`, 3.6);
    return 0;
  }
  game.phase = PHASE_SPOOL;
  game.spool = 0;
  game.destination = target;
  game.jumpCost = cost;
  say(game, `Drive spooling for ${target.name}.`, 2.2);
  return EVENT_JUMP;
}

/** Finish a spool: burn the fuel, move the ship, drop it at rest at the target. */
function completeJump(game) {
  const target = game.destination;
  const cost = game.jumpCost;
  game.ship.fuel = Math.max(0, game.ship.fuel - cost.fuel);
  game.ship.x = target.x + 70;
  game.ship.y = target.y + 70;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.trail = [];
  game.phase = PHASE_ARRIVE;
  game.arrive = JUMP.arriveSeconds;
  addRing(game, target.x, target.y, '#7ce8ff', 30, 340, 0.9);
  addLog(game, `Jumped ${cost.lyc.toFixed(1)} ly to ${target.name}, ${Math.round(cost.fuel)} fuel burned`, 'jump');
  say(game, `Kestrel holds station off ${target.name}. Scan when ready.`, 4);
  game.destination = null;
  if (game.ship.fuel < 12 && !game.fuelWarning) {
    game.fuelWarning = true;
    say(game, 'Tank is nearly dry. Plot a course home before you run out.', 5);
  }
}

/** Fly home and dock: ends the run with the survey log intact. */
export function tryDock(game) {
  if (game.phase !== PHASE_FLY) return 0;
  const home = game.sector.home;
  const distance = Math.hypot(home.x - game.ship.x, home.y - game.ship.y);
  if (distance > 260) {
    say(game, `Kestrel Station is ${Math.round(distance / 12)} ly off — jump or fly back to dock.`, 3.4);
    return 0;
  }
  game.phase = PHASE_DONE;
  addRing(game, home.x, home.y, '#ffd97a', 40, 300, 1.4);
  addLog(game, `Docked at Kestrel Station with ${cargoMass(game.ship)} units aboard`, 'dock');
  say(game, 'Docked. The survey is in. Press R to fly a new sector.', 8);
  return EVENT_DOCK;
}

/**
 * One fixed step of the world. `controls` is the input the pilot is giving right now; the step
 * returns a mask of the events that happened so the caller can play sounds and shake the camera.
 */
export function stepGame(game, controls, dt) {
  game.time += dt;
  if (game.messageAge > 0) game.messageAge = Math.max(0, game.messageAge - dt);

  for (const effect of game.effects) effect.life -= dt;
  game.effects = game.effects.filter((effect) => effect.life > 0);

  if (game.phase === PHASE_DONE) return 0;

  if (game.phase === PHASE_SPOOL) {
    game.spool += dt;
    if (game.spool >= JUMP.spoolSeconds) completeJump(game);
    return 0;
  }
  if (game.phase === PHASE_ARRIVE) {
    game.arrive -= dt;
    if (game.arrive <= 0) game.phase = PHASE_FLY;
    return 0;
  }

  const before = { x: game.ship.x, y: game.ship.y };
  stepShip(game.ship, controls, dt);
  game.stats.distance += Math.hypot(game.ship.x - before.x, game.ship.y - before.y);

  // Keep the ship inside the sector's edge: a light hand, the edge is a wall of dead calm.
  game.ship.x = Math.min(SECTOR.width - 20, Math.max(20, game.ship.x));
  game.ship.y = Math.min(SECTOR.height - 20, Math.max(20, game.ship.y));

  if (game.scan.timer > 0) {
    game.scan.timer = Math.max(0, game.scan.timer - dt);
    const progress = 1 - game.scan.timer / SCAN.pingSeconds;
    game.scan.radius = progress * SCAN.range;
  }
  for (const site of game.sector.sites) {
    if (site.reveal > 0) site.reveal = Math.max(0, site.reveal - dt);
    site.spinAngle = (site.spinAngle || 0) + site.spin * dt;
  }

  if (game.ship.fuel <= 0 && shipSpeed(game.ship) < 6 && !game.fuelWarning) {
    game.fuelWarning = true;
    addLog(game, 'Adrift: the tank is dry', 'danger');
    say(game, 'The tank is dry and the ship is adrift. Jumping costs no engine fuel — plot a course.', 6);
    return EVENT_OUT_OF_FUEL;
  }

  return 0;
}
