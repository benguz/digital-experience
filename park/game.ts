import { complete, revealContact, Visitors } from './reveals';
import { SkyTargets, targets, SWIM_STEPS } from './targets';
import { clamp, STEP, travel, wall } from './motion';
import {
  DUET,
  SKY_FLOOR,
  SKY_LIMIT,
  onDeck,
  inReach,
  duetPose,
  Body,
  COLORS,
  skinTones,
  DANCE_DURATION,
  PARTY_DURATION,
  ROUTINES,
  RECORD_HEIGHT,
  SKY_MOVES,
  EDGE,
  EXPANSION_DURATION,
  FIRE_INTERVAL,
  GRAVITY,
  JUMP_HEIGHT,
  PERFECT_BONUS,
  idleHeight,
  HEART_SPEED,
  Input,
  isBoost,
  MEGA_SIZE,
  Motor,
  origin,
  parkEdge,
  ParkEvent,
  PARTY_GOAL,
  Player,
  Point,
  Shot,
  State,
  STREAK,
  TILE,
  STARS,
  STAR_SIZE,
  STAR_BOB,
  tilePitch,
  starCount,
} from './protocol';

const HEART_RADIUS = 0.27;
const EAR_CENTER = 1.69;
const EAR_HALF_HEIGHT = 0.36;
const BOOST_HEIGHT = 10;
// Sublinear lift keeps giant players controllable. Apply it to new energy
// only, so previous rebounds never compound the multiplier.
const lift = (size: number) => 1 + 0.7 * (Math.sqrt(size) - 1);
const FULL_FX_SPEED = Math.sqrt(2 * GRAVITY * 20);
const EARLY_WINDOW = 0.22;
const LATE_WINDOW = 0.12;
// Scale the gain per heart, leaving the starting size and the point where
// the growth curve softens independent of the arena expansion threshold.
const GROWTH_RATE = 1.1;
const SLOWDOWN_HITS = 150;
const EARLY_GAIN = 1.14 * Math.log1p(16 * 0.18);
const LINEAR_GAIN = (9 - EARLY_GAIN) / (SLOWDOWN_HITS - 16);
const IDLE: Input = { x: 0, z: 0, yaw: 0, jump: false, fire: false, aim: { x: 0, y: 0, z: -1 } };

type Buddy = { think: number; x: number; z: number; shoot: number; replies: number };
export type Pilot = Motor & { player: Player };
type Actor = Pilot & {
  buddy?: Buddy;
  idle: number;
  hits: number;
  lastHit: number;
  streakTime: number;
  encore: number;
  waveCooldown: number;
  best?: number;
  records?: number;
  skyMove?: number;
};
type Heart = { shot: Shot; age: number; sequence: number };

function growth(hits: number) {
  let gain: number;
  if (hits <= 16) gain = 1.14 * Math.log1p(hits * 0.18);
  else if (hits < SLOWDOWN_HITS) gain = EARLY_GAIN + (hits - 16) * LINEAR_GAIN;
  else gain = 9 + 1.14 * Math.log1p(((hits - SLOWDOWN_HITS) * LINEAR_GAIN) / 1.14);
  return 1 + GROWTH_RATE * gain;
}

function move(p: Body) {
  p.x += p.vx * STEP;
  p.y += p.vy * STEP;
  p.z += p.vz * STEP;
}

function at(p: Player, point: Point = p) {
  return { id: p.id, color: p.color, x: point.x, y: point.y, z: point.z };
}

function countDown(x: number) {
  return Math.max(0, x - STEP);
}

// Allow one network frame around contact for a perfect tap. Less precise
// presses still add at least two metres to a held jump or gold launch.
function timingBonus(remaining: number, window: number) {
  return 2 + (PERFECT_BONUS - 2) * Math.min(1, remaining / (window - 2 * STEP));
}

function endStreak(p: Player) {
  p.streak = 0;
  p.target = '';
}

