// The opening frame: the game's name, what a run is, and the three verbs, over the live sector so
// the title screen is already the game's own art rather than a flat plate.
import { PALETTE, VIEW } from './config.js';

export function drawTitle(ctx, game) {
  // A dark vignette so the words sit on the sector without a hard box.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, 'rgba(5, 7, 15, 0.86)');
  grad.addColorStop(0.45, 'rgba(5, 7, 15, 0.55)');
  grad.addColorStop(1, 'rgba(5, 7, 15, 0.9)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 76px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('KESTREL DRIFT', VIEW.width / 2, 268);

  ctx.fillStyle = PALETTE.accent;
  ctx.font = '600 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('A survey run past the charted stars', VIEW.width / 2, 306);

  ctx.fillStyle = 'rgba(232, 238, 251, 0.88)';
  ctx.font = '500 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Fly the cutter Kestrel out of Kestrel Station, scan the sites you find,', VIEW.width / 2, 368);
  ctx.fillText('log what they hold, and bring the survey home before the tank runs dry.', VIEW.width / 2, 394);

  const keys = [
    ['W / S', 'thrust, retro'],
    ['A / D', 'helm'],
    ['SPACE', 'scan, then log'],
    ['J', 'jump to the next site'],
    ['E', 'dock at the station'],
  ];
  const startX = VIEW.width / 2 - 300;
  keys.forEach(([key, label], index) => {
    const row = Math.floor(index / 2);
    const column = index % 2;
    const x = startX + column * 310;
    const y = 462 + row * 46;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(126, 170, 214, 0.2)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y - 22, 92, 30, 7) : ctx.rect(x, y - 22, 92, 30);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(key, x + 46, y - 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.inkDim;
    ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(label, x + 106, y - 2);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press any key to take the helm', VIEW.width / 2, 640);
  ctx.restore();
}
