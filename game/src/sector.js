// The sector: where its sites are, what each one is, and the dust and starfield behind them. A
// site is a place worth reaching — an ice moon, a wreck field, a relic ring — and each carries a
// name, a yield class and a short line the survey log records when the ship scans it. Positions
// come from the seed so a screenshot scene and a played game see the same sector.
import { SECTOR } from './config.js';
import { makeRandom } from './random.js';

/** The kinds of site, what scanning one yields, and how the sector words it. */
export const SITE_KINDS = {
  ice: { label: 'Ice moon', yieldType: 'ice', yieldRange: [12, 30], color: '#9fd8ff', ring: false },
  rock: { label: 'Rock field', yieldType: 'ore', yieldRange: [14, 34], color: '#b6a58d', ring: true },
  relic: { label: 'Relic ring', yieldType: 'relics', yieldRange: [1, 3], color: '#e8c2ff', ring: true },
  derelict: { label: 'Derelict', yieldType: 'salvage', yieldRange: [18, 42], color: '#ffb35c', ring: false },
  beacon: { label: 'Old beacon', yieldType: 'data', yieldRange: [8, 20], color: '#6fe3b0', ring: false },
};

const PREFIX = ['Thanet', 'Vell', 'Orrun', 'Iskar', 'Marrow', 'Sable', 'Keene', 'Loth', 'Cairn', 'Uvelle',
  'Drift', 'Ashen', 'Quill', 'Bramble', 'Hollow', 'Pell', 'Ostra', 'Nim', 'Verge', 'Tallow', 'Rime'];
const SUFFIX = ['Reach', 'Shallows', 'Wash', 'Deep', 'Shelf', 'Shoal', 'Verge', 'Basin', 'Span', 'Halt'];

/** A name like "Thanet Reach" or "Rime Deep", never repeating within a sector. */
function nameFor(random, taken) {
  for (let tries = 0; tries < 60; tries += 1) {
    const name = `${random.pick(PREFIX)} ${random.pick(SUFFIX)}`;
    if (!taken.has(name)) {
      taken.add(name);
      return name;
    }
  }
  const fallback = `Site ${taken.size + 1}`;
  taken.add(fallback);
  return fallback;
}

/**
 * Lay out a sector from `seed`: sites spread across the sector with a clear berth around the
 * home station, plus a starfield and dust lanes the camera reads as depth.
 */
export function buildSector(seed) {
  const random = makeRandom(seed);
  const taken = new Set();
  const kinds = Object.keys(SITE_KINDS);
  const home = { x: SECTOR.width * 0.5, y: SECTOR.height * 0.5, name: 'Kestrel Station' };
  const sites = [];

  for (let index = 0; index < SECTOR.siteCount; index += 1) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 40; tries += 1) {
      // Bias outward a little so the far sector holds the richer sites, not the near one.
      const angle = random.range(0, Math.PI * 2);
      const distance = 380 + Math.pow(random.next(), 0.75) * Math.min(SECTOR.width, SECTOR.height) * 0.46;
      x = Math.min(SECTOR.width - 160, Math.max(160, home.x + Math.cos(angle) * distance * 1.25));
      y = Math.min(SECTOR.height - 160, Math.max(160, home.y + Math.sin(angle) * distance));
      const clear = sites.every((site) => Math.hypot(site.x - x, site.y - y) > 340);
      if (clear) break;
    }
    const kindKey = random.pick(kinds);
    const kind = SITE_KINDS[kindKey];
    const yieldAmount = random.int(kind.yieldRange[0], kind.yieldRange[1]);
    sites.push({
      id: index,
      kind: kindKey,
      label: kind.label,
      name: nameFor(random, taken),
      x,
      y,
      radius: kindKey === 'rock' ? random.int(34, 52) : random.int(22, 34),
      yieldType: kind.yieldType,
      yieldAmount,
      color: kind.color,
      hasRing: kind.ring,
      spin: random.range(-0.5, 0.5),
      tilt: random.range(0, Math.PI),
      // Sites the survey has already logged start dark: the player finds them by flying.
      scanned: false,
      visited: false,
      depletion: 0,
    });
  }

  const stars = [];
  for (let index = 0; index < 520; index += 1) {
    stars.push({
      x: random.range(0, SECTOR.width),
      y: random.range(0, SECTOR.height),
      size: random.range(0.4, 1.7),
      alpha: random.range(0.25, 0.95),
      tint: random.next(),
    });
  }

  const dust = [];
  for (let index = 0; index < 90; index += 1) {
    dust.push({
      x: random.range(0, SECTOR.width),
      y: random.range(0, SECTOR.height),
      radius: random.range(90, 320),
      alpha: random.range(0.04, 0.14),
      hue: random.pick(['#3a2f78', '#6a3f7f', '#24406e', '#4b2f63']),
    });
  }

  return { seed, home, sites, stars, dust, width: SECTOR.width, height: SECTOR.height };
}

/** The nearest site the ship has not logged yet, or null when the sector is fully surveyed. */
export function nearestUnlogged(sector, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of sector.sites) {
    if (site.scanned) continue;
    const distance = Math.hypot(site.x - x, site.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = site;
    }
  }
  return best === null ? null : { site: best, distance: bestDistance };
}
