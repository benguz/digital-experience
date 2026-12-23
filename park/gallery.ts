import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Scenery, cream, ink, drawTexture, group, place, heartGeo, starGeo } from './art';
import { visitorCount, linger, complete } from './reveals';
import type { Visitor } from './protocol';
import type { Arena } from './arena';
import { Puppy } from './puppy';

const sphere = new T.SphereGeometry(1, 18, 12),
  cube = new RoundedBoxGeometry(2, 2, 2, 2, 0.25),
  tube = new T.CylinderGeometry(1, 1, 2, 32),
  ring = new T.TorusGeometry(1, 0.125, 8, 30),
  hood = new T.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
const gold = '#ffbd26',
  red = '#ee3645',
  pink = '#ff6699',
  navy = '#263051',
  mint = '#1ebdab',
  blue = '#3082dd',
  brown = '#5f3030',
  honey = '#efa644';
const colors = [red, blue, '#9351cc', pink, '#92949c', navy, '#1c97b6'];

class Toy extends Scenery {
  constructor(readonly root: T.Group) {
    super();
  }
  ball(c: string, x: number, y: number, z: number, w: number, h = w, d = w, r = 0) {
    this.add(sphere, c, x, y, z, w, h, d, 0, 0, r);
  }
  box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
    this.add(cube, c, x, y, z, w, h, d, 0, 0, r);
  }
  label(text: string, x: number, y: number, z: number, w: number, h: number, bg: string, fg = ink, r = 0) {
    const map = drawTexture(512, 160, (c) => {
      c.fillStyle = bg;
      c.beginPath();
      c.roundRect(0, 0, 512, 160, 28);
      c.fill();
      c.fillStyle = fg;
      c.font = '900 106px system-ui';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, 256, 76, 466);
    });
    const tag = place(
      this.root,
      new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, transparent: true })),
      x,
      y,
      z
    );
    tag.rotation.z = r;
  }
  done() {
    this.finish(this.root, 0.12);
  }
}

// The uploaded side view has a very round upper back, no visible neck
// and narrow trousers tapering almost all the way to the shoes.
function gru(root: T.Group) {
  const a = new Toy(root),
    black = '#1e2028',
    slate = '#95939c',
    skin = '#f6bd94';
  const coat = new T.LatheGeometry(
    [
      [0, 1.04],
      [0.31, 1.04],
      [0.43, 1.16],
      [0.64, 1.64],
      [0.79, 2.11],
      [0.766, 2.32],
      [0.658, 2.51],
      [0.32, 2.64],
      [0, 2.64],
    ].map(([x, y]) => new T.Vector2(x, y)),
    36
  );
  a.add(coat, black, 0, 0, -0.08, 1, 0.99, 0.817);
  for (const side of [-1, 1]) {
    a.ball(black, side * 0.686, 1.816, -0.03, 0.164, 0.708, 0.178, 0);
    a.ball(skin, side * 0.694, 1.126, 0.024, 0.118, 0.163, 0.117);
    for (let j = 0; j < 10; j++)
      a.box(
        j % 2 ? slate : '#13141d',
        side * (0.437 + 0.062 * Math.sin(j * 0.44)),
        1.17 + j * 0.129,
        0.388 + j * 0.014,
        0.102,
        0.068,
        0.073,
        side * 0.044
      );
  }
  a.box('#8d8d93', 0, 1.852, 0.564, 0.014, 0.438, 0.016);
  a.ball(skin, 0, 2.86, 0.251, 0.526, 0.547, 0.508);
  a.ball(skin, 0, 2.695, 0.412, 0.411, 0.348, 0.402);
  for (const s of [-1, 1]) {
    a.ball(skin, s * 0.502, 2.948, 0.174, 0.079, 0.113, 0.059);
    a.ball('#d89476', s * 0.193, 2.944, 0.704, 0.162, 0.112, 0.036, -s * 0.238);
    a.ball(cream, s * 0.19, 2.926, 0.74, 0.136, 0.071, 0.036, s * 0.201);
    a.ball('#168099', s * 0.177, 2.945, 0.773, 0.046, 0.049, 0.021);
    a.ball(ink, s * 0.177, 2.95, 0.792, 0.024, 0.031, 0.012);
    a.ball(skin, s * 0.193, 2.998, 0.769, 0.146, 0.058, 0.045, s * 0.284);
    a.ball('#352621', s * 0.191, 3.052, 0.759, 0.177, 0.037, 0.052, s * 0.405);
  }
  const nose = new T.LatheGeometry(
    [
      [0, 0],
      [0.108, 0.026],
      [0.11, 0.091],
      [0.085, 0.213],
      [0.047, 0.36],
      [0.012, 0.494],
      [0, 0.505],
    ].map(([x, y]) => new T.Vector2(x, y)),
    24
  );
  const pos = nose.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + 0.64 * pos.getY(i) ** 2);
  nose.computeVertexNormals();
  a.add(nose, skin, 0, 2.868, 0.715, 1, 1, 1, Math.PI / 2 + 0.06);
  a.ball('#904e40', 0, 2.574, 0.796, 0.113, 0.013, 0.016, 0.07);
  for (let j = 0; j < 26; j++) {
    const u = (j * Math.PI) / 13;
    a.ball(
      j % 2 ? slate : '#16161e',
      Math.sin(u) * 0.546,
      2.495 - 0.192 * Math.cos(u),
      0.025 + Math.cos(u) * 0.557,
      0.135,
      0.155,
      0.134
    );
  }
  a.label('Ben', -0.22, 1.974, 0.705, 0.653, 0.308, cream);
  a.done();
}

