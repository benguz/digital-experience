import * as T from 'three';
import { parkScale, candy, group, ink, oval, place, smallHeart, softSpot, star } from './art';
import { STARS, tileScale } from './protocol';

// An oval circlet wraps the roots of both ears. Sweep a closed, bevelled
// profile around it so the inside still reads as gold during a flip.
function crownGeometry() {
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const tint = new T.Color();
  function vertex(x: number, y: number, z: number, color: string) {
    vertices.push(x, y, z);
    tint.set(color).convertLinearToSRGB().toArray(colors, colors.length);
  }
  const segments = 128;
  const gold = '#ffba22',
    rim = '#ffe668',
    amber = '#d67a13';
  const pearl = new T.SphereGeometry(1, 12, 8);
  function jewel(
    shape: T.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w
  ) {
    const start = vertices.length / 3;
    const point = new T.Vector3();
    for (let i = 0; i < shape.attributes.position.count; ++i) {
      point.fromBufferAttribute(shape.attributes.position, i);
      vertex(x + w * point.x, y + h * point.y, z + d * point.z, color);
    }
    for (const index of shape.index!.array) indices.push(start + index);
  }

  // Eight scallops, with taller points over the two heart settings.
  for (let i = 0; i < segments; ++i) {
    const theta = (2 * Math.PI * i) / segments;
    const x = Math.sin(theta),
      z = Math.cos(theta);
    const crest = (0.5 + 0.5 * Math.cos(8 * theta)) ** 2.2;
    const top = 0.122 + crest * (0.102 + 0.064 * z ** 8);
    const flare = 0.033 + 0.041 * crest;
    const y = 0.302 + 0.029 * z * z;
    const profile: [number, number, string][] = [
      [-0.014, 0.008, amber],
      [0.012, 0, amber],
      [0.025, 0.012, gold],
      [0.025, 0.025, rim],
      [0.012, 0.037, '#ffda47'],
      [0.01, 0.042, amber],
      [0.015, 0.051, gold],
      [flare - 0.012, top - 0.038, gold],
      [flare, top - 0.012, '#ffcf2c'],
      [flare - 0.004, top, rim],
      [flare - 0.021, top, rim],
      [flare - 0.029, top - 0.012, amber],
      [-0.012, 0.061, amber],
    ];
    const n = profile.length;
    for (let k = 0; k < n; ++k) {
      const [dr, dy, color] = profile[k];
      vertex((0.421 + dr) * x, y + dy, (0.37 + dr) * z, color);
      const a = i * n,
        b = ((i + 1) % segments) * n,
        j = (k + 1) % n;
      indices.push(a + k, b + k, a + j, b + k, b + j, a + j);
    }
  }
  for (let i = 0; i < 8; ++i) {
    const x = Math.sin((i * Math.PI) / 4),
      z = Math.cos((i * Math.PI) / 4);
    const y = 0.302 + 0.029 * z * z;
    jewel(pearl, '#ffe374', x * 0.483, y + 0.223 + 0.064 * z ** 8, z * 0.432, i % 4 ? 0.032 : 0.041);
    if (i % 4 === 0) {
      jewel(smallHeart, '#fff4a1', 0, y + 0.128, z * 0.412, 0.195, 0.184, 0.112);
      jewel(smallHeart, '#ff3266', 0, y + 0.128, z * 0.428, 0.158, 0.149, 0.126);
    } else {
      jewel(pearl, '#60e5ff', x * 0.465, y + 0.108, z * 0.414, 0.032, 0.041, 0.032);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// A single shared mesh keeps the draw cost to one call per crowned bunny.
const crownShape = crownGeometry();
const crownPaint = candy('#ffffff', 0.53).clone();
crownPaint.vertexColors = true;
crownPaint.uniforms.parkScale = parkScale;

export function makeCrown(head: T.Group) {
  const crown = group(head);
  place(crown, new T.Mesh(crownShape, crownPaint));
  return crown;
}

// Apply after posing. Keep the spring in small ear motions and gently limit
// the widest dance swings before they can pass through the rear of the rim.
export function fitCrownedEars(ears: T.Group[]) {
  for (const ear of ears) {
    ear.rotation.x = 0.5 * Math.tanh(ear.rotation.x / 0.5);
    ear.rotation.z = 0.33 * Math.tanh(ear.rotation.z / 0.33);
  }
}

export class SkyStars {
  private root: T.Group;
  private tokens: T.Group[] = [];
  private sight = new T.Vector3();
  private offset = new T.Vector3();
  constructor(parent: T.Scene) {
    this.root = group(parent);
    this.root.visible = false;
    const aura = new T.SpriteMaterial({
      map: softSpot([1, 1, 0.62, 0.27, 0]),
      color: 0xffd13b,
      transparent: true,
      depthWrite: false,
      opacity: 0.53,
      blending: T.AdditiveBlending,
    });
    for (const { x, y, z } of STARS) {
      const token = group(this.root, x, y, z);
      star(token, 1.32, y > 18 ? '#ff9a2a' : '#ffca21');
      place(token, new T.Sprite(aura), 0, 0, -0.15).scale.set(2.6, 2.6, 1);
      for (const s of [-1, 1]) {
        oval(token, ink, s * 0.119, 0.032, 0.218, 0.033, 0.062, 0.024);
        oval(token, '#ff855d', s * 0.18, -0.032, 0.207, 0.047, 0.022, 0.021);
        star(token, 0.205, '#ffef70', true).position.set(s * 0.72, s * 0.25, 0);
      }
      this.tokens.push(token);
    }
  }
  hide() {
    this.root.visible = false;
  }
  update(mask: number, time: number, camera: T.Camera, player: T.Group, elapsed: number) {
    this.root.visible = true;
    const pitchScale = tileScale(elapsed);
    const size = player.scale.y;
    const sight = this.sight.subVectors(player.position, camera.position);
    sight.y += size;
    const depth = sight.length();
    sight.normalize();
    for (let i = 0; i < STARS.length; i++) {
      const o = this.tokens[i];
      const { x, y, z } = STARS[i];
      o.position.set(x * pitchScale, y + 0.132 * Math.sin(time * 3.2 + i), z * pitchScale);
      const distance = o.position.distanceTo(camera.position);
      o.visible = !(mask & STARS[i].bit) && distance > 4;
      if (!o.visible) continue;
      o.quaternion.copy(camera.quaternion);
      o.rotateY(0.33 * Math.sin(i + 2.08 * time));
      o.rotateZ(0.125 * Math.sin(time * 3 + i));
      // Keep the path to the player clear as the camera arcs past a star.
      const offset = this.offset.subVectors(o.position, camera.position);
      const along = offset.dot(sight);
      let scale = Math.min(1, (distance - 4) * 0.45);
      if (along > 0 && along < depth) {
        const clearance = offset.addScaledVector(sight, -along).length() - (0.72 * size * along) / depth;
        scale *= T.MathUtils.smoothstep(clearance, 0, 1.2);
      }
      o.visible = scale > 0.01;
      o.scale.setScalar(scale * pitchScale);
    }
  }
}
