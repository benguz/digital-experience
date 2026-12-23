import { advanceMotor, capture, type Pilot } from './game';
import { STEP } from './motion';
import {
  EXPANSION_DURATION,
  GRAVITY,
  parkEdge,
  tilePitch,
  type Motor,
  type Input,
  type ParkEvent,
  type Shot,
  type State,
} from './protocol';

// Limit speculative travel to a quarter second, even when the connection stalls.
const MAX_STEPS = 15;
type Command = { tick: number; input: Input };

export class Prediction {
  private seq = 0;
  private tick = 0;
  private fraction = 0;
  private pending: Command[] = [];
  private lead?: number;
  private serverStep?: number;
  private rate = 1;
  private correctionY = 0;
  private remoteTime = 0;
  private remoteRate = 1;

  private ahead = 0;
  private elapsed = -1;
  private pilot?: Pilot;
  private previews: Shot[] = [];
  private played = { bounce: 0, shoot: 0 };

  constructor(
    private id: string,
    private emit: (event: ParkEvent) => void
  ) {}

  // The same serials identify predicted, replayed and confirmed effects.
  event = (e: ParkEvent) => {
    if (e.id === this.id && (e.kind === 'shoot' || e.kind === 'bounce')) {
      if (e.serial <= this.played[e.kind]) return;
      this.played[e.kind] = e.serial;
    }
    this.emit(e);
  };

  input(data: Input) {
    const input = { ...data, seq: ++this.seq };
    this.pending.push({ tick: this.tick, input });
    if (this.pending.length > 96) this.pending.shift();
    if (this.pilot) capture(this.pilot, input);
    return input;
  }

  reconcile(state: State, motor: Motor) {
    const index = state.players.findIndex((p) => p.id === this.id);
    if (index < 0) return;
    if (this.serverStep !== undefined && state.step < this.serverStep) return;
    const visibleY = this.pilot ? this.renderY : undefined;
    this.pilot = { ...motor, player: { ...state.players[index] } };
    this.elapsed = state.expansionElapsed;
    this.previews.length = 0;
    const ack = motor.input.seq ?? 0;
    let newest: Command | undefined;
    while (this.pending.length && this.pending[0].input.seq! <= ack) newest = this.pending.shift();
    // Packet arrival time isn't simulation time. Keep rendering the same
    // physics step across reconciliation, even if snapshots arrive in bursts.
    const elapsed = this.serverStep === undefined ? 0 : state.step - this.serverStep;
    this.serverStep = state.step;
    // Other players share the server clock. Keep a small extrapolation
    // margin so an early snapshot doesn't skip a frame of their jump.
    this.remoteTime = Math.max(0, this.remoteTime - elapsed * STEP);
    this.remoteRate = 1 + Math.max(-0.05, Math.min(0.05, (STEP - this.remoteTime) * 2));
    const remaining = this.ahead - elapsed;
    if (newest) {
      const delta = Math.min(MAX_STEPS, Math.max(0, this.tick - newest.tick - 2));
      this.lead = this.lead === undefined ? delta : this.lead * 0.9 + delta * 0.1;
    }
    const target = this.lead ?? Math.min(MAX_STEPS, this.tick - (this.pending[0]?.tick ?? this.tick));
    this.ahead = Math.max(0, Math.min(MAX_STEPS, remaining));
    // Correct clock drift by a few percent, not whole steps. Re-anchor
    // immediately on first input or after a long suspension.
    if ((!ack && this.lead === undefined) || remaining < -MAX_STEPS) this.ahead = Math.round(target);
    this.rate = 1 + Math.max(-0.045, Math.min(0.045, (target - this.ahead) * 0.018));
    let i = 0;
    for (let t = this.tick - this.ahead; t <= this.tick; t++) {
      while (i < this.pending.length && this.pending[i].tick <= t) capture(this.pilot, this.pending[i++].input);
      if (t < this.tick) this.step();
    }
    // An accepted jump can start on a different step. Retain the old
    // rendered height, then ease out just that error, never the physics.
    if (visibleY !== undefined) {
      const limit = Math.max(2, Math.abs(this.pilot.player.vy) * 0.15);
      this.correctionY = Math.max(-limit, Math.min(limit, visibleY - this.height()));
    }
  }

  private step() {
    const pilot = this.pilot!;
    if (this.elapsed >= 0 && this.elapsed < EXPANSION_DURATION) {
      const pitch = tilePitch(this.elapsed);
      this.elapsed = Math.min(EXPANSION_DURATION, this.elapsed + STEP);
      const ratio = tilePitch(this.elapsed) / pitch;
      pilot.player.x *= ratio;
      pilot.player.z *= ratio;
    }
    const shot = advanceMotor(
      pilot,
      parkEdge(this.elapsed),
      tilePitch(this.elapsed),
      pilot.fired + 1,
      this.event
    );
    if (shot) this.previews.push({ ...shot, preview: true });
    for (const s of this.previews) {
      s.x += s.vx * STEP;
      s.y += s.vy * STEP;
      s.z += s.vz * STEP;
    }
  }

  advance(dt: number) {
    this.remoteTime = Math.min(0.1, this.remoteTime + dt * this.remoteRate);
    this.correctionY *= Math.exp(-dt * 10);
    this.fraction += Math.min(dt, 0.1) * this.rate;
    while (this.fraction >= STEP) {
      this.fraction -= STEP;
      this.tick++;
      if (this.pilot && this.ahead < MAX_STEPS) {
        this.step();
        this.ahead++;
      }
    }
  }

  private height() {
    const p = this.pilot!.player;
    return Math.max(0, p.y + p.vy * this.fraction - 0.5 * GRAVITY * this.fraction ** 2);
  }

  get renderY() {
    return Math.max(0, this.height() + this.correctionY);
  }
  get remoteLag() {
    return this.remoteTime;
  }
  get player() {
    return this.pilot?.player;
  }
  get lag() {
    return this.fraction;
  }
  shots(confirmed: Shot[]) {
    if (!this.previews.length) return confirmed;
    return confirmed.concat(
      this.previews.filter((p) => !confirmed.some((s) => s.owner === this.id && s.serial === p.serial))
    );
  }
}
