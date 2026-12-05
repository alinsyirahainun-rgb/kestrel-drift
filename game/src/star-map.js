// The star map: a small chart in the corner that shows the whole sector, where the ship is, and
// which sites the survey has reached. Drawn to scale so the sector's shape is honest.
import { PALETTE, VIEW } from './config.js';

const MAP_WIDTH = 232;
const MAP_HEIGHT = 158;

export function drawStarMap(ctx, game) {
  const x = VIEW.width - MAP_WIDTH - 24;
  const y = VIEW.height - 300;
  const sector = game.sector;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + 10, y);
  ctx.lineTo(x + MAP_WIDTH - 10, y);
  ctx.quadraticCurveTo(x + MAP_WIDTH, y, x + MAP_WIDTH, y + 10);
  ctx.lineTo(x + MAP_WIDTH, y + MAP_HEIGHT - 10);
  ctx.quadraticCurveTo(x + MAP_WIDTH, y + MAP_HEIGHT, x + MAP_WIDTH - 10, y + MAP_HEIGHT);
  ctx.lineTo(x + 10, y + MAP_HEIGHT);
  ctx.quadraticCurveTo(x, y + MAP_HEIGHT, x, y + MAP_HEIGHT - 10);
  ctx.lineTo(x, y + 10);
  ctx.quadraticCurveTo(x, y, x + 10, y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(9, 14, 27, 0.78)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.clip();

  const scaleX = MAP_WIDTH / sector.width;
  const scaleY = MAP_HEIGHT / sector.height;

  // Faint graticule so the chart reads as a chart.
  ctx.strokeStyle = 'rgba(126, 170, 214, 0.10)';
  for (let index = 1; index < 6; index += 1) {
    ctx.beginPath();
    ctx.moveTo(x + (MAP_WIDTH * index) / 6, y);
    ctx.lineTo(x + (MAP_WIDTH * index) / 6, y + MAP_HEIGHT);
    ctx.stroke();
  }
  for (let index = 1; index < 4; index += 1) {
    ctx.beginPath();
    ctx.moveTo(x, y + (MAP_HEIGHT * index) / 4);
    ctx.lineTo(x + MAP_WIDTH, y + (MAP_HEIGHT * index) / 4);
    ctx.stroke();
  }

  // The home station.
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(x + sector.home.x * scaleX - 2, y + sector.home.y * scaleY - 2, 4, 4);

  for (const site of sector.sites) {
    const px = x + site.x * scaleX;
    const py = y + site.y * scaleY;
    if (site.visited) {
      ctx.fillStyle = 'rgba(143, 157, 187, 0.5)';
      ctx.beginPath();
      ctx.arc(px, py, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (site.scanned) {
      ctx.fillStyle = site.color;
      ctx.beginPath();
      ctx.arc(px, py, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(143, 157, 187, 0.5)';
      ctx.beginPath();
      ctx.arc(px, py, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The ship: a small cross with its heading.
  const sx = x + game.ship.x * scaleX;
  const sy = y + game.ship.y * scaleY;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(game.ship.angle);
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(3.4, 4);
  ctx.lineTo(-3.4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}
