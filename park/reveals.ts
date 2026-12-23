import { GRAVITY, Player, Point, Visitor } from './protocol';
import { STEP } from './motion';

export const visitorCount = 7;
export const complete = (1 << visitorCount) - 1;
export const linger = 8;

// Arrivals use the player's heading only to pick a starting point. After
// that, movement and collisions live entirely in the room simulation.
export class Visitors {
  active: Visitor[] = [];
  private next = 0;
  private delay = 0;
  private turn = 0;
  constructor(private random = Math.random) {}
  checkpoint() {
    return { active: this.active, next: this.next, delay: this.delay, turn: this.turn };
  }
  hit(index: number) {
    const visitor = this.active.find((v) => v.index === index)!;
    visitor.remaining = linger;
    visitor.vx = visitor.vz = 0;
    visitor.vy = Math.min(visitor.vy, 0);
    this.delay = Math.min(this.delay, 1.65);
  }
  private spawn(players: Player[], edge: number) {
    const index = this.next++,
      host = players[index % players.length];
    let x = 0,
      z = 0,
      best = -Infinity;
    const direction = host.yaw + [0.27, -0.55, 0.7, -0.31, 0.47, -0.72, 0.1][index];
    for (let k = 0; k < 20; k++) {
      const angle = direction + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.315;
      const range = Math.min(edge * 0.8, (index ? 10 : 7) * Math.sqrt(host.size));
      const px = host.x + Math.sin(angle) * range,
        pz = host.z - Math.cos(angle) * range;
      const gap = Math.min(
        edge - Math.max(Math.abs(px), Math.abs(pz)),
        ...this.active.map((v) => Math.hypot(px - v.x, pz - v.z)),
        ...players.map((p) => Math.hypot(px - p.x, pz - p.z) - 0.6 * p.size)
      );
      if (gap > best) {
        best = gap;
        x = px;
        z = pz;
      }
      if (gap >= 5.5) break;
    }
    this.active.push({
      index,
      x,
      z,
      y: index ? 4.5 : 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.atan2(host.x - x, host.z - z),
      remaining: 0,
    });
    this.delay = 4.8;
  }
  tick(players: Player[], edge: number) {
    this.delay -= STEP;
    if (this.next < visitorCount && this.delay <= 0 && this.active.filter((v) => !v.remaining).length < 3)
      this.spawn(players, edge);
    for (const v of this.active) {
      v.vy -= GRAVITY * STEP;
      v.y += v.vy * STEP;
      if (v.remaining) {
        v.remaining -= STEP;
        v.y = Math.max(0, v.y);
        if (!v.y) v.vy = 0;
        continue;
      }
      if (v.y <= 0) {
        v.y = 0;
        const p = players[v.index % players.length];
        const dx = p.x - v.x,
          dz = p.z - v.z,
          range = Math.hypot(dx, dz);
        const a = Math.atan2(dx, dz);
        const side =
          (Math.sin(++this.turn * 1.39 + v.index) > 0 ? 1 : -1) *
          (2.6 + this.random() * 2.9) *
          (1.13 + v.index * 0.02);
        const approach = Math.max(-3, Math.min(3.6, (range - 8) * 0.72));
        v.vx = Math.sin(a) * approach + Math.cos(a) * side;
        v.vz = Math.cos(a) * approach - Math.sin(a) * side;
        for (const other of [...this.active, ...players]) {
          if (other === v) continue;
          const x = v.x - other.x,
            z = v.z - other.z;
          const gap = Math.max(0.1, Math.hypot(x, z));
          const push = Math.max(0, 5.4 - gap) * 1.23;
          v.vx += (x / gap) * push;
          v.vz += (z / gap) * push;
        }
        v.yaw = a + side * 0.095;
        v.vy = Math.sqrt(
          2 *
            GRAVITY *
            (this.random() < 0.34 + 0.018 * v.index ? 3.55 + this.random() * 3.05 : 0.58 + this.random() * 1.26)
        );
      }
      for (const axis of ['x', 'z'] as const) {
        const speed = axis === 'x' ? 'vx' : 'vz';
        v[axis] += v[speed] * STEP;
        if (Math.abs(v[axis]) > edge - 1.5) {
          v[axis] = Math.sign(v[axis]) * (edge - 1.5);
          v[speed] *= -1;
        }
      }
    }
    this.active = this.active.filter((v) => v.remaining >= 0);
  }
}
export function revealContact(from: Point, v: Point, limit: number, visitors: Visitor[], pad = 0) {
  let index = -1;
  for (const p of visitors) {
    if (p.remaining) continue;
    const i = p.index;
    const radius = (i === 3 ? 1.18 : 0.66) + pad;
    const height = i === 2 ? 0.93 : i === 3 || i === 5 ? 1.32 : 1.13;
    const stretch = radius / (height + pad);
    const x = from.x - p.x,
      y = (from.y - p.y - height) * stretch,
      z = from.z - p.z,
      vy = v.y * stretch;
    const a = v.x * v.x + vy * vy + v.z * v.z,
      b = x * v.x + y * vy + z * v.z,
      c = x * x + y * y + z * z - radius * radius;
    const disc = b * b - a * c;
    if (disc < 0 || (c > 0 && b >= 0)) continue;
    const t = c <= 0 ? 0 : (-b - Math.sqrt(disc)) / a;
    if (t < limit) {
      limit = t;
      index = i;
    }
  }
  return index === -1 ? null : { index, time: limit };
}
