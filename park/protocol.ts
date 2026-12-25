// Arena units are metres. Origin at the centre of the park, +Y up.
// Yaw is in radians, 0 points down -Z, π/2 points along +X.
export const TILE = 5;
export const LIMIT = 4; // tile indices are -4 through +4 on both axes
export const EDGE = TILE * (LIMIT + 0.5);
export const COLORS = 8;
export const skinTones = ['#fffaf3', '#ffdfbf', '#edb784', '#c8885e', '#995e42', '#754738'] as const;
export const MEGA_SIZE = 10;
export const MEGA_LIMIT = 13;
export const MEGA_TILE_SCALE = 1.4;
export const EXPANSION_DURATION = 4.6;

// The same moving boundary drives the physics, fence and unfolding mats.
// Leave time for the opening camera lift and the final confetti burst.
export function expansionProgress(elapsed: number) {
  const u = Math.min(1, Math.max(0, (elapsed - 0.55) / 2.9));
  return u * u * (3 - 2 * u);
}

// Mat centres and star locations are stored in the original 5 m grid.
export function tileScale(elapsed: number) {
  return 1 + (MEGA_TILE_SCALE - 1) * expansionProgress(elapsed);
}

export function tilePitch(elapsed: number) {
  return TILE * tileScale(elapsed);
}

export function parkEdge(elapsed: number) {
  const halfWidth = LIMIT + 0.5 + (MEGA_LIMIT - LIMIT) * expansionProgress(elapsed);
  return halfWidth * tilePitch(elapsed);
}

export const SPEED = 9;
export const GRAVITY = 26;
export const JUMP_HEIGHT = 5;
export const PERFECT_BONUS = 6;
export const idleHeight = (size: number) => 0.48 * Math.sqrt(size);
export const STREAK = 3;
export const PARTY_GOAL = 3;
export const DANCE_DURATION = 4;
export const PARTY_DURATION = 8;
export const ROUTINES = 6;
export const SKY_MOVES = 3;
export const RECORD_HEIGHT = 75;
export const FIRE_INTERVAL = 0.3;
export const HEART_SPEED = 28;

export function isBoost(ix: number, iz: number) {
  // The eight new courts surrounding the original one repeat its launch pattern.
  const width = 2 * LIMIT + 1;
  ix -= Math.round(ix / width) * width;
  iz -= Math.round(iz / width) * width;
  return (
    (ix === 0 && iz === 0) ||
    (Math.abs(ix) === 3 && Math.abs(iz) === 3) ||
    (Math.abs(ix) === 2 && iz === 0) ||
    (ix === 0 && Math.abs(iz) === 2)
  );
}

// A bit per launch pad makes each star collectible once per player.
export const STARS: (Point & { bit: number })[] = [];
for (let i = -LIMIT; i <= LIMIT; i++)
  for (let j = -LIMIT; j <= LIMIT; j++) {
    if (!isBoost(i, j)) continue;
    // Five quick pickups, then two pairs of higher stars on the diagonals.
    const y = !i || !j ? 6.8 : i === j ? 14 : 22;
    STARS.push({ x: i * TILE, y, z: j * TILE, bit: 1 << STARS.length });
  }
export const CROWN_GOAL = 3;
export const ALL_STARS = (1 << STARS.length) - 1;
export const STAR_SIZE = 1.32;
export const STAR_BOB = 0.132;
export const starCount = (mask: number) => STARS.reduce((n, s) => n + Number(!!(s.bit & mask)), 0);

// 'join' -> 'welcome', or 'full' if an invite room has eight humans.
// 'input' at 30Hz while playing, 'wave' (no payload), 'color' (integer 0..7).
export type Join = {
  room: string;
  color: number;
  tone?: number;
  solo?: boolean;
  predict?: boolean;
  compact?: boolean;
  exact?: boolean;
  password?: string;
};
export type Welcome = { id: string; room: string; yaw: number };
export type Input = {
  seq?: number;
  x: number;
  z: number;
  yaw: number;
  jump: boolean;
  fire: boolean;
  aim: Point; // World direction. Never a lock or a destination.
};

