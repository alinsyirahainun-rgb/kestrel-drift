// Draws the sector under the ship: void, nebula bands, dust, stars, the station and every site with
// the readout a scan leaves on it. Only reads the world; never changes it.
import { PALETTE, VIEW } from './config.js';
import { applyCamera, toScreen } from './camera.js';

/** How far the parallax star layers lag behind the ship, from far to near. */
const STAR_LAYERS = [
  { scale: 0.35, alpha: 0.5 },
  { scale: 0.65, alpha: 0.8 },
  { scale: 1.0, alpha: 1.0 },
];

function drawBackdrop(ctx) {
  const grad = ctx.createRadialGradient(VIEW.width * 0.5, VIEW.height * 0.46, 60, VIEW.width * 0.5, VIEW.height * 0.5, VIEW.width * 0.78);
  grad.addColorStop(0, '#101a33');
  grad.addColorStop(0.55, '#080c1a');
  grad.addColorStop(1, PALETTE.void);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawDust(ctx, camera, sector) {
  for (const cloud of sector.dust) {
    const p = toScreen(camera, cloud.x, cloud.y);
    if (p.x < -cloud.radius * 1.6 || p.x > VIEW.width + cloud.radius * 1.6) continue;
    if (p.y < -cloud.radius * 1.6 || p.y > VIEW.height + cloud.radius * 1.6) continue;
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, cloud.radius);
    grad.addColorStop(0, hexToRgba(cloud.hue, cloud.alpha * 2.2));
    grad.addColorStop(1, hexToRgba(cloud.hue, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, cloud.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStars(ctx, camera, sector) {
  for (const layer of STAR_LAYERS) {
    for (let index = 0; index < sector.stars.length; index += 1) {
      const star = sector.stars[index];
      const p = toScreen(camera, star.x, star.y);
      // Parallax: farther layers move less with the camera.
      const px = (p.x - VIEW.width / 2) * layer.scale + VIEW.width / 2;
      const py = (p.y - VIEW.height / 2) * layer.scale + VIEW.height / 2;
      if (px < -4 || px > VIEW.width + 4 || py < -4 || py > VIEW.height + 4) continue;
      const tint = star.tint > 0.82 ? '#ffe6b8' : star.tint > 0.6 ? '#cfe4ff' : '#ffffff';
      ctx.globalAlpha = star.alpha * layer.alpha;
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.arc(px, py, star.size * layer.scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** The home station: a ring with a lit dock arm and a slow blink, unmistakable on the map. */
function drawStation(ctx, camera, station, time) {
  const p = toScreen(camera, station.x, station.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = 'rgba(255, 217, 122, 0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 217, 122, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, 66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const blink = 0.55 + 0.45 * Math.sin(time * 2.2);
  ctx.fillStyle = `rgba(255, 217, 122, ${blink})`;
  ctx.beginPath();
  ctx.arc(0, -46, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 217, 122, 0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-52, 18);
  ctx.lineTo(-52, 18);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -46);
  ctx.stroke();

  // Dock arms, drawn as short spokes so the station reads as built, not a ring only.
  ctx.strokeStyle = 'rgba(214, 226, 242, 0.55)';
  ctx.lineWidth = 5;
  for (let index = 0; index < 4; index += 1) {
    const a = index * (Math.PI / 2) + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 46, Math.sin(a) * 46);
    ctx.lineTo(Math.cos(a) * 62, Math.sin(a) * 62);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(232, 238, 251, 0.9)';
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(station.name, 0, 92);
  ctx.restore();
}

/**
 * A site: a body with its own silhouette (moon, rock cluster, relic ring, wreck, beacon) plus an
 * orbit hint when it has one. Scanned sites carry a tag with their yield; logged ones are struck.
 */
function drawSite(ctx, camera, site, time) {
  const p = toScreen(camera, site.x, site.y);
  const r = site.radius;
  if (p.x < -260 || p.x > VIEW.width + 260 || p.y < -260 || p.y > VIEW.height + 260) return;

  const lit = site.reveal > 0;
  const alpha = site.visited ? 0.42 : 1;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.globalAlpha = alpha;

  // A soft halo: what makes a site findable at a glance on a dark map.
  const halo = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 3.2);
  halo.addColorStop(0, hexToRgba(site.color, lit ? 0.4 : 0.18));
  halo.addColorStop(1, hexToRgba(site.color, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 3.2, 0, Math.PI * 2);
  ctx.fill();

  if (site.hasRing) {
    ctx.save();
    ctx.rotate(site.tilt);
    ctx.strokeStyle = hexToRgba(site.color, 0.5);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.9, r * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawSiteBody(ctx, site, r, time);
  ctx.restore();

  // Labels: a scanned, unlogged site shows its name and yield; a logged one a struck name.
  ctx.save();
  ctx.textAlign = 'center';
  if (site.reveal > 0 || site.visited) {
    ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = site.visited ? 'rgba(143, 157, 187, 0.85)' : PALETTE.ink;
    ctx.fillText(site.name, p.x, p.y + r * 2.1 + 20);
    ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = hexToRgba(site.color, site.visited ? 0.6 : 0.95);
    const line = `${site.label} · ${site.yieldAmount} ${site.yieldType}`;
    ctx.fillText(line, p.x, p.y + r * 2.1 + 39);
    if (site.visited) {
      const width = ctx.measureText(site.name).width;
      ctx.strokeStyle = 'rgba(143, 157, 187, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x - width / 2 - 3, p.y + r * 2.1 + 15);
      ctx.lineTo(p.x + width / 2 + 3, p.y + r * 2.1 + 15);
      ctx.stroke();
    }
  } else {
    // Unscanned: a dim ring and a survey tick, so the sector reads as a map with work left on it.
    ctx.strokeStyle = 'rgba(143, 157, 187, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/** The body of a site, one silhouette per kind: nothing shares a shape. */
function drawSiteBody(ctx, site, r, time) {
  const color = site.color;
  switch (site.kind) {
    case 'ice': {
      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
      grad.addColorStop(0, '#f2fbff');
      grad.addColorStop(0.55, color);
      grad.addColorStop(1, '#3d6a8c');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.1);
      ctx.lineTo(-r * 0.1, r * 0.25);
      ctx.lineTo(r * 0.2, -r * 0.15);
      ctx.lineTo(r * 0.6, r * 0.35);
      ctx.stroke();
      break;
    }
    case 'rock': {
      const chunks = 5;
      for (let index = 0; index < chunks; index += 1) {
        const a = (index / chunks) * Math.PI * 2 + site.spinAngle * 0.4;
        const d = r * 0.55 + (index % 2) * r * 0.3;
        ctx.fillStyle = index % 2 ? '#8f8272' : color;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * (0.34 + (index % 3) * 0.08), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'relic': {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(232, 194, 255, 0.45)';
      ctx.lineWidth = 1.5;
      for (let index = 0; index < 6; index += 1) {
        const a = site.spinAngle + (index / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
        ctx.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
        ctx.stroke();
      }
      const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.5);
      core.addColorStop(0, 'rgba(255, 240, 255, 0.95)');
      core.addColorStop(1, 'rgba(232, 194, 255, 0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'derelict': {
      ctx.rotate(0.35);
      ctx.fillStyle = '#7c6a55';
      ctx.fillRect(-r, -r * 0.28, r * 2, r * 0.56);
      ctx.fillStyle = color;
      ctx.fillRect(-r * 0.2, -r * 0.5, r * 0.5, r * 1.0);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(r * 0.25, -r * 0.18, r * 0.45, r * 0.36);
      // A broken spine: two hull halves at slightly different angles.
      ctx.fillStyle = '#5b4c3d';
      ctx.fillRect(-r * 1.15, r * 0.42, r * 0.7, r * 0.22);
      break;
    }
    default: {
      // An old beacon: a mast with a lamp that turns.
      ctx.strokeStyle = 'rgba(214, 226, 242, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.9);
      ctx.lineTo(0, -r * 0.7);
      ctx.stroke();
      ctx.fillStyle = hexToRgba(color, 0.35 + 0.35 * Math.sin(time * 3));
      ctx.beginPath();
      ctx.arc(0, -r * 0.9, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-r * 0.5, r * 0.7, r, r * 0.2);
      break;
    }
  }
}

/** The scan burst: an expanding ring from where the ping was sent. */
function drawScanPing(ctx, camera, game) {
  if (game.scan.timer <= 0 || game.scan.origin === null) return;
  const p = toScreen(camera, game.scan.origin.x, game.scan.origin.y);
  const progress = 1 - game.scan.timer / 1.1;
  ctx.save();
  ctx.strokeStyle = `rgba(111, 227, 176, ${0.75 * (1 - progress)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, game.scan.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(111, 227, 176, ${0.3 * (1 - progress)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, game.scan.radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawSector(ctx, camera, game) {
  drawBackdrop(ctx);
  ctx.save();
  applyCamera(ctx, camera);
  drawStars(ctx, camera, game.sector);
  drawDust(ctx, camera, game.sector);
  drawStation(ctx, camera, game.sector.home, game.time);
  for (const site of game.sector.sites) drawSite(ctx, camera, site, game.time);
  ctx.restore();
  drawScanPing(ctx, camera, game);
}

/** '#rrggbb' plus alpha -> rgba() string. */
export function hexToRgba(hex, alpha) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