// A newcomer should see their friend straight ahead, and be in their
// friend's field of view too. Prefer unoccupied, non-launching mats.
function arrival(players: Player[], edge: number, pitch: number) {
  const host = players.find((p) => !p.bot);
  let spot = { x: 0, z: 7, yaw: 0 };
  if (!host) return spot;
  const distance = Math.max(7.6, 1.3 * host.size + 0.75);
  let best = -Infinity;
  for (let i = 0; i < 16; ++i) {
    const angle = host.yaw + (i * Math.PI) / 8;
    const x = host.x + distance * Math.sin(angle);
    const z = host.z - distance * Math.cos(angle);
    if (Math.max(Math.abs(x), Math.abs(z)) > wall(1, edge) - 0.3) continue;
    const crowded = players.some((p) => Math.hypot(x - p.x, z - p.z) < 1.4 + 0.6 * p.size);
    const launch = isBoost(Math.round(x / pitch), Math.round(z / pitch));
    const quality = Math.cos(angle - host.yaw) - (crowded ? 4 : launch ? 0.55 : 0);
    if (quality > best) {
      spot = { x, z, yaw: Math.atan2(host.x - x, z - host.z) };
      best = quality;
    }
  }
  return spot;
}

// Soft shoulder contact. A high jump clears another bunny completely.
function separate(a: Player, b: Player, edge: number) {
  const dy = Math.abs(a.y - b.y) / (a.y < b.y ? a.size : b.size);
  if (dy >= 1.65) return;
  const dx = a.x - b.x,
    dz = a.z - b.z;
  const gap = Math.hypot(dx, dz);
  const overlap = 0.57 * (a.size + b.size) * (1 - Math.max(0, dy - 0.8) / 0.85) - gap;
  if (overlap <= 0) return;
  const x = ((gap ? dx / gap : 1) * overlap) / 2;
  const z = ((gap ? dz / gap : 0) * overlap) / 2;
  a.x = clamp(a.x + x, wall(a.size, edge));
  a.z = clamp(a.z + z, wall(a.size, edge));
  b.x = clamp(b.x - x, wall(b.size, edge));
  b.z = clamp(b.z - z, wall(b.size, edge));
}

// Earliest time of contact along a straight heart trajectory. Sweep the
// heart's visible radius against the body, head and two upright ears.
function impactTime(h: Shot, p: Player) {
  const s = p.size;
  const dx = h.x - p.x,
    dy = h.y - p.y,
    dz = h.z - p.z;
  const reach = 0.56 * s + HEART_RADIUS + STEP * HEART_SPEED;
  if (dx * dx + dz * dz > reach * reach) return Infinity;
  function oval(x: number, y: number, z: number, radius: number, height: number) {
    const r = radius * s + HEART_RADIUS;
    const stretch = r / (height * s + HEART_RADIUS);
    const offset = (dy - y * s) * stretch;
    const vy = h.vy * stretch;
    const c = x * x + z * z + offset * offset - r * r;
    if (c <= 0) return 0;
    const b = x * h.vx + z * h.vz + offset * vy;
    if (b >= 0) return Infinity;
    const a = h.vx * h.vx + h.vz * h.vz + vy * vy;
    const discriminant = b * b - a * c;
    return discriminant < 0 ? Infinity : (-b - Math.sqrt(discriminant)) / a;
  }
  const ex = Math.cos(p.yaw) * 0.225 * s,
    ez = Math.sin(p.yaw) * 0.225 * s;
  return Math.min(
    oval(dx, 0.4, dz, 0.37, 0.41),
    oval(dx, 1.04, dz, 0.54, 0.5),
    oval(dx + ex, EAR_CENTER, dz + ez, 0.14, EAR_HALF_HEIGHT),
    oval(dx - ex, EAR_CENTER, dz - ez, 0.14, EAR_HALF_HEIGHT)
  );
}

// A room owns its entire simulation. Only serializable player and shot data
// leave the room, so a client can never set a hit, position, score or timer.
export class Park {
  private step = 0;
  private actors = new Map<string, Actor>();
  private hearts: Heart[] = [];
  private sky = new SkyTargets();
  private swims?: Record<number, number>;
  private skyHits = targets.map(() => 0);
  private nextShot = 0;
  private party = 0;
  private progress = 0;
  private expansionElapsed = -1;
  private edge = parkEdge(-1);
  private pitch = TILE;
  private nextBuddy = 0;
  private replyCooldown = 0;

  // A solo browser and the server advance the same simulation from a shared
  // checkpoint. Keep gameplay randomness separate from visual effects.
  private seed = Math.floor(Math.random() * 0x100000000);
  private random = () => {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
    return this.seed / 0x100000000;
  };

  private visitors?: Visitors;
  private reveals?: number;

  constructor(
    private emit: (event: ParkEvent) => void,
    destruction = false
  ) {
    if (destruction) {
      this.reveals = 0;
      this.visitors = new Visitors(this.random);
    }
  }