// Soft vinyl figures with oversized accessories and hand-painted name tags.
// Each cross-section gives height, width and depth radii, then optional center offsets.
// Close each ring with shared vertices so the normals stay continuous around the garment.
type Section = [number, number, number, number?, number?];
function tailored(a: Toy, color: string, rows: Section[], fold = 0) {
  const points: number[] = [],
    indices: number[] = [],
    n = 64;
  rows.forEach(([y, w, d, x = 0, z = 0], j) => {
    for (let k = 0; k < n; k++) {
      const t = (k * Math.PI * 2) / n;
      const f = fold * (Math.cos(12 * t + y * 1.5) + 0.38 * Math.sin(18 * t - 3 * y));
      points.push(x + (w + f) * Math.sin(t), y, z + (d + f) * Math.cos(t));
      if (j) {
        const lo = (j - 1) * n + k,
          next = (j - 1) * n + ((k + 1) % n);
        indices.push(lo, next, lo + n, next, next + n, lo + n);
      }
    }
  });
  const mesh = new T.BufferGeometry();
  mesh.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  a.add(mesh, color, 0, 0, 0);
}

function robe(a: Toy) {
  const wine = '#781c20',
    piping = '#a73a32',
    cuff = '#8e2625';
  tailored(
    a,
    wine,
    [
      [0.31, 0.26, 0.24],
      [0.32, 0.68, 0.49],
      [0.36, 0.72, 0.51],
      [0.51, 0.698, 0.5],
      [0.73, 0.65, 0.48],
      [0.94, 0.699, 0.542],
      [1.14, 0.702, 0.535],
      [1.32, 0.689, 0.494],
      [1.45, 0.61, 0.405],
      [1.57, 0.38, 0.32],
      [1.61, 0.17, 0.14],
    ],
    0.012
  );
  // Folded pajama collar inside a rolled shawl collar, one end crossing the other.
  a.ball('#afd1ea', 0, 1.328, 0.446, 0.323, 0.27, 0.091);
  for (const s of [-1, 1]) {
    a.box('#d9ebfa', s * 0.133, 1.322, 0.535, 0.065, 0.169, 0.026, -s * 0.69);
    a.box(navy, s * 0.114, 1.26, 0.565, 0.014, 0.139, 0.012, -s * 0.69);
    const over = s > 0 ? 0.086 : 0;
    tailored(a, cuff, [
      [0.69, 0.07, 0.035, -s * 0.205, 0.51 + over],
      [0.79, 0.117, 0.057, -s * 0.126, 0.555 + over],
      [1, 0.16, 0.074, s * 0.068, 0.57 + over * 0.56],
      [1.22, 0.164, 0.087, s * 0.247, 0.513],
      [1.41, 0.145, 0.104, s * 0.391, 0.357],
      [1.53, 0.122, 0.123, s * 0.426, 0.209],
      [1.601, 0.109, 0.159, s * 0.385, 0.03],
      [1.62, 0.052, 0.132, s * 0.329, -0.078],
    ]);
    tailored(
      a,
      wine,
      [
        [0.691, 0.12, 0.144, s * 0.81, 0.12],
        [0.735, 0.208, 0.222, s * 0.81, 0.11],
        [0.876, 0.212, 0.225, s * 0.804, 0.076],
        [0.922, 0.233, 0.241, s * 0.789, 0.055],
        [0.988, 0.214, 0.245, s * 0.77, 0.038],
        [1.12, 0.23, 0.25, s * 0.735],
        [1.293, 0.234, 0.255, s * 0.675],
        [1.422, 0.188, 0.204, s * 0.621],
        [1.503, 0.105, 0.119, s * 0.568],
        [1.52, 0.04, 0.04, s * 0.531],
      ],
      0.007
    );
    tailored(a, cuff, [
      [0.681, 0.143, 0.169, s * 0.81, 0.12],
      [0.695, 0.223, 0.242, s * 0.81, 0.12],
      [0.818, 0.232, 0.25, s * 0.81, 0.104],
      [0.836, 0.214, 0.226, s * 0.81, 0.102],
    ]);
    a.ball('#e6a078', s * 0.81, 0.641, 0.15, 0.137, 0.152, 0.139);
  }
  tailored(
    a,
    cuff,
    [
      [0.635, 0.681, 0.53],
      [0.65, 0.715, 0.554],
      [0.762, 0.718, 0.568],
      [0.795, 0.685, 0.534],
    ],
    0.005
  );
  a.box(wine, -0.157, 0.518, 0.555, 0.088, 0.225, 0.043, -0.29);
  a.box(cuff, 0.021, 0.482, 0.572, 0.079, 0.241, 0.047, 0.19);
  a.box(piping, -0.061, 0.719, 0.637, 0.128, 0.084, 0.075, -0.21);
}

