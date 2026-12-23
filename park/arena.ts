import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { candy, cream, drawTexture, group, heartGeo, parkScale, place, Scenery, starGeo } from './art';
import { balloons, islands } from './targets';
import { Expansion } from './expansion';
import { EDGE, expansionProgress, isBoost, LIMIT, parkEdge, TILE, tileScale } from './protocol';

function matFabric(top: string, mid: string, edge: string, accent: string, boost: boolean) {
  const tex = drawTexture(512, 512, (c) => {
    c.translate(256, 256);
    const grad = c.createRadialGradient(-5, -25, 12, 0, 0, 327);
    grad.addColorStop(0, top);
    grad.addColorStop(0.76, mid);
    grad.addColorStop(1, edge);
    c.fillStyle = grad;
    c.fillRect(-256, -256, 512, 512);
    for (let i = 0; i < 3; i++) {
      c.strokeStyle = edge;
      c.lineWidth = 45 - i * 12;
      c.globalAlpha = 0.16;
      c.beginPath();
      c.roundRect(-221, -221, 442, 442, 37);
      c.stroke();
    }
    c.strokeStyle = accent;
    c.globalAlpha = 0.74;
    c.beginPath();
    c.roundRect(-198, -198, 396, 396, 27);
    c.setLineDash([10, 9]);
    c.lineCap = 'round';
    c.lineWidth = 3;
    c.stroke();
    c.setLineDash([]);
    c.globalAlpha = boost ? 0.96 : 0.48;
    c.beginPath();
    c.arc(0, 0, 111, 0, Math.PI * 2);
    c.lineWidth = 6;
    c.stroke();
    if (boost) {
      c.shadowColor = '#ff7823';
      c.shadowBlur = 12;
      c.lineWidth = 25;
      c.lineJoin = 'round';
      for (const y of [-54, 15]) {
        c.beginPath();
        c.moveTo(-53, y + 32);
        c.lineTo(0, y);
        c.lineTo(53, y + 32);
        c.stroke();
      }
    } else {
      c.fillStyle = accent;
      c.lineJoin = 'round';
      c.lineWidth = 12;
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const t = (Math.PI * i) / 5,
          r = i % 2 ? 43 : 76;
        c.lineTo(Math.sin(t) * r, -Math.cos(t) * r);
      }
      c.closePath();
      c.stroke();
      c.fill();
    }
    c.shadowBlur = 0;
    c.globalAlpha = 0.08;
    c.strokeStyle = cream;
    c.lineWidth = 1;
    c.beginPath();
    for (let i = -256; i < 256; i += 5) {
      c.moveTo(i, -256);
      c.lineTo(i, 256);
      c.moveTo(-256, i);
      c.lineTo(256, i);
    }
    c.stroke();
  });
  return new T.MeshBasicMaterial({ map: tex });
}

function sky(parent: T.Object3D) {
  const mesh = place(
    parent,
    new T.Mesh(
      new T.SphereGeometry(110, 36, 24),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { party: { value: 0 }, sunrise: { value: 0 }, altitude: { value: 0 }, time: { value: 0 } },
        vertexShader: `varying vec3 dir;
        void main(){
          dir=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_Position.z=gl_Position.w;
        }`,
        fragmentShader: `varying vec3 dir; uniform float party, sunrise, altitude, time;
        void main(){
          float h=normalize(dir).y;
          vec3 zenith=mix(vec3(.165,.667,1.),vec3(.382,.155,.91),party);
          vec3 horizon=mix(vec3(1.,.914,.92),vec3(1.,.59,.812),party);
          horizon=mix(horizon,vec3(1.,.815,.625),.7*sunrise);
          vec3 low=mix(vec3(.54,.79,1.),vec3(.43,.28,.84),party);
          vec3 c=mix(mix(low,horizon,smoothstep(-1.,-.16,h)),vec3(.63,.917,1.),smoothstep(-.15,.14,h)*(1.-party*.78));
          c=mix(c,zenith,smoothstep(-.012,.53,h));
          // A peach horizon gives way to violet and a mint aurora in orbit.
          if(altitude>12.) {
            vec3 n=normalize(dir);
            float dusk=smoothstep(12.,25.,altitude);
            float night=smoothstep(23.,43.,altitude);
            vec3 peach=mix(vec3(.49,.72,1.),vec3(1.,.76,.71),smoothstep(-1.,-.42,h));
            peach=mix(peach,vec3(.57,.40,.97),smoothstep(-.4,.12,h));
            vec3 space=mix(vec3(.87,.65,.94),vec3(.32,.19,.68),smoothstep(-.96,-.3,h));
            space=mix(space,vec3(.078,.044,.33),smoothstep(-.39,.18,h));
            float wave=h+.19+.115*sin(5.*n.x+3.*n.z+.44*time)+.041*sin(13.*n.z-.61*time);
            space+=vec3(.03,.39,.28)*exp(-abs(wave)*11.)*(.57+.35*sin(18.*n.x+time*.52));
            c=mix(c,mix(peach,space,night),dusk);
          }
          gl_FragColor=vec4(c,1.);
        }`,
      })
    )
  );
  mesh.renderOrder = -10;
  return mesh;
}

