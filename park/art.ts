import * as T from 'three';

export const palette = ['#ff4979', '#419bff', '#ffb324', '#33d6ac', '#a57bff', '#ff7547', '#3dcbe9', '#ec70c9'];
export const names = ['Berry', 'Sky', 'Honey', 'Mint', 'Lilac', 'Peach', 'Splash', 'Petal'];
export const cream = '#fffaf3';
export const ink = '#382336';
export const parkScale = { value: 1 };

// All toys use the same view-space softboxes. Mix in display space for stable
// candy colours from dawn to disco, with cool bounce light under each shape.
const paints = new Map<string, T.ShaderMaterial>();
export function candy(color: string, gloss = 0.1) {
  const key = color + gloss;
  if (paints.has(key)) return paints.get(key)!;
  const material = new T.ShaderMaterial({
    uniforms: {
      parkScale,
      paint: { value: new T.Vector4(...new T.Color(color).convertLinearToSRGB().toArray(), gloss) },
    },
    vertexShader: `
      uniform float parkScale;
      varying vec3 vN,tint;
      varying float mist;
      void main() {
        vec4 p=vec4(position,1.);
        vec3 n=normal;
        tint=vec3(1.);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          mat3 m = mat3(instanceMatrix);
          n=m*(n / vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
        #endif
        #ifdef USE_INSTANCING_COLOR
          tint=instanceColor;
        #endif
        #ifdef USE_COLOR
          tint*=color;
        #endif
        vN=normalMatrix*n;
        vec4 mv=modelViewMatrix*p;
        mist=clamp(((-mv.z-max(0.,cameraPosition.y-7.)*.86)/parkScale-12.)*.014,0.,.80);
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader: `
      uniform vec4 paint;
      varying vec3 vN,tint;
      varying float mist;
      void main(){
        vec3 N=normalize(vN);
        float light=dot(N,normalize(vec3(-.48,.8,.54)));
        float edge=pow(max(0.,1.-abs(N.z)),2.);
        float shade=1.-smoothstep(-.94,.87,light);
        vec3 pigment = paint.rgb * tint;
        vec3 diffuse = pigment * (vec3(1.0,.995,.99) - vec3(.32,.37,.241)*shade) + shade*vec3(.05,.024,.079);
        float key = smoothstep(.48,1.,light)*.15;
        vec3 sun = mix(diffuse,vec3(1.,.98,.88),key);
        float back = smoothstep(.12,1.,dot(N,normalize(vec3(.77,.52,-.4))));
        vec3 bounce = vec3(.14,.078,.06)*smoothstep(.78,1.,-N.y);
        vec3 rim = back*vec3(.27,.26,.21)+edge*vec3(.116,.11,.16);
        float hi=max(0.,dot(N,normalize(vec3(-.46,.59,.7))));
        float hi2=max(0.,dot(N,normalize(vec3(.57,.76,.32))));
        float spec=paint.w*(pow(hi,17.)*.25+smoothstep(.964,.992,hi)*.65+pow(hi2,34.)*.84);
        vec3 lit=sun+bounce+rim;
        if (spec>0.005) lit = min(lit+vec3(spec),vec3(1.));
        vec3 fogged=lit*(1.-mist)+vec3(.88,.91,1.)*mist;
        gl_FragColor=vec4(fogged,1.);
      }
    `,
  });
  paints.set(key, material);
  return material;
}

const ballShape = new T.SphereGeometry(1, 36, 24);
const smallBall = new T.SphereGeometry(1, 16, 12);
export function place<TObj extends T.Object3D>(parent: T.Object3D, node: TObj, x = 0, y = 0, z = 0): TObj {
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  return place(parent, new T.Group(), x, y, z);
}
export function oval(
  parent: T.Object3D,
  color: string,
  x: number,
  y: number,
  z: number,
  a: number,
  b = a,
  c = a,
  gloss = 0.08
) {
  const o = place(parent, new T.Mesh(a < 0.13 ? smallBall : ballShape, candy(color, gloss)), x, y, z);
  o.scale.set(a, b, c);
  return o;
}

export function drawTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export function softSpot(stops: number[]) {
  return drawTexture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach((a, i) => g.addColorStop(i / (stops.length - 1), 'rgba(255,255,255,' + a + ')'));
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
// Inflate each half of a Bézier outline around its centre like a foil balloon.
function pillow(outline: T.Shape, radius: number, fullness: number, segments = 112, layers = 24) {
  const points = outline.getSpacedPoints(segments).slice(0, -1);
  const positions: number[] = [],
    ids: number[] = [];
  const n = points.length;
  for (let i = 0; i <= layers; i++) {
    const angle = (Math.PI * i) / layers,
      scale = Math.sin(angle);
    for (const p of points) {
      positions.push(scale * p.x, scale * p.y, radius * Math.cos(angle) * (1 + fullness * scale * p.y));
    }
    if (i === 0) continue;
    for (let j = 0; j < n; j++) {
      const k = i * n + j,
        l = i * n + ((j + 1) % n);
      ids.push(k - n, k, l, k - n, l, l - n);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setIndex(ids);
  g.computeVertexNormals();
  return g;
}
const heartShape = new T.Shape();
heartShape.moveTo(0, 0.307);
heartShape.bezierCurveTo(-0.265, 0.645, -0.692, 0.347, -0.46, -0.051);
heartShape.bezierCurveTo(-0.36, -0.215, -0.087, -0.435, -0.042, -0.468);
heartShape.quadraticCurveTo(0, -0.501, 0.042, -0.468);
heartShape.bezierCurveTo(0.087, -0.435, 0.36, -0.215, 0.46, -0.051);
heartShape.bezierCurveTo(0.692, 0.347, 0.265, 0.645, 0, 0.307);
export const heartGeo = pillow(heartShape, 0.26, 0.25);
export const smallHeart = pillow(heartShape, 0.26, 0.25, 32, 8);
export const smallSpark = pillow(starShape(4, 0.14), 0.132, 0, 24, 6);
export function heart(parent: T.Object3D, size: number, color = '#ff275b', gloss = 0.88) {
  const m = place(parent, new T.Mesh(heartGeo, candy(color, gloss)));
  m.scale.setScalar(size);
  return m;
}
function starShape(count: number, inner: number) {
  const pts: T.Vector2[] = [];
  for (let i = 0; i < count * 2; i++) {
    const rad = i % 2 ? inner : 0.55,
      t = (i * Math.PI) / count;
    pts.push(new T.Vector2(-Math.sin(t) * rad, Math.cos(t) * rad));
  }
  const shape = new T.Shape();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i],
      prev = pts[(i + pts.length - 1) % pts.length],
      next = pts[(i + 1) % pts.length];
    const s = new T.Vector2().lerpVectors(p, prev, 0.28),
      e = new T.Vector2().lerpVectors(p, next, 0.28);
    if (!i) shape.moveTo(s.x, s.y);
    else shape.lineTo(s.x, s.y);
    shape.quadraticCurveTo(p.x, p.y, e.x, e.y);
  }
  shape.closePath();
  return shape;
}
export const starGeo = pillow(starShape(5, 0.285), 0.174, 0);
export const twinkleGeo = pillow(starShape(4, 0.14), 0.132, 0);
export function star(parent: T.Object3D, size: number, color = '#ffce37', four = false) {
  const m = place(parent, new T.Mesh(four ? twinkleGeo : starGeo, candy(color, 0.46)));
  m.scale.setScalar(size);
  return m;
}

// Batch repeating scenery, preserving the highlights of individual toys.
export class Scenery {
  private types = new Map<T.BufferGeometry, { matrix: T.Matrix4; color: T.Color }[]>();
  private dummy = new T.Object3D();
  add(
    geo: T.BufferGeometry,
    col: string,
    x: number,
    y: number,
    z: number,
    a = 1,
    b = a,
    c = a,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    const d = this.dummy;
    d.position.set(x, y, z);
    d.scale.set(a, b, c);
    d.rotation.set(rx, ry, rz, 'YXZ');
    d.updateMatrix();
    if (!this.types.has(geo)) this.types.set(geo, []);
    this.types.get(geo)!.push({ matrix: d.matrix.clone(), color: new T.Color(col).convertLinearToSRGB() });
  }
  finish(parent: T.Object3D, gloss = 0.16) {
    for (const [geo, items] of this.types) {
      const m = new T.InstancedMesh(geo, candy('#ffffff', gloss), items.length);
      items.forEach(({ matrix, color }, i) => {
        m.setMatrixAt(i, matrix);
        m.setColorAt(i, color);
      });
      parent.add(m);
    }
  }
}
