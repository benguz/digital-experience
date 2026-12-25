import * as T from 'three';
import { cream, group, Scenery, smallHeart, smallSpark } from './art';

const ball = new T.SphereGeometry(1, 28, 20);
const bead = new T.SphereGeometry(1, 16, 12);
const night = '#283365',
  gold = '#ffb43e',
  pink = '#ff6398',
  frost = '#85faff',
  ink = '#251c44';

function face(s: Scenery, wide: number, y: number, z: number) {
  for (const d of [-1, 1]) {
    s.add(bead, ink, d * wide, y, z, 0.064, 0.087, 0.048);
    s.add(bead, cream, d * wide - 0.018, y + 0.034, z + 0.04, 0.019);
    s.add(bead, '#ff9da4', d * wide * 1.48, y - 0.105, z - 0.067, 0.086, 0.043, 0.039, 0, d * 0.38);
  }
}

export function penguin(parent: T.Object3D) {
  const root = group(parent);
  const bird = group(root);
  const s = new Scenery();
  s.add(ball, night, 0, -0.12, 0, 0.75, 0.91, 0.61);
  s.add(ball, cream, 0, -0.24, 0.19, 0.63, 0.74, 0.5);
  s.add(ball, night, 0, 0.67, 0, 0.78, 0.7, 0.68);
  for (const d of [-1, 1]) {
    s.add(ball, cream, d * 0.242, 0.61, 0.355, 0.407, 0.461, 0.339);
    s.add(ball, gold, d * 0.32, -0.95, 0.24, 0.253, 0.125, 0.354, 0, d * 0.26);
  }
  face(s, 0.255, 0.67, 0.685);
  s.add(ball, gold, 0, 0.51, 0.698, 0.144, 0.087, 0.143);
  s.add(ball, pink, 0, 0.137, 0, 0.766, 0.159, 0.646);
  s.add(ball, pink, 0.427, -0.093, 0.575, 0.143, 0.369, 0.093, 0.07, 0, 0.3);
  s.add(bead, cream, 0.5, -0.32, 0.595, 0.138, 0.047, 0.094, 0.07, 0, 0.3);
  s.add(ball, '#59dbdc', -0.118, 1.206, -0.034, 0.566, 0.39, 0.49, 0, 0, 0.21);
  s.add(ball, frost, -0.076, 1.146, -0.014, 0.679, 0.145, 0.562, 0, 0, 0.13);
  s.add(ball, cream, -0.265, 1.61, -0.017, 0.188);
  s.add(smallHeart, pink, -0.088, 1.168, 0.554, 0.34);
  s.finish(bird);
  const wings = [-1, 1].map((d) => {
    const flipper = group(bird, 0.611 * d, 0.03);
    const f = new Scenery();
    f.add(ball, night, 0, -0.337, 0, 0.178, 0.545, 0.209);
    f.finish(flipper);
    return flipper;
  });
  const ice = new Scenery();
  ice.add(ball, '#6bbcec', 0, -1.331, 0, 1.52, 0.345, 1.09);
  ice.add(ball, '#d6ffff', 0, -1.173, 0, 1.53, 0.209, 1.106);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    ice.add(bead, frost, 1.17 * Math.sin(a), -1.38, 0.72 * Math.cos(a), 0.137, 0.281 + 0.26 * (i % 3), 0.143);
  }
  ice.finish(root);
  return {
    root,
    animate(t: number) {
      bird.position.y = 0.366 * Math.max(0, Math.sin(t * 3.7));
      bird.rotation.z = 0.102 * Math.sin(t * 3.7);
      wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * (1.18 + 0.72 * Math.sin(6 * t + i * 0.55))));
    },
  };
}

export function moonBear(parent: T.Group) {
  const root = group(parent),
    s = new Scenery();
  const fur = '#d38453',
    honey = '#ffd785';
  for (const d of [-1, 1]) {
    s.add(ball, fur, d * 0.48, 0.813, 0, 0.231);
    s.add(ball, honey, d * 0.48, 0.813, 0.106, 0.143);
    s.add(ball, fur, d * 0.51, -0.34, 0.415, 0.173, 0.222, 0.176);
  }
  s.add(ball, fur, 0, -0.493, 0, 0.558, 0.598, 0.507);
  s.add(ball, fur, 0, 0.347, 0, 0.751, 0.636, 0.63);
  face(s, 0.249, 0.37, 0.598);
  s.add(ball, honey, 0, 0.196, 0.593, 0.226, 0.168, 0.117);
  s.add(bead, ink, 0, 0.25, 0.695, 0.088, 0.063, 0.05);
  s.add(smallHeart, pink, 0, -0.341, 0.577, 0.844);
  const moon = new T.Shape();
  moon.moveTo(-1.27, 1.36);
  moon.bezierCurveTo(-2.65, -1.95, 2.08, -2.9, 1.72, 0.59);
  moon.bezierCurveTo(1.43, -1.55, -1.9, -1.15, -1.27, 1.36);
  const crescent = new T.ExtrudeGeometry(moon, {
    depth: 0.42,
    bevelThickness: 0.103,
    bevelSize: 0.095,
    bevelSegments: 5,
    curveSegments: 44,
  });
  s.add(crescent, '#ffe274', 0, 0, 0.09);
  s.add(ball, gold, 0, 1.004, 0, 0.432, 0.069, 0.373);
  for (const d of [-1, 0, 1]) s.add(smallSpark, cream, d * 0.24, 1.178 - Math.abs(d) * 0.08, 0.09, 0.55);
  s.finish(root);
  return { root };
}

