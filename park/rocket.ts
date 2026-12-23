import * as T from 'three';
import { candy, cream, group, ink, parkScale, place, Scenery, smallSpark } from './art';

const gold = '#ffcb2a',
  red = '#ff3752',
  pool = '#26cde1',
  violet = '#503678';
const honey = '#f7b548',
  caramel = '#da8c30',
  butter = '#ffde8c',
  muzzle = '#ffe4a3';
const bead = new T.SphereGeometry(1, 14, 9);
const ball = new T.SphereGeometry(1, 24, 16);
const ring = new T.TorusGeometry(1, 0.155, 6, 24);
const starOutline = new T.Shape(
  Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.223 : 0.422;
    return new T.Vector2(Math.sin(a) * r, Math.cos(a) * r);
  })
);
const badge = new T.ExtrudeGeometry(starOutline, {
  bevelThickness: 0.108,
  bevelSize: 0.059,
  bevelSegments: 3,
  depth: 0.085,
});

// Batch all the rounded details on each moving part, including the eye glints.
class Toys extends Scenery {
  oval(color: string, x: number, y: number, z: number, w: number, h = w, d = w, rz = 0, ry = 0, rx = 0) {
    this.add(w > 0.38 ? ball : bead, color, x, y, z, w, h, d, rx, ry, rz);
  }
}

// One continuous turned shell, from the bell of the motor to the nose cap.
// Adjacent profile rings carry the stripes around the entire ship.
function shell() {
  const profile: [number, number, string][] = [
    [-1.85, 0, red],
    [-1.85, 0.3, gold],
    [-1.87, 0.345, gold],
    [-1.865, 0.37, violet],
    [-1.82, 0.395, violet],
    [-1.76, 0.39, violet],
    [-1.57, 0.318, '#7585c6'],
    [-1.54, 0.46, '#39afc9'],
    [-1.5, 0.5, pool],
    [-1.4, 0.54, pool],
    [-1.397, 0.542, gold],
    [-1.34, 0.562, gold],
    [-1.337, 0.563, red],
    [-1.16, 0.61, red],
    [-1.157, 0.611, cream],
    [-0.8, 0.662, cream],
    [-0.38, 0.686, cream],
    [0.2, 0.688, cream],
    [0.61, 0.658, cream],
    [0.98, 0.609, cream],
    [0.984, 0.608, pool],
    [1.075, 0.586, pool],
    [1.078, 0.586, cream],
    [1.148, 0.57, cream],
    [1.15, 0.569, red],
    [1.38, 0.501, red],
    [1.62, 0.41, red],
    [1.81, 0.302, red],
    [1.95, 0.192, red],
    [2.02, 0.112, red],
    [2.045, 0.06, red],
    [2.054, 0, red],
  ];
  const g = new T.LatheGeometry(
    profile.map(([x, r]) => new T.Vector2(r, x)),
    48
  );
  const paint = candy('#ffffff', 0.58).clone();
  paint.uniforms.parkScale = parkScale;
  paint.vertexColors = true;
  const tint = new T.Color(),
    colors: number[] = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    tint
      .set(profile[i % profile.length][2])
      .convertLinearToSRGB()
      .toArray(colors, colors.length);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.rotateZ(-Math.PI / 2);
  return new T.Mesh(g, paint);
}

