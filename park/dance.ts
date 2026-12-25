import { ROUTINES, SKY_MOVES } from './protocol';
import { MathUtils } from 'three';
import type { Bunny } from './bunny';

// Four beats at 120 BPM per phrase. The server's countdown is the clock, so
// friends (even late arrivals) see the same choreography on the same beat.
const TAU = Math.PI * 2;
const { sin, cos } = Math;
const { smoothstep, lerp, clamp } = MathUtils;
const partyMoves = [0, 2, 1, 5];

export function perform(b: Bunny, routine: number, elapsed: number, party: boolean) {
  const bar = Math.floor(elapsed / 2);
  const time = elapsed % 2;
  const move = party
    ? partyMoves[bar % 4]
    : routine >= ROUTINES
      ? ROUTINES + ((routine - ROUTINES + bar) % SKY_MOVES)
      : (routine + 3 * bar) % ROUTINES;
  const weight = smoothstep(Math.min(time, 2 - time), 0, 0.14);
  const phase = TAU * time;
  const sway = sin(phase);
  const step = cos(phase);
  const bounce = 0.5 - 0.5 * cos(2 * phase);
  const side = Math.tanh(4 * sin(phase / 2 + Math.PI / 2));
  let x = 0,
    hop = 0,
    lean = 0,
    roll = 0,
    twist = 0;
  let nod = 0,
    look = 0,
    tilt = 0,
    ears = 0;
  let spin = 0,
    flip = 0;

  // These are offsets from the hips. Keep the physics root planted, so
  // steering, bouncing, shooting and growing all keep working mid-routine.
  switch (move) {
    case 6: // Shooting star split leap with a double turn.
      hop = 0.92 * Math.sin((Math.PI * time) / 2) ** 2;
      spin = 2 * TAU * smoothstep(time, 0.24, 1.76);
      nod = -0.19 * hop;
      ears = 0.49 * hop;
      break;
    case 7: // Penguin skate, alternating edge and heel.
      x = 0.37 * sway;
      roll = -0.32 * sway;
      twist = 0.37 * step;
      tilt = 0.45 * sway;
      hop = 0.11 * bounce;
      ears = -0.22 * bounce;
      break;
    case 8: // Zero-gravity back tuck.
      hop = 1.27 * sin((Math.PI * time) / 2) ** 2;
      lean = -TAU * smoothstep(time, 0.29, 1.71);
      roll = 0.18 * sway;
      nod = 0.37 * hop;
      ears = -0.39 * hop;
      break;
    case 0: // Disco points. Alternate high and low on opposite beats.
      x = 0.13 * sway;
      roll = -0.29 * sway;
      twist = 0.48 * sway;
      hop = 0.09 * bounce;
      look = -twist * 0.65;
      tilt = 0.17 * step;
      ears = 0.25 * sin(phase * 2 - 0.8);
      break;
    case 1: // Running man. Trade a raised knee for a long sliding back step.
      lean = 0.23 + 0.11 * bounce;
      twist = 0.55 * side + 0.18 * cos(phase * 2);
      hop = 0.14 * (1 - bounce);
      nod = -0.22 + 0.16 * sin(phase * 2);
      look = -twist * 0.5;
      ears = -0.43 * bounce;
      break;
    case 2: {
      // Robot. Snap into a different pose on each eighth note.
      const tick = Math.floor(time * 4);
      const snap = smoothstep(time * 4 - tick, 0, 0.42);
      const stop = (i: number) => [0, 1, 1, 0, 0, -1, -1, 0][i % 8];
      const freeze = lerp(stop(tick), stop(tick + 1), snap);
      x = 0.14 * freeze;
      roll = -0.22 * freeze;
      twist = 0.44 * freeze;
      lean = 0.18 * (1 - Math.abs(freeze));
      hop = 0.09 * bounce;
      look = -0.74 * freeze;
      nod = 0.19 * (tick % 2 ? snap : 1 - snap);
      tilt = -roll;
      ears = -0.4 * Math.abs(freeze);
      break;
    }
    case 3: // Ballet. Two little skips, a pirouette, then a curtsy.
      spin = TAU * smoothstep(time, 0.53, 1.54);
      roll = 0.15 * sin(phase * 0.5);
      hop = 0.27 * sin((Math.PI * time) / 2) ** 2 + bounce * 0.06;
      lean = 0.48 * smoothstep(time, 1.51, 1.82);
      tilt = -0.25 * side;
      look = 0.35 * sin(phase + 0.5);
      break;
    case 4: // Side-to-side heel kicks and big overhead waves.
      hop = 0.25 * bounce;
      x = 0.19 * step;
      twist = -0.28 * sway;
      roll = 0.36 * sway;
      tilt = -0.55 * sway;
      nod = -0.11 * bounce;
      ears = 0.28 * step;
      break;
    case 5: {
      // A windup and an airborne cartwheel around the centre of mass.
      const u = clamp((time - 0.52) / 0.94, 0, 1);
      const flight = 4 * u * (1 - u);
      flip = -TAU * smoothstep(u, 0, 1);
      x = 0.35 * (2 * u - 1) - 0.39 * sin(-flip);
      hop = 0.9 * flight + 0.39 * (1 - cos(flip));
      roll = -0.31 * sin(phase) * (1 - flight);
      lean = 0.34 * (1 - flight) * bounce;
      ears = -0.42 * flight;
      break;
    }
  }

  b.body.position.x = x * weight;
  b.body.position.y += hop * weight;
  b.body.rotation.set(
    lerp(b.body.rotation.x, lean, weight),
    twist * weight + spin,
    lerp(b.body.rotation.z, roll, weight) + flip,
    'YXZ'
  );
  b.head.rotation.set(lerp(b.head.rotation.x, nod, weight), look * weight, tilt * weight);

  for (let i = 0; i < 2; ++i) {
    const s = i ? 1 : -1;
    const arm = b.arms[i],
      foot = b.feet[i];
    let raise = 0,
      reach = 0,
      kick = 0,
      spread = 0,
      knee = 0;
    switch (move) {
      case 6:
        raise = 0.47 + 1.91 * hop;
        spread = 1.31 * hop;
        kick = 0.42 * s * hop;
        break;
      case 7:
        raise = 1.12 + 0.51 * cos(phase * 2);
        reach = 0.45;
        kick = -1.27 * Math.max(0, s * sway);
        spread = 0.43 * Math.max(0, s * sway);
        break;
      case 8:
        raise = 2.03 - 1.31 * hop;
        reach = -0.94 * hop;
        knee = 0.84 * hop;
        kick = 1.23 * hop;
        break;
      case 0:
        raise = 1.35 + 0.97 * s * sway;
        reach = -0.18 - 0.37 * bounce;
        kick = Math.max(0, -s * sway);
        spread = 0.35 * bounce;
        break;
      case 1:
        raise = 0.35;
        reach = -0.35 + 1.16 * s * sway;
        knee = Math.max(0, s * sway);
        kick = 1.25 * s * sway;
        break;
      case 2:
        raise = 1.25 + 1.1 * s * look;
        reach = -0.65 + 2.5 * s * nod;
        kick = 0.6 * Math.max(0, s * look);
        spread = Math.abs(look) * 0.39;
        break;
      case 3:
        raise = 1.45 + 0.96 * sin((Math.PI * time) / 2);
        reach = -0.36;
        spread = i ? 0.19 : 1.2 * hop;
        kick = i ? 0.23 : -1.25 * sin((Math.PI * time) / 2);
        break;
      case 4:
        raise = 1.86 + 0.54 * cos(phase * 2);
        reach = -0.4;
        spread = 1.07 * Math.max(0, s * sway);
        kick = Math.max(0, s * sway) * 1.28;
        break;
      case 5:
        raise = 1.28 + 0.57 * hop + 0.38 * s * sway;
        reach = -0.2;
        spread = 0.66 * hop;
        kick = 0.43 * s * hop;
        break;
    }
    arm.rotation.z = lerp(arm.rotation.z, s * raise, weight);
    arm.rotation.x = lerp(arm.rotation.x, reach, weight);
    foot.rotation.x = lerp(foot.rotation.x, -kick, weight);
    foot.rotation.z = lerp(foot.rotation.z, s * spread, weight);
    foot.position.y += weight * (knee * 0.15 - s * roll * 0.12);
    b.ears[i].rotation.x += weight * ears;
    b.ears[i].rotation.z += weight * (0.14 * sin(phase - i * 0.5) - s * 0.16 * bounce);
  }
}
