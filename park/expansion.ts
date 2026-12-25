import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { candy, group } from './art';
import { EXPANSION_DURATION, isBoost, LIMIT, MEGA_LIMIT, parkEdge, TILE, tilePitch } from './protocol';

const count = (MEGA_LIMIT * 2 + 1) ** 2 - (LIMIT * 2 + 1) ** 2;
const rail = ['#ff72a3', '#68ecdf', '#ff99c4', '#ffc55a', '#a492ff'];
const white = new T.Color(1, 1, 1);
const color = new T.Color();
const pose = new T.Object3D();

// Each of the eight surrounding courts has its own three-colour weave.
// Gold is reserved for launch mats.
const courts = [
  [2, 0, 4],
  [5, 1, 0],
  [4, 2, 0],
  [1, 5, 2],
  [0, 1, 2],
  [2, 4, 1],
  [0, 5, 1],
  [4, 2, 0],
  [5, 0, 2],
];

function revealTime(ring: number) {
  // Use the server's easing curve, so every row is in place by the time
  // the moving fence clears its first padded seam.
  let low = 0,
    high = EXPANSION_DURATION;
  for (let i = 0; i < 14; i++) {
    const mid = (low + high) / 2;
    if (parkEdge(mid) > (ring - 0.5) * tilePitch(mid)) high = mid;
    else low = mid;
  }
  return high - 0.31;
}

export class Batch {
  readonly mesh: T.InstancedMesh;
  readonly ends: number[] = [0];
  readonly phases: number[] = [];

  constructor(
    root: T.Group,
    geometry: T.BufferGeometry,
    material: T.Material,
    capacity: number,
    readonly y: number
  ) {
    this.mesh = new T.InstancedMesh(geometry, material, capacity);
    this.mesh.count = 0;
    // Expanding instance counts invalidate Three's cached bounding sphere.
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(this.mesh);
  }

  // Fixed courts only flex vertically. Include the full deflection so
  // Three can skip entire batches behind the camera during high jumps.
  seal() {
    this.mesh.computeBoundingSphere();
    this.mesh.boundingSphere!.radius += 1;
    this.mesh.frustumCulled = true;
  }

  add(x: number, z: number, tint?: string, turn = false) {
    const slot = this.mesh.count++;
    pose.position.set(x * TILE, this.y, z * TILE);
    pose.rotation.y = turn ? Math.PI / 2 : 0;
    pose.scale.y = tint ? 1 : 0;
    pose.updateMatrix();
    this.mesh.setMatrixAt(slot, pose.matrix);
    this.mesh.setColorAt(slot, tint ? color.set(tint).convertLinearToSRGB() : white);
    if (!tint) this.phases.push(2.35 * Math.hypot(x, z));
    return slot;
  }
}

export type Mat = { mesh: T.InstancedMesh; slot: number; time: number; amount: number };

export function flexFabric(segments: number) {
  // Store the flex curve in local Y. A zero Y scale is a flat mat, and
  // adjusting a single instance's scale bends it without any new meshes.
  const fabric = new T.PlaneGeometry(TILE, TILE, segments, segments).rotateX(-Math.PI / 2);
  const points = fabric.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const r2 = points.getX(i) ** 2 + points.getZ(i) ** 2;
    points.setY(i, Math.max(0, 1 - r2 / 5) ** 2);
  }
  return fabric;
}

export function updateFlex(bouncing: Set<Mat>, dt: number, reset = false) {
  for (const mat of bouncing) {
    mat.time += dt;
    const d =
      mat.time >= 0.36 || reset ? 0 : -0.43 * mat.amount * Math.cos(mat.time * 19) * Math.exp(-mat.time * 9);
    const matrix = mat.mesh.instanceMatrix;
    matrix.array[mat.slot * 16 + 5] = d;
    matrix.needsUpdate = true;
    if (!d) bouncing.delete(mat);
  }
}

export class Expansion {
  readonly root: T.Group;
  private batches: Batch[];
  private starts: number[] = [];
  private mats = new Map<number, Mat>();
  private bouncing = new Set<Mat>();
  private previous = -1;
  private lit = false;

