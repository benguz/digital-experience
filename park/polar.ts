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

export function jelly(parent: T.Group) {
  const root = group(parent),
    s = new Scenery();
  s.add(ball, '#ffa1d8', 0, 0.45, 0, 1.06, 0.93, 0.975);
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    s.add(
      ball,
      i % 2 ? '#ff85c4' : '#ffc7fc',
      0.843 * Math.cos(a),
      0.066,
      0.799 * Math.sin(a),
      0.322,
      0.289,
      0.311
    );
  }
  face(s, 0.269, 0.55, 0.946);
  s.add(smallHeart, cream, 0, 0.362, 0.987, 0.239);
  s.add(ball, cream, -0.441, 1.018, 0.556, 0.16, 0.085, 0.047, -0.62, -0.55, 0.34);
  s.finish(root);
  const skirt = group(root),
    ribbons = new Scenery();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    for (let k = 0; k < 10; k++) {
      const u = a + 0.44 * Math.sin(k * 0.65 + a);
      ribbons.add(
        bead,
        k % 2 ? '#dbafff' : frost,
        0.689 * Math.cos(u),
        -0.19 - k * 0.143,
        0.689 * Math.sin(u),
        0.092
      );
    }
    ribbons.add(
      smallSpark,
      '#ffed93',
      0.689 * Math.cos(a + 0.44 * Math.sin(5.85 + a)),
      -1.643,
      0.689 * Math.sin(a + 0.44 * Math.sin(5.85 + a)),
      0.49
    );
  }
  ribbons.finish(skirt);
  return {
    root,
    animate(t: number) {
      skirt.rotation.y = 0.36 * Math.sin(t * 2);
      skirt.scale.y = 1 + 0.143 * Math.cos(t * 2);
    },
  };
}
