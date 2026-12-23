import * as T from 'three';
import { Scenery, group, cream } from './art';

const round = new T.SphereGeometry(1, 22, 14);
const tuft = new T.SphereGeometry(1, 12, 9);
const coat = ['#eca344', '#ffca77', '#edb053', '#f9d499', '#f2bc67'];
const collars = ['#08a7c8', '#fc5962', '#56ba6a', '#955fc6', '#3082dd'];
class Fur extends Scenery {
  oval(c: string, x: number, y: number, z: number, w: number, h = w, d = w, rx = 0, rz = 0) {
    this.add(w < 0.1 ? tuft : round, c, x, y, z, w, h, d, rx, 0, rz);
  }
}

// Pivots at the neck, ear folds, hips, shoulders and base of the tail.
export class Puppy {
  root: T.Group;
  private head: T.Group;
  private tail: T.Group;
  private ears: T.Group[] = [];
  private legs: T.Group[] = [];
  constructor(
    parent: T.Group,
    private id: number
  ) {
    const base = (this.root = group(parent)),
      c = coat[id],
      pale = '#ffe2ae',
      dark = '#281e23',
      ear = id % 2 ? '#de9e51' : '#c98034';
    const body = new Fur();
    body.oval(c, 0, 0.543, 0, 0.303, 0.321, 0.608);
    body.oval(c, 0, 0.604, 0.326, 0.325, 0.393, 0.34);
    body.oval(pale, 0, 0.578, 0.489, 0.269, 0.311, 0.207);
    for (let k = -3; k <= 3; k++)
      body.oval(
        pale,
        k * 0.067,
        0.55,
        0.636 - 0.009 * k * k,
        0.059,
        0.218 - 0.013 * Math.abs(k),
        0.043,
        -0.27,
        k * 0.14
      );
    body.oval(collars[id], 0, 0.816, 0.406, 0.329, 0.081, 0.312, -0.21);
    body.oval('#ffbc30', 0, 0.73, 0.722, 0.059, 0.067, 0.021);
    body.finish(base, 0.045);
    const skull = (this.head = group(base, 0, 0.861, 0.395)),
      face = new Fur();
    face.oval(c, 0, 0.237, 0.091, 0.387, 0.363, 0.357);
    face.oval(c, 0, 0.144, 0.191, 0.368, 0.258, 0.29);
    face.oval(pale, 0, -0.023, 0.377, 0.187, 0.112, 0.171);
    face.oval('#59282d', 0, 0.013, 0.443, 0.17, 0.104, 0.158);
    face.oval('#fa7a8d', 0, -0.056, 0.549, 0.092, 0.119, 0.05, -0.4);
    face.oval(c, 0, 0.158, 0.41, 0.168, 0.138, 0.193);
    for (const s of [-1, 1]) {
      face.oval(pale, s * 0.086, 0.087, 0.484, 0.139, 0.098, 0.139, 0, 0.16 * s);
      face.oval('#794d2a', s * 0.161, 0.263, 0.405, 0.074, 0.067, 0.046, 0, s * 0.1);
      face.oval(dark, s * 0.161, 0.268, 0.426, 0.059, 0.058, 0.04);
      face.oval(cream, s * 0.161 - 0.011, 0.291, 0.463, 0.015);
      face.oval(pale, s * 0.179, 0.364, 0.373, 0.08, 0.026, 0.034, 0, -s * 0.27);
      for (let k = 0; k < 3; k++)
        face.oval('#915c37', s * (0.103 + k * 0.024), 0.084 - 0.019 * (k % 2), 0.621 - 0.006 * k, 0.007);
      const fold = group(skull, s * 0.303, 0.374, 0.057),
        flap = new Fur();
      this.ears.push(fold);
      flap.oval(ear, 0, -0.164, 0.021, 0.114, 0.25, 0.192, -0.23, 0.13 * s);
      for (let k = 0; k < 6; k++)
        flap.oval(
          ear,
          0.039 * s,
          -0.234 + 0.022 * Math.cos(k * 2),
          -0.106 + k * 0.049,
          0.067,
          0.173,
          0.055,
          -0.25
        );
      flap.finish(fold, 0.04);
      for (const front of [true, false]) {
        const leg = group(base, s * 0.185, 0.561, front ? 0.327 : -0.349),
          paw = new Fur();
        this.legs.push(leg);
        paw.oval(c, 0, -0.106, 0, 0.133, 0.229, front ? 0.121 : 0.171, front ? -0.11 : -0.29);
        paw.oval(c, 0, -0.34, front ? 0.018 : -0.052, 0.092, 0.207, 0.088, front ? -0.1 : 0.33);
        paw.oval(pale, 0, -0.479, front ? 0.074 : 0.023, 0.102, 0.077, 0.134);
        for (let k = -1; k <= 1; k++)
          paw.oval(pale, k * 0.058, -0.496, front ? 0.157 : 0.102, 0.049, 0.052, 0.062);
        paw.finish(leg, 0.04);
      }
    }
    face.oval(dark, 0, 0.143, 0.611, 0.113, 0.072, 0.068);
    face.oval(dark, 0, 0.105, 0.622, 0.068, 0.055, 0.049);
    face.oval('#9c8582', -0.027, 0.166, 0.671, 0.028, 0.009, 0.008);
    face.finish(skull, 0.066);
    this.tail = group(base, 0, 0.64, -0.457);
    const fan = new Fur();
    for (let k = 0; k < 10; k++) {
      const u = k / 10;
      fan.oval(
        k > 7 ? pale : c,
        0,
        0.43 * u * u,
        -0.65 * u,
        0.089 - 0.034 * u,
        0.102 - 0.04 * u,
        0.122,
        0.46 * u
      );
      fan.oval(pale, 0, 0.43 * u * u - 0.083, -0.65 * u, 0.056, 0.143 - 0.083 * u, 0.065, 0.52);
    }
    fan.finish(this.tail, 0.055);
  }
  run(time: number, portrait = false) {
    const k = this.id,
      phase = time * (1.36 + k * 0.086) + k * 0.198;
    const u = phase - Math.floor(phase),
      arc = 4 * u * (1 - u);
    const a = k * 2.4 + time * (k % 2 ? -0.99 : 0.93);
    const radius = (1 - Math.exp(-time * 2.7)) * (2.18 + 0.72 * Math.sin(k + time * 2));
    const root = this.root;
    if (!portrait) {
      root.position.set(
        Math.sin(a) * radius,
        arc * (0.48 + 0.42 * Math.sin(k + Math.floor(phase)) ** 2) + Math.sin(Math.min(1, time * 1.42) * Math.PI),
        Math.cos(a) * radius * 0.69
      );
      root.rotation.y = a + (k % 2 ? -1 : 1) * Math.min(1, time * 0.94) * 1.47 + 0.25 * Math.sin(time * 3 + k);
      root.rotation.x = (u - 0.5) * arc * 1.41;
      root.scale.setScalar((0.87 + k * 0.052) * Math.min(1, time * 4 + 0.15));
    } else {
      root.position.set(0.538, 0, 0.54);
      root.rotation.y = -0.56;
      root.scale.setScalar(0.97);
    }
    this.head.rotation.set(
      -0.115 + 0.083 * Math.sin(phase * 6.28),
      0.33 * Math.sin(time * 2 + k),
      0.136 * Math.sin(time * 3)
    );
    this.tail.rotation.y = Math.sin(time * 14 + k) * 0.77;
    this.ears.forEach(
      (e, i) =>
        (e.rotation.z = (i ? 1 : -1) * (0.12 + (portrait ? 0.04 : 0.44) * arc + 0.09 * Math.sin(time * 18)))
    );
    this.legs.forEach(
      (l, i) =>
        (l.rotation.x = portrait ? 0 : (i % 2 ? 1 : -1) * arc * (0.77 + 0.42 * Math.sin(phase * 6.28 + i)))
    );
  }
}
