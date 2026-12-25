import { seal, axolotl, manta, penguin, moonBear, otter } from './polar';
import * as T from 'three';
import { CloudAngel } from './angel';
import { RocketPup } from './rocket';
import { cream, group, ink, Scenery, smallSpark } from './art';
import { islands, skyLayout, type SkyTargets } from './targets';
import { skyWhale, kittenShip, cloudCastle } from './islands';

// Three bright points anchor the heart. Fainter stars trace the two arcs.
function heartConstellation(parent: T.Group) {
  const heart = group(parent);
  const arc = [
    [0, 0.55],
    [-0.42, 0.88],
    [-0.81, 0.77],
    [-1, 0.41],
    [-0.86, -0.09],
    [-0.52, -0.47],
    [0, -0.98],
    [0.57, -0.44],
    [0.92, 0.02],
    [1, 0.44],
    [0.77, 0.81],
    [0.39, 0.89],
  ].map(([x, y]) => new T.Vector3(x, y, 0));
  const stroke = new T.LineBasicMaterial({
    color: '#ffbbf4',
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  heart.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(arc), stroke));
  const lights = new Scenery();
  arc.forEach(({ x, y }, i) => {
    const anchor = i === 1 || i === 6 || i === 11;
    const size = anchor ? 0.47 : 0.23 + 0.06 * (i % 2);
    lights.add(smallSpark, anchor ? '#fff8ac' : '#ffe1f4', x, y, 0, size * 0.78, size, size);
  });
  lights.finish(heart);
  return heart;
}

// A sleepy, sherbet-coloured Saturn with a tilted pair of candy rings.
function dreamPlanet(parent: T.Group) {
  const planet = group(parent);
  const sphere = new T.SphereGeometry(1, 40, 28);
  const toys = new Scenery();
  const bead = new T.SphereGeometry(1, 14, 10);
  toys.add(sphere, '#ffb669', 0, 0, 0);
  const smile = new T.TorusGeometry(1, 0.135, 8, 18, Math.PI);
  for (const sign of [-1, 1]) {
    toys.add(smile, ink, sign * 0.358, 0.038, 0.94, 0.119, 0.079, 0.112, 0, sign * 0.38, Math.PI);
    toys.add(bead, '#ff7393', sign * 0.49, -0.128, 0.858, 0.118, 0.052, 0.041, 0.13, sign * 0.5);
  }
  toys.add(smile, ink, 0, -0.085, 1, 0.078, 0.065, 0.08, 0, 0, Math.PI);
  const orbit = group(planet);
  orbit.rotation.set(0.37, 0, 0.29, 'ZXY');
  const stripe = new T.TorusGeometry(1, 0.055, 10, 64).rotateX(Math.PI / 2);
  const rings = new Scenery();
  rings.add(stripe, '#ffc9e1', 0, 0, 0, 1.36, 1.2, 1.36);
  rings.add(stripe, cream, 0, 0, 0, 1.5, 0.95, 1.5);
  rings.add(stripe, '#ff698f', 0, 0, 0, 1.64, 0.77, 1.64);
  rings.finish(orbit, 0.36);
  toys.add(bead, '#8bf1ed', 1.28, 0.95, -0.55, 0.2);
  toys.add(bead, '#fffaaf', 1.64, 1.22, -0.23, 0.075);
  toys.finish(planet, 0.075);
  return planet;
}

