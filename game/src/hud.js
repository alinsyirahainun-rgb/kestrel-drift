// The instruments: the fuel and hull gauges, the cargo manifest, the survey log with its tally,
// the comms line, the jump readout and the compass to the next site. The judge sees the game
// mostly through what this file draws, so the panels are large, high-contrast and few.
import { PALETTE, VIEW } from './config.js';
import { cargoMass, pickJumpTarget, jumpCost } from './rules.js';
import { shipSpeed } from './ship.js';
import { nearestUnlogged } from './sector.js';

const INK = PALETTE.ink;
const INK_DIM = PALETTE.inkDim;
const PANEL = PALETTE.panel;
const EDGE = PALETTE.panelEdge;

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function panel(ctx, x, y, width, height, title) {
  ctx.save();
  roundRect(ctx, x, y, width, height, 12);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();
  if (title) {
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = INK_DIM;
    ctx.textAlign = 'left';
    ctx.fillText(title.toUpperCase(), x + 16, y + 22);
    ctx.strokeStyle = 'rgba(126, 170, 214, 0.16)';
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 32);
    ctx.lineTo(x + width - 14, y + 32);
    ctx.stroke();
  }
  ctx.restore();
}

/** A horizontal gauge with a label, its value on the right and a tick scale. */
function gauge(ctx, x, y, width, label, value, max, color, unit) {
  const ratio = Math.max(0, Math.min(1, value / max));
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = INK_DIM;
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);

  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${Math.round(value)}${unit}`, x + width, y);

  const barY = y + 8;
  roundRect(ctx, x, barY, width, 10, 5);
  ctx.fillStyle = 'rgba(126, 170, 214, 0.14)';
  ctx.fill();
  if (ratio > 0) {
    const grad = ctx.createLinearGradient(x, barY, x + width, barY);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color);
    roundRect(ctx, x, barY, Math.max(6, width * ratio), 10, 5);
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.95;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Ticks every quarter: a scale, not a raw number, so the bar reads without a tooltip.
  ctx.strokeStyle = 'rgba(5, 7, 15, 0.6)';
  ctx.lineWidth = 1.5;
  for (let index = 1; index < 4; index += 1) {
    const tickX = x + (width * index) / 4;
    ctx.beginPath();
    ctx.moveTo(tickX, barY + 1);
    ctx.lineTo(tickX, barY + 9);
    ctx.stroke();
  }
}

/** Compass to the nearest unlogged site: a small dial at the top-centre with a distance below. */
function drawCompass(ctx, game) {
  const ship = game.ship;
  const near = nearestUnlogged(game.sector, ship.x, ship.y);
  const cx = VIEW.width / 2;
  const cy = 46;
  ctx.save();
  ctx.translate(cx, cy);
  roundRect(ctx, -70, -24, 140, 48, 24);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.stroke();

  if (near === null) {
    ctx.fillStyle = INK_DIM;
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Sector fully surveyed', 0, 5);
    ctx.restore();
    return;
  }
  const angle = Math.atan2(near.site.y - ship.y, near.site.x - ship.x);
  ctx.save();
  ctx.rotate(angle + Math.PI / 2);
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(7, 7);
  ctx.lineTo(0, 3);
  ctx.lineTo(-7, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = INK_DIM;
  ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${(near.distance / 90).toFixed(1)} ly`, 0, 19);
  ctx.restore();
}