  // Only sent server -> client, never accepted as input from a player.
  checkpoint() {
    return {
      step: this.step,
      swims: this.swims,
      actors: [...this.actors.values()],
      hearts: this.hearts,
      skySizes: this.sky.sizes,
      skyHits: this.skyHits,
      nextShot: this.nextShot,
      party: this.party,
      progress: this.progress,
      expansionElapsed: this.expansionElapsed,
      nextBuddy: this.nextBuddy,
      replyCooldown: this.replyCooldown,
      seed: this.seed,
      reveals: this.reveals,
      visitors: this.visitors?.checkpoint(),
    };
  }

  static resume(data: ReturnType<Park['checkpoint']>, emit: (event: ParkEvent) => void) {
    const game = new Park(emit, data.reveals !== undefined);
    const { actors, visitors, skySizes, ...fields } = data;
    Object.assign(game, fields);
    for (const actor of actors) game.actors.set(actor.player.id, actor);
    if (visitors) Object.assign(game.visitors, visitors);
    game.edge = parkEdge(game.expansionElapsed);
    game.pitch = tilePitch(game.expansionElapsed);
    game.sky.sizes = skySizes;
    game.sky.update(game.expansionElapsed, game.swims, game.step);
    return game;
  }

  replay() {
    if (this.reveals !== complete) return;
    this.visitors = new Visitors(this.random);
    this.reveals = 0;
    this.hearts = [];
    this.party = 0;
    for (const a of this.actors.values()) {
      a.player.dance = 0;
      delete a.best;
      delete a.records;
      delete a.skyMove;
      this.release(a.player.id);
    }
  }

  get people() {
    let n = 0;
    for (const a of this.actors.values()) if (!a.player.bot) ++n;
    return n;
  }

  get state(): State {
    return {
      step: this.step,
      swims: this.swims,
      players: Array.from(this.actors.values(), (a) => a.player),
      reveals: this.reveals,
      visitors: this.visitors?.active,
      skySizes: this.sky.sizes.slice(),
      shots: this.hearts.map((h) => h.shot),
      party: this.party,
      progress: this.progress,
      expansionElapsed: this.expansionElapsed,
    };
  }

  motor(id: string): Motor {
    const {
      input,
      jumpBuffer,
      latePress,
      poweredHeight,
      gentle,
      passive,
      lastGold,
      fireBuffer,
      fired,
      bounces,
      cooldown,
    } = this.actors.get(id)!;
    return {
      input,
      jumpBuffer,
      latePress,
      poweredHeight,
      gentle,
      passive,
      lastGold,
      fireBuffer,
      fired,
      bounces,
      cooldown,
    };
  }

  join(id: string, color: number, tone = 0) {
    if (this.actors.has(id) || this.people >= COLORS) return false;
    // Remove their shots and any streaks aimed at them before placing the newcomer.
    for (const p of this.state.players) if (p.bot) this.remove(p.id);

    const players = this.state.players;
    const upstairs = players[0]?.deck;
    const { x, z, yaw } = arrival(players, upstairs ? (SKY_LIMIT + 0.5) * this.pitch : this.edge, this.pitch);
    const p = this.spawn(id, false, x, z);
    p.yaw = yaw;
    if (upstairs) {
      p.y = SKY_FLOOR;
      p.deck = true;
    }
    this.input(id, { ...IDLE, yaw });
    this.setColor(id, color);
    this.setTone(id, tone);
    if (this.people === 1) this.fill(true);
    this.emit({ ...at(p), kind: 'join' });
    return true;
  }

  leave(id: string) {
    this.remove(id);
    if (this.people === 1) this.fill(false);
  }

  private release(id: string) {
    const a = this.actors.get(id);
    if (!a?.player.partner) return;
    const b = this.actors.get(a.player.partner);
    for (const actor of [a, b]) {
      if (!actor) continue;
      const p = actor.player;
      delete p.partner;
      delete p.duet;
      actor.gentle = false;
      actor.jumpBuffer = actor.latePress = 0;
      actor.fireBuffer = undefined;
    }
  }

  hands(id: string, target: string) {
    const a = this.actors.get(id),
      b = this.actors.get(target);
    if (!a) return;
    if (target === '') return this.release(id);
    if (!b || !inReach(a.player, b.player)) return;
    const p = a.player,
      q = b.player;
    p.partner = q.id;
    q.partner = p.id;
    p.duet = q.duet = DUET;
    this.emit({ ...at(p), kind: 'wave' });
  }