function fuselage(parent: T.Group) {
  const ship = group(parent, 0, -0.53);
  ship.add(shell());
  const parts = new Toys();
  const blade = new T.Shape();
  blade.moveTo(0, 0);
  blade.bezierCurveTo(-0.54, -0.67, -0.88, -0.7, -0.8, -0.53);
  blade.quadraticCurveTo(-0.64, -0.11, -0.68, 0.21);
  blade.lineTo(0, 0);
  const fin = new T.ExtrudeGeometry(blade, {
    depth: 0.08,
    bevelSize: 0.064,
    bevelThickness: 0.075,
    bevelSegments: 4,
    curveSegments: 12,
  }).translate(0, 0, -0.04);
  parts.add(fin, red, -0.8, -0.39, 0, 1.22, 1.06, 1);
  for (const s of [-1, 1]) {
    parts.add(fin, red, -0.943, -0.14, s * 0.51, 1.07, 0.87, 0.91, -s * 0.94);
    for (const x of [-0.685, -0.075]) {
      const z = x < -0.1 ? 0.657 : 0.685;
      parts.add(ring, violet, x, 0, s * z, 0.224, 0.224, 0.23);
      parts.add(ring, pool, x, 0, s * (z + 0.019), 0.207, 0.207, 0.26);
      parts.oval('#3282db', x, 0, s * (z + 0.025), 0.197, 0.197, 0.085);
      parts.oval('#97f6ff', x - 0.065, 0.076, s * (z + 0.095), 0.069, 0.028, 0.021, 0.66);
      parts.oval(cream, x + 0.032, 0.105, s * (z + 0.096), 0.019);
    }
    // Inset enamel mission badge on both sides.
    parts.oval(red, 0.568, 0, s * 0.638, 0.29, 0.29, 0.08, 0, 0.09 * s);
    parts.add(badge, gold, 0.568, 0, s * 0.71, 0.494, 0.494, 0.22, 0, s > 0 ? 0.09 : Math.PI - 0.09, -0.12);
  }
  // Open cockpit, its padded turquoise rim and the pilot's cream bib.
  parts.oval(pool, -0.105, 0.58, 0, 0.842, 0.227, 0.583);
  parts.oval(violet, -0.105, 0.702, 0, 0.746, 0.132, 0.498);
  parts.oval(honey, -0.11, 0.902, 0.121, 0.459, 0.389, 0.356);
  parts.oval(muzzle, -0.11, 0.913, 0.39, 0.31, 0.291, 0.105);
  parts.oval(red, -0.11, 0.922, 0.188, 0.456, 0.076, 0.35);
  parts.oval(gold, -0.265, 0.859, 0.524, 0.071, 0.073, 0.033);
  // Left paw hooked over the rim.
  parts.oval(honey, -0.486, 0.854, 0.418, 0.166, 0.224, 0.159, -0.36);
  for (let i = -1; i <= 1; i++)
    parts.oval(butter, -0.481 + i * 0.093, 0.692 + Math.abs(i) * 0.019, 0.531, 0.079, 0.104, 0.092);
  parts.finish(ship, 0.26);
}

function face(head: T.Group) {
  const fur = new Toys();
  fur.oval(honey, 0, 0, 0, 0.691, 0.593, 0.56);
  // A windswept forelock.
  fur.oval(honey, -0.09, 0.531, 0.05, 0.195, 0.105, 0.156, -0.44);
  fur.oval(honey, 0.089, 0.545, 0.02, 0.137, 0.077, 0.116, -0.51);
  // Feathering along the cheeks and a long, broad retriever muzzle.
  fur.oval(butter, 0, -0.32, 0.51, 0.27, 0.18, 0.209);
  fur.oval(ink, 0, -0.286, 0.628, 0.253, 0.162, 0.11);
  fur.oval(butter, 0, -0.113, 0.565, 0.254, 0.182, 0.265);
  for (const s of [-1, 1]) {
    fur.oval(honey, 0.478 * s, -0.214, 0.167, 0.206, 0.151, 0.22, -s * 0.46);
    fur.oval(butter, 0.417 * s, -0.298, 0.223, 0.178, 0.122, 0.166, -s * 0.58);
    fur.oval(muzzle, 0.128 * s, -0.184, 0.646, 0.205, 0.142, 0.193, 0.18 * s);
    fur.oval('#9a5a35', 0.193 * s, -0.186, 0.829, 0.013);
    fur.oval('#9a5a35', 0.229 * s, -0.213, 0.804, 0.012);
    fur.oval(butter, s * 0.274, 0.159, 0.495, 0.086, 0.034, 0.024, -s * 0.18, s * 0.38, -0.27);
  }
  fur.oval('#30202a', 0, -0.099, 0.836, 0.152, 0.097, 0.08);
  fur.oval('#30202a', 0, -0.146, 0.839, 0.101, 0.076, 0.062);
  fur.oval('#93767a', -0.047, -0.067, 0.908, 0.042, 0.015, 0.01, 0.144);
  fur.finish(head, 0.074);

  const eyes = group(head, 0, 0.011),
    dots = new Toys();
  for (const s of [-1, 1]) {
    dots.oval('#301d2a', s * 0.274, 0, 0.506, 0.081, 0.087, 0.048, 0, s * 0.35);
    dots.oval('#ffffff', s * 0.274 - 0.022, 0.028, 0.552 + 0.007 * s, 0.022);
  }
  dots.finish(eyes, 0.03);
  return eyes;
}