// A floating sea otter cradles a fluted shell against its belly.
export function otter(parent: T.Group) {
  const root = group(parent),
    head = group(root, -0.84, 0.41, 0.03);
  head.rotation.z = 0.19;
  const fur = '#955434',
    cocoa = '#603633',
    sand = '#ffe1ad',
    s = new Scenery();
  for (const d of [-1, 1]) {
    s.add(ball, fur, 0.637 * d, 0.393, -0.09, 0.2, 0.191, 0.157);
    s.add(bead, cocoa, 0.648 * d, 0.4, 0.028, 0.112, 0.107, 0.056);
  }
  s.add(ball, fur, 0, 0, 0, 0.839, 0.745, 0.704);
  s.add(ball, '#eeb274', 0, -0.074, 0.175, 0.789, 0.643, 0.594);
  for (const d of [-1, 1]) {
    s.add(ball, sand, 0.16 * d, -0.174, 0.69, 0.225, 0.164, 0.124);
    s.add(bead, ink, d * 0.319, 0.054, 0.716, 0.06, 0.076, 0.041);
    s.add(bead, cream, d * 0.319 - 0.012, 0.08, 0.753, 0.017);
    s.add(bead, '#ff9187', d * 0.49, -0.062, 0.638, 0.096, 0.047, 0.042, 0, d * 0.58);
    for (const i of [-1, 0, 1]) {
      s.add(bead, cocoa, d * 0.227, -0.166 + 0.044 * i, 0.812, 0.012);
      s.add(bead, cream, d * 0.547, -0.185 + i * 0.084, 0.69, 0.232, 0.012, 0.011, 0, d * 0.39, d * i * 0.19);
    }
  }
  s.add(ball, ink, 0, -0.068, 0.819, 0.128, 0.085, 0.072);
  s.add(bead, '#fff5e1', -0.033, -0.04, 0.885, 0.032, 0.013, 0.008);
  s.finish(head);
  const body = new Scenery();
  body.add(ball, fur, 0.23, -0.425, -0.09, 1.31, 0.659, 0.631);
  body.add(ball, '#e9ac6a', 0.31, -0.32, 0.071, 1.047, 0.595, 0.541);
  body.add(ball, fur, 1.372, -0.799, -0.28, 0.979, 0.198, 0.251, 0, 0.15, -0.13);
  for (const d of [-1, 1]) {
    body.add(ball, cocoa, 0.095 + d * 0.329, -0.096, 0.528, 0.158, 0.288, 0.171, 0, 0, -d * 0.48);
  }
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.293;
    body.add(
      ball,
      i % 2 ? '#ff839b' : '#ffb8b3',
      0.095 + 0.256 * Math.sin(a),
      -0.127 + 0.317 * Math.cos(a),
      0.514,
      0.102,
      0.348,
      0.108,
      0,
      0,
      -a
    );
  }
  body.add(bead, cream, 0.095, -0.022, 0.634, 0.111);
  body.finish(root);
  const feet = [-1, 1].map((d) => {
    const foot = group(root, 1.137, -0.466, d * 0.277),
      paws = new Scenery();
    paws.add(ball, cocoa, 0.214, 0.287, 0, 0.192, 0.41, 0.193, 0, 0, -0.54);
    for (let j = -1; j <= 1; j++)
      paws.add(bead, cocoa, 0.394 + j * 0.079, 0.598 - j * 0.05, 0, 0.095, 0.115, 0.166, 0, 0, -0.54);
    paws.finish(foot);
    return foot;
  });
  return {
    root,
    animate(t: number) {
      head.rotation.z = 0.19 + 0.093 * Math.sin(t * 2);
      feet[0].rotation.z = 0.324 * Math.sin(4 * t);
      feet[1].rotation.z = -feet[0].rotation.z;
    },
  };
}

