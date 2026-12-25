import type { Prediction } from './prediction';
import { penguin } from './polar';
import { perform } from './dance';
import * as T from 'three';
import { names, palette } from './art';
import { Arena } from './arena';
import { Bunny } from './bunny';
import { Controls } from './controls';
import { Effects } from './effects';
import { Trail } from './trail';
import { aimDirection } from './aim';
import { complete } from './reveals';
import { Gallery } from './gallery';
import { SkyTargets, targets } from './targets';
import { SkyIslands } from './sky';
import { Fireworks } from './fireworks';
import { SkyStars, makeCrown, fitCrownedEars } from './stars';
import {
  GRAVITY,
  SKY_FLOOR,
  inReach,
  duetPose,
  idleHeight,
  EXPANSION_DURATION,
  expansionProgress,
  tileScale,
  DANCE_DURATION,
  PARTY_DURATION,
  SPEED,
  CROWN_GOAL,
  ALL_STARS,
  STARS,
  starCount,
  type ParkEvent,
  type State,
} from './protocol';
import { ParkSound } from './sound';

const el = (id: string) => document.getElementById(id)!;
const desired = new T.Vector3(),
  projected = new T.Vector3();
const ease = (freq: number, dt: number) => 1 - Math.exp(-freq * dt);
const angleTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

type Friend = {
  chick?: ReturnType<typeof penguin>;
  chickStart?: number;
  chickEnd?: number;
  bunny: Bunny;
  tag: HTMLElement;
  crown?: ReturnType<typeof makeCrown>;
  trail?: Trail;
};

