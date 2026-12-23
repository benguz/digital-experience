import * as T from 'three';
import { candy, cream, group, ink, place, Scenery, smallHeart, smallSpark } from './art';

const puff = new T.SphereGeometry(1, 16, 10);
const gold = '#ffb51e',
  honey = '#ff9230',
  peach = '#ffceb0',
  pink = '#ff306a';

// Keep the little face legible up in the sky, beyond the mist over the mats.
const porcelain = candy('#ffffff', 0.17).clone();
porcelain.uniforms.parkScale.value = 16;

function wing(parent: T.Group, side: number) {
  const joint = group(parent, side * 0.38, -0.34, -0.22);
  joint.scale.x = side * 0.95;
  const feathers = new Scenery();
  // Overlapping primaries with a second, shorter row of coverts.
  feathers.add(puff, '#fffcff', 0.89, 0.62, 0, 0.9, 0.21, 0.19, 0, 0, 0.63);
  feathers.add(puff, '#e5f6ff', 0.91, 0.33, 0.025, 0.79, 0.2, 0.17, 0, 0, 0.36);
  feathers.add(puff, '#fafaff', 0.78, 0.073, 0.055, 0.72, 0.195, 0.17, 0, 0, 0.13);
  feathers.add(puff, '#dbeaff', 0.62, -0.125, 0.08, 0.53, 0.18, 0.16, 0, 0, -0.13);
  feathers.add(puff, '#f5fbff', 0.32, 0.11, 0.12, 0.42, 0.39, 0.22);
  for (let i = 0; i < 3; i++)
    feathers.add(
      puff,
      '#ffffff',
      0.63 - i * 0.042,
      0.32 - i * 0.168,
      0.17,
      0.44 - 0.05 * i,
      0.127,
      0.117,
      0,
      0,
      0.64 - 0.37 * i
    );
  feathers.finish(joint);
  return joint;
}

function cloudAndHarp(parent: T.Group) {
  const s = new Scenery();
  s.add(puff, '#cde8ff', 0, -1.07, 0, 1.38, 0.41, 0.84);
  for (const side of [-1, 1]) {
    s.add(puff, '#eff9ff', side * 1.24, -1.01, -0.02, 0.48, 0.34, 0.5);
    s.add(puff, '#ffffff', side * 0.87, -0.87, -0.12, 0.5, 0.48, 0.6);
    s.add(puff, '#e9f5ff', side * 0.77, -1.105, 0.42, 0.53, 0.37, 0.44);
    s.add(puff, '#ffffff', side * 0.53, -0.955, 0.51, 0.37, 0.29, 0.39);
  }
  s.add(puff, '#ffffff', -0.1, -1.02, 0.62, 0.56, 0.405, 0.42);

  // Lilac smock, puff sleeves and a raspberry heart at the collar.
  s.add(puff, '#9678fd', -0.07, -0.56, 0.05, 0.535, 0.585, 0.415);
  s.add(puff, '#b9a2ff', -0.515, -0.38, 0.19, 0.232, 0.224, 0.25);
  s.add(puff, '#b9a2ff', 0.52, -0.395, 0.25, 0.28, 0.195, 0.21);
  s.add(puff, cream, -0.115, -0.207, 0.306, 0.312, 0.125, 0.14);
  s.add(smallHeart, pink, -0.161, -0.22, 0.45, 0.212);
  s.add(puff, peach, 0.861, -0.417, 0.61, 0.145, 0.145, 0.163);
  s.add(puff, peach, 0.799, -0.357, 0.72, 0.092, 0.069, 0.083, 0, 0, 0.56);

  // A continuous bowed neck, pillar and soundboard. Strings terminate inside
  // the gold frame and sit just behind the moving hand.
  const outline = [
    [0.09, -0.63],
    [0.24, -0.28],
    [0.39, -0.087],
    [0.61, -0.038],
    [0.84, 0.173],
    [0.84, -0.235],
    [0.84, -0.648],
    [0.56, -0.66],
    [0.26, -0.655],
  ].map(([x, y]) => new T.Vector3(x, y, 0.627));
  const rim = new T.CatmullRomCurve3(outline, true);
  s.add(new T.TubeGeometry(rim, 56, 0.064, 9, true), gold, 0, 0, 0);
  const string = new T.CylinderGeometry(1, 1, 1, 7);
  [0.44, 0.55, 0.6, 0.71].forEach((length, i) =>
    s.add(string, '#ffed8a', 0.3 + i * 0.132, -0.65 + length / 2, 0.617, 0.017, length, 0.017)
  );
  s.add(puff, '#ffda48', 0.84, 0.168, 0.627, 0.124);
  s.add(smallHeart, pink, 0.84, 0.175, 0.735, 0.166);
  s.add(puff, '#ffda48', 0.465, -0.625, 0.635, 0.448, 0.093, 0.092);
  s.finish(parent);
}