// The camera only culls distant geometry. Each landmark occupies the same
// coordinates from every player's point of view, even while they turn or jump.
type Island = {
  root: T.Group;
  animate?: (t: number) => void;
};
export class SkyIslands {
  private root: T.Group;
  private landmarks: Island[] = [];
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private view = new T.Frustum();
  private projection = new T.Matrix4();
  private bounds = new T.Sphere();
  private glints: T.Group;
  constructor(parent: T.Scene) {
    const root = (this.root = group(parent));
    this.landmarks = islands.map(({ kind }) => {
      switch (kind) {
        case 'seal':
          return seal(root);
        case 'axolotl':
          return axolotl(root);
        case 'manta':
          return manta(root);
        case 'penguin':
          return penguin(root);
        case 'otter':
          return otter(root);
        case 'bear':
          return moonBear(root);
        case 'angel': {
          const angel = new CloudAngel(root);
          return { root: angel.root, animate: (t) => angel.update(t) };
        }
        case 'pup': {
          const pup = new RocketPup(root);
          return { root: pup.root, animate: (t) => pup.update(t) };
        }
        case 'whale':
          return skyWhale(root);
        case 'kitten':
          return kittenShip(root);
        case 'planet':
          return { root: dreamPlanet(root) };
        case 'heart':
          return { root: heartConstellation(root) };
        case 'castle':
          return cloudCastle(root);
        default:
          throw new Error('Unknown sky island ' + kind);
      }
    });
    // The soft fog used for the court would wash out the distant faces.
    // Share a separate set of materials across all of the sky geometry.
    const materials = new Map<T.ShaderMaterial, T.ShaderMaterial>();
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || !o.material.uniforms?.parkScale) return;
      const original = o.material;
      if (!materials.has(original)) {
        const sky = original.clone();
        sky.uniforms.parkScale.value = 10;
        materials.set(original, sky);
      }
      o.material = materials.get(original);
    });

    const speck = new T.OctahedronGeometry(0.5);
    this.glints = group(root);
    // Break up the long column so a horizontal view only draws nearby stars.
    for (let layer = 0; layer < 6; layer++) {
      const stars = new Scenery();
      for (let j = 0; j < 420; j++) {
        const i = layer * 420 + j;
        const a = 2.39996 * i;
        const radius = 51 + 13 * Math.sin(i * 71.38);
        const size = 0.14 + 0.27 * (0.5 + 0.5 * Math.cos(i * 91.348));
        stars.add(
          speck,
          [cream, '#ffeba9', '#ceffff', '#ffe0ff'][i % 4],
          radius * Math.sin(a),
          27 + layer * 107 + ((i * 17.31) % 107),
          radius * Math.cos(a),
          size * 0.76,
          size,
          size,
          0,
          a
        );
      }
      stars.finish(this.glints);
    }
  }
  private reactions = new Map<number, { start: number; duration: number; rate: number }>();
  respond(index: number) {
    if (this.reduced || !islands[index] || islands[index].kind === 'whale') return;
    const now = performance.now() / 1000;
    const active = this.reactions.get(index);
    if (active && now < active.start + active.duration) {
      if (active.rate >= 1.75) return;
      // Preserve the current pose when shortening the rest of this reaction.
      const progress = (now - active.start) / active.duration;
      active.rate += 0.25;
      active.duration = 1.8 / active.rate;
      active.start = now - progress * active.duration;
    } else {
      this.reactions.set(index, { start: now, duration: 1.8, rate: 1 });
    }
  }
  hide() {
    this.reactions.clear();
    this.root.visible = false;
  }
  update(time: number, camera: T.Camera, elapsed: number, sky: SkyTargets) {
    this.root.visible = true;
    const t = this.reduced ? 0 : time;
    // Let the skyline rise with Mega Park. Keep the lower clouds reachable
    // on a giant gold launch and enough space between successive layers.
    const { size, spread, stretch } = skyLayout(elapsed);
    this.glints.scale.set(spread, size, spread);
    this.view.setFromProjectionMatrix(
      this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    );
    for (const [i, island] of this.landmarks.entries()) {
      const { root } = island,
        anchor = sky.poses[i],
        phase = i * 2.41;
      const high = anchor.polar ? 1 : size;
      const wide = anchor.polar ? stretch : spread;
      const scale = high * anchor.size * sky.sizes[i];
      root.position.set(anchor.x * wide, high * (anchor.y + 0.46 * Math.sin(t * 1.19 + phase)), anchor.z * wide);
      this.bounds.center.copy(root.position);
      this.bounds.radius = scale * anchor.radius;
      root.visible = this.view.intersectsSphere(this.bounds);
      // Three still updates world matrices throughout invisible subtrees.
      // Keep only in-view landmarks attached to the render tree.
      if (!root.visible) {
        if (root.parent) root.removeFromParent();
        continue;
      }
      if (!root.parent) this.root.add(root);
      root.scale.setScalar(scale);
      root.rotation.set(
        -0.13,
        anchor.yaw + 0.13 * Math.sin(t * 0.7 + phase),
        anchor.roll + 0.055 * Math.sin(t + phase),
        'YXZ'
      );
      const reaction = this.reactions.get(i);
      let pulse = 0;
      if (reaction) {
        const u = Math.min(1, Math.max(0, (t - reaction.start) / reaction.duration));
        pulse = Math.sin(Math.PI * u);
        if (u === 1) this.reactions.delete(i);
        if (anchor.kind === 'manta' || anchor.kind === 'penguin' || anchor.kind === 'pup') {
          root.rotation.z += Math.PI * 2 * u * u * (3 - 2 * u);
        } else if (
          anchor.kind === 'otter' ||
          anchor.kind === 'seal' ||
          anchor.kind === 'bear' ||
          anchor.kind === 'angel'
        ) {
          root.rotation.z += 0.39 * pulse * Math.sin(u * Math.PI * 6);
        } else {
          root.rotation.y += Math.PI * 2 * u * u * (3 - 2 * u);
          root.scale.multiplyScalar(1 + 0.13 * pulse * Math.sin(6 * Math.PI * u));
        }
      }
      island.animate?.(t + phase + 2 * pulse);
    }
  }
}