export class Play {
  state?: State;
  id = '';
  private actors = new Map<string, Friend>();
  private received = 0;
  private start = 0;
  private aim = new T.Vector3(0, 0, -1);
  expansionElapsed = -1;
  private fireworks: Fireworks;
  private gallery?: Gallery;
  private targets = new SkyTargets();
  private sky?: SkyIslands;
  altitude = 0;
  private mega = el('mega');
  private reticle = el('reticle');
  private cameraScale = 1;
  private focus = new T.Vector3();
  private effects: Effects;
  private stars: SkyStars;
  private hue = '';
  private lastShot = 0;
  private fresh = true;
  private recordIndex = 0;
  private readonly records = [
    'New heights!',
    'Bouncy record!',
    'Up, up, up!',
    'Highest bounce!',
    'Sky high!',
    'New personal best!',
  ];
  private meter = el('progress').querySelectorAll('i');
  private boosted = false;
  constructor(
    private scene: T.Scene,
    private camera: T.PerspectiveCamera,
    private arena: Arena,
    private input: Controls,
    private sound: ParkSound,
    private toast: (msg: string, ms?: number) => void
  ) {
    this.effects = new Effects(scene);
    this.fireworks = new Fireworks(scene);
    this.stars = new SkyStars(scene);
  }
  private heightConfetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const badge = el('altitude');
    for (let i = 0; i < 10; i++) {
      const chip = document.createElement('i');
      chip.setAttribute('aria-hidden', 'true');
      chip.style.background = palette[i % palette.length];
      badge.appendChild(chip);
      const x = (i - 4.5) * 8;
      const rise = 15 + ((i * 7) % 12);
      const burst = chip.animate(
        [
          { transform: 'scale(.35)', opacity: 0 },
          { transform: `translate(${x * 0.6}px, -${rise}px) rotate(${x * 5}deg)`, opacity: 1, offset: 0.35 },
          { transform: `translate(${x}px, 11px) rotate(${x * 11}deg)`, opacity: 0 },
        ],
        { duration: 520 + (i % 3) * 55, easing: 'ease-out' }
      );
      burst.onfinish = burst.oncancel = () => chip.remove();
    }
  }
  handTarget?: string;
  begin(id: string, yaw: number) {
    this.handTarget = undefined;
    el('hands').hidden = true;
    this.clear();
    this.id = id;
    this.start = performance.now();
    this.fresh = true;
    this.input.yaw = yaw;
    this.input.pitch = 0.29;
    this.input.zoom = 6.05;
    el('hud').hidden = false;
    el('tip').hidden = false;
    el('controls').style.opacity = '1';
    this.boosted = false;
    this.lastShot = 0;
    this.resize();
  }
  clear() {
    this.actors.forEach((a) => {
      a.chick?.root.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
      });
      a.bunny.dispose();
      a.trail?.dispose();
      a.tag.remove();
    });
    this.actors.clear();
    this.effects.clear();
    this.expansionElapsed = -1;
    this.fireworks.update(-1, this.camera);
    this.mega.hidden = true;
    this.id = '';
    this.state = undefined;
    this.cameraScale = 1;
    this.aim.set(0, 0, -1);
    this.stars.hide();
    this.sky?.hide();
    this.gallery?.hide();
    el('collected').hidden = true;
    el('victory').hidden = true;
    this.altitude = 0;
    el('altitude').hidden = true;
    el('hud').hidden = true;
    el('game').classList.remove('party');
  }
  resize() {
    this.camera.fov = this.camera.aspect < 0.78 ? 70 : 56;
    this.camera.updateProjectionMatrix();
  }
  snapshot(state: State) {
    if (!this.state) {
      el('tip').textContent =
        state.reveals === undefined
          ? 'Every hit makes a bunny bigger. Three in a row make them dance!'
          : 'Hit the visitors with hearts as they bounce in!';
    }
    if (state.reveals !== undefined && state.reveals !== this.state?.reveals) {
      el('victory').hidden = state.reveals !== complete;
      const counter = el('collected');
      counter.hidden = false;
      counter.textContent = '♥  ' + state.reveals.toString(2).replace(/0/g, '').length + ' / 7';
    }
    this.state = state;
    this.received = performance.now();
    const user = state.players.find((p) => p.id === this.id);
    if (!user) return;
    let target = user.partner ? '' : undefined;
    let nearest = Infinity;
    if (target === undefined)
      for (const friend of state.players) {
        if (!inReach(user, friend)) continue;
        const gap = Math.hypot(friend.x - user.x, friend.y - user.y, friend.z - user.z);
        if (gap < nearest) {
          nearest = gap;
          target = friend.id;
        }
      }
    if (this.handTarget !== target) {
      const button = el('hands');
      button.hidden = target === undefined;
      button.textContent = user.partner ? 'Let go' : 'Hold hands';
      this.handTarget = target;
    }
    for (const [id, a] of this.actors) {
      if (!state.players.some((p) => p.id === id)) {
        a.chick?.root.traverse((o) => {
          if (o instanceof T.InstancedMesh) o.dispose();
        });
        a.bunny.dispose();
        a.trail?.dispose();
        a.tag.remove();
        this.actors.delete(id);
      }
    }
    for (const p of state.players) {
      if (!this.actors.has(p.id)) {
        const bunny = new Bunny(this.scene, p.color);
        bunny.root.position.set(p.x, p.y, p.z);
        bunny.root.scale.setScalar(p.size);
        bunny.root.rotation.y = Math.PI - p.yaw;
        const tag = document.createElement('div');
        tag.className = 'tag';
        tag.hidden = true;
        el('nametags').appendChild(tag);
        this.actors.set(p.id, { bunny, tag });
      }
      const a = this.actors.get(p.id)!;
      a.bunny.dress(p.color, p.tone);
      if (p.stars && !a.crown && starCount(p.stars) >= CROWN_GOAL) a.crown = makeCrown(a.bunny.head);
      if (p.stars === ALL_STARS) a.crown?.upgrade();
    }
    const height = user.y + (user.vy * user.vy) / (2 * GRAVITY);
    if (el('altitude').hidden !== height < 2) el('altitude').hidden = height < 2;
    const peak = Math.round(height) + ' m';
    if (el('peak').textContent !== peak) el('peak').textContent = peak;
    const num = starCount(user.stars);
    const counter = num + '/' + STARS.length;
    if (el('stars').hidden !== (num === 0)) el('stars').hidden = num === 0;
    if (el('starCount').textContent !== counter) el('starCount').textContent = counter;
    // Keep individual hits visible in the readout even on very long streaks.
    const decimals = user.size >= 14.5 ? 4 : user.size >= 11.9 ? 3 : 2;
    const size = user.size.toFixed(decimals) + '×';
    if (el('size').textContent !== size) {
      el('size').textContent = size;
      if (user.size > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el('score').animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.21)' }, { transform: 'scale(1)' }],
          { duration: 290, easing: 'ease-out' }
        );
      }
    }
    this.meter.forEach((m, i) => m.classList.toggle('full', state.party > 0 || i < state.progress));
    const partyText = state.party ? 'Party ' + Math.ceil(state.party) + 's' : 'Party';
    if (el('partyText').textContent !== partyText) el('partyText').textContent = partyText;
    el('game').classList.toggle('party', state.party > 0);
    if (this.hue !== palette[user.color]) {
      this.hue = palette[user.color];
      el('score').querySelector('svg')!.style.color = this.hue;
    }
  }
  event(e: ParkEvent) {
    const actor = this.actors.get(e.id);
    const mine = e.id === this.id;
    switch (e.kind) {
      case 'bounce': {
        if (e.power > 0.26) this.arena.bounce(e.x, e.z, e.power, e.y);
        if (e.power > 0.5) {
          this.effects.bounce(e, e.boost);
          if (mine) {
            this.sound.play(e.boost ? 'boost' : 'bounce', e.power);
            if (e.boost && !this.boosted && !this.state?.party) {
              this.toast('Super bounce!', 1080);
              this.boosted = true;
            }
          }
        }
        break;
      }
      case 'star':
        this.effects.burst(e, 2, true);
        if (mine) {
          this.sound.play('star');
          el('tip').hidden = true;
          const msg =
            e.count === STARS.length
              ? 'All nine! Rainbow forever!'
              : e.count === CROWN_GOAL
                ? 'You earned a crown!'
                : e.count < CROWN_GOAL
                  ? e.count + ' of 3 stars for a crown'
                  : 'Rainbow trail!';
          this.toast(msg, 1650);
        }
        break;
      case 'shoot':
        actor?.bunny.shoot(e.shot);
        if (mine) {
          this.lastShot = performance.now();
          this.sound.play('shoot', 0.75);
        }
        break;
      case 'reveal':
        el('tip').hidden = true;
        this.effects.burst(e, e.color, true);
        this.sound.play(e.complete ? 'party' : 'star');
        break;
      case 'record': {
        if (mine) this.heightConfetti();
        const size = actor?.bunny.root.scale.x ?? 1;
        const point = { x: e.x, y: e.height + size, z: e.z };
        this.effects.burst(point, e.color, true);
        for (let i = 0; i < 32; i++) {
          const angle = (i * Math.PI) / 16;
          this.effects.puff(
            point,
            i % 2 ? 1 : 2,
            i % 2 ? '#ffdc67' : '#ff79bc',
            0.38 * size,
            1.35,
            4 * Math.sin(angle) * size,
            3 + 3 * Math.cos(angle) * size,
            4 * Math.cos(angle) * size,
            7
          );
        }
        if (mine) {
          if (e.announce) {
            this.toast(
              this.records[this.recordIndex++ % this.records.length] + ' ' + Math.round(e.height) + ' m',
              2050
            );
          }
          this.sound.play('star');
        }
        break;
      }
      case 'skyHit':
        this.sky?.respond(e.index);
        if (actor) {
          const kind = targets[e.index]?.kind;
          const snow = kind === 'penguin';
          if (snow) {
            actor.chick ??= penguin(actor.bunny.root);
            const now = performance.now();
            if (!actor.chickEnd || now >= actor.chickEnd) actor.chickStart = now;
            actor.chickEnd = now + 12000;
          }
          if (snow || kind === 'bear') {
            const point = actor.bunny.root.position;
            for (let i = 0; i < 26; i++) {
              const angle = (i * Math.PI) / 13;
              this.effects.puff(
                {
                  x: point.x + Math.sin(angle) * 2,
                  y: point.y + 3 + Math.random() * 2,
                  z: point.z + Math.cos(angle) * 2,
                },
                snow ? 0 : 1,
                snow ? '#eeffff' : '#ffe97d',
                snow ? 0.19 : 0.34,
                1.55,
                -Math.sin(angle),
                -0.5,
                -Math.cos(angle),
                3.7
              );
            }
          }
        }
        this.effects.burst(e, e.color, true);
        if (mine) this.sound.play('hit', 1);
        break;
      case 'hit':
        this.actors.get(e.target)?.bunny.hit();
        if (mine || e.target === this.id) this.sound.play('hit', mine ? 1 : 0.48);
        this.effects.burst(e, e.color);
        break;
      case 'dance':
      case 'wave': {
        const id = e.kind === 'dance' ? e.target : e.id;
        const friend = this.actors.get(id);
        if (friend) {
          this.effects.burst(friend.bunny.root.position, e.color, true);
        }
        if (e.kind === 'dance' && mine) el('tip').hidden = true;
        this.sound.play('dance', mine || id === this.id ? 1 : 0.35);
        break;
      }
      case 'expand':
        this.sound.play('expand');
        el('tip').hidden = true;
        this.effects.burst(e, e.color, true);
        break;
      case 'party':
        this.actors.forEach((a) => {
          this.effects.burst(a.bunny.root.position, e.color, true);
        });
        this.toast('Dance party!', 2200);
        el('tip').hidden = true;
        this.sound.play('party');
        break;
      case 'join':
        if (!mine) {
          this.toast(names[e.color] + ' joined!', 1600);
          this.sound.play('join');
        }
    }
  }
  private aimAtCursor() {
    const root = this.actors.get(this.id)?.bunny.root;
    if (!root || this.fresh) return;
    const x = this.input.pointer?.x ?? innerWidth / 2;
    const y = this.input.pointer?.y ?? innerHeight / 2;
    this.reticle.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%, -50%)';
    aimDirection(
      this.aim,
      this.camera,
      (2 * x) / innerWidth - 1,
      1 - (2 * y) / innerHeight,
      root,
      this.actors.values(),
      this.targets,
      this.state?.visitors
    );
  }
  read(refresh = true) {
    if (refresh) this.aimAtCursor();
    const { x, y, z } = this.aim;
    return this.input.read({ x, y, z });
  }
  private follow(pos: T.Vector3, size: number, dt: number) {
    const c = this.camera,
      u = this.input;
    // Keep the lens steady through idle hops and limit the follow lag
    // to a fraction of a body even at very high launch speeds.
    const height = Math.max(0, pos.y - idleHeight(size));
    const a = this.fresh ? 1 : ease(17, dt);
    this.focus.x += (pos.x - this.focus.x) * a;
    this.focus.z += (pos.z - this.focus.z) * a;
    this.focus.y += (height - this.focus.y) * (this.fresh ? 1 : ease(16, dt));
    this.focus.y = T.MathUtils.clamp(this.focus.y, height - 0.6 * size, height + 0.41 * size);
    // Let a growth spurt read before widening the view. Keep the bunny
    // large in frame while leaving space for aiming over its ears.
    this.cameraScale += (1 + (size - 1) * 0.69 - this.cameraScale) * (this.fresh ? 1 : ease(3.3, dt));
    const scale = this.cameraScale;
    // Zoom gently toward the second court, then treat its mats as ground.
    const rise = Math.min(this.focus.y, Math.abs(this.focus.y - SKY_FLOOR));
    // Keep tracking altitude one-to-one while the extra camera distance
    // approaches a limit, so the bunny stays readable even above the clouds.
    const liftArm = 42 * (1 - Math.exp(-rise / 42));
    const tilt = 1.17 - u.pitch;
    // Level out above the balloons to reveal the cloud layer while
    // preserving look controls and a view of the court below.
    const panorama = T.MathUtils.smoothstep(rise, 5, 24);
    const followPitch = u.pitch + tilt * Math.tanh((0.037 * rise) / tilt) * (1 - 0.72 * panorama);

    // A single sweeping lift as the new courts unfold. The reveal borrows
    // the current heading, then hands it back without changing player input.
    const elapsed = this.expansionElapsed;
    const unfold = expansionProgress(elapsed);
    let reveal =
      T.MathUtils.smoothstep(elapsed, 0, 1.4) * (1 - T.MathUtils.smoothstep(elapsed, 3, EXPANSION_DURATION));
    if (reveal && matchMedia('(prefers-reduced-motion: reduce)').matches) reveal = 0;
    const yaw = u.yaw + reveal * (unfold - 0.5) * 0.55;
    const pitch = T.MathUtils.lerp(followPitch, 0.68 + 0.15 * unfold, reveal);
    const dist = T.MathUtils.lerp(
      1.1 * (u.zoom * scale + 0.24 * liftArm),
      (85 + 14 * unfold) * tileScale(elapsed),
      reveal
    );
    const incline = pitch + 0.305 - reveal * 0.19;
    const arm = Math.cos(incline) * dist;
    const up = Math.sin(incline) * dist;
    // As the ears grow into the sightline, frame the action over one shoulder.
    const offset = T.MathUtils.smoothstep(scale, 1.03, 1.61) * (1 - reveal);
    const shoulder = offset * Math.min(1.65 * scale, 0.24 * c.aspect * dist);
    const turn = Math.atan2(Math.max(0, shoulder - 0.7 * size * offset), Math.max(arm, 0.55 * dist));
    const sn = Math.sin(yaw),
      cs = Math.cos(yaw);
    const follow = 1 - reveal * Math.min(0.72, 0.8 * c.aspect);
    c.position.set(
      this.focus.x * follow - arm * sn + shoulder * cs,
      0.38 * scale + up + this.focus.y,
      this.focus.z * follow + arm * cs + shoulder * sn
    );
    // Ease into a wider view at the top of a jump.
    const lift = 1 - Math.exp(-rise / (3.1 * scale));
    const narrow = c.aspect < 0.78;
    const fov = T.MathUtils.lerp(narrow ? 70 + 2 * lift : 56 + 6 * lift, narrow ? 78 : 72, reveal);
    const far = 64 * Math.ceil((c.position.length() + 260) / 64);
    if (Math.abs(fov - c.fov) > 0.01 || c.far !== far) {
      c.fov = fov;
      c.far = far;
      c.updateProjectionMatrix();
    }
    c.rotation.set(-pitch, -yaw + turn, 0, 'YXZ');
    c.updateMatrixWorld();
    this.fresh = false;
  }
  private label(node: HTMLElement, b: Bunny, y: number) {
    projected.copy(b.root.position);
    projected.y += y * b.root.scale.y;
    projected.project(this.camera);
    const hidden =
      projected.z > 1 || projected.z < 0 || Math.abs(projected.x) > 1.02 || Math.abs(projected.y) > 1.04;
    if (node.hidden !== hidden) node.hidden = hidden;
    if (!hidden) {
      const px = (projected.x + 1) * innerWidth * 0.5,
        py = (1 - projected.y) * innerHeight * 0.5;
      node.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0) translate(-50%,-100%)';
    }
  }
  update(t: number, dt: number, prediction?: Prediction) {
    const s = this.state,
      me = s?.players.find((p) => p.id === this.id);
    if (!me || !s) return;
    const now = performance.now(),
      age = now - this.start;
    this.input.turn(dt);
    const lag = Math.max(0, Math.min(0.058, (now - this.received) * 0.001));
    this.expansionElapsed = s.expansionElapsed < 0 ? -1 : Math.min(EXPANSION_DURATION, s.expansionElapsed + lag);
    const celebrating = this.expansionElapsed >= 0 && this.expansionElapsed < EXPANSION_DURATION - 0.6;
    if (this.mega.hidden === celebrating) this.mega.hidden = !celebrating;
    for (const p of s.players) {
      const a = this.actors.get(p.id)!,
        b = a.bunny;
      a.crown?.shimmer(t);
      const local = p.id === this.id;
      const pos = b.root.position;
      b.root.scale.setScalar(T.MathUtils.lerp(b.root.scale.x, p.size, ease(16, dt)));
      const body = local && prediction?.player ? prediction.player : p;
      const extrapolate = local && prediction ? prediction.lag : (prediction?.remoteLag ?? lag);
      desired.set(
        body.x + body.vx * extrapolate,
        local && prediction?.player
          ? prediction.renderY
          : Math.max(0, body.y + body.vy * extrapolate - 0.5 * GRAVITY * extrapolate * extrapolate),
        body.z + body.vz * extrapolate
      );

      const mate = p.partner ? s.players.find((o) => o.id === p.partner) : undefined;
      if (mate && p.duet) {
        const delay = prediction?.remoteLag ?? lag;
        const pose = duetPose(p, mate, p.duet);
        const next = duetPose(p, mate, Math.max(0, p.duet - delay));
        desired.set(p.x + next.dx - pose.dx, p.y + next.dy - pose.dy + p.vy * delay, p.z + next.dz - pose.dz);
        pos.lerp(desired, ease(16, dt));
        b.root.rotation.y = next.angle;
        b.update(t, dt, 0, 0);
        b.hold(next.side, next.beat);
        b.fitHem();
        if (a.crown) fitCrownedEars(b.ears);
        this.effects.dance(pos, p.color, t, dt, b.root.scale.x);
        continue;
      }
      pos.lerp(desired, ease(local ? 39 : 22, dt));
      const speed = Math.hypot(body.vx, body.vz);
      let yaw = p.yaw;
      if (local) {
        if (this.input.firing || now - this.lastShot < 340) {
          yaw = Math.atan2(this.aim.x, -this.aim.z);
        } else if (speed > 0.54) yaw = Math.atan2(body.vx, -body.vz);
      }
      if (p.dance) {
        yaw = this.input.yaw + Math.PI;
        this.effects.dance(pos, p.color, t, dt, b.root.scale.x);
      }
      const heading = Math.PI - yaw;
      b.root.rotation.y += angleTo(b.root.rotation.y, heading) * ease(15, dt);
      b.update(t, dt, body.vy, Math.min(1, speed / SPEED));
      if (p.dance > 0) {
        const duration = s.party ? PARTY_DURATION : DANCE_DURATION;
        const remaining = s.party || p.dance;
        perform(b, p.routine, duration - Math.max(0, remaining - lag), s.party > 0);
      }
      b.fitHem();
      if (a.crown) fitCrownedEars(b.ears);
    }
    const local = this.actors.get(this.id)!.bunny;
    const growthEase = this.fresh ? 1 : ease(16, dt);
    const mate = me.partner ? this.actors.get(me.partner)?.bunny : undefined;
    if (mate) {
      desired.copy(local.root.position).lerp(mate.root.position, 0.5);
      this.follow(desired, 1.36 * Math.max(local.root.scale.x, mate.root.scale.x), dt);
    } else this.follow(local.root.position, local.root.scale.x, dt);
    this.altitude = local.root.position.y;
    if (!this.sky) this.sky = new SkyIslands(this.scene);
    const sizes = this.targets.sizes;
    for (let i = 0; i < sizes.length; i++) sizes[i] += ((s.skySizes?.[i] ?? 1) - sizes[i]) * growthEase;
    this.targets.update(this.expansionElapsed, s.swims, s.step + (prediction?.remoteLag ?? lag) * 60);
    this.sky.update(t, this.camera, this.expansionElapsed, this.targets);
    this.fireworks.update(this.expansionElapsed, this.camera);
    this.stars.update(me.stars, t, this.camera, local.root, this.expansionElapsed);
    this.reticle.classList.toggle('firing', this.input.firing);
    if (s.reveals !== undefined) {
      this.gallery ??= new Gallery(this.scene);
      this.gallery.update(s.visitors, s.reveals, t, dt, this.camera, this.arena);
    }
    this.aimAtCursor();
    for (const p of s.players) {
      const a = this.actors.get(p.id)!;
      if (a.chick) {
        const { root, animate } = a.chick;
        const left = (a.chickEnd! - now) / 1000;
        root.visible = left > 0;
        if (root.visible) {
          const orbit = t * 2.1 + p.color;
          root.position.set(1.37 * Math.sin(orbit), 1.08 + 0.28 * Math.sin(t * 4), 1.37 * Math.cos(orbit));
          root.scale.setScalar(
            0.29 * T.MathUtils.smoothstep(Math.min(left, (now - a.chickStart!) / 1000), 0, 0.5)
          );
          root.rotation.y = -a.bunny.root.rotation.y - this.input.yaw;
          animate(t);
        }
      }
      const trail = p.rainbow > 0 || p.stars === ALL_STARS;
      if (trail && !a.trail) a.trail = new Trail(this.scene);
      a.trail?.update(a.bunny.root.position, this.camera, t, trail, a.bunny.root.scale.x);
      const label = p.bot || p.id === this.id ? '' : names[p.color];
      if (label) {
        if (a.tag.textContent !== label) a.tag.textContent = label;
        this.label(a.tag, a.bunny, 2.26);
      } else if (!a.tag.hidden) a.tag.hidden = true;
    }
    if (age > 7600) el('tip').hidden = true;
    if (age > 14000 || me.y > 2) el('controls').style.opacity = '0';
    this.effects.update(
      t,
      dt,
      this.camera,
      prediction?.shots(s.shots) ?? s.shots,
      lag,
      s.party > 0 || !!me.partner,
      me,
      prediction?.lag
    );
  }
}