function floppyEar() {
  const g = new T.SphereGeometry(1, 24, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setXYZ(
      i,
      p.getX(i) * 0.213 * (1 + 0.16 * y + 0.055 * Math.sin(11 * y)),
      0.454 * y - 0.288,
      p.getZ(i) * 0.172 + 0.132 * (1 - y)
    );
  }
  g.computeVertexNormals();
  return g;
}

function paw(parent: T.Group) {
  const arm = group(parent, 0.236, 0.329, 0.411);
  const pads = new Toys();
  pads.oval(honey, 0.278, 0, 0, 0.428, 0.147, 0.161);
  pads.oval(butter, 0.711, 0, 0.014, 0.167, 0.178, 0.127);
  pads.oval('#ef755f', 0.704, 0, 0.146, 0.079, 0.092, 0.018);
  for (let i = -1; i <= 1; i++) {
    const x = 0.846 - 0.047 * Math.abs(i);
    pads.oval(butter, x, 0.128 * i, 0.016, 0.096, 0.077, 0.093, 0.45 * i);
    pads.oval('#ff8a79', x, 0.113 * i, 0.103, 0.04, 0.032, 0.014, 0.45 * i);
  }
  pads.finish(arm, 0.08);
  return arm;
}

function plume() {
  const profile = [
    [0, 0],
    [0.087, 0.06],
    [0.138, 0.25],
    [0.157, 0.46],
    [0.145, 0.66],
    [0.107, 0.82],
    [0.077, 0.94],
    [0.049, 0.98],
    [0, 1],
  ];
  const g = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    24
  );
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setX(i, p.getX(i) - 0.209 * Math.sin(y * Math.PI));
  }
  g.computeVertexNormals();
  return g;
}

function nozzleFlame() {
  const g = new T.SphereGeometry(1, 20, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      taper = 0.778 + 0.613 * x;
    p.setXYZ(i, x, p.getY(i) * taper, p.getZ(i) * taper);
  }
  g.computeVertexNormals();
  return g;
}

// +X is the direction of flight. The cockpit looks out over the +Z side.
export class RocketPup {
  readonly root: T.Group;
  private head: T.Group;
  private eyes: T.Group;
  private tongue: T.Mesh;
  private ears: T.Mesh[] = [];
  private paw: T.Group;
  private tail: T.Mesh;
  private fire: T.Group;
  private dust: T.InstancedMesh;
  private spark = new T.Object3D();

