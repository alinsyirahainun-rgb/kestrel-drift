// Kestrel Drift's entrypoint (Node 22, standard library only). The game is this directory's game/
// folder: plain static files a desktop browser opens offline. This program hands it in: it copies
// game/ and screenshots/ to /output (MAKEFUN_OUTPUT_DIR stands in for /output outside the grader),
// checks the copy against the scorer's own caps before writing anything it cannot undo, and writes
// /output/dossier.json with the vendored library so the dossier is exactly what buildDossier makes
// from those files.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's caps, copied from the kit's reference so a local run refuses what the grader would. */
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const MAX_SCREENSHOT_BYTES = 262144;
const MIN_SCREENSHOTS = 3;
const MAX_SCREENSHOTS = 4;
const DOSSIER_CAP_BYTES = 1572864; // 1.5 MiB as the gate reads it

/** Every file under `dir`, as slash-separated paths relative to it, plus their total bytes. */
function walk(dir: string): { paths: string[]; bytes: number } {
  const paths: string[] = [];
  let bytes = 0;
  const queue = [''];
  while (queue.length > 0) {
    const rel = queue.shift()!;
    for (const entry of readdirSync(rel === '' ? dir : join(dir, rel), { withFileTypes: true })) {
      // Windows gives backslashes; every comparison below is written with forward slashes.
      const path = (rel === '' ? entry.name : `${rel}/${entry.name}`).replace(/\\/g, '/');
      if (entry.isDirectory()) {
        queue.push(path);
      } else if (entry.isFile()) {
        paths.push(path);
        bytes += statSync(join(dir, path)).size;
      } else {
        throw new Error(`game/${path} is not a plain file or directory`);
      }
    }
  }
  return { paths, bytes };
}

/** Refuse the entry before copying when a file the gate would reject is already in the repository. */
function checkGameDir(): void {
  const gameDir = join(root, 'game');
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    throw new Error('game/ is missing: the entry ships the playable game as static files there');
  }
  const listing = walk(gameDir);
  if (!listing.paths.includes('index.html')) {
    throw new Error('game/index.html is missing at the tree root; a browser opens that page');
  }
  if (listing.paths.length > CAPS.game_max_files!) {
    throw new Error(`game/ holds ${listing.paths.length} files (the cap is ${CAPS.game_max_files})`);
  }
  if (listing.bytes > CAPS.game_max_bytes!) {
    throw new Error(`game/ comes to ${listing.bytes} bytes (the cap is ${CAPS.game_max_bytes})`);
  }
}

/** The screenshots the judge sees: three or four, each under the gate's byte cap. */
function checkScreenshots(): string[] {
  const shotsDir = join(root, 'screenshots');
  if (!existsSync(shotsDir)) throw new Error('screenshots/ is missing: the judge reads 3 or 4 of them');
  const names = readdirSync(shotsDir)
    .filter((name) => !name.startsWith('.'))
    .filter((name) => statSync(join(shotsDir, name)).isFile())
    .sort();
  if (names.length < MIN_SCREENSHOTS || names.length > MAX_SCREENSHOTS) {
    throw new Error(`screenshots/ holds ${names.length} files; the entry needs 3 or 4`);
  }
  for (const name of names) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > MAX_SCREENSHOT_BYTES) {
      throw new Error(`screenshots/${name} is ${bytes} bytes (the cap is ${MAX_SCREENSHOT_BYTES})`);
    }
  }
  return names;
}

/** Copy game/ and screenshots/ into the output directory, then write the dossier beside them. */
function handIn(): void {
  checkGameDir();
  const shots = checkScreenshots();

  mkdirSync(outputDir, { recursive: true });
  cpSync(join(root, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  for (const name of shots) {
    cpSync(join(root, 'screenshots', name), join(outputDir, 'screenshots', name));
  }

  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, buildDossier(outputDir, CAPS));

  const size = statSync(dossierPath).size;
  if (size > DOSSIER_CAP_BYTES) {
    throw new Error(`dossier.json is ${size} bytes, over the gate's ${DOSSIER_CAP_BYTES}`);
  }
  // The failure the last entry met: a dossier built fine but too heavy for the gate.
  console.log(`kestrel drift: handed in ${shots.length} screenshots and a ${size}-byte dossier`);
  console.log(`game source: ${walk(join(outputDir, 'game')).paths.length} files under game/`);
  console.log(`root for the judge: ${relative(root, outputDir) || outputDir}${sep === '/' ? '' : ''}`);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    // buildDossier names the first cap it refused, with the file over it.
    console.error(`kestrel drift: the dossier cannot be built: ${err.message}`);
  } else {
    console.error(`kestrel drift: ${(err as Error).message}`);
  }
  process.exitCode = 1;
}