  private spin(p: Player, q: Player) {
    const left = countDown(p.duet!);
    if (left < 1e-8) return this.release(p.id);
    const current = duetPose(p, q, p.duet!);
    const other = duetPose(q, p, p.duet!);
    const first = p.duet === DUET;
    const x = (p.x + q.x - (first ? 0 : current.dx + other.dx)) / 2;
    const z = (p.z + q.z - (first ? 0 : current.dz + other.dz)) / 2;
    const y = first ? (p.y + q.y) / 2 : p.y - current.dy;
    const speed = first ? (p.vy + q.vy) * 0.5 : p.vy;
    const vy = speed - GRAVITY * STEP;
    const next = y + (speed + vy) * STEP * 0.5;
    const floor = y >= SKY_FLOOR && onDeck(x, z, this.pitch) ? SKY_FLOOR : 0;
    const landed = next <= floor;
    const bound = wall(Math.max(p.size, q.size) * 2, this.edge);
    for (const actor of [p, q]) {
      const pose = duetPose(actor, actor === p ? q : p, left);
      actor.duet = left;
      actor.x = clamp(x, bound) + pose.dx;
      actor.z = clamp(z, bound) + pose.dz;
      actor.y = Math.max(floor, next) + pose.dy;
      if (floor === SKY_FLOOR) actor.deck = true;
      else delete actor.deck;
      actor.vx = actor.vz = 0;
      actor.vy = landed ? 0 : vy;
    }
  }

  private remove(id: string) {
    this.release(id);
    this.actors.delete(id);
    this.hearts = this.hearts.filter((h) => h.shot.owner !== id);
    for (const { player } of this.actors.values()) {
      if (player.target === id) endStreak(player);
    }
  }

  private spawn(id: string, bot: boolean, x: number, z: number, settle = 0.3) {
    const colors = new Set(this.state.players.map((p) => p.color));
    let color = 0;
    while (colors.has(color)) ++color;
    const player: Player = {
      id,
      bot,
      color,
      tone: 0,
      x,
      z,
      y: 0,
      vx: 0,
      vy: Math.sqrt(2 * GRAVITY * idleHeight(1)),
      vz: 0,
      yaw: bot ? Math.PI : 0,
      size: 1,
      dance: this.party,
      routine: -1,
      streak: 0,
      score: 0,
      target: '',
      stars: 0,
      rainbow: 0,
    };
    this.actors.set(id, {
      player,
      input: IDLE,
      idle: 0,
      jumpBuffer: 0,
      latePress: 0,
      poweredHeight: 0,
      gentle: true,
      passive: 0,
      cooldown: 0,
      hits: 0,
      fired: 0,
      bounces: 0,
      lastHit: 0,
      streakTime: 0,
      encore: 0,
      waveCooldown: 0,
      buddy: bot ? { x, z, think: settle, shoot: 2.5 + this.random() * 7, replies: 0 } : undefined,
    });
    return player;
  }

  private fill(initial: boolean) {
    if (this.reveals !== undefined) return;
    // Keep the first friend in view on a regular pad for a few seconds.
    const spots = [
      { x: 0.65, z: 2.9 },
      { x: -5, z: 0.5 },
      { x: 6, z: -0.5 },
    ];
    while (this.actors.size < 4) {
      const i = this.actors.size - this.people;
      const { x, z } =
        initial && this.expansionElapsed < 0 ? spots[i] : arrival(this.state.players, this.edge, this.pitch);
      this.spawn('buddy:' + this.nextBuddy++, true, x, z, i === 0 ? 3 : i * 0.45);
    }
  }

  setTone(id: string, tone: number) {
    const p = this.actors.get(id)?.player;
    if (p && Number.isInteger(tone) && skinTones[tone]) p.tone = tone;
  }

  setColor(id: string, color: number) {
    const p = this.actors.get(id)?.player;
    if (!p || !Number.isInteger(color) || color < 0 || color >= COLORS) return;
    const owner = this.state.players.find((other) => other.color === color);
    if (owner && !owner.bot) return;
    if (owner) owner.color = p.color;
    p.color = color;
  }

  input(id: string, data: Input) {
    const a = this.actors.get(id);
    if (!a) return;
    capture(a, data);
    a.idle = 0;
  }

  private startDance(p: Player) {
    p.routine = p.routine < 0 ? p.color % ROUTINES : (p.routine + 1) % ROUTINES;
    p.dance = Math.max(p.dance, DANCE_DURATION);
  }