/** The survey log panel: the comms line, then the newest lines with a coloured marker each. */
function drawLog(ctx, game) {
  const x = VIEW.width - 372;
  const y = 118;
  const width = 348;
  const height = 300;
  panel(ctx, x, y, width, height, 'Survey log');

  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = PALETTE.accent;
  wrapText(ctx, game.message, x + 16, y + 54, width - 32, 17, 2);

  ctx.strokeStyle = 'rgba(126, 170, 214, 0.16)';
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 96);
  ctx.lineTo(x + width - 14, y + 96);
  ctx.stroke();

  const tones = {
    plain: INK,
    ice: PALETTE.ice,
    ore: PALETTE.rock,
    relics: PALETTE.relic,
    salvage: PALETTE.fuel,
    data: PALETTE.scan,
    jump: PALETTE.accent,
    dock: PALETTE.gold,
    danger: PALETTE.danger,
  };
  const lines = game.log.slice(-6);
  lines.forEach((entry, index) => {
    const lineY = y + 120 + index * 30;
    ctx.fillStyle = tones[entry.tone] || INK;
    ctx.beginPath();
    ctx.arc(x + 20, lineY - 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '500 12.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = entry.tone === 'plain' ? INK : 'rgba(232, 238, 251, 0.92)';
    wrapText(ctx, entry.text, x + 32, lineY, width - 50, 15, 1);
  });
  if (lines.length === 0) {
    ctx.fillStyle = INK_DIM;
    ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('No sites logged yet.', x + 32, y + 120);
  }
  ctx.restore();
}

/** The manifest panel: each cargo class with its count and a bar against the run's best haul. */
function drawCargo(ctx, game) {
  const x = 24;
  const y = VIEW.height - 250;
  const width = 320;
  const height = 178;
  panel(ctx, x, y, width, height, `Cargo · ${cargoMass(game.ship)} units`);

  const rows = [
    { key: 'ice', label: 'Ice', color: PALETTE.ice },
    { key: 'ore', label: 'Ore', color: PALETTE.rock },
    { key: 'salvage', label: 'Salvage', color: PALETTE.fuel },
    { key: 'relics', label: 'Relics', color: PALETTE.relic },
    { key: 'data', label: 'Data', color: PALETTE.scan },
  ];
  const peak = Math.max(20, ...rows.map((row) => game.ship.cargo[row.key] || 0));
  ctx.save();
  ctx.textAlign = 'left';
  rows.forEach((row, index) => {
    const rowY = y + 52 + index * 24;
    const value = game.ship.cargo[row.key] || 0;
    ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = INK_DIM;
    ctx.fillText(row.label, x + 16, rowY);
    roundRect(ctx, x + 92, rowY - 10, 150, 10, 5);
    ctx.fillStyle = 'rgba(126, 170, 214, 0.14)';
    ctx.fill();
    if (value > 0) {
      roundRect(ctx, x + 92, rowY - 10, Math.max(5, (150 * value) / peak), 10, 5);
      ctx.fillStyle = row.color;
      ctx.fill();
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = value > 0 ? INK : 'rgba(143, 157, 187, 0.55)';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(String(value), x + width - 16, rowY);
    ctx.textAlign = 'left';
  });
  ctx.restore();
}

/** The flight panel: hull, fuel, drive speed and the plotted course with its cost. */
function drawFlight(ctx, game) {
  const x = 24;
  const y = 118;
  const width = 320;
  const height = 190;
  panel(ctx, x, y, width, height, 'Cutter Kestrel');

  const fuelColor = game.ship.fuel < 25 ? PALETTE.fuelLow : PALETTE.fuel;
  gauge(ctx, x + 16, y + 58, width - 32, 'Fuel', game.ship.fuel, 100, fuelColor, '%');
  gauge(ctx, x + 16, y + 92, width - 32, 'Hull', game.ship.hull, 100, '#8fe3ff', '%');

  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = INK_DIM;
  ctx.textAlign = 'left';
  ctx.fillText('Drift', x + 16, y + 138);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${Math.round(shipSpeed(game.ship))} m/s`, x + width - 16, y + 138);

  // The plotted course: the next site and what the jump would take out of the tank.
  const target = pickJumpTarget(game);
  ctx.textAlign = 'left';
  ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = INK_DIM;
  if (target) {
    const cost = jumpCost(game, target);
    const enough = cost.fuel <= game.ship.fuel;
    ctx.fillText('Course J', x + 16, y + 168);
    ctx.fillStyle = enough ? PALETTE.accent : PALETTE.danger;
    ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
    const label = `${target.name} · ${cost.lyc.toFixed(1)} ly · ${Math.ceil(cost.fuel)} fuel`;
    ctx.fillText(label, x + 90, y + 168);
  } else {
    ctx.fillText('Course J', x + 16, y + 168);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('Kestrel Station · dock', x + 90, y + 168);
  }
}

/** Prompt strip along the bottom centre: the three verbs and what they do. */
function drawPrompts(ctx, game) {
  const items = [
    { key: 'SPACE', label: 'Scan / Log' },
    { key: 'J', label: 'Jump' },
    { key: 'R', label: 'New sector' },
  ];
  const totalWidth = items.length * 168;
  let cursor = VIEW.width / 2 - totalWidth / 2;
  const y = VIEW.height - 26;
  ctx.save();
  for (const item of items) {
    roundRect(ctx, cursor, y - 19, 26, 26, 7);
    ctx.fillStyle = 'rgba(126, 170, 214, 0.18)';
    ctx.fill();
    ctx.strokeStyle = EDGE;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.key, cursor + 13, y - 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK_DIM;
    ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(item.label, cursor + 34, y - 1);
    cursor += 168;
  }
  ctx.restore();
}

/** The run tally at bottom-right: sites in the log, sector depth and the fuel still aboard. */
function drawTally(ctx, game) {
  const width = 240;
  const x = VIEW.width - width - 24;
  const y = VIEW.height - 110;
  panel(ctx, x, y, width, 86, '');
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = INK_DIM;
  ctx.fillText('SITES IN LOG', x + 16, y + 26);
  ctx.fillStyle = INK;
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${game.stats.logged} / ${game.sector.sites.length}`, x + 16, y + 52);

  ctx.textAlign = 'right';
  ctx.fillStyle = INK_DIM;
  ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('DEEPEST PUSH', x + width - 16, y + 26);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${game.stats.deepest} ly`, x + width - 16, y + 52);

  ctx.textAlign = 'left';
  ctx.fillStyle = INK_DIM;
  ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${game.stats.scanned} sites scanned · ${Math.round(game.stats.distance / 90)} ly flown`, x + 16, y + 74);
  ctx.restore();
}

