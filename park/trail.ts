import * as T from 'three';
import { place } from './art';

// 300 ms at up to 144 Hz, independent of character size and frame rate.
const LIFE = 0.3;
const N = 48;
const ribbonTexture = new T.CanvasTexture(
  (() => {
    const c = document.createElement('canvas');
    c.width = 120;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ['#ff5884', '#ff9c3b', '#ffed71', '#4eefcc', '#57bfff', '#aa87ff'].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(i * 20, 0, 20, 64);
    });
    const fade = ctx.createLinearGradient(0, 0, 0, 64);
    fade.addColorStop(0, '#0000');
    fade.addColorStop(1, '#000');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 120, 64);
    return c;
  })()
);
// UV 1 is the fresh end of the ribbon, UV 0 is fully faded.
ribbonTexture.flipY = false;
ribbonTexture.colorSpace = T.SRGBColorSpace;
const ribbonMaterial = new T.MeshBasicMaterial({
  map: ribbonTexture,
  side: T.DoubleSide,
  transparent: true,
  depthWrite: false,
  opacity: 0.81,
});
ribbonMaterial.forceSinglePass = true;
const dir = new T.Vector3(),
  cross = new T.Vector3(),
  side = new T.Vector3(),
  view = new T.Vector3();

// A strip through recent positions, oriented to the camera so the rainbow
// stays visible when travelling straight up or away from the viewer.
export class Trail {
  private path = Array.from({ length: N }, () => new T.Vector3());
  private data = new T.BufferAttribute(new Float32Array(N * 6), 3);
  private mesh: T.Mesh;
  private sizes = new Float32Array(N);
  private stamps = new Float64Array(N);
  private uv = new T.BufferAttribute(new Float32Array(N * 4), 2).setUsage(T.DynamicDrawUsage);
  private count = 0;
  private head = 0;
  private start = -1;
  private width = new T.Vector3(1, 0, 0);
  constructor(parent: T.Scene) {
    const g = new T.BufferGeometry(),
      index: number[] = [];
    for (let i = 0; i < N; i++) {
      const k = i * 2;
      if (i) index.push(k - 2, k - 1, k, k, k - 1, k + 1);
      this.uv.setX(k + 1, 1);
    }
    g.setIndex(index);
    g.setAttribute('uv', this.uv);
    g.setAttribute('position', this.data.setUsage(T.DynamicDrawUsage));
    this.mesh = place(parent, new T.Mesh(g, ribbonMaterial));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
  }
  update(pos: T.Vector3, camera: T.Camera, time: number, active: boolean, size: number) {
    if (!active && this.start < 0) {
      this.mesh.visible = false;
      return;
    }
    if (active) this.start = time;
    const fade = Math.max(0, 1 - (time - this.start) / 0.16);
    const dt = time - this.stamps[this.head];
    if (fade === 0 || dt > 0.15 || dt < 0) this.count = 0;
    if (!fade) {
      this.start = -1;
      this.mesh.visible = false;
      return;
    }
    // Keep one fully transparent endpoint past the cutoff. Advance the
    // texture by elapsed time, so slow frames never stretch the lifetime.
    const p = this.path;
    if (!this.count || dt >= LIFE / (N - 2)) {
      this.head = (this.head + N - 1) % N;
      this.count = Math.min(N, this.count + 1);
      this.stamps[this.head] = time;
    }
    const head = this.head;
    p[head].set(pos.x, pos.y + 0.22 * size, pos.z);
    this.sizes[head] = size;
    this.mesh.visible = this.count > 1;
    if (!this.mesh.visible) return;
    // Start each frame with the previous head tangent, never the tail's.
    // Ease through near-parallel motion where the cross product is unstable.
    const axis = side.copy(this.width);
    for (let i = 0; i < this.count; i++) {
      const k = (head + i) % N,
        center = p[k];
      const age = i ? Math.max(0, 1 - (time - this.stamps[k]) / LIFE) : 1;
      if (!age) this.count = i + 1;
      this.uv.setY(2 * i, age * fade);
      this.uv.setY(2 * i + 1, age * fade);
      dir.subVectors(p[i ? (k + N - 1) % N : k], p[i + 1 < this.count ? (k + 1) % N : k]);
      view.subVectors(camera.position, center);
      cross.crossVectors(dir, view);
      const strength = cross.lengthSq();
      if (strength > 1e-8) {
        if (cross.dot(axis) < 0) cross.negate();
        const weight = Math.min(1, strength / (0.04 * view.lengthSq() * dir.lengthSq()));
        axis.lerp(cross.normalize(), weight * (i ? 0.48 : 1 - Math.exp(-32 * Math.min(dt, 0.06)))).normalize();
      }
      if (!i) this.width.copy(axis);
      const r = 0.34 * this.sizes[k] * age * fade;
      for (let j = 0; j < 2; j++) {
        const f = j === 0 ? r : -r;
        this.data.setXYZ(i * 2 + j, center.x + f * axis.x, center.y + f * axis.y, center.z + f * axis.z);
      }
    }
    this.mesh.geometry.setDrawRange(0, (this.count - 1) * 6);
    this.uv.needsUpdate = true;
    this.data.needsUpdate = true;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}