  wave(id: string) {
    const a = this.actors.get(id);
    if (!a || a.waveCooldown > 0) return;
    a.waveCooldown = 2;
    this.startDance(a.player);
    if (a.best) {
      a.skyMove = ((a.skyMove ?? 0) + 1) % (ROUTINES + SKY_MOVES);
      a.player.routine = (ROUTINES + a.skyMove) % (ROUTINES + SKY_MOVES);
    }
    this.emit({ ...at(a.player), kind: 'wave' });
  }

  // Two fixed substeps per network update so fast hearts cannot skip a bunny.
  tick(steps = 2) {
    const players = Array.from(this.actors.values(), (a) => a.player);
    const humans = players.filter((p) => !p.bot);
    if (!humans.length) return;
    for (let step = 0; step < steps; step++) {
      this.step++;
      if (this.expansionElapsed >= 0 && this.expansionElapsed < EXPANSION_DURATION) {
        this.expansionElapsed = Math.min(EXPANSION_DURATION, this.expansionElapsed + STEP);
        this.edge = parkEdge(this.expansionElapsed);
        // Carry players with their mat as it opens, without speeding up shots.
        const nextPitch = tilePitch(this.expansionElapsed);
        if (this.pitch !== nextPitch) {
          const ratio = nextPitch / this.pitch;
          this.pitch = nextPitch;
          for (const { player, buddy } of this.actors.values()) {
            player.x *= ratio;
            player.z *= ratio;
            if (buddy) {
              buddy.x *= ratio;
              buddy.z *= ratio;
            }
          }
        }
      }
      this.visitors?.tick(humans, this.edge);
      this.party = countDown(this.party);
      this.replyCooldown = countDown(this.replyCooldown);
      let i = 0;
      for (const a of this.actors.values()) {
        if (a.buddy) {
          this.steer(a, a.buddy, humans[i % humans.length], i);
          ++i;
        } else if ((a.idle += STEP) > 0.5) a.input = { ...IDLE, yaw: a.player.yaw };
        this.advance(a);
      }
      for (let i = 1; i < players.length; ++i) {
        for (let j = 0; j < i; ++j) {
          if (!players[i].partner && !players[j].partner) separate(players[i], players[j], this.edge);
        }
      }
      for (const p of humans) if (p.partner && p.id < p.partner) this.spin(p, this.actors.get(p.partner)!.player);
      if (this.swims) {
        for (const key in this.swims) {
          if (this.step - this.swims[key] >= SWIM_STEPS) {
            const next = { ...this.swims };
            delete next[key];
            this.swims = Object.keys(next).length ? next : undefined;
          }
        }
      }
      this.sky.update(this.expansionElapsed, this.swims, this.step);
      this.hearts = this.hearts.filter((h) => this.fly(h));
    }
  }

  private advance(a: Actor) {
    const p = a.player;

    a.encore = countDown(a.encore);
    a.waveCooldown = countDown(a.waveCooldown);
    p.dance = countDown(p.dance);
    if (p.streak && (a.streakTime = countDown(a.streakTime)) === 0) endStreak(p);
    const previousY = p.y,
      previousVy = p.vy;
    const shot = advanceMotor(a, this.edge, this.pitch, this.nextShot + 1, this.emit);
    if (shot) {
      this.nextShot = shot.id;
      this.hearts.push({ shot, age: 0, sequence: shot.serial });
    }
    if (!p.bot) {
      if (!p.partner && previousVy > 0 && p.vy <= 0) {
        const peak = previousY + previousVy ** 2 / (2 * GRAVITY);
        if (peak >= RECORD_HEIGHT && peak > (a.best ?? 0) + 1e-8) {
          const previous = a.best ?? 0;
          a.records = (a.records ?? 0) + 1;
          // Every record gets a dance. Only the text is limited to milestones after three records.
          const announce = a.records <= 3 || Math.floor(peak / 50) > Math.floor(previous / 50);
          a.best = peak;
          a.skyMove = ((a.skyMove ?? -1) + 1) % SKY_MOVES;
          p.routine = ROUTINES + a.skyMove;
          p.dance = DANCE_DURATION;
          this.emit({ ...at(p), kind: 'record', height: peak, first: a.records === 1, announce });
        }
      }
      if (p.rainbow) p.rainbow = countDown(p.rainbow);
      const scale = this.pitch / TILE;
      // Sweep the full standing hitbox, including ear tips, across this step.
      // The pickup includes the bobbing star itself, not just its centre.
      const radius = STAR_SIZE * 0.5 * scale + STAR_BOB;
      const bottom = Math.min(previousY, p.y) - radius;
      const top = Math.max(previousY, p.y) + (EAR_CENTER + EAR_HALF_HEIGHT) * p.size + radius;
      for (const star of STARS) {
        if (p.stars & star.bit) continue;
        if (star.y < bottom || star.y > top) continue;
        const x = star.x * scale,
          z = star.z * scale;
        if (Math.hypot(x - p.x, z - p.z) > 1.56 * scale + 0.56 * p.size) continue;
        p.stars |= star.bit;
        p.rainbow = 12;
        this.emit({ ...at(p, { x, y: star.y, z }), kind: 'star', count: starCount(p.stars) });
      }
    }
  }

