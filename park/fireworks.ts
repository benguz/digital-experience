import * as T from 'three';
import { drawTexture } from './art';
import { EXPANSION_DURATION, parkEdge } from './protocol';

// [burst time, position along the far rail, height, dominant colour]
const pink = new T.Color('#ff286b'),
  gold = new T.Color('#ffba0a'),
  white = new T.Color('#fffbd9');
const coreScale = new T.Vector3(0.44, 0.44, 1);
const launches: [number, number, number, T.Color][] = [
  [0.93, -0.71, 0.33, pink],
  [1.26, 0.57, 0.39, gold],
  [1.94, -0.35, 0.28, gold],
  [2.24, 0.91, 0.32, pink],
  [2.96, -0.93, 0.32, pink],
  [3.29, 0.42, 0.43, pink],
];

// Spacing by arc length keeps the notch and the point clearly readable.
const heart = new T.Shape();
heart.moveTo(0, 0.52);
heart.bezierCurveTo(-0.58, 1.41, -1.53, 0.4, -0.64, -0.35);
heart.lineTo(0, -0.93);
heart.lineTo(0.64, -0.35);
heart.bezierCurveTo(1.53, 0.4, 0.58, 1.41, 0, 0.52);
const outline = heart.getSpacedPoints(32).slice(0, -1);

function starTexture() {
  return drawTexture(96, 96, (c) => {
    c.translate(48, 48);
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, 48);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(0.4, '#fff7');
    glow.addColorStop(1, '#fff0');
    c.fillStyle = glow;
    c.fillRect(-48, -48, 96, 96);
    c.beginPath();
    c.moveTo(0, -47);
    for (let i = 0; i < 4; i++) {
      c.quadraticCurveTo(6, -6, 47, 0);
      c.rotate(Math.PI / 2);
    }
    c.fillStyle = '#fff';
    c.fill();
  });
}

export class Fireworks {
  private stars: T.InstancedMesh;
  private center = new T.Vector3();
  private transform = new T.Matrix4();

  constructor(scene: T.Scene) {
    const mat = new T.MeshBasicMaterial({
      map: starTexture(),
      fog: false,
      transparent: true,
      depthWrite: false,
    });
    // At most three overlapping hearts (82 marks each), a fuse and a comet.
    this.stars = new T.InstancedMesh(new T.PlaneGeometry(), mat, 320);
    this.stars.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.stars.matrixAutoUpdate = false;
    this.stars.frustumCulled = false;
    this.stars.visible = false;
    scene.add(this.stars);
  }

  private spark(x: number, y: number, size: number, color: T.Color, angle: number, core = false) {
    const m = this.stars;
    const s = Math.sin(angle) * size,
      c = Math.cos(angle) * size;
    // prettier-ignore
    this.transform.set(c, -s, 0, x,  s, c, 0, y,  0, 0, 1, this.center.z,  0, 0, 0, 1);
    m.setMatrixAt(m.count, this.transform);
    m.setColorAt(m.count++, color);
    if (core) {
      this.transform.scale(coreScale);
      m.setMatrixAt(m.count, this.transform);
      m.setColorAt(m.count++, white);
    }
  }

  update(elapsed: number, camera: T.Camera) {
    const stars = this.stars;
    stars.visible = false;
    if (elapsed < 0 || elapsed >= EXPANSION_DURATION) return;
    const edge = parkEdge(elapsed);
    const view = camera.matrixWorld.elements;
    const proj = camera.projectionMatrix.elements;
    const aspect = proj[5] / proj[0];
    // The launches are in world space. Draw the sparks in the camera plane at
    // each launch's depth so the hearts keep their silhouette as the view rises.
    stars.matrix.copy(camera.matrixWorld);
    stars.matrixWorldNeedsUpdate = true;
    stars.count = 0;
    const p = this.center;
    for (const [start, along, altitude, color] of launches) {
      const age = elapsed - start;
      if (age < -0.39 || age >= 1.18) continue;
      const offset = along * Math.min(1, aspect);
      const dx = view[2] + view[0] * offset,
        dz = -view[0] + view[2] * offset;
      const reach = edge / Math.max(Math.abs(dx), Math.abs(dz));
      p.set(dx * reach, 4 + altitude * edge, dz * reach).applyMatrix4(camera.matrixWorldInverse);
      if (p.z > -5) continue;
      const width = -p.z / proj[0],
        height = -p.z / proj[5];
      const radius = Math.min(0.16 * width, 0.145 * height, edge * 0.22);
      p.x = T.MathUtils.clamp(p.x, -width + 1.3 * radius, width - 1.3 * radius);
      p.y = Math.min(p.y, height - 1.4 * radius);
      if (age < 0) {
        // A climbing gold spark leaves a short, tapered fuse.
        for (let i = 0; i < 9; i++) {
          const t = 1 + (age - i * 0.017) / 0.39;
          if (t <= 0) break;
          this.spark(
            p.x,
            p.y - (1 - t) * (2 - t) * radius,
            radius * (i ? 0.235 - i * 0.021 : 0.54),
            gold,
            t,
            i === 0
          );
        }
        continue;
      }
      const u = age / 1.18;
      const spread = radius * (1 - 0.94 * (1 - u) ** 4);
      const fade = 1 - T.MathUtils.smoothstep(u, 0.56, 1);
      p.y -= radius * 0.55 * u * u;
      if (u < 0.22) this.spark(p.x, p.y, radius * (1.3 - 5.9 * u), gold, u * 3, true);
      for (let i = 0; i < outline.length; i++) {
        const v = outline[i];
        const a = i * 2.4 + age * 9;
        const size = radius * (0.41 + 0.075 * Math.sin(a)) * fade;
        const tint = i % 4 ? color : color === pink ? gold : pink;
        this.spark(p.x + spread * v.x, p.y + spread * v.y, size, tint, a * 0.3, true);
        if (i % 2 === 0) {
          const tail = spread * (0.71 + 0.12 * Math.cos(i));
          this.spark(p.x + tail * v.x, p.y + tail * v.y - u * size, size * 0.38, gold, a);
        }
      }
    }

    // Two shooting stars skim the sky in opposite directions.
    p.set(view[2] * edge, 6 + 0.45 * edge, -view[0] * edge).applyMatrix4(camera.matrixWorldInverse);
    if (p.z < -5) {
      const width = -p.z / proj[0],
        height = -p.z / proj[5];
      const size = Math.min(width, height) * 0.11;
      for (const sign of [-1, 1]) {
        const progress = (elapsed - (sign < 0 ? 0.48 : 2.26)) / 1.72;
        for (let i = 0; i < 18; i++) {
          const k = progress - i * 0.012;
          if (k < 0 || k > 1) continue;
          const x = sign * (k * 2.24 - 1.12) * width;
          const y = Math.min(p.y, 0.69 * height) + height * (0.16 * Math.sin(k * Math.PI) - 0.1 * k);
          this.spark(x, y, size * (i ? 0.43 - 0.022 * i : 1.15), i % 3 ? white : gold, sign * k * 5, !i);
        }
      }
    }
    if (!stars.count) return;
    stars.visible = true;
    stars.instanceMatrix.needsUpdate = true;
    stars.instanceColor!.needsUpdate = true;
  }
}
