// The camera: where the view sits over the sector, and how it eases toward a target. Kept apart
// from the renderer so the screenshot scenes can place the view without faking a draw.
import { VIEW } from './config.js';

export function makeCamera(sector) {
  return {
    x: sector.home.x,
    y: sector.home.y + 90,
    zoom: 1,
    shake: 0,
  };
}

/** Ease the camera toward a point, with an optional lead from the ship's velocity. */
export function trackCamera(camera, target, vx = 0, vy = 0, dt = 1 / 60) {
  const leadX = Math.max(-120, Math.min(120, vx * 0.35));
  const leadY = Math.max(-120, Math.min(120, vy * 0.35));
  const wantX = target.x + leadX;
  const wantY = target.y + leadY;
  const ease = 1 - Math.pow(0.0015, dt);
  camera.x += (wantX - camera.x) * ease;
  camera.y += (wantY - camera.y) * ease;
  if (camera.shake > 0) camera.shake = Math.max(0, camera.shake - dt * 2.4);
}

/** Screen position of a sector point. */
export function toScreen(camera, x, y) {
  return {
    x: (x - camera.x) * camera.zoom + VIEW.width / 2,
    y: (y - camera.y) * camera.zoom + VIEW.height / 2,
  };
}

/** Apply the camera transform to a context, shake included. */
export function applyCamera(ctx, camera) {
  const shakeX = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake * 9 : 0;
  const shakeY = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake * 9 : 0;
  ctx.translate(VIEW.width / 2 + shakeX, VIEW.height / 2 + shakeY);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
}
