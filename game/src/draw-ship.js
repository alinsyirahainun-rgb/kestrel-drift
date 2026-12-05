// Draws the Kestrel herself: a silhouette you can tell from a rock at a glance, exhaust that shows
// thrust and drift, retro plumes, the helm's heading tick and the glow of a spooling drive.
import { PALETTE } from './config.js';
import { toScreen } from './camera.js';
import { hexToRgba } from './draw-sector.js';
import { PHASE_SPOOL } from './rules.js';

/** The hull outline, in ship-space (nose up the -y axis), in a unit of roughly 30 px. */
const HULL = [
  [0, -20], [5.5, -8], [5.5, 4], [13, 11], [13, 15], [5, 13],
  [3.5, 18], [-3.5, 18], [-5, 13], [-13, 15], [-13, 11], [-5.5, 4], [-5.5, -8],
];

function traceHull(ctx, scale = 1) {
  ctx.beginPath();
  HULL.forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x * scale, y * scale);
    else ctx.lineTo(x * scale, y * scale);
  });
  ctx.closePath();
}

function drawTrail(ctx, camera, ship) {
  if (ship.trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let index = 1; index < ship.trail.length; index += 1) {
    const a = ship.trail[index - 1];
    const b = ship.trail[index];
    const pa = toScreen(camera, a.x, a.y);
    const pb = toScreen(camera, b.x, b.y);
    const life = Math.max(0, b.life);
    ctx.strokeStyle = hexToRgba(PALETTE.engine, 0.4 * life);
    ctx.lineWidth = 1 + 3.2 * life;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * The exhaust: a bright cone from the tail that lengthens with thrust, plus the flicker of a
 * hot core. Retro plumes come out of the nose when the pilot lets the speed bleed.
 */
function drawExhaust(ctx, ship, time) {
  if (ship.thrusting) {
    const flicker = 0.8 + 0.2 * Math.sin(time * 42);
    const length = 26 * flicker;
    const grad = ctx.createLinearGradient(0, 18, 0, 18 + length);
    grad.addColorStop(0, 'rgba(255, 243, 176, 0.95)');
    grad.addColorStop(0.35, 'rgba(124, 232, 255, 0.8)');
    grad.addColorStop(1, 'rgba(124, 232, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-4.5, 17);
    ctx.lineTo(0, 17 + length);
    ctx.lineTo(4.5, 17);
    ctx.closePath();
    ctx.fill();
  }
  if (ship.retro) {
    ctx.fillStyle = 'rgba(255, 217, 122, 0.8)';
    ctx.beginPath();
    ctx.moveTo(-3, -16);
    ctx.lineTo(0, -30);
    ctx.lineTo(3, -16);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawShip(ctx, camera, game) {
  const ship = game.ship;
  drawTrail(ctx, camera, ship);
  const p = toScreen(camera, ship.x, ship.y);

  ctx.save();
  ctx.translate(p.x, p.y);

  // Spooling drive: a bright cage around the hull that reads as "about to jump".
  if (game.phase === PHASE_SPOOL) {
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 18);
    const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 70);
    glow.addColorStop(0, `rgba(124, 232, 255, ${0.55 + 0.35 * pulse})`);
    glow.addColorStop(1, 'rgba(124, 232, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 243, 176, ${0.5 + 0.4 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 42 + 8 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.rotate(ship.angle);
  drawExhaust(ctx, ship, game.time);

  // A faint shadow under the hull so the silhouette sits on the dark plate, not floating in it.
  ctx.save();
  ctx.translate(1.5, 2.5);
  traceHull(ctx, 1.0);
  ctx.fillStyle = 'rgba(3, 6, 14, 0.7)';
  ctx.fill();
  ctx.restore();

  traceHull(ctx, 1.0);
  const hullGrad = ctx.createLinearGradient(-12, -18, 12, 18);
  hullGrad.addColorStop(0, '#f2f7ff');
  hullGrad.addColorStop(0.5, PALETTE.hull);
  hullGrad.addColorStop(1, PALETTE.hullDark);
  ctx.fillStyle = hullGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 26, 44, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Cockpit and the survey array: two marks that make the ship read as a ship, not a dart.
  ctx.fillStyle = 'rgba(84, 202, 255, 0.95)';
  ctx.beginPath();
  ctx.ellipse(0, -9, 3.1, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(124, 232, 255, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(0, -26);
  ctx.stroke();
  ctx.fillStyle = PALETTE.engine;
  ctx.beginPath();
  ctx.arc(0, -27, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Panel lines: two seams that keep the hull from reading as a flat shape.
  ctx.strokeStyle = 'rgba(70, 88, 118, 0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-4.5, -6);
  ctx.lineTo(-4.5, 10);
  ctx.moveTo(4.5, -6);
  ctx.lineTo(4.5, 10);
  ctx.stroke();

  ctx.restore();

  // Heading tick, short and dim: helps the pilot read drift without becoming a debug arrow.
  if (game.phase !== PHASE_SPOOL) {
    ctx.save();
    const ahead = toScreen(camera, ship.x + Math.sin(ship.angle) * 44, ship.y - Math.cos(ship.angle) * 44);
    ctx.strokeStyle = 'rgba(124, 232, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.moveTo(p.x + Math.sin(ship.angle) * 30, p.y - Math.cos(ship.angle) * 30);
    ctx.lineTo(ahead.x, ahead.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}
