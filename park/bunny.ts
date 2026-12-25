import { SKY_FLOOR, skinTones } from './protocol';
import * as T from 'three';
import { cream, group, ink, oval, palette, place } from './art';
import { dressShape, finish, floral, headShape } from './wardrobe';

// Articulated version of buildBunny from allison/icecream/street.js.
// Feet at the origin, with separate hips, shoulders, head and ear pivots.
const earShape = new T.CapsuleGeometry(0.137, 0.435, 16, 40);
const crossShape = new T.CapsuleGeometry(0.013, 0.11, 8, 16);

export class Bunny {
  readonly root: T.Group;
  readonly body: T.Group;
  readonly head: T.Group;
  readonly ears: T.Group[] = [];
  readonly arms: T.Group[] = [];
  readonly feet: T.Group[] = [];
  readonly eyes: T.Group[] = [];
  private outfit: T.Mesh[] = [];
  private color = -1;
  private tone = -1;
  private fur: [T.Mesh, 'head' | 'ear' | 'paw'][] = [];
  private phase = Math.random() * 6;
  private blinkAt = 3 + Math.random() * 3;
  private clock = 0;
  private prevVy = 0;
  private squish = 0;
  private kick = 0;
  private throwStyle = 0;
  private glow = 0;
  private face: T.Group;
  constructor(parent: T.Object3D, color: number) {
    const root = (this.root = group(parent));
    this.body = group(root, 0, 0.48);
    const b = this.body;
    const coat = place(b, new T.Mesh(dressShape, finish(floral(color) ? 'dress' : 'plain', palette[color])));
    this.outfit.push(coat);
    this.fur.push([oval(b, cream, 0, -0.09, -0.337, 0.145, 0.139, 0.14), 'paw']);
    const h = (this.head = group(b, 0, 0.56));
    h.scale.setScalar(0.94);
    const head = place(h, new T.Mesh(headShape, finish('head')));
    head.scale.set(0.56, 0.495, 0.513);
    this.fur.push([head, 'head']);
    const face = (this.face = group(h));
    for (const sign of [-1, 1]) {
      const ear = group(h, 0.192 * sign, 0.36, -0.036);
      const e = place(ear, new T.Mesh(earShape, finish('ear')), 0, 0.286, 0);
      this.fur.push([e, 'ear']);
      e.scale.z = 0.86;
      this.ears.push(ear);
      const eye = group(face, sign * 0.215, -0.048, 0.472);
      oval(eye, ink, 0, 0, 0, 0.037, 0.042, 0.023).material = finish('eye', '#261b32');
      eye.rotation.y = sign * 0.38;
      this.eyes.push(eye);
      const cheek = oval(face, '#ffb2ac', sign * 0.312, -0.128, 0.405, 0.078, 0.038, 0.013, 0.01);
      cheek.rotation.set(0.3, sign * 0.61, 0, 'YXZ');
      const x = place(face, new T.Mesh(crossShape, finish('stitch', ink)), 0, -0.143, 0.495);
      x.rotation.set(0.307, 0, sign * 0.77);
      const arm = group(b, sign * 0.257, 0.115);
      this.arms.push(arm);
      this.outfit.push(oval(arm, palette[color], 0, -0.103, 0, 0.113, 0.163, 0.112));
      this.fur.push([oval(arm, cream, 0, -0.26, 0, 0.097, 0.121, 0.099), 'paw']);
      const foot = group(b, sign * 0.163, -0.229, 0.019);
      this.fur.push([oval(foot, cream, 0, -0.119, 0.052, 0.148, 0.131, 0.2), 'paw']);
      this.feet.push(foot);
    }
    this.dress(color);
  }
  dress(index: number, tone = 0) {
    if (this.tone !== tone) {
      this.tone = tone;
      for (const [mesh, kind] of this.fur) mesh.material = finish(kind, skinTones[tone]);
    }
    if (this.color === index) return;
    this.color = index;
    const bodice = floral(index) ? 'dress' : 'plain';
    this.outfit.forEach((m, i) => (m.material = finish(i === 0 ? bodice : 'sleeve', palette[index])));
  }
  hold(side: number, beat: number) {
    const inner = side === 1 ? 0 : 1,
      outer = 1 - inner;
    this.body.rotation.set(0, 0, 0);
    this.body.position.set(0, 0.48, 0);
    this.head.rotation.set(0.1 * Math.cos(beat), -side * 0.36, side * 0.13 * Math.cos(beat * 0.5));
    this.arms[inner].rotation.set(0, 0, (-side * Math.PI) / 2);
    this.arms[outer].rotation.set(-0.32, 0, side * (2.03 + 0.56 * Math.sin(beat)));
    this.feet[outer].rotation.set(-0.54 + 0.48 * Math.cos(beat), 0, side * 0.55);
    this.feet[inner].rotation.set(0.2 - 0.35 * Math.cos(beat), 0, -side * 0.12);
  }
  shoot(shot: number) {
    this.throwStyle = shot % 4;
    this.kick = 1;
  }
  hit() {
    this.glow = 1;
  }
  // Move the ankle behind the flare as the toes lift. Run this after every
  // animation layer, since the cartwheel and running man also set the feet.
  fitHem() {
    for (const foot of this.feet) {
      const lift = Math.max(0, -Math.sin(foot.rotation.x));
      foot.position.z = 0.019 - 0.056 * lift;
      foot.position.y -= 0.096 * lift + 0.015 * Math.abs(foot.rotation.z);
    }
  }
  dispose() {
    this.root.removeFromParent();
  }
  update(t: number, dt: number, vy: number, run: number, pose = 0) {
    this.clock += dt;
    const time = t + this.phase,
      nod = Math.sin(time * 3.4);
    const step = Math.sin(time * 14);
    const air = pose
      ? 1
      : Math.min(
          1,
          Math.max(
            0,
            ((this.root.position.y >= SKY_FLOOR ? this.root.position.y - SKY_FLOOR : this.root.position.y) -
              0.09) *
              1.05
          )
        );
    if (this.prevVy < -3 && vy > 0) this.squish = Math.min(1, -this.prevVy / 9);
    this.prevVy = vy;
    const sq = this.squish;
    this.squish *= Math.exp(-dt * 14);
    this.kick *= Math.exp(-dt * 8);
    this.glow *= Math.exp(-dt * 4);
    const stretch = pose ? 0 : Math.min(1, Math.abs(vy) / 12) * 0.053;
    const cast = this.kick;
    const hand = this.throwStyle === 1 ? -1 : this.throwStyle === 3 ? 1 : 0;
    const fling = hand * cast;
    const twirl = this.throwStyle === 2 ? cast : 0;
    const tilt = pose ? pose * (0.29 + 0.047 * nod) : run * step * 0.046 - 0.21 * fling;
    this.body.scale.set(1 + 0.136 * sq - stretch * 0.5, 1 - 0.255 * sq + stretch + 0.017 * nod, 1 + 0.113 * sq);
    this.body.rotation.set(
      pose ? -0.15 + 0.028 * nod : run * 0.113 - 0.12 * air + this.kick * -0.2,
      pose ? pose * 0.23 : 0.27 * fling + 0.29 * twirl,
      tilt
    );
    this.body.position.set(0, 0.48 - 0.127 * sq, 0);
    this.head.rotation.set(
      -0.038 + 0.04 * nod + 0.33 * Math.tanh(vy / 27.5) - 0.17 * run,
      pose ? -pose * 0.08 : 0,
      -tilt * 0.27
    );
    if (this.clock > this.blinkAt + 0.15) this.blinkAt = this.clock + 2.1 + Math.random() * 4;
    const blink = Math.max(0.08, Math.min(1, Math.abs(this.clock - this.blinkAt) * 16));
    this.face.scale.setScalar(1 + this.glow * 0.025);
    this.eyes.forEach((eye, i) => {
      const s = i ? 1 : -1;
      eye.scale.y = blink;
      this.ears[i].rotation.set(
        -0.09 - 0.49 * Math.tanh(vy / 30.6) + 0.056 * Math.cos(time * 5 + i),
        0,
        -s * (0.108 + 0.058 * air) + 0.086 * nod + tilt * 0.2 - s * (0.16 * cast + 0.12 * twirl)
      );
      const arm = this.arms[i];
      arm.rotation.order = 'ZXY';
      arm.rotation.z = s * (pose ? (s === pose ? 1.5 : 1.03) + 0.13 * nod : 0.27 + 1.23 * air + this.glow * 0.68);
      const reach = hand && hand !== s ? -0.38 : 1.18;
      arm.rotation.z += s * (twirl * 1.36 + (s === hand ? cast * 0.96 : 0));
      arm.rotation.x = pose ? -0.31 : -0.24 + s * 0.65 * step * run - cast * reach;
      const foot = this.feet[i];
      foot.position.y = -0.229;
      foot.rotation.x = pose ? (s === pose ? -0.66 : 0.72) + 0.135 * nod : s * step * run * 0.73 + s * air * 0.66;
      foot.rotation.z = s * (air * 0.37 + 0.04);
    });
  }
}
