import { advanceMotor, capture, type Pilot } from './game';
import { STEP } from './motion';
import {
  EXPANSION_DURATION,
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
  private lead = 0;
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
    this.pilot = { ...motor, player: { ...state.players[index] } };
    this.elapsed = state.expansionElapsed;
    this.previews.length = 0;
    const ack = motor.input.seq ?? 0;
    let newest: Command | undefined;
    while (this.pending.length && this.pending[0].input.seq! <= ack) newest = this.pending.shift();
    // Measure the round trip in local physics steps. The acknowledging
    // snapshot already advanced the input by two steps on the server.
    if (newest) {
      const delta = Math.min(MAX_STEPS, Math.max(0, this.tick - newest.tick - 2));
      this.lead = this.lead === 0 ? delta : this.lead * 0.8 + delta * 0.2;
    }
    const oldest = this.pending[0]?.tick ?? this.tick;
    this.ahead = Math.min(MAX_STEPS, Math.max(Math.round(this.lead), this.tick - oldest));
    let i = 0;
    for (let t = this.tick - this.ahead; t <= this.tick; t++) {
      while (i < this.pending.length && this.pending[i].tick <= t) capture(this.pilot, this.pending[i++].input);
      if (t < this.tick) this.step();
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
    this.fraction += Math.min(dt, 0.1);
    while (this.fraction >= STEP) {
      this.fraction -= STEP;
      this.tick++;
      if (this.pilot && this.ahead < MAX_STEPS) {
        this.step();
        this.ahead++;
      }
    }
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