const sphere = new T.SphereGeometry(1, 18, 12);
const yell = '#ffce3f',
  coral = '#ff6390',
  mint = '#3fdcc7',
  grape = '#9d80ff',
  blue = '#41c3ff';
const circus = [coral, yell, mint, blue, grape];
function rainbow(parent: T.Object3D, x: number, z: number, rotation: number, r: number) {
  const arc = group(parent, x, -1.5, z);
  arc.rotation.y = rotation;
  const cols = ['#ff6186', '#ff9463', '#ffdc59', '#60dfaa', '#52cafa', '#b98bfe'];
  cols.forEach((col, i) => {
    place(arc, new T.Mesh(new T.TorusGeometry(r - i * 0.78, 0.51, 10, 68, Math.PI), candy(col, 0.17)));
  });
}

function hotAirBalloon(parent: T.Object3D, color: string, x: number, y: number, z: number) {
  const b = group(parent, x, y, z);
  const batch = new Scenery();
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    batch.add(sphere, i % 2 === 0 ? color : cream, Math.cos(a) * 1.02, 0, Math.sin(a) * 1.02, 0.66, 1.93, 0.66);
    if (i % 3 === 0)
      batch.add(
        sphere,
        '#b16f61',
        Math.cos(a) * 0.47,
        -2.12,
        Math.sin(a) * 0.47,
        0.031,
        0.75,
        0.031,
        Math.sin(a) * 0.26,
        0,
        -Math.cos(a) * 0.26
      );
  }
  batch.add(new RoundedBoxGeometry(0.95, 0.68, 0.95, 2, 0.12), '#e7904e', 0, -3.11, 0);
  batch.add(new RoundedBoxGeometry(1.06, 0.17, 1.06, 2, 0.06), yell, 0, -2.87, 0);
  batch.add(sphere, color, 0, -1.73, 0, 0.66, 0.24, 0.66);
  batch.finish(b, 0.14);
  return b;
}