  constructor(parent: T.Group, fabrics: T.MeshBasicMaterial[]) {
    this.root = group(parent);
    const fabric = flexFabric(8);
    const designs = fabrics.map((m) => new Batch(this.root, fabric, m, count, 0));
    const gloss = candy('#ffffff', 0.21);
    const pads = new Batch(
      this.root,
      new T.CapsuleGeometry(0.322, 4.37, 2, 8).rotateZ(Math.PI / 2),
      gloss,
      3 * count,
      -0.126
    );
    const clasps = new Batch(
      this.root,
      new RoundedBoxGeometry(0.78, 0.58, 0.78, 1, 0.21),
      gloss,
      2 * count,
      -0.073
    );
    const dots = new Batch(
      this.root,
      new T.SphereGeometry(0.143, 8, 4).scale(1, 0.27, 1),
      gloss,
      2 * count,
      0.214
    );
    this.batches = [...designs, pads, clasps, dots];

    // Rows share draw calls. Visible counts grow in ring order.
    for (let r = LIMIT + 1; r <= MEGA_LIMIT; r++) {
      this.starts.push(revealTime(r));
      for (let i = -r; i <= r; i++) {
        for (let j = -r; j <= r; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
          const side = 2 * LIMIT + 1;
          const court = courts[4 + Math.round(i / side) + 3 * Math.round(j / side)];
          const kind = isBoost(i, j) ? 3 : court[(i + j) % 2 === 0 ? 0 : i % 2 ? 2 : 1];
          const batch = designs[kind];
          this.mats.set(this.key(i, j), { mesh: batch.mesh, slot: batch.add(i, j), time: 0, amount: 0 });
        }
        for (let j = -r; j <= r + 1; j++) {
          if (Math.abs(i) !== r && j !== -r && j !== r + 1) continue;
          pads.add(i, j - 0.5, rail[(j + MEGA_LIMIT) % 5]);
          pads.add(j - 0.5, i, rail[(j + MEGA_LIMIT + 2) % 5], true);
        }
      }
      for (let i = -r; i <= r + 1; i++)
        for (let j = -r; j <= r + 1; j++) {
          if (i !== -r && j !== -r && i !== r + 1 && j !== r + 1) continue;
          clasps.add(i - 0.5, j - 0.5, '#fff5df');
          dots.add(i - 0.5, j - 0.5, (i + j) % 2 ? '#ff6390' : '#ffce3f');
        }
      for (const batch of this.batches) batch.ends.push(batch.mesh.count);
    }
  }

  private key(i: number, j: number) {
    return i * (MEGA_LIMIT * 2 + 1) + j;
  }

  bounce(i: number, j: number, amount: number) {
    const mat = this.mats.get(this.key(i, j));
    if (!mat) return;
    mat.time = 0;
    mat.amount = amount;
    this.bouncing.add(mat);
  }

  update(t: number, dt: number, elapsed: number, party: number) {
    this.root.visible = elapsed >= 0;
    updateFlex(this.bouncing, dt, elapsed < 0);
    const moving = elapsed !== this.previous;
    this.previous = elapsed;
    if (elapsed < 0 || (!moving && !this.lit && party <= 0.001)) return;
    this.lit = party > 0.001;
    let shown = 0;
    for (let ring = 0; ring < this.starts.length; ring++) {
      const u = Math.min(1, (elapsed - this.starts[ring]) / 0.7);
      if (u <= 0) break;
      shown++;
      const lift = -4.6 * (1 - u) * Math.exp(-5 * u) * Math.cos(2.4 * Math.PI * u);
      const flash = 1.5 * Math.sin(Math.PI * u) ** 2;
      for (const { mesh, ends, phases, y } of this.batches) {
        for (let k = ends[ring]; k < ends[ring + 1]; k++) {
          if (moving) mesh.instanceMatrix.array[16 * k + 13] = y + lift;
          if (phases.length) {
            const energy = party * (0.5 + 0.5 * Math.cos(2 * Math.PI * t - phases[k]));
            mesh.setColorAt(
              k,
              color.setRGB(1 + flash + 1.4 * energy, 1 + flash - 0.34 * energy, 1 + flash + 0.32 * energy)
            );
          }
        }
      }
    }
    for (const { mesh, ends, phases } of this.batches) {
      mesh.count = ends[shown];
      if (moving) mesh.instanceMatrix.needsUpdate = true;
      if (phases.length) mesh.instanceColor!.needsUpdate = true;
    }
  }
}