  private fly(heart: Heart) {
    const h = heart.shot;
    let first: Actor | undefined;
    let time = STEP;
    for (const a of this.actors.values()) {
      const p = a.player;
      if (p.id === h.owner) continue;
      const contact = impactTime(h, p);
      if (contact <= time) {
        first = a;
        time = contact;
      }
    }
    const velocity = { x: h.vx, y: h.vy, z: h.vz };
    const reveal =
      this.reveals === undefined ? null : revealContact(h, velocity, time, this.visitors.active, HEART_RADIUS);
    const contact = this.sky.contact(h, velocity, reveal?.time ?? time, HEART_RADIUS);
    if (contact) {
      const { index, time: t } = contact;
      const owner = this.actors.get(h.owner)!;
      // Large scenery starts out several times taller than a player.
      // Keep growing without letting a short volley swallow the court.
      const kind = targets[index].kind;
      // Repeated hits grow the whale without restarting its swim mid-stroke.
      if (kind === 'whale' && this.swims?.[index] === undefined)
        this.swims = { ...this.swims, [index]: this.step };
      if (kind === 'otter' || kind === 'planet' || kind === 'whale')
        owner.player.rainbow = Math.max(owner.player.rainbow, 9);
      if (kind === 'penguin' || kind === 'bear') {
        owner.player.routine = kind === 'penguin' ? 1 : 3;
        owner.player.dance = DANCE_DURATION;
      }
      if (kind === 'heart')
        for (const a of this.actors.values()) a.player.rainbow = Math.max(a.player.rainbow, 6);
      this.sky.sizes[index] = 1 + 0.24 * Math.log1p(++this.skyHits[index]);
      this.emit({
        ...at(owner.player, { x: h.x + t * h.vx, y: h.y + t * h.vy, z: h.z + t * h.vz }),
        kind: 'skyHit',
        index,
      });
      if (owner.lastHit < heart.sequence) endStreak(owner.player);
      return false;
    }
    if (reveal) {
      const { index, time: t } = reveal;
      this.visitors.hit(index);
      this.reveals |= 1 << index;
      const done = this.reveals === complete;
      if (done) {
        this.party = PARTY_DURATION;
        this.progress = 0;
        for (const { player } of this.actors.values()) player.dance = this.party;
      }
      const owner = this.actors.get(h.owner)!;
      if (owner.lastHit < heart.sequence) endStreak(owner.player);
      this.emit({
        ...at(owner.player, { x: h.x + t * h.vx, y: h.y + t * h.vy, z: h.z + t * h.vz }),
        kind: 'reveal',
        index,
        complete: done,
      });
      return false;
    }
    if (first) {
      h.x += h.vx * time;
      h.y += h.vy * time;
      h.z += h.vz * time;
      this.hit(h, first, heart.sequence);
      return false;
    }
    move(h);
    // The highest islands are over 100 metres away. Let upward shots
    // clear the fence, but retire misses once they pass the skyline.
    const scale = this.edge / EDGE;
    if ((heart.age += STEP) >= 5 * scale || h.y < 0 || Math.max(Math.abs(h.x), Math.abs(h.z)) > 58 * scale) {
      const owner = this.actors.get(h.owner);
      if (owner && owner.lastHit < heart.sequence) endStreak(owner.player);
      return false;
    }
    return true;
  }