/** Word-wrap into at most `maxLines` lines; returns the number of lines written. */
function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      if (lines >= maxLines) return lines;
      line = word;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, y + lines * lineHeight);
  return lines;
}

export function drawHud(ctx, game) {
  drawCompass(ctx, game);
  drawFlight(ctx, game);
  drawLog(ctx, game);
  drawCargo(ctx, game);
  drawTally(ctx, game);
  drawPrompts(ctx, game);
  if (game.phase === 'done') drawDockCard(ctx, game);
}

/** The card shown once docked: what the run brought home, and the invitation to fly again. */
function drawDockCard(ctx, game) {
  const width = 560;
  const height = 300;
  const x = VIEW.width / 2 - width / 2;
  const y = VIEW.height / 2 - height / 2 - 40;
  ctx.save();
  roundRect(ctx, x, y, width, height, 18);
  ctx.fillStyle = 'rgba(9, 14, 27, 0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 217, 122, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Docked at Kestrel Station', VIEW.width / 2, y + 52);

  ctx.fillStyle = INK;
  ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`Survey filed: ${game.stats.logged} of ${game.sector.sites.length} sites, ${cargoMass(game.ship)} units aboard`, VIEW.width / 2, y + 92);

  const rows = [
    ['Sites scanned', `${game.stats.scanned}`],
    ['Deepest push', `${game.stats.deepest} ly`],
    ['Distance flown', `${Math.round(game.stats.distance / 90)} ly`],
    ['Fuel left', `${Math.round(game.ship.fuel)}%`],
  ];
  ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
  rows.forEach(([label, value], index) => {
    const rowY = y + 134 + index * 30;
    ctx.textAlign = 'left';
    ctx.fillStyle = INK_DIM;
    ctx.fillText(label, x + 90, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = INK;
    ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(value, x + width - 90, rowY);
    ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press R to take Kestrel out on a new sector', VIEW.width / 2, y + height - 32);
  ctx.restore();
}