function newman(root: T.Group) {
  const a = new Toy(root),
    skin = '#e6a078',
    hair = '#301e1d',
    brass = '#cf9956';
  robe(a);
  a.ball(skin, 0, 1.49, 0.43, 0.24, 0.23, 0.1);
  a.ball(skin, 0, 2.08, 0, 0.64, 0.699, 0.568);
  a.ball(skin, 0, 1.83, 0.063, 0.647, 0.428, 0.537);
  a.ball('#d98d66', 0, 1.631, 0.308, 0.408, 0.209, 0.26);
  a.ball(skin, 0, 1.694, 0.41, 0.308, 0.163, 0.207);
  a.add(hood, hair, 0, 2.329, -0.1, 0.692, 0.562, 0.608);
  for (let k = 0; k < 27; k++) {
    const t = k * 2.4,
      r = Math.sqrt(k / 27);
    a.ball(
      k % 3 ? hair : '#442826',
      0.58 * r * Math.cos(t),
      2.804 - 0.229 * r * r + 0.042 * Math.sin(k),
      -0.04 + 0.462 * r * Math.sin(t),
      0.141,
      0.119,
      0.143
    );
  }
  const wire = new T.TorusGeometry(1, 0.069, 8, 40);
  const pos = wire.attributes.position;
  const round = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), 0.73);
  for (let k = 0; k < pos.count; k++) pos.setXY(k, round(pos.getX(k)), round(pos.getY(k)));
  for (const s of [-1, 1]) {
    a.ball(skin, s * 0.614, 2.065, 0, 0.118, 0.175, 0.09);
    a.ball(hair, s * 0.57, 2.395, -0.042, 0.121, 0.286, 0.321);
    a.ball(skin, s * 0.36, 1.924, 0.382, 0.217, 0.188, 0.145);
    a.ball(cream, s * 0.231, 2.091, 0.545, 0.105, 0.062, 0.026);
    a.ball(ink, s * 0.231 + 0.032, 2.096, 0.573, 0.043, 0.049, 0.018);
    a.ball(hair, s * 0.236, 2.24, 0.537, 0.169, 0.034, 0.022, s * 0.146);
    a.add(wire, brass, s * 0.251, 2.097, 0.61, 0.211, 0.14, 0.19);
    a.box(brass, s * 0.535, 2.125, 0.302, 0.013, 0.015, 0.302);
  }
  a.box(brass, 0, 2.13, 0.622, 0.059, 0.014, 0.016);
  a.ball(skin, 0, 2.031, 0.566, 0.089, 0.151, 0.089);
  a.ball('#dc8b64', 0.015, 1.963, 0.629, 0.118, 0.074, 0.078);
  for (let k = -5; k <= 5; k++)
    a.ball('#622823', k * 0.037, 1.794 + 0.002 * k * k + 0.005 * k, 0.61 - 0.001 * k * k, 0.032, 0.017, 0.015);

  a.done();
}

