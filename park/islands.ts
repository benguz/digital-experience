import * as T from 'three';
import { cream, group, ink, place, Scenery, smallHeart, smallSpark } from './art';

const ball = new T.SphereGeometry(1, 24, 16);
const bead = new T.SphereGeometry(1, 12, 9);
const ring = new T.TorusGeometry(1, 0.072, 8, 40).rotateX(Math.PI / 2);
const cone = new T.ConeGeometry(1, 1, 24);
const drum = new T.CylinderGeometry(1, 1, 1, 24);
const pink = '#ff5285',
  gold = '#ffbc2d',
  blue = '#4395f9',
  pool = '#45ede4';
const smile = new T.TorusGeometry(1, 0.15, 6, 16, Math.PI);

// A slow tail beat and a fountain of hearts above the blowhole.
export function skyWhale(parent: T.Group) {
  const root = group(parent);
  const body = new Scenery();
  body.add(ball, blue, 0, 0, 0, 1.52, 1.02, 0.95);
  body.add(ball, '#dafffa', 0.12, -0.37, 0.04, 1.38, 0.71, 0.92);
  body.add(ball, blue, -1.21, 0.15, 0, 0.95, 0.55, 0.56, 0, 0, -0.23);
  const tail = group(root, -1.93, 0.4);
  const flukes = new Scenery();
  for (const side of [-1, 1]) {
    flukes.add(ball, blue, -0.26, 0.36, side * 0.38, 0.33, 0.64, 0.23, side * 0.62, 0, 0.57);
    body.add(ball, '#5480ed', -0.51, -0.42, side * 0.88, 0.59, 0.19, 0.22, 0, side * 0.47, 0.56);
    body.add(bead, ink, 0.74, 0.075, side * 0.835, 0.09, 0.114, 0.09);
    body.add(bead, cream, 0.76, 0.117, side * 0.904, 0.033);
    body.add(bead, '#ff92af', 0.49, -0.13, side * 0.9, 0.15, 0.073, 0.051, 0, side * 0.24, 0.09);
    for (let i = 0; i < 3; i++)
      body.add(
        bead,
        '#8ce8ff',
        -0.41 - i * 0.31,
        0.46 - i * 0.05,
        side * (0.807 - 0.077 * i),
        0.102 - 0.016 * i,
        0.061,
        0.052,
        0,
        -side * 0.37
      );
  }
  body.add(smile, ink, 1.45, -0.08, 0, 0.33, 0.21, 0.22, 0, Math.PI / 2, Math.PI);
  body.add(ring, '#4779c7', 0, 1, 0, 0.17, 0.32, 0.15);
  body.finish(root, 0.29);
  flukes.finish(tail, 0.24);
  const jet = new Scenery();
  for (const side of [-1, 1]) {
    const curve = new T.QuadraticBezierCurve3(
      new T.Vector3(0, 1, 0),
      new T.Vector3(side * 0.12, 2.23, 0),
      new T.Vector3(side * 0.61, 1.63, 0)
    );
    jet.add(new T.TubeGeometry(curve, 12, 0.047, 6), pool, 0, 0, 0);
    jet.add(ball, '#93fcff', 0.6 * side, 1.64, 0, 0.105, 0.17, 0.1, 0, 0, side * 0.72);
  }
  jet.finish(root, 0.44);
  const spray = Array.from({ length: 5 }, (_, i) => {
    const bubble = group(root),
      drops = new Scenery();
    drops.add(i % 2 ? smallHeart : bead, i % 2 ? pink : '#81f4ff', 0, 0, 0, i % 2 ? 0.43 : 0.1);
    drops.finish(bubble, 0.45);
    return bubble;
  });
  return {
    root,
    animate(t: number) {
      tail.rotation.z = 0.45 * Math.sin(t * 2.4);
      tail.rotation.x = 0.84 + 0.27 * Math.sin(t * 2.4 + 1);
      spray.forEach((b, i) => {
        const u = (i / 5 + t * 0.66) % 1;
        b.position.set((i % 2 ? -1 : 1) * (0.19 + i * 0.32) * u, 1 + 5.9 * u * (1 - u), 0.13);
        b.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * u)));
        b.rotation.z = 0.43 * Math.sin(t * 3 + i);
      });
    },
  };
}

