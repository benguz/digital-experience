import * as T from 'three';
import { place } from './art';

const N = 36;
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
  view = new T.Vector3();

// A strip through recent positions, oriented to the camera so the rainbow
// stays visible when travelling straight up or away from the viewer.
export class Trail {
  private path = Array.from({ length: N }, () => new T.Vector3());
  private data = new T.BufferAttribute(new Float32Array(N * 6), 3);
  private mesh: T.Mesh;
  private last = 0;
  private start = -1;
  private width = new T.Vector3(1, 0, 0);
  constructor(parent: T.Scene) {
    const g = new T.BufferGeometry(),
      index: number[] = [],
      uv: number[] = [];
    for (let i = 0; i < N; i++) {
      const k = i * 2;
      if (i) index.push(k - 2, k - 1, k, k, k - 1, k + 1);
      const v = 1 - i / (N - 1);
      uv.push(0, v, 1, v);
    }
    g.setIndex(index);
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('position', this.data.setUsage(T.DynamicDrawUsage));
    this.mesh = place(parent, new T.Mesh(g, ribbonMaterial));
    this.mesh.frustumCulled = false;
  }
  update(pos: T.Vector3, camera: T.Camera, time: number, active: boolean) {
    if (!active && this.start < 0) {
      this.mesh.visible = false;
      return;
    }
    if (active) this.start = time;
    const fade = 1 - (time - this.start) * 3;
    if (fade <= 0) {
      this.start = -1;
      this.mesh.visible = false;
      return;
    }
    this.mesh.visible = true;
    const p = this.path;
    if (time - this.last > 0.16) {
      for (const v of p) v.set(pos.x, pos.y + 0.22, pos.z);
    } else if (time - this.last >= 1 / 90) {
      for (let i = N - 1; i > 0; i--) p[i].copy(p[i - 1]);
    }
    if (time - this.last >= 1 / 90) this.last = time;
    p[0].set(pos.x, pos.y + 0.22, pos.z);
    for (let i = 0; i < N; i++) {
      const center = p[i];
      dir.subVectors(p[Math.max(0, i - 1)], p[Math.min(N - 1, i + 1)]);
      view.subVectors(camera.position, center);
      cross.crossVectors(dir, view);
      if (cross.lengthSq() < 0.001) cross.copy(this.width);
      if (cross.dot(this.width) < 0) cross.negate();
      cross.normalize();
      this.width.lerp(cross, 0.43).normalize();
      const r = 0.34 * (1 - i / N) * fade;
      for (let j = 0; j < 2; j++) {
        const f = j === 0 ? r : -r;
        this.data.setXYZ(
          i * 2 + j,
          center.x + f * this.width.x,
          center.y + f * this.width.y,
          center.z + f * this.width.z
        );
      }
    }
    this.data.needsUpdate = true;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}