function person(parent: T.Group, i: number, x = 0, party = 0) {
  const root = group(parent, x),
    a = new Toy(root),
    girl = i === 2 || i === 3;
  for (const side of [-1, 1]) {
    const tall = i === 5;
    const hip = group(root, side * (tall ? 0.146 : 0.21), tall ? 1.125 : 0.7);
    hip.name = 'hip';
    const leg = new Toy(hip);
    if (tall) {
      leg.add(new T.CylinderGeometry(0.094, 0.053, 1.1, 12), '#22222d', 0, -0.529, 0);
      leg.ball('#11121c', side * 0.022, -1.05, 0.078, 0.116, 0.074, 0.229);
    } else {
      leg.box(navy, 0, -0.29, 0, 0.163, 0.32, 0.19);
      leg.ball(ink, 0.02 * side, -0.57, 0.075, 0.225, 0.14, 0.32);
    }
    leg.done();
  }
  if (i === 5) {
    gru(root);
    return root;
  }
  if (i === 1) {
    newman(root);
    return root;
  }
  const skin = [
    '#ffab85',
    '#e6a475',
    '#ffcb99',
    party === 1 ? '#ab6442' : '#ffbe94',
    '#f3b58b',
    '#efab87',
    '#bf795c',
  ][i];
  const hair = [brown, '#513128', '#743e27', party === 1 ? '#331d29' : '#db8231', ink, '#a94530', navy][i];
  const coat = i === 6 ? cream : party === 1 ? '#7f48dc' : colors[i];

  if (i === 2) root.scale.setScalar(0.84);
  for (const s of [-1, 1]) {
    const lifted = party !== 0 && s === party;
    if (i === 4) {
      a.box(coat, s * 0.499, 1.262, 0, 0.159, 0.189, 0.188, s * 0.34);
      a.ball(skin, s * 0.562, 0.95, 0.117, 0.101, 0.236, 0.113, s * 0.04);
      a.ball(skin, s * 0.471, 0.786, 0.234, 0.104, 0.232, 0.108, -s * 0.538);
      a.box('#475576', s * 0.348, 0.635, 0.297, 0.117, 0.027, 0.043, s * 0.57);
    } else {
      a.ball(coat, s * 0.52, lifted ? 1.48 : 1.08, 0, 0.167, 0.41, 0.18, -s * (lifted ? 0.7 : -0.36));
      a.ball(skin, s * (lifted ? 0.8 : 0.625), lifted ? 1.8 : 0.78, 0.08, 0.164);
    }
    a.ball(skin, s * 0.617, 2.02, 0, 0.13, 0.157, 0.11);
    if (girl) a.ball(hair, s * 0.51, 1.92, -0.19, 0.26, 0.73, 0.31, -s * 0.19);
  }
  if (i === 4) {
    a.box(navy, 0, 0.581, 0, 0.447, 0.155, 0.281);
    a.box(coat, 0, 1.119, 0, 0.447, 0.413, 0.301);
  } else a.ball(coat, 0, 1, 0, 0.52, 0.644, 0.413);
  if (girl) a.add(new T.CylinderGeometry(0.4, 0.635, 0.62, 24), coat, 0, 0.86, 0);
  a.ball(skin, 0, 2.05, 0, 0.669, 0.68, 0.597);
  a.add(hood, hair, 0, 2.245, -0.045, 0.708, 0.562, 0.63);
  if (i === 2) {
    // Side part, swept fringe and tucked shoulder-length ends.
    a.ball(hair, -0.266, 2.476, 0.354, 0.469, 0.173, 0.202, 0.39);
    a.ball(hair, 0.421, 2.448, 0.312, 0.327, 0.141, 0.203, -0.71);
    for (const side of [-1, 1]) {
      a.ball(hair, side * 0.604, 2.002, 0.183, 0.134, 0.476, 0.218, side * 0.031);
      a.ball(hair, side * 0.588, 1.587, 0.131, 0.139, 0.23, 0.202, -side * 0.28);
    }
    a.box('#ffbd31', 0.531, 2.377, 0.502, 0.121, 0.033, 0.019, -0.55);
  } else
    for (let k = -2; k <= 2; k++)
      a.ball(hair, 0.237 * k, 2.506 + 0.052 * k, 0.338 - 0.035 * k * k, 0.248, 0.18, 0.204, -0.3);
  for (const s of [-1, 1]) {
    a.ball(ink, 0.245 * s, 2.064, 0.552, 0.057, 0.083, 0.041);
    a.ball(cream, 0.245 * s - 0.016, 2.098, 0.59, 0.017);
    a.ball(
      hair,
      0.249 * s,
      2.242,
      0.554,
      0.124,
      0.032,
      0.029,
      s * (i === 0 ? 0.5 : i === 4 ? 0.32 : i === 3 ? 0.28 : -0.12)
    );
    if (i === 4) a.add(ring, ink, s * 0.249, 2.064, 0.609, 0.206, 0.195, 0.36);
    if (i === 3) {
      a.ball(skin, s * 0.244, 2.126, 0.588, 0.113, 0.051, 0.026, s * 0.185);
      a.ball(ink, s * 0.243, 2.093, 0.605, 0.092, 0.016, 0.019, s * 0.185);
    }
    if (girl) a.ball('#ed886d', s * 0.366, 1.924, 0.49, 0.091, 0.043, 0.026);
  }
  if (i === 4) a.box(ink, 0, 2.083, 0.61, 0.071, 0.028, 0.028);
  a.ball(skin, 0, 1.959, 0.587, 0.076, 0.064, 0.062);
  if (i === 3) a.ball('#842e4d', 0, 1.772, 0.551, 0.123, 0.025, 0.026, party * 0.165);
  else
    a.add(
      new T.TorusGeometry(0.135, 0.022, 6, 18, Math.PI),
      ink,
      0,
      i === 0 ? 1.704 : 1.835,
      0.549,
      1,
      0.68,
      1,
      0,
      0,
      i === 0 ? 0 : Math.PI
    );
  if (i === 0) {
    const lid = new Toy(group(root, 0.032, 2.771, 0));
    for (let j = 0; j < 10; j++) {
      const t = (j * Math.PI) / 5;
      lid.ball(j % 2 ? '#ff8414' : '#f86b0b', 0.219 * Math.sin(t), 0, 0.219 * Math.cos(t), 0.17, 0.125, 0.17);
    }
    lid.ball('#ff9914', 0, 0.049, 0, 0.212, 0.089, 0.21);
    lid.add(new T.CylinderGeometry(0.052, 0.08, 0.202, 10), '#775128', 0.017, 0.207, 0, 1, 1, 1, 0, 0, -0.22);
    lid.ball('#679636', -0.121, 0.156, 0, 0.151, 0.043, 0.086, -0.345);
    lid.done();
    a.box('#96c6d1', 0, 1, 0.589, 0.63, 0.359, 0.32);
    a.box(ink, 0, 1.361, 0.61, 0.49, 0.018, 0.098);
    a.box('#c3782c', -0.16, 1.475, 0.6, 0.262, 0.203, 0.064, -0.15);
    a.ball(gold, -0.17, 1.61, 0.6, 0.29, 0.14, 0.069);
    a.ball(red, 0.4, 1, 0.918, 0.091);
    for (const s of [-1, 1]) a.ball(skin, s * 0.6, 0.91, 0.702, 0.16);
  } else if (i === 2) {
    for (const [x, y, w, h, r] of [
      [-0.16, 1.794, 0.103, 0.036, 0.25],
      [-0.215, 1.755, 0.045, 0.024, -0.3],
      [0.149, 1.766, 0.081, 0.041, -0.43],
      [0.191, 1.822, 0.044, 0.021, 0.31],
      [0.108, 1.682, 0.067, 0.024, 0.49],
      [-0.065, 1.698, 0.085, 0.023, -0.16],
      [-0.294, 1.827, 0.022, 0.014, 0],
      [0.246, 1.776, 0.017, 0.014, 0],
    ]) {
      const z = 0.597 * Math.sqrt(1 - (x / 0.669) ** 2 - ((y - 2.05) / 0.68) ** 2);
      a.add(sphere, '#cb451c', x, y, z + 0.004, w, h, 0.012, 0.45, x * 1.54, r);
    }
    a.box('#11436c', 0, 1, 0.536, 0.45, 0.492, 0.104, -0.09);
    a.add(ring, gold, 0, 0.928, 0.66, 0.203, 0.203, 0.14);
    a.add(starGeo, '#ff6c26', 0, 0.935, 0.677, 0.316);
    a.label('DIVERGENT', 0, 1.328, 0.67, 0.815, 0.174, navy, cream, -0.09);
    for (const s of [-1, 1]) a.ball(skin, s * 0.45, 0.882, 0.604, 0.159);
  } else if (i === 3) {
    if (party === 1) {
      a.add(tube, ink, 0.063, 2.548, 0.03, 0.034, 1.07, 0.034, 0, 0, 0.735);
      a.add(hood, '#171627', -0.633, 3.335, 0, 1.44, 0.632, 1.12);
      for (let j = 0; j < 9; j++)
        a.ball('#242437', -0.633 + 1.27 * Math.cos(j * 0.698), 3.32, 1 * Math.sin(j * 0.698), 0.378, 0.129, 0.33);
      a.ball(gold, -0.633, 3.99, 0, 0.075);
    } else {
      a.box(cream, -0.768, 2.036, 0.31, 0.313, 0.33, 0.034, 0.18);
      for (let j = 0; j < 5; j++) a.box(cream, -1 + j * 0.112, 1.723 + j * 0.02, 0.32, 0.058, 0.078, 0.031, 0.74);
      for (let j = 0; j < 3; j++) a.box(blue, -0.76, 1.94 + 0.099 * j, 0.35, 0.21, 0.014, 0.009, 0.18);
    }
    for (let k = 0; k < 8; k++)
      a.box(
        [pink, mint, gold, blue][k % 4],
        party * (0.92 + 0.28 * Math.sin(k * 9)),
        2.1 + 0.13 * k,
        0.23,
        0.047,
        0.098,
        0.045,
        k * 3.8
      );
    a.add(starGeo, gold, 0, 1.104, 0.428, 0.361);
  } else if (i === 4) {
    a.ball(ink, 0, 1.646, 0.455, 0.134, 0.166, 0.086);
    for (const s of [-1, 1]) a.ball(ink, 0.094 * s, 1.839, 0.556, 0.107, 0.035, 0.046, -s * 0.24);
  } else if (i === 6) {
    a.box('#137994', 0, 1.107, 0.372, 0.207, 0.382, 0.052);
    a.label('UCSF', 0.297, 1.241, 0.57, 0.676, 0.261, blue, cream);
    a.label('RADIOLOGY', 0.297, 1.032, 0.57, 0.676, 0.166, cream);
    a.box(navy, -0.318, 0.965, 0.517, 0.265, 0.32, 0.028, 0.11);
    for (let k = 0; k < 5; k++)
      for (const s of [-1, 1])
        a.ball('#9defff', -0.318 + s * 0.089, 0.803 + k * 0.076, 0.558, 0.097, 0.02, 0.014, s * 0.22);
    a.box(cream, 0.579, 1.117, -0.524, 0.502, 0.481, 0.039, -0.35);
    a.label('BILL', 0.831, 1.236, -0.469, 0.44, 0.189, cream, red, -0.35);
    a.label('$$', 0.918, 0.987, -0.462, 0.318, 0.222, cream, red, -0.35);
    a.ball(skin, 0.611, 0.906, -0.48, 0.156);
  }
  a.done();
  return root;
}
function berry(a: Toy, x: number, y: number, z: number) {
  a.ball('#ff2344', x, y, z, 0.161, 0.205, 0.16);
  for (let j = -1; j <= 1; j++) {
    a.ball('#3eaf42', x + j * 0.078, y + 0.167, z, 0.095, 0.037, 0.051, -j * 0.4);
    for (let k = 0; k < 2; k++)
      a.ball('#ffdd8e', x + 0.076 * j, y - 0.066 + k * 0.113, z + 0.146 - j * j * 0.02, 0.012, 0.024, 0.014);
  }
}
function ben(parent: T.Group) {
  const root = group(parent, -0.275),
    a = new Toy(root),
    skin = '#de9e79',
    hair = '#29212a',
    shirt = '#b5b3e2';
  for (const s of [-1, 1]) {
    a.box('#373952', s * 0.175, 0.496, 0, 0.148, 0.412, 0.153, -s * 0.046);
    a.ball(cream, s * 0.2, 0.106, 0.061, 0.17, 0.104, 0.259);
    a.ball(shirt, s * 0.425, 1.391, 0, 0.144, 0.292, 0.155, s * 0.33);
    a.ball('#d3d1f4', s * 0.496, 1.214, 0.014, 0.145, 0.099, 0.158, s * 0.31);
    a.ball(skin, s * 0.538, 1.044, 0.064, 0.105, 0.205, 0.114, s * 0.165);
    a.ball(skin, s * 0.566, 0.86, 0.107, 0.115, 0.137, 0.117);
  }
  tailored(a, shirt, [
    [0.795, 0.33, 0.206],
    [0.833, 0.38, 0.253],
    [1, 0.354, 0.247],
    [1.19, 0.36, 0.258],
    [1.474, 0.418, 0.265],
    [1.588, 0.428, 0.235],
    [1.694, 0.261, 0.181],
    [1.72, 0.127, 0.136],
  ]);
  // Fine checks follow the curvature of the shirt.
  const stripe = new T.TorusGeometry(1, 0.019, 6, 36);
  for (let j = 0; j < 13; j++) {
    const y = 0.86 + j * 0.056;
    const w = 0.348 + Math.abs(y - 1.05) * 0.121;
    a.add(stripe, '#d1cef3', 0, y, 0, w, 0.255, 0.26, Math.PI / 2);
  }
  for (let j = -5; j <= 5; j++) {
    const x = 0.055 * j;
    a.box('#cfccf1', x, 1.23, 0.26 * Math.sqrt(1 - (x / 0.38) ** 2), 0.006, 0.369, 0.009);
  }
  a.add(tube, skin, 0, 1.734, 0, 0.161, 0.19, 0.156);
  a.ball(skin, 0, 1.641, 0.177, 0.111, 0.15, 0.063);
  for (const s of [-1, 1]) a.box('#dcd9ff', s * 0.124, 1.601, 0.222, 0.059, 0.138, 0.036, s * 0.5);
  for (let k = 0; k < 5; k++) a.ball(cream, 0, 0.912 + k * 0.127, 0.273, 0.018);
  a.done();
  const head = group(root, 0, 1.78);
  const h = new Toy(head);
  tailored(h, skin, [
    [0, 0.081, 0.093, 0, 0.179],
    [0.036, 0.174, 0.163, 0, 0.139],
    [0.122, 0.264, 0.241, 0, 0.09],
    [0.26, 0.335, 0.328, 0, 0.037],
    [0.407, 0.386, 0.358],
    [0.527, 0.393, 0.367],
    [0.703, 0.378, 0.34],
    [0.845, 0.31, 0.262],
    [0.9, 0.08, 0.09],
  ]);
  for (const s of [-1, 1]) {
    h.ball(skin, s * 0.384, 0.41, 0, 0.073, 0.115, 0.06);
    h.ball('#bc705d', s * 0.404, 0.406, 0.044, 0.036, 0.064, 0.018);
    h.ball('#e8a681', s * 0.217, 0.333, 0.253, 0.114, 0.086, 0.056);
    h.ball(cream, s * 0.158, 0.455, 0.329, 0.091, 0.048, 0.026, s * 0.065);
    h.ball('#503027', s * 0.15, 0.455, 0.35, 0.043, 0.044, 0.021);
    h.ball('#1c1620', s * 0.15, 0.455, 0.365, 0.026, 0.031, 0.013);
    h.ball(cream, s * 0.15 - 0.013, 0.47, 0.38, 0.01);
    h.ball(hair, s * 0.155, 0.547, 0.339, 0.106, 0.027, 0.023, -s * 0.088);
    h.ball(hair, s * 0.365, 0.632, -0.023, 0.071, 0.186, 0.222);
  }
  h.ball(skin, 0, 0.394, 0.345, 0.049, 0.121, 0.061);
  h.ball('#e5a17b', 0, 0.328, 0.384, 0.073, 0.05, 0.054);
  for (let k = -8; k <= 8; k++) {
    const x = k * 0.021,
      y = 0.207 + 0.00098 * k * k,
      z = 0.354 - 0.00059 * k * k;
    h.ball('#853e3b', x, y, z, 0.024, 0.071 - 0.00076 * k * k, 0.019);
    h.ball('#fffaf3', x, y + 0.012, z + 0.015, 0.02, 0.044 - 0.00053 * k * k, 0.01);
  }
  h.ball(hair, 0, 0.757, -0.053, 0.434, 0.284, 0.416);
  for (let j = 0; j < 44; j++) {
    const t = j * 2.4,
      r = Math.sqrt((j + 0.5) / 44);
    h.ball(
      j % 3 ? hair : '#3e3030',
      0.375 * r * Math.cos(t),
      0.986 - 0.194 * r * r + 0.033 * Math.sin(j),
      -0.026 + 0.347 * r * Math.sin(t),
      0.1,
      0.102,
      0.095,
      j
    );
  }
  for (let j = -4; j <= 4; j++) {
    const x = 0.08 * j,
      y = 0.767 + 0.046 * Math.sin(j * 2),
      z = 0.342 - 0.009 * j * j;
    h.ball(hair, x, y, z, 0.092, 0.122, 0.086, j * 0.47);
    h.add(ring, '#38292a', x, y - 0.045, z + 0.055, 0.055, 0.079, 0.129, 0, 0, j * 0.41);
  }
  h.done();
  return head;
}
function reward(root: T.Group, i: number) {
  if (i === 5) return ben(root);
  const a = new Toy(root);
  if (i !== 4 && i !== 3) {
    a.add(tube, cream, 0, 0.47, 0, 1.13, 0.105, 0.978);
    a.add(ring, '#4da1f6', 0, 0.569, 0, 0.983, 0.96, 0.99, Math.PI / 2);
  }
  if (i === 0) {
    for (let k = 0; k < 3; k++) {
      const y = 0.72 + k * 0.291;
      for (let j = -1; j <= 1; j++) {
        const x = 0.429 * j + 0.055 * (k - 1);
        a.ball('#b84d17', x, y, 0, 0.455, 0.209, 0.708, 0.06 * j);
        a.ball('#ffaa32', x, y + 0.045, 0, 0.409, 0.178, 0.697, 0.06 * j);
      }
    }
    a.ball('#b85a16', 0, 1.492, 0.044, 0.702, 0.081, 0.544);
    for (let j = -1; j <= 1; j++) a.ball('#cc6517', j * 0.382, 1.308, 0.631, 0.063, 0.27 + j * 0.099, 0.061);
    for (let j = 0; j < 6; j++) a.ball(cream, 0, 1.58 + j * 0.064, 0, 0.331 - j * 0.049, 0.096, 0.29 - j * 0.039);
    for (let j = 0; j < 5; j++) berry(a, 0.628 * Math.cos(j * 1.257), 1.69, 0.467 * Math.sin(j * 1.257));
  } else if (i === 1) {
    for (let k = 0; k < 33; k++) {
      const r = 0.67 * Math.sqrt(k / 33),
        theta = k * 2.4;
      a.add(
        cube,
        ['#ffb51b', '#ffdc66', '#ffbd36'][k % 3],
        r * Math.cos(theta),
        1.32 + 0.09 * Math.sin(k * 8),
        r * Math.sin(theta),
        0.088,
        0.596 + 0.094 * Math.cos(6 * k),
        0.086,
        0.39 * Math.sin(theta),
        0,
        -0.49 * Math.cos(theta)
      );
    }
    a.add(new T.CylinderGeometry(0.879, 0.608, 0.841, 12), cream, 0, 0.942, 0);
    a.label('SOUVLA', 0, 1, 0.82, 1.18, 0.38, cream, '#2058b6');
    for (let j = 0; j < 24; j++)
      a.ball(
        j % 3 ? '#589136' : cream,
        0.675 * Math.cos(j * 2.4),
        1.91 + 0.143 * Math.cos(j * 4),
        0.68 * Math.sin(j * 2.4),
        0.035
      );
  } else if (i === 2) {
    a.add(new T.CylinderGeometry(1.14, 0.52, 0.68, 36), '#ef518b', 0, 0.892, 0);
    a.add(ring, '#fff4c3', 0, 1.214, 0, 1.047, 1.047, 0.65, Math.PI / 2);
    for (let k = 0; k < 10; k++)
      a.ball(cream, 0.866 * Math.sin(k * 0.628), 0.9, 0.866 * Math.cos(k * 0.628), 0.094);
    for (let k = 0; k < 5; k++) {
      const x = 0.61 * Math.cos(k * 1.257),
        z = 0.61 * Math.sin(k * 1.257);
      a.ball(['#ffabce', '#80ead5', '#ffe9b9', '#ab5c48', '#c19aff'][k], x, 1.38, z, 0.492);
      for (let j = -2; j <= 2; j++)
        a.box(
          [gold, red, mint][(j + 2) % 3],
          x + j * 0.128,
          1.852 - 0.028 * j * j,
          z + 0.064,
          0.058,
          0.021,
          0.032,
          j * 1.7
        );
    }
    a.ball('#fff0ca', 0, 1.79, 0, 0.513);
    for (let j = 0; j < 4; j++)
      a.ball(cream, 0, 2.194 + j * 0.086, 0, 0.313 - j * 0.062, 0.11, 0.296 - j * 0.064);
    a.ball(red, 0, 2.567, 0, 0.139);
  } else if (i === 3) {
    return;
  } else if (i === 4) {
    for (let k = -7; k <= 7; k++) {
      const x = k * 0.14,
        y = 1.126 + 0.558 * x * x;
      a.ball(gold, x, y, 0, 0.294 - 0.091 * x * x, 0.377 - 0.156 * x * x, 0.31);
      a.ball('#764523', x, y + 0.319 - 0.129 * x * x, 0.156, 0.035);
    }
    a.box(brown, 1.037, 1.811, 0, 0.082, 0.182, 0.091, -0.44);
    a.label('BANANAGRAMS', 0, 1.171, 0.356, 1.363, 0.294, gold, brown);
    Array.from('KIND').forEach((letter, j) => {
      const x = (j - 1.5) * 0.508;
      a.box('#d29b60', x, 0.504, 0.41, 0.232, 0.237, 0.112);
      a.label(letter, x, 0.527, 0.531, 0.436, 0.436, cream);
    });
  } else {
    a.box('#ffc087', 0, 0.692, 0, 0.897, 0.146, 0.569);
    a.box('#fff3c6', 0, 1.041, 0, 0.895, 0.332, 0.57);
    a.box('#ff90a0', 0, 1.043, 0, 0.899, 0.074, 0.574);
    a.box('#de2151', 0, 1.373, 0, 0.896, 0.057, 0.562);
    for (let k = -2; k <= 2; k++) {
      a.ball(cream, k * 0.339, 1.484, 0, 0.214, 0.183, 0.253);
      if (k % 2 === 0) berry(a, k * 0.33, 1.755, 0);
      a.ball('#673944', k * 0.317, 1.673, -0.249, 0.049, 0.349, 0.197, -0.512);
    }
  }
  a.done();
}
function build(scene: T.Group, i: number) {
  const root = group(scene),
    visitor = group(root, 0, 0.247),
    prize = group(root, 0, 0.24);
  if (i === 3) {
    person(visitor, 3, -0.633, -1);
    person(visitor, 3, 0.633, 1);
  } else person(visitor, i);
  const hips: T.Object3D[] = [];
  visitor.traverse((o) => {
    if (o.name === 'hip') hips.push(o);
  });
  const benHead = reward(prize, i);
  const wisps = Array.from({ length: i === 0 ? 3 : 0 }, (_, j) => {
    const path = new T.CatmullRomCurve3(
      Array.from(
        { length: 12 },
        (_, k) => new T.Vector3(0.084 * Math.sin(k * 0.82 + j), k * 0.066, 0.035 * Math.cos(k * 0.82 + j))
      )
    );
    const geo = new T.TubeGeometry(path, 26, 0.031, 6, false);
    const material = new T.MeshBasicMaterial({
      color: j === 1 ? '#a1be2a' : '#75a928',
      transparent: true,
      depthWrite: false,
    });
    return place(visitor, new T.Mesh(geo, material), (j - 1) * 0.52, 0, 0.07);
  });
  const halo = group(root, 0, 1.55);
  const stars = new Toy(halo);
  for (let j = 0; j < 8; j++)
    stars.add(
      j % 2 ? starGeo : heartGeo,
      j % 2 ? gold : pink,
      1.49 * Math.sin(j * 0.7854),
      1.418 * Math.cos(j * 0.7854),
      0,
      0.327
    );
  stars.finish(halo);
  const dogs = Array.from({ length: i === 3 ? 5 : i === 5 ? 1 : 0 }, (_, k) => new Puppy(prize, k));
  const butterflies = Array.from({ length: i === 2 ? 8 : 0 }, () => {
    const body = group(prize);
    const wings = [-1, 1].map((s) => {
      const pivot = group(body),
        wing = new Toy(pivot);
      wing.ball('#006681', s * 0.125, 0.093, 0, 0.137, 0.2, 0.033, -s * 0.58);
      wing.ball('#05e5dc', s * 0.123, 0.096, 0.023, 0.111, 0.168, 0.031, -s * 0.58);
      wing.ball('#0ab6c5', s * 0.106, -0.109, 0, 0.097, 0.129, 0.036, s * 0.43);
      wing.ball('#bffff7', s * 0.166, 0.181, 0.052, 0.035);
      wing.ball(navy, 0, 0, 0, 0.024, 0.151, 0.04);
      wing.done();
      return pivot;
    });
    return { body, wings };
  });
  root.visible = false;
  return { root, visitor, prize, halo, dogs, benHead, wisps, butterflies, hips, wasAirborne: false };
}