  private hit(h: Shot, recipient: Actor, sequence: number) {
    const actor = this.actors.get(h.owner)!;
    const p = actor.player;
    const target = recipient.player;
    const effect = { ...at(p, h), target: target.id };
    target.size = growth(++recipient.hits);
    target.x = clamp(target.x, wall(target.size, this.edge));
    target.z = clamp(target.z, wall(target.size, this.edge));
    if (this.expansionElapsed < 0 && target.size >= MEGA_SIZE) {
      this.expansionElapsed = 0;
      this.emit({ ...at(target), kind: 'expand' });
    }
    // A distant miss can leave the park after later shots have already
    // landed. Count streaks in firing order, never erase a newer streak.
    if (recipient.encore > 0 || sequence < actor.lastHit) {
      if (sequence > actor.lastHit) endStreak(p);
      this.emit({ ...effect, kind: 'hit', streak: 0 });
      return;
    }
    p.streak = p.target === target.id && sequence === actor.lastHit + 1 ? p.streak + 1 : 1;
    actor.lastHit = sequence;
    p.target = target.id;
    actor.streakTime = 3;
    this.emit({ ...effect, kind: 'hit', streak: p.streak });
    if (p.streak < STREAK) return;

    p.score++;
    this.startDance(target);
    recipient.encore = DANCE_DURATION;
    this.emit({ ...effect, kind: 'dance', streak: STREAK });
    endStreak(p);
    // In solo play a buddy can return the favour so you can dance together.
    // Only dances earned by real players fill the shared party meter.
    if (recipient.buddy && this.people === 1 && !this.replyCooldown && !this.party) {
      recipient.buddy.replies = STREAK;
      recipient.buddy.shoot = 0.75;
      this.replyCooldown = 12;
    }
    if (!p.bot && !this.party && ++this.progress >= PARTY_GOAL) {
      this.party = PARTY_DURATION;
      this.progress = 0;
      for (const { player } of this.actors.values()) player.dance = this.party;
      this.emit({ ...effect, kind: 'party' });
    }
  }

  private steer(a: Actor, brain: Buddy, friend: Player, i: number) {
    const p = a.player;
    // Friends orbit a real player, occasionally racing to a yellow mat.
    if ((brain.think -= STEP) < 0) {
      const angle = friend.yaw + (i - 1) * 0.86 + (this.random() - 0.5) * 0.8;
      const distance = 5 + this.random() * 7;
      const snap = this.random() < 0.25;
      const bounds = Math.max(0, wall(p.size, this.edge) - 2);
      brain.x = clamp(friend.x + Math.sin(angle) * distance, bounds);
      brain.z = clamp(friend.z - Math.cos(angle) * distance, bounds);
      if (snap) {
        brain.x = Math.round(brain.x / this.pitch) * this.pitch;
        brain.z = Math.round(brain.z / this.pitch) * this.pitch;
      }
      brain.think = 2 + this.random() * 3;
    }
    const dx = brain.x - p.x,
      dz = brain.z - p.z;
    const distance = Math.hypot(dx, dz);
    const speed = brain.replies ? 0 : Math.min(1, 0.54 / Math.max(0.1, distance));
    const fire = (brain.shoot -= STEP) <= 0;
    if (fire) {
      if (brain.replies > 0) --brain.replies;
      brain.shoot = brain.replies ? 0.4 : 3.5 + this.random() * 5;
    }
    a.input = {
      x: dx * speed,
      z: dz * speed,
      aim: { x: friend.x - p.x, y: friend.y + friend.size - p.y - p.size, z: friend.z - p.z },
      fire,
      yaw:
        distance > 1 && !fire && !brain.replies
          ? Math.atan2(dx, -dz)
          : Math.atan2(friend.x - p.x, p.z - friend.z),
      jump: !brain.replies && a.gentle && distance > 2 && p.y < 0.1 && this.random() < 0.045,
    };
  }
}

