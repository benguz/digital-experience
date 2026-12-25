import * as T from 'three';
import { Bunny } from './bunny';
import type { Arena } from './arena';
import { GRAVITY, JUMP_HEIGHT, PERFECT_BONUS, TILE } from './protocol';
import { floral } from './wardrobe';
import { group, heart, star } from './art';

async function paintLogo() {
  await Promise.allSettled([document.fonts.load('250px Cherry'), document.fonts.load('700 80px Fredoka')]);
  const c = document.querySelector<HTMLCanvasElement>('#logo')!.getContext('2d')!;
  c.translate(900, -18);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.textAlign = 'center';
  c.font = '290px Cherry';
  const text = 'Love is Blob';
  const widths = [...text].map(
    (l, i) => c.measureText(l).width * (i === 5 || i === 6 ? 0.73 : 1) - (i === 4 || i === 7 ? 9 : 6)
  );
  const w = widths.reduce((a, b) => a + b, 0);
  function layer(dy: number, stroke: number, paint: string) {
    let x = -w / 2;
    c.save();
    c.scale(1580 / w, 1.16);
    for (const [i, l] of Array.from(text).entries()) {
      const small = i === 5 || i === 6;
      const pink = i < 4;
      const a = (x + widths[i] * 0.5) / w;
      c.save();
      c.translate(a * w, 284 + 240 * a * a + dy + 9 * Math.cos(i * 3));
      c.rotate(a * 0.33 + Math.sin(i * 2) * 0.046);
      if (small) c.scale(0.73, 0.73);
      c.lineWidth = stroke / (small ? 0.73 : 1);
      const g = c.createLinearGradient(0, -191, 0, 17);
      g.addColorStop(0, pink ? '#ff8bb1' : small ? '#ba98ff' : '#68e6ff');
      g.addColorStop(0.76, pink ? '#ff3975' : small ? '#9c67ef' : '#2cafff');
      g.addColorStop(1, pink ? '#ff3d78' : small ? '#9c67ef' : '#35b9ff');
      const fill =
        paint === 'face' ? g : paint === 'extrude' ? (pink ? '#d51c60' : small ? '#7746c5' : '#3969d5') : paint;
      c.fillStyle = fill;
      c.strokeStyle = fill;
      if (stroke) c.strokeText(l, 0, 0);
      c.fillText(l, 0, 0);
      c.restore();
      x += widths[i];
    }
    c.restore();
  }
  layer(33, 71, '#49346e');
  layer(14, 72, '#49346e');
  layer(18, 54, '#fffcf2');
  layer(3, 52, '#fffef9');
  layer(15, 3, 'extrude');
  layer(0, 3, 'face');

  c.translate(0, 475);
  c.rotate(-0.045);
  c.lineWidth = 13;
  c.strokeStyle = '#513269';
  const ribbon = new Path2D(
    'M-357,-34 L-564,-53 Q-580,-54 -571,-39 L-513,28 L-561,96 Q-574,116 -548,112 L-332,85 L332,85 L548,112 Q574,116 561,96 L513,28 L571,-39 Q580,-54 564,-53 L357,-34 Z'
  );
  c.fillStyle = '#ff9938';
  c.fill(ribbon);
  c.stroke(ribbon);
  const band = new Path2D(
    'M-413,-71 Q0,-105 413,-71 Q438,-68 438,-50 L438,58 Q438,78 413,76 Q0,38 -413,76 Q-438,78 -438,58 L-438,-50 Q-438,-68 -413,-71 Z'
  );
  c.save();
  c.translate(0, 13);
  c.stroke(band);
  c.fill(band);
  c.restore();
  const gold = c.createLinearGradient(0, -70, 0, 70);
  gold.addColorStop(0, '#ffea69');
  gold.addColorStop(1, '#ffc334');
  c.fillStyle = gold;
  c.fill(band);
  c.stroke(band);
  c.font = '700 89px Fredoka';
  const word = 'BOUNCE PARK';
  let x = -346;
  for (const l of word) {
    const width = c.measureText(l).width + 6;
    c.save();
    c.translate(x + width / 2, 16 + x * x * 0.000126);
    c.rotate(x * 0.000248);
    c.fillStyle = '#513269';
    c.fillText(l, 0, 0);
    c.restore();
    x += width;
  }
}