export class Gallery {
  private root: T.Group;
  private displays: ReturnType<typeof build>[] = [];
  private reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
  constructor(scene: T.Scene) {
    this.root = group(scene);
  }
  hide() {
    this.root.visible = false;
    this.displays.forEach((d) => (d.root.visible = false));
  }
  update(visitors: Visitor[], mask: number, t: number, dt: number, camera: T.Camera, arena: Arena) {
    this.root.visible = true;
    for (const d of this.displays)
      if (d && !visitors.some((v) => this.displays[v.index] === d)) d.root.visible = false;
    for (const v of visitors) {
      const i = v.index;
      const d = (this.displays[i] ??= build(this.root, i));
      const { root, visitor, prize, halo, dogs, butterflies } = d;
      const won = v.remaining > 0;
      const age = won ? linger - v.remaining : 0;
      const u = this.reduced ? 1 : Math.min(1, age * 1.64);
      const yaw = won && i !== 3 ? Math.atan2(camera.position.x - v.x, camera.position.z - v.z) : v.yaw;
      if (!root.visible) {
        root.position.set(v.x, v.y, v.z);
        root.rotation.y = yaw;
        d.wasAirborne = false;
      }
      root.visible = true;
      const ease = 1 - Math.exp(-32 * dt);
      root.position.x += (v.x - root.position.x) * ease;
      root.position.y += (v.y - root.position.y) * ease;
      root.position.z += (v.z - root.position.z) * ease;
      const delta = yaw - root.rotation.y;
      root.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-9 * dt));
      if (v.y < 0.18 && d.wasAirborne) arena.bounce(v.x, v.z, 0.42);
      d.wasAirborne = v.y >= 0.18;
      visitor.visible = !won;
      if (!won)
        d.wisps.forEach((w, j) => {
          const phase = this.reduced ? 0.45 : (t * 0.67 + j / 3) % 1;
          w.position.y = (j === 1 ? 3.08 : 2.58) + phase * 0.59;
          w.rotation.y = phase * 4 + j;
          w.material.opacity = 0.82 * Math.sin(Math.PI * phase);
        });
      if (won && d.benHead && !this.reduced) {
        d.benHead.rotation.y = 0.27 * Math.sin(age * 3);
        d.benHead.rotation.z = 0.075 * Math.sin(age * 4);
      }
      prize.visible = won;
      visitor.position.y = 0;
      visitor.scale.setScalar(i === 3 ? 0.66 : 0.81);
      visitor.rotation.z = 0.065 * Math.sin(t * 8 + i) - 0.029 * v.vx;
      visitor.rotation.x = -0.014 * v.vy;
      const airborne = T.MathUtils.smoothstep(v.y, 0, 0.65);
      d.hips.forEach((hip, k) => {
        const side = k % 2 ? 1 : -1;
        hip.rotation.z = side * airborne * 0.22;
        hip.rotation.x = side * airborne * (0.36 + 0.43 * Math.sin(t * 8 + i + Math.floor(k / 2)));
      });
      if (i === 3)
        visitor.children.forEach((person, k) => {
          person.rotation.z = 0.109 * Math.sin(7 * t + Math.PI * k);
          person.position.y = 0.128 * (1 + Math.sin(9 * t + Math.PI * k));
        });
      const bounce = this.reduced ? 0 : Math.abs(Math.sin(4.7 * age));
      prize.position.y =
        (i === 3 || i === 5 ? 0 : -0.28) + Math.sin(u * Math.PI) * 0.41 + (i === 3 ? 0 : 0.34 * bounce);
      prize.rotation.y = i === 3 ? -root.rotation.y : (1 - u) ** 3 * Math.PI * 2 + 0.34 * Math.sin(2.9 * age);
      prize.scale.setScalar(
        (0.18 + 0.82 * T.MathUtils.smoothstep(u, 0, 0.49) + 0.19 * Math.sin(Math.PI * u)) *
          Math.min(1, v.remaining * 2.4)
      );
      halo.visible = won && (u < 1 || mask === complete) && !this.reduced;
      halo.rotation.z = t * 0.88;
      halo.scale.setScalar(mask === complete ? 1.12 : 0.36 + 1.27 * u);
      if (!won) continue;
      dogs.forEach((p) => p.run(age, i === 5));
      butterflies.forEach(({ body, wings }, j) => {
        const f = (age * 0.362 + j / 8) % 1,
          a = j * 2.4 + f * 4.5;
        body.position.set(
          (0.28 + 1.84 * f) * Math.cos(a),
          1.61 + 3.16 * f + 0.158 * Math.sin(a * 5),
          Math.sin(a) * f * 0.98
        );
        body.scale.setScalar(1.46 * Math.sin(Math.PI * f) ** 0.56);
        body.rotation.z = 0.47 * Math.sin(a * 2);
        wings.forEach((w, k) => (w.rotation.y = (k ? 1 : -1) * (0.48 + 0.76 * Math.sin(22 * t + j))));
      });
    }
  }
}
