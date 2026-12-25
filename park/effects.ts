import * as T from 'three';
import { candy, cream, drawTexture, group, heart, smallHeart, palette, place, softSpot, smallSpark } from './art';
import type { Point, Shot } from './protocol';

const colors = ['#ff386f', '#ff74a0', '#ffcb22', '#ffe7f5', '#f8fbff', '#4ae8ff', '#be91ff'];
const halo = softSpot([1, 0.94, 0.46, 0.19, 0]);
const random = () => Math.random() - 0.5;
const at = new T.Object3D();
const ringMaterial = new T.MeshBasicMaterial({
  map: drawTexture(256, 256, (c) => {
    c.strokeStyle = '#fff';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(128, 128, 119, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 2;
    c.beginPath();
    c.arc(128, 128, 108, 0, Math.PI * 2);
    c.stroke();
  }),
  transparent: true,
  depthWrite: false,
});
const ringGeometry = new T.PlaneGeometry(1, 1);
const glowMaterial = new T.SpriteMaterial({
  map: halo,
  transparent: true,
  color: 0xff95b4,
  opacity: 0.64,
  depthWrite: false,
  blending: T.AdditiveBlending,
});

// The first shot is Cupid. All clients see the same toy for a given shot.
enum Style {
  Sweet,
  Cupid,
  Orbit,
  Rainbow,
}
const paints = ['#ff4553', '#ff215c', '#f32693', '#ff2779'];
const moons = ['#ffcf37', '#56ecfe', '#ff90bf'];
const rainbow = ['#ff4178', '#ff993a', '#ffec57', '#43edbb', '#4dcaff', '#aa70ff'];
const haloGeo = new T.TorusGeometry(0.217, 0.034, 8, 32);
const orbitGeo = new T.TorusGeometry(0.55, 0.018, 6, 48);

// Three scalloped feathers share one softly rounded silhouette.
const outline = new T.Shape();
outline.moveTo(0, -0.09);
outline.bezierCurveTo(0.16, -0.17, 0.36, -0.06, 0.24, -0.025);
outline.bezierCurveTo(0.38, -0.02, 0.47, 0.11, 0.35, 0.115);
outline.bezierCurveTo(0.5, 0.16, 0.57, 0.45, 0.46, 0.38);
outline.bezierCurveTo(0.25, 0.23, 0, 0.29, 0, 0.055);
outline.closePath();
const wingGeo = new T.ExtrudeGeometry(outline, {
  depth: 0.025,
  bevelSize: 0.026,
  bevelThickness: 0.045,
  bevelSegments: 4,
  curveSegments: 10,
});

// The folded ends of a candy wrapper, with alternating strawberry and vanilla panels.
const wrapper = new T.CylinderGeometry(0.18, 0.034, 0.28, 12).toNonIndexed();
const wrapperColors: number[] = [];
for (let i = 0; i < wrapper.attributes.position.count; i++) {
  if (Math.floor(i / 6) % 2) wrapperColors.push(1, 0.35, 0.56);
  else wrapperColors.push(1, 0.98, 0.93);
}
wrapper.setAttribute('color', new T.Float32BufferAttribute(wrapperColors, 3));
wrapper.translate(0, 0.14, 0);
const wrapperPaint = candy('#ffffff', 0.66).clone();
wrapperPaint.vertexColors = true;

// A single tapered strip follows the actual velocity. Its width faces the
// viewer, independently of the spinning toys and the direction of the camera.
const strip = new T.PlaneGeometry(1, 1).translate(0, -0.5, 0);
strip.attributes.position.setX(2, -0.04);
strip.attributes.position.setX(3, 0.04);
function ribbon(stripes: string[], twist = false) {
  const map = drawTexture(120, 240, (c) => {
    const width = 120 / stripes.length;
    if (twist) c.transform(1, 0, -0.75, 1, 0, 0);
    for (let i = 0; i < stripes.length * (twist ? 3 : 1); i++) {
      c.fillStyle = stripes[i % stripes.length];
      c.fillRect(i * width, 0, width + 1, 240);
    }
    c.resetTransform();
    const fade = c.createLinearGradient(0, 0, 0, 240);
    fade.addColorStop(0, '#fff');
    fade.addColorStop(0.5, '#fffc');
    fade.addColorStop(1, '#fff0');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = fade;
    c.fillRect(0, 0, 120, 240);
  });
  const m = new T.MeshBasicMaterial({ map, transparent: true, side: T.DoubleSide, depthWrite: false });
  m.forceSinglePass = true;
  return m;
}
const ribbons = [
  ribbon(['#ff466a', cream, '#ff466a', cream, '#ff466a', cream], true),
  ribbon(['#ffce59', '#fffad2', '#ff8bb3', '#fffad2', '#ffce59']),
  ribbon(['#994aff', '#ff75d3', '#ffdeff', '#ff75d3', '#994aff']),
  ribbon(rainbow),
];
const forward = new T.Vector3(),
  side = new T.Vector3(),
  normal = new T.Vector3();
const basis = new T.Matrix4();

class Comet {
  private catchingUp = false;
  readonly node = new T.Group();
  private face = group(this.node);
  private toy: T.Mesh;
  private trinkets: T.Mesh[] = [];
  private band!: T.Mesh;
  private tail: T.Mesh;
  private prev = new T.Vector3();
  private distance = 0;
  private emitted = 0;

  constructor(readonly style: Style) {
    this.toy = heart(this.face, 0.72, paints[style], 1);
    place(this.face, new T.Sprite(glowMaterial), 0, 0, -0.24).scale.setScalar(1.75);
    this.tail = place(this.node, new T.Mesh(strip, ribbons[style]));
    const gold = candy('#ffca28', 0.7);
    if (style === Style.Cupid) {
      this.band = place(this.face, new T.Mesh(haloGeo, gold), 0, 0.46);
      for (const sign of [-1, 1]) {
        const wing = place(this.face, new T.Mesh(wingGeo, candy(cream)), sign * 0.22, 0, -0.09);
        wing.scale.x = sign;
        this.trinkets.push(wing);
      }
    } else if (style === Style.Orbit) {
      this.band = place(this.face, new T.Mesh(orbitGeo, gold));
      for (const color of moons) {
        const moon = place(this.face, new T.Mesh(smallHeart, candy(color, 0.85)));
        moon.scale.setScalar(0.235);
        this.trinkets.push(moon);
      }
    } else if (style === Style.Rainbow) {
      for (const sign of [-1, 1]) {
        this.trinkets.push(place(this.face, new T.Mesh(smallSpark, gold), sign * 0.406, sign * 0.25, 0.08));
      }
      place(this.toy, new T.Mesh(smallSpark, candy('#fff6b2', 0.7)), 0, 0.015, 0.257).scale.setScalar(0.4);
    } else {
      for (const sign of [-1, 1]) {
        const twist = place(this.toy, new T.Mesh(wrapper, wrapperPaint), sign * 0.4, 0.085);
        twist.rotation.set(0, 0, (-sign * Math.PI) / 2, 'ZYX');
        twist.scale.setScalar(1.32);
        this.trinkets.push(twist);
      }
    }
  }

  private animate(t: number) {
    if (this.style === Style.Cupid) {
      this.band.position.y = 0.46 + 0.034 * Math.cos(t * 17);
      this.band.rotation.set(1.27, 0.13 * Math.sin(t * 9), 0);
      const flap = -0.17 + 0.49 * Math.sin(t * 24);
      this.trinkets[0].rotation.z = -flap;
      this.trinkets[1].rotation.z = flap;
    } else if (this.style === Style.Orbit) {
      this.band.rotation.set(1.01, 0, 0.46 * Math.sin(t * 5), 'ZXY');
      for (let i = 0; i < 3; i++) {
        const a = t * 12 + (i * 2 * Math.PI) / 3;
        const moon = this.trinkets[i];
        moon.position.set(0.55 * Math.cos(a), 0.55 * Math.sin(a), 0).applyQuaternion(this.band.quaternion);
        moon.rotation.z = 0.36 * Math.cos(a);
      }
    } else if (this.style === Style.Rainbow) {
      this.trinkets[0].scale.setScalar(0.25 + 0.09 * Math.sin(20 * t));
      this.trinkets[1].scale.setScalar(0.25 - 0.09 * Math.sin(20 * t));
    } else {
      this.trinkets[0].rotation.y = t * 7;
      this.trinkets[1].rotation.y = -t * 7;
    }
  }

  update(shot: Shot, camera: T.Camera, t: number, dt: number, lag: number, fx: Effects, first: boolean) {
    const p = this.node.position;
    at.position.set(shot.x + shot.vx * lag, shot.y + shot.vy * lag, shot.z + shot.vz * lag);
    if (first) {
      this.distance = this.emitted = 0;
      p.copy(at.position);
    }
    // When a confirmation arrives behind its preview, let the server
    // projectile catch up along its path instead of reversing the trail.
    if (first) this.catchingUp = false;
    if (shot.preview) this.catchingUp = true;
    if (this.catchingUp && !shot.preview) {
      forward.set(shot.vx, shot.vy, shot.vz).normalize();
      const gap = forward.dot(p) - forward.dot(at.position);
      if (gap > 0) at.position.addScaledVector(forward, gap);
      else this.catchingUp = false;
    }
    this.prev.copy(p);
    p.lerp(at.position, 1 - Math.exp(-dt * 45));
    this.face.quaternion.copy(camera.quaternion);
    this.toy.rotation.set(0.12, 0.34 * Math.sin(t * 12), Math.sin(t * 9 + shot.id) * 0.28);
    this.toy.scale.setScalar(0.73 + 0.055 * Math.cos(t * 13));
    this.animate(t);
    this.distance += p.distanceTo(this.prev);
    this.tail.visible = this.distance > 0.01;
    if (!this.tail.visible) return;
    forward.set(shot.vx, shot.vy, shot.vz).normalize();
    normal.subVectors(camera.position, p);
    side.crossVectors(forward, normal);
    if (side.lengthSq() < 0.0001) side.set(1, 0, 0).applyQuaternion(camera.quaternion);
    side.normalize();
    normal.crossVectors(side, forward).normalize();
    this.tail.quaternion.setFromRotationMatrix(basis.makeBasis(side, forward, normal));
    const rainbowShot = this.style === Style.Rainbow;
    this.tail.scale.set(rainbowShot ? 0.56 : 0.31, Math.min(this.distance, rainbowShot ? 5 : 3.7), 1);

    // Emit by distance, not frame count. Cap catch-up after a packet stall.
    const spacing = 0.47;
    const n = Math.floor(this.distance / spacing);
    for (let i = Math.max(this.emitted + 1, n - 5); i <= n; i++) {
      const sign = i % 2 ? 1 : -1;
      at.position.copy(p).addScaledVector(forward, i * spacing - this.distance);
      if (this.style === Style.Orbit) {
        at.position.addScaledVector(side, Math.cos(i) * 0.36).addScaledVector(normal, Math.sin(i) * 0.36);
        fx.puff(at.position, 2, moons[i % 3], 0.19, 0.32, 0, 0.55);
      } else if (this.style === Style.Cupid) {
        at.position.addScaledVector(side, sign * 0.39);
        fx.puff(at.position, i % 3 ? 1 : 2, i % 3 ? cream : palette[shot.color], 0.23, 0.36, 0, 0.9);
      } else if (rainbowShot) {
        at.position.addScaledVector(side, sign * 0.36);
        fx.puff(at.position, 1, i % 3 ? '#ffe337' : cream, 0.24, 0.31, random() * 2, random() * 3, random() * 2);
      } else {
        at.position.addScaledVector(side, sign * 0.22);
        fx.puff(
          at.position,
          i % 2 ? 3 : 0,
          i % 3 ? palette[shot.color] : cream,
          0.16,
          0.28,
          random() * 3,
          1,
          random() * 3,
          6
        );
      }
    }
    this.emitted = n;
  }
}

type Spark = {
  p: T.Vector3;
  v: T.Vector3;
  angle: number;
  size: number;
  time: number;
  life: number;
  kind: number;
  color: T.Color;
  gravity: number;
};
type Ring = { mesh: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>; time: number; size: number };

export class Effects {
  private particles: Spark[] = [];
  private reserve: Spark[] = [];
  private batches: T.InstancedMesh[] = [];
  private shots = new Map<number, Comet>();
  private freeShots: Comet[][] = paints.map(() => []);
  private rings: Ring[] = [];
  private node: T.Group;
  private count = 0;
  constructor(scene: T.Scene) {
    this.node = group(scene);
    const shapes = [new T.SphereGeometry(0.5, 8, 6), smallSpark, smallHeart, new T.BoxGeometry(0.58, 1, 0.13)];
    for (const geo of shapes) {
      const m = new T.InstancedMesh(geo, candy('#ffffff', 0.35), 350);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.count = 0;
      m.frustumCulled = false;
      this.node.add(m);
      this.batches.push(m);
    }
  }
  private live = new Set<number>();
  private recycle(s: Comet, id: number) {
    s.node.removeFromParent();
    this.shots.delete(id);
    this.freeShots[s.style].push(s);
  }
  clear() {
    this.shots.forEach((s, id) => this.recycle(s, id));
    this.reserve.push(...this.particles);
    this.particles.length = 0;
    this.rings.forEach((r) => {
      r.mesh.removeFromParent();
      r.mesh.material.dispose();
    });
    this.rings.length = 0;
    this.batches.forEach((b) => (b.count = 0));
  }
  puff(p: Point, kind: number, color: string, size: number, life: number, vx = 0, vy = 0, vz = 0, gravity = 0) {
    if (this.particles.length >= 600) return;
    const o = this.reserve.pop() ?? ({ p: new T.Vector3(), v: new T.Vector3(), color: new T.Color() } as Spark);
    o.kind = kind;
    o.size = size;
    o.angle = random() * 2;
    o.time = 0;
    o.life = life;
    o.gravity = gravity;
    o.p.set(p.x, p.y, p.z);
    o.v.set(vx, vy, vz);
    o.color.set(color).convertLinearToSRGB();
    this.particles.push(o);
  }
  bounce(p: Point, boost: boolean) {
    const mesh = place(this.node, new T.Mesh(ringGeometry, ringMaterial.clone()), p.x, p.y + 0.06, p.z);
    mesh.rotation.x = -Math.PI / 2;
    this.rings.push({ mesh, time: 0, size: boost ? 5 : 2.64 });
    if (boost)
      for (let i = 0; i < 18; i++) {
        this.puff(
          p,
          1,
          i % 2 ? '#ffdd36' : '#fffbea',
          0.33,
          0.84,
          random() * 4,
          3 + Math.random() * 7,
          random() * 4,
          10
        );
      }
  }
  burst(p: Point, color: number, party = false) {
    const n = party ? 56 : 15;
    for (let i = 0; i < n; i++) {
      const speed = party ? 8 : 4;
      const col = i % 3 === 0 ? palette[color] : colors[i % colors.length];
      this.puff(
        p,
        party && i % 2 ? 3 : i % 3 === 1 ? 2 : 1,
        col,
        0.11 + Math.random() * (party ? 0.39 : 0.24),
        (party ? 1.6 : 0.63) * (0.52 + Math.random() * 0.63),
        random() * speed,
        1 + Math.random() * speed,
        random() * speed,
        party ? 10 : 6
      );
    }
  }
  dance(p: Point, color: number, t: number, dt: number, size: number) {
    if (Math.random() < dt * 12) {
      const a = t * 5;
      this.puff(
        { x: p.x + Math.sin(a) * 0.97 * size, y: p.y + 1.4 * size, z: p.z + Math.cos(a) * 0.97 * size },
        Math.random() > 0.45 ? 2 : 1,
        Math.random() > 0.5 ? palette[color] : '#ffdf4b',
        0.29 * Math.sqrt(size),
        0.84,
        random(),
        1.88,
        random()
      );
    }
  }
  update(
    t: number,
    dt: number,
    camera: T.Camera,
    shots: Shot[],
    lag: number,
    party: boolean,
    me: Point & { id: string },
    previewLag?: number
  ) {
    // My projectiles keep one trail when their server IDs arrive.
    const key = (h: Shot) => (h.owner === me.id && h.serial ? -h.serial : h.id);
    this.live.clear();
    for (const h of shots) this.live.add(key(h));
    for (const [id, s] of this.shots) if (!this.live.has(id)) this.recycle(s, id);
    for (const h of shots) {
      const old = this.shots.get(key(h));
      const style = h.id % paints.length;
      const m = old || this.freeShots[style].pop() || new Comet(style);
      if (!old) {
        this.node.add(m.node);
        this.shots.set(key(h), m);
      }
      m.update(
        h,
        camera,
        t,
        dt,
        h.owner === me.id && h.preview && previewLag !== undefined ? previewLag : lag,
        this,
        !old
      );
    }
    if (party) {
      this.count += dt * 67;
      while (this.count > 1) {
        this.count--;
        this.puff(
          { x: me.x + random() * 24, y: me.y + 6 + Math.random() * 4, z: me.z + random() * 24 },
          3,
          colors[Math.floor(Math.random() * colors.length)],
          0.24,
          3.2,
          random() * 3,
          -3,
          random() * 3,
          1.14
        );
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.time += dt * 2.7;
      if (r.time >= 1) {
        r.mesh.removeFromParent();
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
      } else {
        r.mesh.scale.setScalar((0.34 + 0.66 * Math.sqrt(r.time)) * r.size);
        r.mesh.material.opacity = (1 - r.time) * 0.8;
      }
    }
    this.batches.forEach((b) => (b.count = 0));
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const o = this.particles[i];
      if ((o.time += dt) >= o.life || o.p.y < -0.1) {
        this.reserve.push(o);
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.pop();
        continue;
      }
      const mesh = this.batches[o.kind];
      if (mesh.count >= 350) continue;
      o.v.y -= o.gravity * dt;
      o.p.addScaledVector(o.v, dt);
      const r = o.time / o.life;
      at.position.copy(o.p);
      at.quaternion.copy(camera.quaternion);
      if (o.kind === 3) at.rotation.set(t * 5, o.angle + t * 8, t * 2 + o.angle);
      else at.rotateZ(o.angle * (o.kind === 1 ? 2 : 0.5) + r * 0.56);
      at.scale.setScalar(o.size * (1 - r * r));
      at.updateMatrix();
      mesh.setMatrixAt(mesh.count, at.matrix);
      mesh.setColorAt(mesh.count++, o.color);
    }
    for (const m of this.batches)
      if (m.count) {
        // Upload only the occupied prefix of each pooled particle buffer.
        m.instanceMatrix.updateRange.count = m.count * 16;
        m.instanceColor!.updateRange.count = m.count * 3;
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor!.needsUpdate = true;
      }
  }
}