export class Arena {
  readonly root: T.Group;
  private sky: ReturnType<typeof sky>;
  private mist = new T.Fog(0xd6edff, 13, 52);
  private scenery = new T.Group();
  private balloons: T.Group[] = [];
  private fences: T.Group[] = [];
  private disco: { mat: T.MeshBasicMaterial; phase: number }[] = [];
  private jogs: { tile: T.Mesh; time: number; amount: number }[] = [];
  private tiles: T.Mesh[][] = [];
  private surface: T.Group;
  private under: T.Mesh;
  private designs: T.MeshBasicMaterial[] = [];
  private expansion?: Expansion;
  constructor(scene: T.Scene) {
    this.root = group(scene);
    this.surface = group(this.root);
    this.sky = sky(scene);
    scene.fog = this.mist;
    this.floor();
    this.root.add(this.scenery);
    this.horizon();
    this.fence();
  }
  private floor() {
    const batch = new Scenery();
    this.designs = [
      matFabric('#7f9dff', '#6275e9', '#452aa7', '#bddaff', false),
      matFabric('#5acfeb', '#42b2e5', '#2265b2', '#b8f6ff', false),
      matFabric('#af94ff', '#9574e9', '#693db9', '#ead1ff', false),
      matFabric('#ffcf50', '#ffb134', '#dd5b35', '#fffbea', true),
    ];
    const matShape = new T.PlaneGeometry(TILE, TILE, 12, 12).rotateX(-Math.PI / 2);
    this.under = place(
      this.surface,
      new T.Mesh(new T.PlaneGeometry(2 * EDGE, 2 * EDGE), new T.MeshBasicMaterial({ color: 0x534cae })),
      0,
      -0.45
    );
    this.under.rotation.x = -Math.PI / 2;
    const pad = new RoundedBoxGeometry(4.97, 0.6, 0.67, 3, 0.244);
    const clasp = new RoundedBoxGeometry(0.78, 0.58, 0.78, 3, 0.214);
    for (let i = -LIMIT; i <= LIMIT; i++) {
      this.tiles[i] = [];
      for (let j = -LIMIT; j <= LIMIT; j++) {
        const x = i * TILE,
          z = j * TILE;
        const kind = isBoost(i, j) ? 3 : (i + j) % 2 === 0 ? 0 : i % 2 ? 2 : 1;
        const mat = this.designs[kind].clone();
        const m = place(this.surface, new T.Mesh(matShape, mat), x, 0, z);
        this.disco.push({ mat, phase: Math.hypot(i, j) * 2.35 });
        this.tiles[i][j] = m;
      }
    }
    for (let i = 0; i <= 9; i++)
      for (let j = 0; j <= 9; j++) {
        const x = -EDGE + i * TILE,
          z = -EDGE + j * TILE;
        const tint = i % 2 ? '#ff739f' : '#67e7dc',
          cross = j % 2 ? '#ffc053' : '#ff98be';
        if (i < 9) batch.add(pad, cross, x + 2.5, -0.12, z);
        if (j < 9) batch.add(pad, tint, x, -0.12, z + 2.5, 1, 1, 1, 0, Math.PI / 2);
        batch.add(clasp, '#fff5df', x, -0.073, z);
        batch.add(sphere, (i + j) % 2 === 0 ? coral : yell, x, 0.214, z, 0.143, 0.038, 0.143);
      }
    batch.finish(this.surface, 0.21);
  }
  // The lobby dancers land on the centre vertex of an odd-by-odd mat grid.
  matHeight(x: number, z: number) {
    const tile = this.tiles[Math.round(x / TILE)]?.[Math.round(z / TILE)];
    if (!tile) return 0;
    const positions = tile.geometry.attributes.position;
    return positions.getY((positions.count - 1) / 2);
  }
  bounce(x: number, z: number, amount: number) {
    const pitch = TILE * this.surface.scale.x;
    const i = Math.round(x / pitch),
      j = Math.round(z / pitch);
    const tile = this.tiles[i]?.[j];
    if (!tile) return this.expansion?.bounce(i, j, amount);
    const current = this.jogs.find((j) => j.tile === tile);
    if (current) {
      current.time = 0;
      current.amount = amount;
      return;
    }
    // Allocate a flexible surface only for pads a player actually visits.
    if (!tile.userData.flex) {
      tile.geometry = tile.geometry.clone();
      tile.userData.flex = true;
    }
    this.jogs.push({ tile, time: 0, amount });
  }
  private horizon() {
    let seed = 3134;
    const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const clouds = new Scenery();
    for (let i = 0; i < 56; i++) {
      const t = i * 0.73,
        r = 38 + rng() * 14;
      const x = Math.sin(t) * r,
        z = Math.cos(t) * r;
      const y = i % 3 === 1 ? 4 + rng() * 12 : -5 + rng() * 7;
      const a = 0.7 + rng() * 0.97;
      for (let k = -2; k <= 2; k++) {
        const dx = k * a * 2.15,
          h = (3.41 - Math.abs(k) * 0.88) * a;
        clouds.add(
          sphere,
          '#ffffff',
          x + dx * Math.cos(t),
          y - rng() * 1.2,
          z - dx * Math.sin(t),
          a * 2.45,
          h,
          a * 2.32
        );
      }
    }
    clouds.finish(this.scenery, 0);
    const hills = new Scenery();
    for (let i = 0; i < 47; i++) {
      const t = (i * Math.PI * 2) / 47,
        r = 32 + rng() * 11;
      const x = Math.sin(t) * r,
        z = Math.cos(t) * r;
      const h = 3 + rng() * 9,
        w = 1.1 + rng() * 2.7;
      hills.add(sphere, ['#70e0c6', '#ccbcff', '#6adbf2', '#ffaccb', '#a0f1d6'][i % 5], x, -4, z, w, h, w);
      for (let j = 0; j < 3; j++)
        hills.add(
          sphere,
          cream,
          x + Math.sin(t + 2 * j) * w * 0.44,
          h - 4 - h * 0.095,
          z + Math.cos(t + 2 * j) * w * 0.44,
          w * 0.086,
          h * 0.028,
          w * 0.087
        );
    }
    hills.finish(this.scenery, 0.04);
    rainbow(this.scenery, 14, -29, -0.25, 13);
    rainbow(this.scenery, -16, 31, Math.PI - 0.4, 15);
    rainbow(this.scenery, 34, 7, -Math.PI / 2, 10);
    balloons.forEach(({ x, y, z }, i) => this.balloons.push(hotAirBalloon(this.root, circus[i % 5], x, y, z)));
  }
  private fence() {
    const post = new T.CylinderGeometry(0.38, 0.43, 1, 18);
    const rail = new RoundedBoxGeometry(5.03, 0.48, 0.65, 2, 0.22);
    const flag = new T.ConeGeometry(0.423, 1.04, 3, 1, false, Math.PI / 2);
    flag.rotateZ(Math.PI);
    const string = new T.CylinderGeometry(0.046, 0.046, 1, 5);
    const straight = new T.Vector3(0, 1, 0);
    for (let side = 0; side < 4; side++) {
      const batch = new Scenery();
      const r = (side * Math.PI) / 2,
        cs = Math.cos(r),
        sn = Math.sin(r);
      const coords = (u: number, y: number, d = EDGE + 0.22): [number, number, number] => [
        u * cs - d * sn,
        y,
        -u * sn - d * cs,
      ];
      for (let i = 0; i <= 9; i++) {
        const u = -EDGE + 5 * i,
          col = circus[i % 5],
          high = i % 3 === 0;
        if (i < 9) {
          for (let k = 0; k < 3; k++)
            batch.add(
              rail,
              k === 2 ? cream : k === 1 ? col : grape,
              ...coords(u + 2.5, 0.4 * k - 0.07),
              1,
              1,
              1,
              0,
              r
            );
        }
        const h = high ? 5 : 1.65;
        if (i === 9) continue;
        batch.add(post, col, ...coords(u, h * 0.5 - 0.22), 1, h, 1);
        for (let k = 0; k < (high ? 4 : 1); k++)
          batch.add(post, cream, ...coords(u, 1.18 + k * 0.88), 1.08, 0.18, 1.08);
        batch.add(sphere, high ? yell : cream, ...coords(u, h - 0.22), 0.437);
        if (high) {
          batch.add(
            i % 2 ? starGeo : heartGeo,
            i % 2 ? yell : coral,
            ...coords(u, h + 0.68),
            1.77,
            1.77,
            1.77,
            0,
            r,
            -0.15
          );
          const cable = (t: number) => new T.Vector3(...coords(u + 15 * t, 4.62 - 1.35 * Math.sin(Math.PI * t)));
          for (let k = 0; k < 15; k++) {
            const start = cable(k / 15),
              end = cable((k + 1) / 15),
              len = start.distanceTo(end);
            const mid = start.clone().lerp(end, 0.5);
            const slope = new T.Euler().setFromQuaternion(
              new T.Quaternion().setFromUnitVectors(straight, end.sub(start).normalize()),
              'YXZ'
            );
            batch.add(string, cream, mid.x, mid.y, mid.z, 1, len + 0.02, 1, slope.x, slope.y, slope.z);
            if (k > 0 && k < 14)
              batch.add(flag, circus[(k + i) % 5], mid.x, mid.y - 0.51, mid.z, 1.18, 1, 1, 0, r, (k - 7) * 0.04);
          }
        }
      }
      const section = group(this.root);
      this.fences.push(section);
      batch.finish(section, 0.25);
    }
  }
  update(
    t: number,
    dt: number,
    camera: T.Camera,
    party: boolean,
    elapsed = -1,
    jumpHeight = 0,
    sizes?: number[]
  ) {
    const edge = parkEdge(elapsed);
    const scale = edge / EDGE;
    if (elapsed >= 0 && !this.expansion) {
      this.expansion = new Expansion(this.surface, [
        ...this.designs,
        matFabric('#ff9ed1', '#ee70b2', '#c23984', '#ffe4ee', false),
        matFabric('#78ecda', '#31caba', '#168ead', '#e3fff2', false),
      ]);
    }
    // Stretch the original and newly unfolding mats together, including
    // their padding and flex depth. The backing also grows with row count.
    const stretch = tileScale(elapsed);
    this.surface.scale.setScalar(stretch);
    this.under.scale.setScalar(scale / stretch);
    this.scenery.scale.setScalar(scale);
    for (const fence of this.fences) fence.scale.setScalar(scale);
    // Hide the side between the camera and the bunny when backing up to a rail.
    const { x, z } = camera.position;
    // Keep the out-of-bounds scenery behind the camera arm, even when
    // a very large bunny backs into a corner with the camera zoomed out.
    const reach = Math.min(1, (edge - 2.5 * scale) / Math.max(1, Math.hypot(x, z)));
    this.scenery.position.set(x * (1 - reach), 0, z * (1 - reach));
    this.fences[0].visible = z > -edge;
    this.fences[1].visible = x > -edge;
    this.fences[2].visible = z < edge;
    this.fences[3].visible = x < edge;
    // Keep the mat colours legible when looking down from above the balloons.
    const altitude = Math.max(0, camera.position.y - 7);
    parkScale.value = scale + Math.max(0, altitude - 20) * 0.01;
    this.mist.near = 13 * scale + altitude * 0.94;
    this.mist.far = 52 * scale + altitude * 1.11;
    this.sky.material.uniforms.altitude.value = jumpHeight;
    this.sky.material.uniforms.time.value = t;
    this.sky.position.copy(camera.position);
    this.sky.scale.setScalar(scale);
    this.sky.material.uniforms.sunrise.value = Math.sin(Math.PI * expansionProgress(elapsed)) ** 2;
    const u = this.sky.material.uniforms.party;
    u.value += ((party ? 1 : 0) - u.value) * (1 - Math.exp(-dt * 3));
    this.expansion?.update(t, dt, elapsed, u.value);
    if (u.value > 0.001 || party) {
      // Ripples of light move out from the centre on each beat.
      for (const { mat, phase } of this.disco) {
        const energy = u.value * (0.5 + 0.5 * Math.cos(2 * Math.PI * t - phase));
        mat.color.setRGB(1 + energy * 1.4, 1 - energy * 0.34, 1 + energy * 0.32);
      }
    }
    this.balloons.forEach((b, i) => {
      const { x, y, z } = balloons[i];
      b.position.set(x * scale, (y + Math.sin(t * 0.61 + i) * 0.64) * scale, z * scale);
      b.scale.setScalar(scale * (sizes?.[islands.length + i] ?? 1));
    });
    for (let i = this.jogs.length - 1; i >= 0; i--) {
      const j = this.jogs[i];
      j.time += dt;
      const attr = j.tile.geometry.attributes.position;
      const d = j.time >= 0.36 ? 0 : -0.43 * j.amount * Math.cos(j.time * 19) * Math.exp(-j.time * 9);
      for (let k = 0; k < attr.count; k++)
        attr.setY(k, d * Math.max(0, 1 - (attr.getX(k) ** 2 + attr.getZ(k) ** 2) / 5) ** 2);
      attr.needsUpdate = true;
      if (!d) this.jogs.splice(i, 1);
    }
  }
}