type Emit = (event: ParkEvent) => void;
export function capture(a: Motor, data: Input) {
  // Capture taps even when down and up arrive between physics ticks.
  if (data.jump && !a.input.jump) a.jumpBuffer = EARLY_WINDOW;
  if (data.fire && !a.input.fire) a.fireBuffer = data.aim;
  a.input = data;
}
// Shared 60 Hz simulation for the local preview and authoritative room.
// The preview only gets to move its own body and create cosmetic hearts.
export function advanceMotor(a: Pilot, edge: number, pitch: number, nextShot: number, emit: Emit) {
  const p = a.player,
    u = a.input;
  a.cooldown = countDown(a.cooldown);
  p.yaw = u.yaw;

  if (p.partner) return;
  const before = p.y;
  const effort = travel(p, u, a.gentle, edge);
  // A one-way trampoline. Only a downward crossing can start a deck bounce.
  const above = before >= SKY_FLOOR && onDeck(p.x, p.z, pitch);
  const floor = above ? SKY_FLOOR : 0;
  if (p.deck && !above) {
    a.gentle = false;
    a.latePress = 0;
    delete p.deck;
  }
  if (above && p.y <= floor) p.deck = true;
  // A jump interrupts a small automatic hop immediately. A late press
  // during a full jump is buffered until the mat catches the player.
  if (p.y <= floor || (a.gentle && (u.jump || a.jumpBuffer > 0))) {
    p.y -= floor;
    rebound(a, effort, pitch, emit, floor);
  } else if (a.latePress > 0 && a.jumpBuffer > 0) {
    // Cover the network trip for a tap made right as the mat springs
    // back. Upgrade the current arc without spawning a second impact.
    const height = a.poweredHeight + lift(p.size) * timingBonus(a.latePress, LATE_WINDOW);
    p.vy = Math.sqrt(2 * GRAVITY * Math.max(0, height + floor - p.y));
    a.latePress = a.jumpBuffer = a.passive = 0;
  }
  a.latePress = countDown(a.latePress);
  a.jumpBuffer = countDown(a.jumpBuffer);
  if ((u.fire || a.fireBuffer !== undefined) && a.cooldown <= 0) {
    a.cooldown = FIRE_INTERVAL - 0.0001;
    const aim = a.fireBuffer ?? u.aim;
    a.fireBuffer = undefined;
    return shoot(a, aim, nextShot, emit);
  }
}

function rebound(a: Pilot, effort: number, pitch: number, emit: Emit, floor: number) {
  const p = a.player;
  const jumping = a.input.jump || a.jumpBuffer > 0;
  const tx = Math.round(p.x / pitch),
    tz = Math.round(p.z / pitch);
  const pad = isBoost(tx, tz) ? (floor ? 'sky:' : '') + tx + ',' + tz : undefined;
  // A fresh gold mat launches automatically. Standing still on the
  // same one after a launch lets you settle without having to walk off.
  const boost = pad !== undefined && (jumping || a.lastGold !== pad);
  a.lastGold = pad;

  // Measure incoming energy as equivalent height, correcting for the
  // fraction of the simulation tick that ran past the trampoline.
  const incoming = Math.max(0, p.y + (p.vy * p.vy) / (2 * GRAVITY));
  const idle = idleHeight(p.size);
  // Holding gives diminishing lift. Timing still adds the full bonus
  // at any altitude, including when reactivating the same gold mat.
  const scale = lift(p.size);
  const gain = (4.5 * scale) / (1 + (incoming / (16 * scale)) ** 2);
  const launch = scale * (pad !== undefined ? BOOST_HEIGHT : JUMP_HEIGHT);
  a.poweredHeight = a.gentle ? launch : Math.max(launch, incoming + gain);
  const timed = p.y <= 0 && a.jumpBuffer > 0 && (!a.gentle || boost);
  let height: number;
  if (boost || jumping) {
    height = a.poweredHeight + (timed ? scale * timingBonus(a.jumpBuffer, EARLY_WINDOW) : 0);
    a.passive = 0;
  } else {
    // Keep the first rebound lively even when the player releases every
    // button. Successive idle contacts absorb progressively more energy.
    if (effort > 0.1) a.passive = 0;
    const restitution = Math.max(0.28, 0.9 - 0.18 * a.passive);
    height = Math.max(idle + 0.45 * effort, incoming * restitution * restitution);
    if (effort <= 0.1) ++a.passive;
  }
  a.gentle = height <= idle + 0.5;
  a.latePress = !a.gentle && !timed && p.y <= 0 ? LATE_WINDOW : 0;
  a.jumpBuffer = 0;
  p.y = Math.max(0, p.y);
  p.vy = Math.sqrt(2 * GRAVITY * (height - p.y));
  p.y += floor;
  emit({ ...at(p), kind: 'bounce', serial: ++a.bounces, boost, power: Math.min(1, p.vy / FULL_FX_SPEED) });
}

function shoot(actor: Pilot, aim: Point, nextShot: number, emit: Emit) {
  const p = actor.player;
  const length = Math.hypot(aim.x, aim.y, aim.z);
  if (!length || !Number.isFinite(length)) return;
  const shot: Shot = {
    id: nextShot,
    serial: ++actor.fired,
    owner: p.id,
    color: p.color,
    ...origin(p),
    vx: (aim.x / length) * HEART_SPEED,
    vy: (aim.y / length) * HEART_SPEED,
    vz: (aim.z / length) * HEART_SPEED,
  };

  emit({ ...at(p, shot), kind: 'shoot', serial: shot.serial, shot: shot.id });
  return shot;
}