  constructor(parent: T.Group) {
    const ship = (this.root = group(parent));
    fuselage(ship);
    this.head = group(ship, -0.119, 0.878, 0.148);
    this.eyes = face(this.head);
    this.tongue = place(this.head, new T.Mesh(bead, candy('#ff6d8b')), 0, -0.378, 0.746);
    this.tongue.scale.set(0.115, 0.116, 0.044);
    const ear = floppyEar();
    for (const s of [-1, 1])
      this.ears.push(place(this.head, new T.Mesh(ear, candy(caramel)), 0.588 * s, 0.255, 0.099));
    this.tail = place(ship, new T.Mesh(plume(), candy(honey)), -0.63, 0.09, -0.133);
    // A long fan of pale guard hairs follows the wagging tail.
    const feather = new Toys();
    for (let i = 0; i < 6; i++) {
      const u = i / 6;
      feather.oval(
        i < 4 ? butter : muzzle,
        -0.26 + 0.13 * u,
        0.24 + u * 0.71,
        0.03,
        0.098,
        0.29 - 0.12 * u,
        0.102,
        -0.62 + u * 0.36
      );
    }
    feather.finish(this.tail, 0.08);
    this.tail.scale.setScalar(1.2);
    this.paw = paw(ship);

    this.fire = group(ship, -1.845, -0.53, 0);
    const flame = new Scenery(),
      jet = nozzleFlame();
    flame.add(jet, '#ff6728', -0.464, 0, 0, 0.593, 0.336, 0.306);
    flame.add(jet, '#ffcd29', -0.357, 0, 0.099, 0.474, 0.269, 0.242);
    flame.add(jet, '#fff9b6', -0.246, 0, 0.192, 0.341, 0.17, 0.157);
    flame.finish(this.fire, 0.18);
    this.dust = place(ship, new T.InstancedMesh(smallSpark, candy('#ffffff', 0.35), 17), -1.82, -0.53, 0);
    this.dust.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // The jet changes shape, but always stays inside this local sphere.
    this.dust.boundingSphere = new T.Sphere(new T.Vector3(-1.5, 0, 0), 1.65);
    const hues = [gold, cream, '#ff6970', '#60e6ff'];
    for (let i = 0; i < this.dust.count; i++)
      this.dust.setColorAt(i, new T.Color(hues[i % 4]).convertLinearToSRGB());
    this.update(0);
  }

  update(t: number) {
    const sway = Math.sin(t * 3.5),
      wave = 0.5 + 0.5 * Math.cos(t * 2.2);
    this.head.position.y = 0.885 + 0.027 * sway;
    this.head.rotation.set(-0.04 + 0.045 * sway, 0.11 + 0.14 * Math.sin(2.4 * t), 0.099 * Math.sin(3.2 * t));
    this.tongue.scale.y = 0.12 + 0.024 * Math.sin(t * 15);
    this.eyes.scale.y = 1 - 0.92 * Math.max(0, 1 - Math.abs((t % 3.61) - 1.54) / 0.09);
    this.ears[0].rotation.z = -0.12 + 0.099 * Math.cos(t * 10);
    this.ears[1].rotation.z = 0.1 + 0.078 * Math.sin(t * 10.3);
    this.paw.rotation.z = 0.312 + wave * (0.325 + 0.285 * Math.sin(t * 11));
    this.tail.rotation.set(0.17 * Math.sin(t * 12), 0.18 * Math.cos(t * 9), 0.881 + 0.231 * Math.sin(t * 10));
    this.fire.scale.x = 1 + 0.132 * Math.cos(t * 26) + 0.065 * Math.cos(t * 40);
    this.fire.rotation.z = 0.053 * Math.sin(t * 17);
    const d = this.spark;
    for (let i = 0; i < this.dust.count; i++) {
      const u = (i / this.dust.count + t * 1.58) % 1,
        a = i * 2.4 + t * 3,
        r = 0.112 + u * 0.36;
      d.position.set(-0.31 - u * 2.41, r * Math.sin(a), r * Math.cos(a));
      d.scale.setScalar((0.121 + 0.092 * (i % 3)) * (1 - u * u));
      d.rotation.z = i + t * 4;
      d.updateMatrix();
      this.dust.setMatrixAt(i, d.matrix);
    }
    this.dust.instanceMatrix.needsUpdate = true;
  }
}
