import { Park } from './game';
import { STEP } from './motion';
import type { Input, ParkEvent } from './protocol';

export type SoloStart = { epoch: number; checkpoint: ReturnType<Park['checkpoint']> };
export type SoloBatch = { epoch: number; steps: number; input?: Input };

// Ordered batches describe elapsed physics steps BEFORE an input change.
// The server replays them without accepting client positions, scores or hits.
export class Solo {
  readonly game: Park;
  private accumulator = 0;
  private pending = 0;
  private heldSteps = 0;
  private epoch: number;
  private last?: Input;
  constructor(
    start: SoloStart,
    private id: string,
    emit: (event: ParkEvent) => void,
    private send: (batch: SoloBatch) => void
  ) {
    this.epoch = start.epoch;
    this.game = Park.resume(start.checkpoint, emit);
  }
  flush(input?: Input) {
    if (!this.pending && !input) return;
    this.send({ epoch: this.epoch, steps: this.pending, input });
    this.pending = 0;
  }
  input(input: Input) {
    const old = this.last;
    if (
      old &&
      old.jump === input.jump &&
      old.fire === input.fire &&
      old.x === input.x &&
      old.z === input.z &&
      old.yaw === input.yaw &&
      (!input.fire || (old.aim.x === input.aim.x && old.aim.y === input.aim.y && old.aim.z === input.aim.z))
    )
      return;
    this.last = input;
    this.heldSteps = 0;
    this.flush(input);
    this.game.input(this.id, input);
  }
  advance(dt: number, sample?: () => Input) {
    this.accumulator += Math.min(dt, 0.1);
    const steps = Math.floor(this.accumulator / STEP);
    if (!steps) return false;
    this.accumulator -= steps * STEP;
    if (sample) this.input(sample());
    this.game.tick(steps);
    this.pending += steps;
    // Refresh held controls before the normal half-second idle timeout.
    this.heldSteps += steps;
    if (this.heldSteps >= 15 && this.last) {
      this.heldSteps = 0;
      this.game.input(this.id, this.last);
      this.flush(this.last);
    } else if (this.pending >= 4) this.flush();
    return true;
  }
}