// A ginger kitten steers with its paws on the rim. The glass is a separate
// hemisphere so the pilot and the lights remain visible from below.
export function kittenShip(parent: T.Group) {
  const root = group(parent);
  const hull = new Scenery(),
    pilot = group(root, 0, 0.63),
    cat = new Scenery();
  hull.add(ball, '#7050c9', 0, -0.22, 0, 1.57, 0.5, 1.57);
  hull.add(ball, '#b18aff', 0, -0.06, 0, 1.87, 0.39, 1.87);
  hull.add(ring, pool, 0, -0.13, 0, 1.79, 1.22, 1.79);
  hull.add(ring, '#633bb5', 0, 0.195, 0, 1.13, 1.49, 1.13);
  hull.add(ring, gold, 0, -0.56, 0, 1, 1, 1);
  const lights = new Scenery(),
    wheel = group(root);
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7;
    lights.add(bead, i % 2 ? gold : cream, 1.57 * Math.cos(a), 0.14, 1.57 * Math.sin(a), 0.14, 0.1, 0.14);
  }
  lights.finish(wheel, 0.48);
  hull.finish(root, 0.32);
  const ginger = '#ff9939';
  cat.add(ball, ginger, 0, 0, 0, 0.75, 0.586, 0.62);
  cat.add(ball, cream, 0, -0.14, 0.2, 0.619, 0.38, 0.47);
  for (const side of [-1, 1]) {
    cat.add(cone, ginger, 0.48 * side, 0.45, 0, 0.317, 0.68, 0.35, 0, 0, -side * 0.29);
    cat.add(cone, '#ff92a9', 0.48 * side, 0.48, 0.135, 0.184, 0.408, 0.19, 0, 0, -side * 0.29);
    cat.add(bead, ink, side * 0.291, 0.05, 0.562, 0.066, 0.091, 0.056);
    cat.add(bead, pink, side * 0.415, -0.092, 0.526, 0.082, 0.05, 0.045);
    cat.add(smile, ink, 0.079 * side, -0.108, 0.672, 0.078, 0.073, 0.1, 0, 0, Math.PI);
    for (let i = 0; i < 2; i++)
      cat.add(
        bead,
        ink,
        0.623 * side,
        -0.086 - i * 0.093,
        0.447,
        0.168,
        0.013,
        0.014,
        0,
        0,
        side * (0.15 - i * 0.28)
      );
    hull.add(ball, cream, side * 0.42, 0.29, 0.84, 0.19, 0.143, 0.186);
  }
  for (let j = -1; j <= 1; j++)
    cat.add(bead, '#dc6526', 0.15 * j, 0.431, 0.39, 0.046, 0.162, 0.055, -0.83, 0, j * 0.1);
  cat.add(smallHeart, pink, 0, -0.067, 0.68, 0.15);
  cat.finish(pilot);
  const dome = place(
    root,
    new T.Mesh(
      new T.SphereGeometry(1.12, 40, 20, 0, 2 * Math.PI, 0, Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0x8efaff, transparent: true, opacity: 0.15, depthWrite: false })
    ),
    0,
    0.245
  );
  dome.scale.y = 1.24;
  const shine = new Scenery();
  shine.add(ball, cream, -0.68, 1.046, 0.63, 0.071, 0.22, 0.041, -0.45, 0, -0.55);
  shine.add(bead, cream, -0.81, 0.78, 0.64, 0.067);
  shine.finish(root);
  return {
    root,
    animate(t: number) {
      pilot.rotation.set(0.035 * Math.cos(2 * t), 0.43 * Math.sin(t * 1.19), 0.13 * Math.cos(2 * t));
      wheel.rotation.y = t * 0.72;
    },
  };
}

export function cloudCastle(parent: T.Group) {
  const root = group(parent);
  const island = new Scenery();
  const flags: T.Group[] = [];
  island.add(ball, '#5581bb', 0, -0.4, 0, 2.12, 0.84, 1.42);
  island.add(ball, '#65dea1', 0, -0.08, 0, 2.16, 0.39, 1.51);
  for (let i = 0; i < 13; i++) {
    const a = (i * 2 * Math.PI) / 13;
    island.add(
      ball,
      i % 2 ? cream : '#dcdafe',
      2 * Math.cos(a),
      -0.42 + 0.13 * Math.sin(i * 2),
      1.37 * Math.sin(a),
      0.54,
      0.3 + 0.15 * (i % 3),
      0.43
    );
  }
  function tower(x: number, z: number, h: number, r: number, roof: string) {
    island.add(drum, '#ffe9c5', x, h / 2, z, r, h, r);
    island.add(drum, cream, x, h - 0.08, z, r * 1.13, 0.24, r * 1.13);
    island.add(drum, '#ffac86', x, h - 0.24, z, r * 1.08, 0.09, r * 1.08);
    island.add(cone, roof, x, h + r, z, r * 1.38, 2.15 * r, r * 1.38);
    island.add(bead, gold, x, h + 2.1 * r, z, 0.1);
    island.add(bead, '#6652aa', x, h - 0.56, z + r, 0.107, 0.2, 0.05);
    island.add(drum, gold, x, h + 2.1 * r + 0.22, z, 0.022, 0.5, 0.022);
    const flag = group(root, x, h + 2.1 * r + 0.34, z);
    const cloth = new Scenery();
    cloth.add(cone, pink, 0.247, 0, 0, 0.15, 0.49, 0.042, 0, 0, -Math.PI / 2);
    cloth.finish(flag);
    flags.push(flag);
  }
  tower(0, -0.41, 2.46, 0.61, pink);
  for (const side of [-1, 1]) {
    tower(side * 1.21, 0.03, 1.52, 0.39, blue);
    island.add(ball, '#2cc49a', side * 1.58, 0.34, 0.58, 0.29, 0.49, 0.29);
    island.add(ball, '#9ae448', side * 1.28, 0.28, 0.84, 0.28, 0.29, 0.28);
  }
  island.add(drum, cream, 0, 0.7, 0.39, 0.965, 1.34, 0.66);
  island.add(drum, '#ffad88', 0, 1.37, 0.39, 1, 0.15, 0.69);
  island.add(cone, pink, 0, 1.71, 0.39, 1.04, 0.6, 0.79);
  island.add(ball, '#7d48b7', 0, 0.5, 1.05, 0.286, 0.53, 0.074);
  island.add(smallHeart, gold, 0, 0.68, 1.128, 0.27);
  for (let i = 0; i < 5; i++) {
    const x = 0.73 * (i - 2),
      len = i % 2 ? 1.19 : 1.61;
    island.add(drum, '#ffc071', x, -0.62 - len / 2, 0, 0.014, len, 0.014);
    island.add(i % 2 ? smallHeart : smallSpark, i % 2 ? pink : gold, x, -0.62 - len, 0, 0.57);
  }
  island.finish(root);
  return {
    root,
    animate(t: number) {
      flags.forEach((f, i) => (f.rotation.y = 0.43 * Math.sin(4.55 * t + i)));
    },
  };
}