export type Point = { x: number; y: number; z: number };
export type Body = Point & { vx: number; vy: number; vz: number };
export type Player = Body & {
  id: string;
  bot: boolean;
  color: number;
  tone: number;
  yaw: number;
  size: number;
  dance: number;
  routine: number;
  partner?: string;
  duet?: number;
  deck?: boolean;
  streak: number;
  target: string;
  score: number;
  stars: number;
  rainbow: number;
};
export type Visitor = Body & { index: number; yaw: number; remaining: number };
export type Shot = Body & {
  preview?: boolean;
  serial: number;
  id: number;
  owner: string;
  color: number;
};

export function origin(p: Point & { size: number }): Point {
  return { x: p.x, y: p.y + p.size, z: p.z };
}

// 'state' at 30Hz. Durations (party, dance) count down in seconds.
// progress is the number of dances towards the next group party.
// Everything needed to replay one player's controls. Scores, growth and
// collisions with other players are resolved only by the room.
export type Motor = {
  input: Input;
  jumpBuffer: number;
  latePress: number;
  poweredHeight: number;
  gentle: boolean;
  passive: number;
  lastGold?: string;
  fireBuffer?: Point;
  fired: number;
  bounces: number;
  cooldown: number;
};
export type State = {
  step: number; // completed 60 Hz physics steps, independent of packet delivery
  expansionElapsed: number; // -1 before expansion, then seconds since the first 10× bunny
  players: Player[];
  shots: Shot[];
  reveals?: number;
  visitors?: Visitor[];
  skySizes: number[];
  swims?: Record<number, number>; // whale index to first hit step
  party: number;
  progress: number;
};

// 'event' effects. id is the actor. For hit and dance it's the shooter,
// target is the recipient, x/y/z is the impact. A wave is a free dance.
export type ParkEvent = Point & { id: string; color: number } & (
    | { kind: 'bounce'; serial: number; boost: boolean; power: number } // power 0..1
    | { kind: 'shoot'; serial: number; shot: number }
    | { kind: 'reveal'; index: number; complete: boolean }
    | { kind: 'record'; height: number; first: boolean; announce: boolean }
    | { kind: 'skyHit'; index: number }
    | { kind: 'star'; count: number }
    | { kind: 'hit' | 'dance'; target: string; streak: number }
    | { kind: 'wave' | 'party' | 'join' | 'expand' }
  );

export const SKY_FLOOR = 225;
export const SKY_LIMIT = 3;
export const DUET = 6;

export function onDeck(x: number, z: number, pitch: number) {
  return Math.max(Math.abs(x), Math.abs(z)) < (SKY_LIMIT + 0.5) * pitch;
}

export function inReach(a: Player, b: Player) {
  if (a === b || a.bot || b.bot || a.partner || b.partner) return false;
  const gap = a.size + b.size;
  return Math.abs(a.y - b.y) < 0.9 * gap && Math.hypot(a.x - b.x, a.z - b.z) < 2.3 + 0.85 * gap;
}

// Both clients and the room sample the same six-second choreography.
export function duetPose(a: Player, b: Player, remaining: number) {
  const side = a.id < b.id ? -1 : 1;
  const time = DUET - remaining;
  const beat = Math.PI * 4 * time;
  const angle = (Math.PI * 2 * time) / 3 + 0.24 * Math.sin(beat * 0.5);
  const hop = 0.55 * Math.sin(beat * 0.5) ** 2;
  return {
    side,
    beat,
    angle,
    dx: side * 0.57 * a.size * Math.cos(angle),
    dz: -side * 0.57 * a.size * Math.sin(angle),
    dy: hop + 0.595 * (Math.max(a.size, b.size) - a.size),
  };
}