function cherub(parent: T.Group) {
  const head = group(parent, -0.096, 0.352, 0.04);
  const s = new Scenery(),
    eyes = group(head, 0, -0.05);
  const gaze = new Scenery();
  s.add(puff, honey, 0, 0.125, -0.125, 0.706, 0.622, 0.56);
  s.add(new T.SphereGeometry(1, 28, 18), peach, 0, 0, 0, 0.666, 0.576, 0.55);
  for (const side of [-1, 1]) {
    s.add(puff, peach, side * 0.621, -0.061, 0.028, 0.129, 0.152, 0.126);
    s.add(puff, '#ff868e', side * 0.39, -0.155, 0.429, 0.122, 0.067, 0.027, 0.29, 0.635 * side);
    gaze.add(puff, ink, side * 0.24, 0, 0.51, 0.068, 0.088, 0.039, 0, 0.36 * side);
    gaze.add(puff, cream, side * 0.25 - 0.018, 0.03, 0.544, 0.018);
    s.add(puff, honey, side * 0.528, 0.063, -0.18, 0.286, 0.28, 0.33);
    s.add(puff, '#ffac36', side * 0.572, 0.214, 0.076, 0.174, 0.248, 0.281, 0, 0, side * 0.36);
    s.add(puff, '#ffbd3a', side * 0.397, 0.414, 0.205, 0.268, 0.215, 0.244, 0, 0, -side * 0.62);
  }
  // A side-swept forelock and a small upward curl.
  s.add(puff, '#ffc83f', -0.122, 0.41, 0.344, 0.349, 0.185, 0.217, 0, 0, 0.38);
  s.add(puff, '#ffb52c', 0.158, 0.524, 0.245, 0.234, 0.202, 0.231);
  s.add(puff, '#ffd352', 0.044, 0.585, 0.299, 0.147, 0.148, 0.155);
  s.add(new T.TorusGeometry(0.098, 0.023, 7, 16, Math.PI), ink, 0, -0.146, 0.528, 1, 0.86, 1, 0.32, 0, Math.PI);
  s.finish(head);
  gaze.finish(eyes);

  const halo = group(head, 0, 1.023);
  const ring = new Scenery();
  ring.add(new T.TorusGeometry(0.53, 0.077, 10, 44), '#ffcb19', 0, 0, 0, 1, 1, 1, 1.306);
  ring.add(smallSpark, '#fff9b2', -0.482, 0.016, 0.39, 0.248, 0.34, 0.2);
  ring.finish(halo);
  return { head, eyes, halo };
}

// A plump eighth note, with a curved flag rather than a printed symbol.
function quaver() {
  const s = new T.Shape();
  s.moveTo(0, 0.032);
  s.lineTo(0, 0.295);
  s.bezierCurveTo(0.079, 0.291, 0.217, 0.231, 0.168, 0.113);
  s.quadraticCurveTo(0.129, 0.19, 0.054, 0.193);
  s.lineTo(0.054, -0.008);
  s.bezierCurveTo(0.053, -0.119, -0.16, -0.15, -0.16, -0.052);
  s.bezierCurveTo(-0.16, 0.009, -0.081, 0.047, 0, 0.032);
  return new T.ExtrudeGeometry(s, {
    depth: 0.038,
    bevelSize: 0.011,
    bevelThickness: 0.012,
    bevelSegments: 2,
    curveSegments: 6,
  });
}

export class CloudAngel {
  readonly root: T.Group;
  private wings: T.Group[];
  private face: ReturnType<typeof cherub>;
  private arm: T.Group;
  private notes: T.InstancedMesh;
  private note = new T.Object3D();

  constructor(parent: T.Group) {
    const root = (this.root = group(parent));
    cloudAndHarp(root);
    this.wings = [wing(root, -1), wing(root, 1)];
    this.face = cherub(root);
    this.arm = group(root, -0.48, -0.412, 0.35);
    const sleeve = new Scenery();
    sleeve.add(puff, cream, 0.244, -0.045, 0.176, 0.353, 0.142, 0.158, 0, -0.62);
    sleeve.add(puff, peach, 0.664, 0, 0.408, 0.18, 0.139, 0.143);
    sleeve.finish(this.arm);
    root.traverse((m) => {
      if (m instanceof T.InstancedMesh) m.material = porcelain;
    });

    this.notes = place(root, new T.InstancedMesh(quaver(), porcelain, 3));
    this.notes.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.notes.boundingSphere = new T.Sphere(new T.Vector3(1.3, 0.82, 0.76), 1.5);
    ['#ff276c', '#7734e4', '#0083d6'].forEach((color, i) =>
      this.notes.setColorAt(i, new T.Color(color).convertLinearToSRGB())
    );
    this.update(0);
  }

  update(t: number) {
    const { head, eyes, halo } = this.face;
    const beat = (t * Math.PI) / 0.6,
      sway = Math.sin(beat);
    const flutter = Math.sin(t * 7.1) + 0.18 * Math.sin(t * 14.2);
    for (let i = 0; i < 2; i++) {
      const side = 2 * i - 1;
      this.wings[i].rotation.set(0, side * (0.151 + 0.134 * Math.cos(t * 7.1)), side * 0.185 * flutter);
    }
    head.rotation.set(0.032 * Math.cos(beat * 2), 0.075 * sway, 0.077 * sway);
    eyes.scale.y = Math.max(0.086, Math.min(1, Math.abs((t % 3.6) - 2.83) * 14));
    halo.position.y = 1.023 + 0.039 * Math.cos(t * 3.2);
    halo.rotation.z = -0.088 + 0.036 * Math.sin(t * 3.7);
    this.arm.rotation.z = 0.058 + 0.138 * sway;
    this.arm.scale.x = 1.13 + 0.176 * Math.cos(beat * 2);

    // Release a note on each pluck. Shrink to a point before recycling it.
    for (let i = 0; i < 3; i++) {
      const u = (t / 1.8 + i / 3) % 1;
      this.note.position.set(0.84 + u * (0.37 + 0.39 * i) + 0.105 * Math.sin(6 * u + i), 0.203 + 1.24 * u, 0.79);
      this.note.rotation.z = -0.19 + 0.32 * Math.sin(6 * u + i);
      this.note.scale.setScalar(Math.max(0.001, Math.min(1, u * 5, (1 - u) * 4)));
      this.note.updateMatrix();
      this.notes.setMatrixAt(i, this.note.matrix);
    }
    this.notes.instanceMatrix.needsUpdate = true;
  }
}