// The ball rolls from side to side on the seal's nose.
export function seal(parent: T.Group) {
  const root = group(parent),
    s = new Scenery(),
    ivory = '#fffbef';
  s.add(ball, ivory, 0, -0.43, 0, 0.78, 0.78, 0.69);
  s.add(ball, ivory, 0, 0.19, 0.07, 0.94, 0.76, 0.79);
  for (const d of [-1, 1]) {
    s.add(ball, '#ccedff', d * 0.79, -0.48, 0, 0.24, 0.53, 0.27, 0, 0, d * 0.92);
    s.add(ball, '#ccedff', d * 0.24, -1.12, -0.21, 0.21, 0.44, 0.2, 0, 0, d * 1.04);
    s.add(ball, '#e0f5ff', d * 0.119, 0.09, 0.823, 0.158, 0.13, 0.084);
    for (const k of [-1, 1])
      s.add(bead, night, d * 0.35, 0.084 + k * 0.046, 0.855, 0.126, 0.009, 0.011, 0, 0, d * k * 0.19);
  }
  face(s, 0.32, 0.28, 0.812);
  s.add(bead, ink, 0, 0.193, 0.905, 0.089, 0.058, 0.038);
  s.add(ball, '#ff7598', 0, -0.344, 0, 0.81, 0.125, 0.69);
  s.finish(root);
  const pivot = group(root, 0, 0.84, 0.19),
    toy = group(pivot, 0, 0.61);
  const stripe = new T.SphereGeometry(0.6, 10, 28, 0, Math.PI / 3 + 0.002);
  const b = new Scenery();
  for (let i = 0; i < 6; i++)
    b.add(stripe, [pink, cream, gold, cream, frost, cream][i], 0, 0, 0, 1, 1, 1, 0, (i * Math.PI) / 3);
  b.add(bead, cream, 0, 0.59, 0, 0.12, 0.03, 0.12);
  b.finish(toy, 0.45);
  return {
    root,
    animate(t: number) {
      pivot.rotation.z = 0.31 * Math.sin(t * 2);
      toy.rotation.y = t * 1.8;
      toy.rotation.z = -pivot.rotation.z * 1.9;
    },
  };
}

export function axolotl(parent: T.Group) {
  const root = group(parent),
    s = new Scenery();
  s.add(ball, '#ffadcc', 0, -0.42, -0.24, 0.62, 0.74, 0.62);
  s.add(ball, '#ffecdc', 0, -0.51, 0.063, 0.48, 0.53, 0.4);
  s.add(ball, '#ffc5df', 0, 0.25, 0, 1.03, 0.74, 0.72);
  face(s, 0.38, 0.29, 0.687);
  const smile = new T.TorusGeometry(0.122, 0.019, 8, 20, Math.PI);
  s.add(smile, ink, 0, 0.203, 0.723, 1, 0.62, 1, 0, 0, Math.PI);
  const gills = [-1, 1].map((d) => {
    s.add(ball, '#ff9abd', d * 0.41, -0.98, -0.05, 0.225, 0.184, 0.29);
    s.add(ball, '#ffa6d6', d * 0.49, -0.43, 0.36, 0.155, 0.36, 0.179, 0, 0, -d * 0.63);
    const g = group(root, d * 0.8, 0.25),
      plumes = new Scenery();
    for (let i = -1; i <= 1; i++) {
      plumes.add(ball, '#ff508b', d * 0.36, i * 0.37, 0, 0.49, 0.145, 0.134, 0, 0, d * i * 0.64);
      plumes.add(bead, '#ff9d84', d * 0.61, i * 0.55, 0.06, 0.183, 0.085, 0.092, 0, 0, d * i * 0.64);
    }
    plumes.finish(g);
    return g;
  });
  s.add(smallHeart, pink, 0, -0.53, 0.485, 0.68);
  s.finish(root);
  return {
    root,
    animate(t: number) {
      gills[0].rotation.z = 0.19 * Math.sin(t * 4);
      gills[1].rotation.z = -gills[0].rotation.z;
    },
  };
}

export function manta(parent: T.Group) {
  const root = group(parent),
    s = new Scenery(),
    blue = '#5766cf';
  s.add(ball, blue, 0, 0.05, 0, 0.9, 0.54, 1.23);
  s.add(ball, '#bdffff', 0, -0.15, 0.025, 0.86, 0.415, 1.21);
  face(s, 0.31, 0.038, 1.16);
  s.add(ball, blue, 0, 0, -1.63, 0.088, 0.078, 1.13);
  s.add(smallSpark, '#ffe56f', 0, 0, -2.71, 0.77);
  const fins = [-1, 1].map((d) => {
    s.add(ball, blue, d * 0.58, 0.05, 0.95, 0.16, 0.17, 0.47, -0.23, d * 0.34);
    const wing = group(root, d * 0.54),
      w = new Scenery();
    w.add(ball, blue, 0.59 * d, 0, 0, 1, 0.188, 0.756, 0, d * 0.39);
    w.add(ball, '#7d8bff', 1.28 * d, 0.02, -0.37, 0.79, 0.124, 0.32, 0, d * 0.53);
    for (let i = 0; i < 4; i++)
      w.add(
        smallSpark,
        i % 2 ? frost : '#fff199',
        d * (0.44 + i * 0.316),
        0.185 - i * 0.018,
        0.12 - i * 0.155,
        0.34,
        0.44,
        0.34,
        -Math.PI / 2
      );
    w.finish(wing);
    return wing;
  });
  s.finish(root);
  return {
    root,
    animate(t: number) {
      fins[0].rotation.z = 0.49 * Math.sin(t * 2.2);
      fins[1].rotation.z = -fins[0].rotation.z;
    },
  };
}
