import { SKY_FLOOR, tileScale, EDGE, expansionProgress, parkEdge, Point } from './protocol';

// Local ellipsoids follow the silhouettes rather than the much larger
// rendering bounds (which include exhaust, floating notes and sparkles).
type Oval = [x: number, y: number, width: number, height: number, depth: number];
const shapes: Record<string, Oval[]> = {
  seal: [
    [0, -0.11, 1, 1.15, 0.83],
    [0, 1.45, 0.76, 0.63, 0.69],
  ],
  axolotl: [
    [0, 0.21, 1.58, 0.78, 0.7],
    [0, -0.51, 0.69, 0.69, 0.68],
  ],
  manta: [
    [0, 0, 0.94, 0.6, 1.34],
    [0, 0, 2.47, 0.42, 0.79],
  ],
  penguin: [
    [0, 0.1, 0.81, 1.43, 0.76],
    [0, -1.26, 1.53, 0.41, 1.1],
  ],
  bear: [
    [0, 0, 0.8, 1, 0.76],
    [0, -1.25, 1.66, 0.55, 0.67],
  ],
  otter: [
    [-0.84, 0.41, 0.89, 0.79, 0.79],
    [0.31, -0.39, 1.41, 0.67, 0.68],
    [0.1, 0.13, 0.55, 0.55, 0.77],
  ],
  angel: [
    [0, 0, 1, 1.3, 1],
    [0, -0.95, 2.2, 0.63, 1.1],
    [-1, 0, 0.8, 0.8, 0.5],
    [1, 0, 0.8, 0.8, 0.5],
  ],
  whale: [
    [0, 0, 1.6, 1.1, 1],
    [-1.8, 0.4, 1.05, 0.7, 0.58],
  ],
  pup: [
    [0, -0.53, 2.13, 0.79, 0.74],
    [-0.1, 0.75, 0.94, 0.91, 0.82],
    [-1.95, -0.55, 0.83, 0.43, 0.36],
  ],
  kitten: [
    [0, -0.1, 1.94, 0.59, 1.94],
    [0, 0.65, 0.92, 0.95, 0.89],
  ],
  planet: [
    [0, 0, 1.04, 1.04, 1.04],
    [0, 0, 1.73, 0.42, 1.65],
  ],
  heart: [
    [0, 0.16, 1.13, 0.85, 0.27],
    [0, -0.55, 0.52, 0.59, 0.26],
  ],
  castle: [
    [0, -0.32, 2.49, 1, 1.75],
    [0, 1.5, 1.05, 2.39, 1],
    [-1.2, 1, 0.55, 1.44, 0.6],
    [1.2, 1, 0.55, 1.44, 0.6],
  ],
  balloon: [
    [0, 0, 1.72, 2, 1.72],
    [0, -2.71, 0.68, 0.84, 0.68],
  ],
};
function target(kind: string, x: number, y: number, z: number, size: number, radius: number, roll = 0) {
  const yaw = Math.atan2(-x, -z);
  return {
    kind,
    polar: y >= SKY_FLOOR || kind === 'penguin' || kind === 'otter' || kind === 'bear',
    x,
    y,
    z,
    size,
    radius,
    roll,
    yaw,
    sin: Math.sin(yaw),
    cos: Math.cos(yaw),
    sr: Math.sin(roll),
    cr: Math.cos(roll),
    parts: shapes[kind],
  };
}
export const islands = [1, -1].flatMap((s) => {
  const rise = s === 1 ? 0 : 6;
  return [
    target('angel', 12 * s, 16 + rise, -32 * s, 3.05, 3),
    target('whale', -14 * s, 30 + rise, -33 * s, 3.05, 3.9, -0.08),
    target('pup', 12 * s, 46 + rise, -33 * s, 3.4, 5, 0.18),
    target('kitten', -12 * s, 63 + rise, -32 * s, 3.55, 2.25),
    target('planet', 17 * s, 79 + rise, -39 * s, 5.1, 2.2),
    target('heart', -17 * s, 83 + rise, -42 * s, 5, 1.6, 0.19),
    target('castle', -3 * s, 99 + rise, -34 * s, 3.36, 4.8),
  ];
});
islands.push(
  target('otter', -14, 126, -31, 3.9, 2.6),
  target('penguin', 15, 146, 31, 4.1, 2.6),
  target('bear', 12, 163, -32, 4.2, 2.6),
  target('otter', -33, 183, 8, 4, 2.6),
  target('penguin', -12, 205, -27, 3, 2.6),
  target('penguin', 7, 226, -26, 2.86, 2.6),
  target('penguin', -7, 226, 27, 2.85, 2.6),
  target('bear', -15, 229, -25, 3.5, 2.6),
  target('otter', 26, 240, 7, 3.5, 2.6),
  target('otter', -8, 262, 32, 5, 2.6),
  target('bear', 7, 289, -31, 5.1, 2.6),
  target('penguin', -15, 311, -30, 5.7, 2.6),
  target('kitten', -35, 24, 6, 3, 2.25),
  target('whale', 43, 39, 1, 3.2, 3.9),
  target('planet', -46, 54, 4, 4.6, 2.2),
  target('castle', 46, 71, 2, 3.2, 4.8),
  target('heart', -41, 93, 1, 5, 1.6, 0.15),
  target('seal', -8, 247, -32, 3.8, 2.6),
  target('axolotl', -32, 277, -6, 4.4, 2.2),
  target('manta', 11, 337, -32, 5.6, 3.1),
  target('seal', -15, 376, 31, 5.5, 2.6),
  target('axolotl', 13, 421, -32, 6.2, 2.2),
  target('manta', -21, 476, 27, 7, 3.1),
  target('seal', -10, 540, -34, 7.3, 2.6)
);
export const balloons = [
  [-20, 7.75, -23],
  [26, 14, -8],
  [-28, 13, 12],
  [9, 11, 33],
  [32, 7, 19],
  [-5, 22, -35],
].map(([x, y, z]) => target('balloon', x, y, z, 1, 3.6));
export const targets = [...islands, ...balloons];

