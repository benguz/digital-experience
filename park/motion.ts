import { EDGE, GRAVITY, SPEED, type Body, type Input } from './protocol';

export const STEP = 1 / 60;
const COAST = Math.exp(-STEP * 1.08);

export function wall(size: number, edge = EDGE) {
  return Math.max(0, edge - 0.62 * size);
}

export function clamp(x: number, edge: number) {
  return Math.max(-edge, Math.min(x, edge));
}

// Releasing the controls in the air preserves momentum through the next rebound.
export function travel(p: Body & { size: number }, u: Pick<Input, 'x' | 'z'>, gentle: boolean, edge = EDGE) {
  const magnitude = Math.hypot(u.x, u.z);
  const speed = SPEED / Math.max(1, magnitude);
  const response = gentle ? 0.24 : magnitude > 0.05 ? 0.12 : 1 - COAST;
  p.vx += (speed * u.x - p.vx) * response;
  p.vz += (speed * u.z - p.vz) * response;
  p.x += p.vx * STEP;
  p.y += (p.vy - GRAVITY * STEP * 0.5) * STEP;
  p.z += p.vz * STEP;
  p.vy -= GRAVITY * STEP;
  const bounds = wall(p.size, edge);
  if (Math.abs(p.x) > bounds) {
    p.x = clamp(p.x, bounds);
    p.vx *= -0.55;
  }
  if (Math.abs(p.z) > bounds) {
    p.z = clamp(p.z, bounds);
    p.vz *= -0.55;
  }
  return Math.min(1, magnitude);
}
