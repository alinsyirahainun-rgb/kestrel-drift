// Effects that outlive a single frame: expanding rings, sparks at a site that answers, and the
// floating yield text that tells the pilot a log landed. Drawn over the sector, under the HUD.
import { toScreen } from './camera.js';

export function drawEffects(ctx, camera, game) {
  for (const effect of game.effects) {
    const t = Math.max(0, effect.life / effect.max);
    if (effect.type === 'ring') {
      const p = toScreen(camera, effect.x, effect.y);
      const radius = effect.from + (effect.to - effect.from) * (1 - t);
      ctx.strokeStyle = withAlpha(effect.color, 0.8 * t);
      ctx.lineWidth = 2 + 3 * t;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (effect.type === 'spark') {
      const p = toScreen(camera, effect.x, effect.y);
      ctx.save();
      ctx.strokeStyle = withAlpha(effect.color, 0.85 * t);
      ctx.lineWidth = 2;
      for (let index = 0; index < 8; index += 1) {
        const angle = (index / 8) * Math.PI * 2;
        const inner = 18 + (1 - t) * 26;
        const outer = inner + 22 * t + 6;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(angle) * inner, p.y + Math.sin(angle) * inner);
        ctx.lineTo(p.x + Math.cos(angle) * outer, p.y + Math.sin(angle) * outer);
        ctx.stroke();
      }
      ctx.restore();
    } else if (effect.type === 'float') {
      const p = toScreen(camera, effect.x, effect.y - (1 - t) * 44);
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.8);
      ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(5, 7, 15, 0.85)';
      ctx.strokeText(effect.text, p.x, p.y);
      ctx.fillStyle = effect.color;
      ctx.fillText(effect.text, p.x, p.y);
      ctx.restore();
    }
  }
}

/** '#rrggbb' plus alpha -> rgba() string, small enough not to import the whole palette helper. */
function withAlpha(hex, alpha) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