// Each bunny chooses a new jump on landing. Reserve both ends of a jump
// until touchdown so friends can trade places without passing through one another.
function jumper(x: number, z: number, pause: number) {
  const start = new T.Vector2(x, z);
  return {
    from: start,
    to: start,
    age: -pause,
    duration: 0,
    apex: 0,
    yaw: x < 0.5 ? 1.35 : -1.35,
    spin: 0,
    lean: 0,
    bow: 0,
  };
}
type Jumper = ReturnType<typeof jumper>;

export class Title {
  private layer: T.Group;
  private cast: T.Group;
  private friends: Bunny[];
  private jumpers = [jumper(0, 1, 0.08), jumper(1, 1, 0.36), jumper(-1, 0, 0), jumper(2, -1, 0.19)];
  private nextBoost = 1.8;
  private big: T.Mesh;
  private trail: T.Mesh[] = [];
  private stars: T.Mesh[] = [];
  private ratio = 1;
  private h = 1;
  private vh = 1;
  constructor(
    scene: T.Scene,
    private camera: T.PerspectiveCamera,
    private arena: Arena
  ) {
    paintLogo();
    this.layer = group(camera);
    this.cast = group(scene);
    this.friends = [0, 1, 2, 3].map((color) => new Bunny(this.cast, color));
    this.big = heart(this.layer, 1, '#ff2357', 0.85);
    for (let i = 0; i < 4; i++) this.trail.push(heart(this.layer, 0.4, i % 2 ? '#ff759f' : '#ff4267'));
    for (let i = 0; i < 13; i++)
      this.stars.push(star(this.layer, 0.2, i % 3 === 0 ? '#ffca2f' : '#fff6b2', i % 3 !== 0));
  }
  dress(index: number, tone: number) {
    this.friends[0].dress(index, tone);
    const other = floral(index) ? 1 : 0;
    this.friends[1].dress(other);
    const extras = [2, 3, 4, 6].filter((i) => i !== index);
    this.friends[2].dress(extras[0]);
    this.friends[3].dress(extras[1]);
  }
  show(visible: boolean) {
    this.layer.visible = this.cast.visible = visible;
  }
  resize() {
    const c = this.camera;
    c.fov = 42;
    c.updateProjectionMatrix();
    // Frame the two near mats even in portrait. The camera stays put while
    // the bunnies travel in world space.
    const distance = Math.max(9.8, 9.45 / c.aspect);
    c.position.set(TILE / 2, distance * 0.285, TILE + distance);
    c.rotation.set(-0.133, 0, 0, 'YXZ');
    this.ratio = c.aspect;
    this.vh = 2 * 7 * Math.tan((c.fov * Math.PI) / 360);
    this.h = this.vh * Math.min(1, c.aspect * 0.96 + 0.067);
  }
  private planJump(j: Jumper, i: number) {
    // Give one friend at a time a perfect Space tap, then carry some
    // of that momentum through the next landing.
    const perfect = this.nextBoost <= 0 && j.duration > 0 && (i < 2 || Math.random() < 0.25);
    if (perfect) this.nextBoost = 3.4 + Math.random() * 3.1;
    const rebound = j.apex >= JUMP_HEIGHT;
    j.from = j.to;
    const { x, y: z } = j.from;
    const options = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]
      .map(([dx, dz]) => new T.Vector2(x + dx, z + dz))
      .filter((p) => {
        const inBounds =
          i < 2
            ? p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1
            : (i === 2 ? p.x >= -2 && p.x <= -1 : p.x >= 2 && p.x <= 3) && p.y >= -2 && p.y <= 0;
        return inBounds && !this.jumpers.some((other) => other.from.equals(p) || other.to.equals(p));
      });
    const travel = !perfect && options.length > 0 && Math.random() < (i < 2 ? 0.58 : 0.78);
    if (travel) j.to = options[Math.floor(Math.random() * options.length)];
    const friend = this.jumpers[i ^ 1].to;
    const dx = j.to.x - x,
      dz = j.to.y - z;
    // Look across the park on a little hop, then turn into the next leap.
    j.yaw = travel ? Math.atan2(dx, dz) : Math.atan2(friend.x - x, friend.y - z);
    if (travel && dz === 1) j.yaw += (x < 0.5 ? -1 : 1) * 0.53;
    j.yaw += (Math.random() - 0.5) * 0.45;
    j.apex = travel ? 0.88 + Math.random() * 0.86 : 0.32 + Math.random() ** 2 * 1.25;
    if (perfect) j.apex = JUMP_HEIGHT + PERFECT_BONUS;
    else if (rebound) j.apex = 0.28 * j.apex + 2.3;
    j.duration = Math.sqrt((8 * j.apex) / (perfect || rebound ? GRAVITY : 16));
    j.age = perfect || rebound ? -0.09 : -0.12 - Math.random() ** 2 * 0.39;
    j.spin = j.apex > 1 && Math.random() < 0.24 ? (Math.random() < 0.5 ? -1 : 1) * Math.PI * 2 : 0;
    j.lean = (Math.random() - 0.5) * 0.65;
    j.bow = (Math.random() - 0.5) * (travel ? 0.95 : 1.6);
  }
  private hop(b: Bunny, i: number, t: number, dt: number) {
    const j = this.jumpers[i];
    j.age += dt;
    if (dt && j.age >= j.duration) {
      if (j.duration) this.arena.bounce(j.to.x * TILE, j.to.y * TILE, Math.min(1, 0.4 + j.apex * 0.26));
      this.planJump(j, i);
    }
    const u = j.duration ? Math.max(0, j.age / j.duration) : 0;
    const arc = 4 * u * (1 - u);
    const x = T.MathUtils.lerp(j.from.x, j.to.x, u) * TILE;
    const z = T.MathUtils.lerp(j.from.y, j.to.y, u) * TILE;
    b.root.position.set(
      x + j.bow * arc * (j.from.x === j.to.x ? 1 : 0),
      u ? arc * j.apex : this.arena.matHeight(x, z),
      z + j.bow * arc * (j.from.x === j.to.x ? 0 : 1)
    );
    const delta = j.yaw - b.root.rotation.y;
    b.root.rotation.y += dt ? Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-10 * dt)) : delta;
    const vy = u ? (4 * j.apex * (1 - 2 * u)) / j.duration : 0.01;
    b.update(t, dt, vy, 0);
    b.body.rotation.y += j.spin * T.MathUtils.smoothstep(u, 0, 1);
    b.body.rotation.z += j.lean * arc;
    b.head.rotation.y += Math.sin(delta) * 0.33;
    b.arms[i % 2].rotation.z += (i % 2 ? 1 : -1) * arc * 0.59;
    b.fitHem();
  }
  update(t: number, dt: number) {
    const h = this.h,
      vh = this.vh,
      narrow = this.ratio < 1;
    this.nextBoost -= dt;
    this.friends.forEach((b, i) => this.hop(b, i, t, dt));
    this.big.position.set(
      Math.sin(t * 1.7) * h * 0.009,
      vh * (narrow ? 0.006 : 0.004) + Math.sin(t * 2.62) * 0.027 * h,
      -7
    );
    this.big.rotation.set(-0.15, 0.36 * Math.sin(t * 1.57), 0.13 * Math.sin(t * 2));
    this.big.scale.setScalar(h * (0.105 + 0.005 * Math.sin(t * 5.4)));
    this.trail.forEach((o, i) => {
      const s = i % 2 ? 1 : -1,
        k = i >> 1;
      o.position.set(s * h * (0.085 + k * 0.038), h * (-0.046 - k * 0.066 + 0.02 * Math.sin(t * 3 + i)), -7);
      o.scale.setScalar(h * (0.041 - k * 0.017));
      o.rotation.z = s * (0.36 + Math.sin(t * 2) * 0.21);
    });
    const specs = [
      [-0.491, 0.297, 0.082],
      [0.492, 0.237, 0.057],
      [-0.542, -0.088, 0.049],
      [0.567, -0.089, 0.075],
      [-0.115, 0.061, 0.042],
      [0.113, 0.097, 0.059],
      [-0.45, 0.108, 0.064],
      [0.446, 0.076, 0.047],
      [0.048, -0.149, 0.037],
      [0.398, 0.24, 0.071],
      [-0.117, -0.201, 0.036],
      [-0.276, 0.2, 0.032],
      [0.182, -0.198, 0.044],
    ];
    this.stars.forEach((o, i) => {
      const [x, y, size] = specs[i];
      const u = narrow ? x * 0.99 : x;
      o.position.set(u * h, y * h + 0.015 * Math.sin(t * 2 + i) * h, -7);
      o.rotation.z = 0.25 * Math.sin(t * 1.7 + i);
      o.scale.setScalar(h * size * (1 + Math.sin(i + 3 * t) * 0.18));
    });
  }
}
