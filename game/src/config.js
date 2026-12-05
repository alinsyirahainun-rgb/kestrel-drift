// Tunables for Kestrel Drift: the ship's handling, the cost of a jump, the size of the sector and
// the palette every other module draws from. Kept in one file so the feel of the ship can be
// adjusted without hunting through the rules or the renderer.

export const VIEW = { width: 1280, height: 800 };

/** Fixed simulation step, in seconds. The loop accumulates real time into steps of this size. */
export const STEP = 1 / 60;

export const SHIP = {
  thrust: 168,          // px/s^2 while the engine burns
  reverseFactor: 0.45,  // retro thrusters are weaker than the main drive
  turnRate: 2.9,        // radians per second at full helm
  drag: 0.86,           // fraction of velocity kept per second with the engines cold
  maxSpeed: 210,
  radius: 13,
  hull: 100,
};

export const JUMP = {
  fuelPerLyc: 3.2,      // fuel burned per light-year of a plotted course
  minFuel: 6,           // a course cheaper than this is not worth the drive warm-up
  spoolSeconds: 1.15,   // how long the drive hangs on the edge of translation
  arriveSeconds: 0.9,
};

export const SCAN = {
  range: 430,           // px within which a site answers a scan ping
  pingSeconds: 1.1,     // a ping is a burst, not a light that stays on
  revealSeconds: 30,    // how long a scanned site keeps its full readout
  decaySeconds: 60,     // a beacon's charge, in seconds of absence, before a site goes dark again
};

export const SECTOR = {
  width: 4400,          // the sector is wider than the view: the map rewards going further
  height: 3000,
  siteCount: 26,
};

export const PALETTE = {
  void: '#05070f',
  nebulaFar: 'rgba(48, 36, 96, 0.30)',
  nebulaNear: 'rgba(112, 62, 132, 0.22)',
  star: '#eff3ff',
  hull: '#d7e2f2',
  hullDark: '#7d8ba5',
  engine: '#7ce8ff',
  engineHot: '#fff3b0',
  scan: '#6fe3b0',
  scanDim: 'rgba(111, 227, 176, 0.35)',
  fuel: '#ffb35c',
  fuelLow: '#ff5d6c',
  panel: 'rgba(9, 14, 27, 0.82)',
  panelEdge: 'rgba(126, 170, 214, 0.35)',
  ink: '#e8eefb',
  inkDim: '#8f9dbb',
  accent: '#7ce8ff',
  ice: '#9fd8ff',
  rock: '#b6a58d',
  relic: '#e8c2ff',
  gold: '#ffd97a',
  danger: '#ff7b7b',
};