export function skyLayout(elapsed: number) {
  const size = 1 + expansionProgress(elapsed),
    edge = parkEdge(elapsed);
  return { stretch: tileScale(elapsed), size, spread: (edge + 10 * size) / (EDGE + 10), court: edge / EDGE };
}

export const SWIM_STEPS = 7 * 60;
const whales = targets.flatMap((o, i) => (o.kind === 'whale' ? [i] : []));

export class SkyTargets {
  // Only the three whales move. Reuse their poses for rendering, aim and impact tests.
  readonly poses = targets.map((o) => (o.kind === 'whale' ? { ...o } : o));
  private swimming = false;
  private layout = skyLayout(-1);
  private elapsed = -1;
  sizes = targets.map(() => 1);
  update(elapsed: number, swims?: Record<number, number>, step = 0) {
    if (elapsed !== this.elapsed) {
      this.elapsed = elapsed;
      this.layout = skyLayout(elapsed);
    }
    if (!swims && !this.swimming) return;
    this.swimming = !!swims;
    for (const i of whales) {
      const o = targets[i],
        pose = this.poses[i],
        start = swims?.[i];
      if (start === undefined) {
        if (pose.x !== o.x || pose.yaw !== o.yaw) Object.assign(pose, o);
        continue;
      }
      // Ease into a shallow oval. The nose follows its tangent and rises
      // with each stroke. Offsets stay proportional to the whale in Mega Park.
      const u = Math.max(0, Math.min(1, (step - start) / SWIM_STEPS));
      const angle = 2 * Math.PI * (u - Math.sin(2 * Math.PI * u) * 0.12);
      const sn = Math.sin(angle),
        cs = Math.cos(angle);
      const k = this.layout.size / this.layout.spread;
      const forward = 7 * sn * k,
        depth = 4.5 * (1 - cs) * k;
      pose.x = o.x + o.cos * forward + o.sin * depth;
      pose.z = o.z - o.sin * forward + o.cos * depth;
      pose.y = o.y + 1.45 * Math.sin(2 * angle);
      pose.yaw = o.yaw - Math.atan2(4.5 * sn, 7 * cs);
      pose.roll = o.roll + 0.29 * Math.cos(2 * angle) * Math.sin(Math.PI * u);
      pose.cos = Math.cos(pose.yaw);
      pose.sin = Math.sin(pose.yaw);
      pose.cr = Math.cos(pose.roll);
      pose.sr = Math.sin(pose.roll);
    }
  }
  // With unit directions this returns metres, with shot velocity it returns seconds.
  contact(origin: Point, v: Point, limit: number, padding = 0) {
    const { size, spread, court } = this.layout;
    let index = -1;
    for (let i = 0; i < targets.length; i++) {
      const o = this.poses[i],
        balloon = i >= islands.length;
      const vertical = o.polar ? 1 : balloon ? court : size,
        horizontal = o.polar ? this.layout.stretch : balloon ? court : spread;
      const k = vertical * o.size * this.sizes[i];
      const y = origin.y - o.y * vertical;
      const margin = padding + 0.48 * vertical;
      const reach = k * o.radius + margin;
      if (Math.abs(y) > reach + Math.abs(v.y) * limit) continue;
      const x = origin.x - o.x * horizontal,
        z = origin.z - o.z * horizontal;
      if (Math.abs(x) > reach + Math.abs(v.x) * limit || Math.abs(z) > reach + Math.abs(v.z) * limit) continue;
      const side = x * o.cos - z * o.sin,
        localZ = x * o.sin + z * o.cos;
      const localX = side * o.cr + y * o.sr,
        localY = y * o.cr - side * o.sr;
      const across = v.x * o.cos - v.z * o.sin,
        vz = v.x * o.sin + v.z * o.cos;
      const vx = across * o.cr + v.y * o.sr,
        vy = v.y * o.cr - across * o.sr;
      for (const [cx, cy, w, h, d] of o.parts) {
        const rx = k * w + padding,
          ry = k * h + margin,
          rz = k * d + padding;
        const a = (localX - cx * k) / rx,
          b = (localY - cy * k) / ry,
          c = localZ / rz;
        const u = vx / rx,
          f = vy / ry,
          g = vz / rz;
        const dist = a * a + b * b + c * c - 1,
          dot = a * u + b * f + c * g,
          speed = u * u + f * f + g * g;
        if (dist > 0 && dot >= 0) continue;
        const disc = dot * dot - speed * dist;
        if (disc < 0) continue;
        const t = dist <= 0 ? 0 : (-dot - Math.sqrt(disc)) / speed;
        if (t < limit) {
          limit = t;
          index = i;
        }
      }
    }
    return index < 0 ? null : { index, time: limit };
  }
}
