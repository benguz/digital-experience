import type { State, Motor, Player, Shot } from './protocol';
import { targets } from './targets';

// Independent snapshots, no rounding or reliance on delivery of earlier frames.
// Pack the common room once, then attach only the recipient's input state.
export function packRoom(s: State) {
  const sizes: number[] = [];
  for (let i = 0; i < s.skySizes.length; i++) if (s.skySizes[i] !== 1) sizes.push(i, s.skySizes[i]);
  const players = s.players.map(
    (p) =>
      [
        p.id,
        p.color,
        p.x,
        p.y,
        p.z,
        p.vx,
        p.vy,
        p.vz,
        p.yaw,
        p.size,
        p.dance,
        p.routine,
        p.streak,
        p.target,
        p.score,
        p.stars,
        p.rainbow,
        p.bot ? 1 : 0,
        p.partner,
        p.duet,
        p.deck ? 1 : 0,
        p.tone,
      ] as const
  );
  const owners = new Map(s.players.map((p, i) => [p.id, i]));
  const shots = s.shots.map(
    (h) => [h.id, owners.get(h.owner) ?? h.owner, h.serial, h.color, h.x, h.y, h.z, h.vx, h.vy, h.vz] as const
  );
  return [
    s.step,
    s.expansionElapsed,
    s.party,
    s.progress,
    sizes,
    players,
    shots,
    s.reveals,
    s.visitors,
    s.swims,
  ] as const;
}
export function packMotor(m: Motor) {
  const u = m.input;
  return [
    u.seq,
    u.x,
    u.z,
    u.yaw,
    u.fire,
    u.jump,
    u.aim.x,
    u.aim.y,
    u.aim.z,
    m.jumpBuffer,
    m.latePress,
    m.poweredHeight,
    m.gentle,
    m.passive,
    m.lastGold,
    m.fireBuffer,
    m.fired,
    m.bounces,
    m.cooldown,
  ] as const;
}

export function unpackRoom([
  step,
  expansionElapsed,
  party,
  progress,
  sizes,
  people,
  hearts,
  reveals,
  visitors,
  swims,
]: ReturnType<typeof packRoom>): State {
  const skySizes = Array(targets.length).fill(1);
  for (let i = 0; i < sizes.length; i += 2) skySizes[sizes[i]] = sizes[i + 1];
  const players: Player[] = people.map(
    ([
      id,
      color,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      yaw,
      size,
      dance,
      routine,
      streak,
      target,
      score,
      stars,
      rainbow,
      bot,
      partner,
      duet,
      deck,
      tone = 0,
    ]) => ({
      id,
      color,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      yaw,
      size,
      dance,
      routine,
      streak,
      target,
      score,
      stars,
      rainbow,
      bot: !!bot,
      partner: partner ?? undefined,
      duet: duet ?? undefined,
      deck: deck ? true : undefined,
      tone,
    })
  );
  const shots: Shot[] = hearts.map(([id, owner, serial, color, x, y, z, vx, vy, vz]) => ({
    id,
    owner: typeof owner === 'number' ? players[owner].id : owner,
    serial,
    color,
    x,
    y,
    z,
    vx,
    vy,
    vz,
  }));
  return {
    step,
    expansionElapsed,
    party,
    progress,
    skySizes,
    players,
    shots,
    reveals: reveals ?? undefined,
    visitors: visitors ?? undefined,
    swims: swims ?? undefined,
  };
}

export function unpackMotor([
  seq,
  x,
  z,
  yaw,
  fire,
  jump,
  ax,
  ay,
  az,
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
]: ReturnType<typeof packMotor>): Motor {
  return {
    input: { seq: seq ?? undefined, x, z, yaw, fire, jump, aim: { x: ax, y: ay, z: az } },
    jumpBuffer,
    latePress,
    poweredHeight,
    gentle,
    passive,
    lastGold: lastGold ?? undefined,
    fireBuffer: fireBuffer ?? undefined,
    fired,
    bounces,
    cooldown,
  };
}
