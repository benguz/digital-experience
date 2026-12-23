// "Hopscotch" • F major, 120 BPM. Each bar is eight swung eighth notes.
// A dash ties a note. The mallet and celesta trade phrases each lap.
const notes: Record<string, number> = {
  C: 60,
  D: 62,
  E: 64,
  F: 65,
  J: 66,
  G: 67,
  A: 69,
  B: 70,
  c: 72,
  d: 74,
  e: 76,
  f: 77,
  g: 79,
};
const F = [41, 57, 60, 64, 67],
  Dm = [38, 53, 57, 60, 64];
const Gm = [43, 53, 58, 62, 69],
  C = [36, 52, 58, 62, 69];
const Am = [45, 55, 60, 64, 67],
  D7 = [38, 54, 57, 60, 64];
const Bb = [34, 53, 57, 60, 62],
  F7 = [41, 57, 60, 63, 67];
const song: [number[], string][] = [
  [F, 'A-c-.d-c'],
  [Dm, 'A--G.F-D'],
  [Gm, 'G-B-.A-G'],
  [C, 'E---..EG'],
  [Am, 'c-ed-c-G'],
  [D7, 'A-J-.D-A'],
  [Gm, 'B-AG.A-G'],
  [C, 'E--.C-EG'],
  [F, 'A-c-.d-c'],
  [Dm, 'A--G.F-D'],
  [Gm, 'G-B-.d-f'],
  [C, 'e---..cd'],
  [Am, 'e--dc-.G'],
  [D7, 'A--J.D-A'],
  [Gm, 'B-d-.c-B'],
  [C, 'G---....'],
  [Bb, '.df-.d-c'],
  [C, 'B--.G--.'],
  [Am, '.ce-.c-A'],
  [Dm, 'F---..FA'],
  [Gm, 'd--f.d-B'],
  [C, 'c-B-.G-E'],
  [F, 'F-AG.F--'],
  [F7, '....C-FA'],
  [Bb, '.df-.d-c'],
  [C, 'B--.G-Bd'],
  [Am, 'e--g.e-c'],
  [Dm, 'd--c.A-F'],
  [Gm, 'B-d-.c-B'],
  [C, 'G-E-.C-G'],
  [F, 'A-G-F---'],
  [C, '....C-EG'],
];

// Build a tiny bank once. The mallet's inharmonic partial dies quickly,
// leaving a warm fundamental. The bass and keys have softer, longer tails.
const tau = Math.PI * 2;
const sin = Math.sin,
  exp = Math.exp;
const instruments = {
  mallet: [
    72,
    1.2,
    (t, x) => exp(-4 * t) * (sin(x + 0.5 * sin(2 * x) * exp(-16 * t)) + 0.3 * sin(4.04 * x) * exp(-24 * t)),
  ],
  keys: [
    60,
    1.6,
    (t, x) => exp(-2.6 * t) * (0.6 * sin(x + 0.72 * sin(2 * x) * exp(-7 * t)) + 0.4 * sin(1.004 * x)),
  ],
  bass: [41, 1.6, (t, x) => exp(-2.6 * t) * (sin(x) + 0.45 * sin(2 * x) + 0.25 * sin(3 * x) * exp(-10 * t))],
  bell: [79, 1.4, (t, x) => exp(-3.8 * t) * (sin(x) + 0.3 * sin(2.009 * x) + 0.16 * sin(3 * x) * exp(-8 * t))],
  kick: [60, 0.32, (t) => exp(-16 * t) * sin(tau * (58 * t + 2 * (1 - exp(-58 * t))))],
  rim: [60, 0.14, (t, x, noise) => exp(-42 * t) * (sin(1.8 * x) + 0.6 * sin(3.3 * x) + 0.6 * noise)],
  brush: [60, 0.16, (t, x, noise) => exp(-29 * t) * noise],
  clap: [60, 0.28, (t, x, noise) => exp(-17 * t) * noise * (1 + 0.85 * sin(360 * t))],
  spring: [60, 0.32, (t) => exp(-14 * t) * sin(tau * (196 * t + 4 * (1 - exp(-65 * t))) + 2 * sin(63 * t))],
  kiss: [60, 0.17, (t) => exp(-19 * t) * sin(tau * (435 * t + 2500 * t * t))],
  horn: [
    69,
    1.2,
    (t, x) =>
      (1 - exp(-12 * t)) *
      exp(-2.5 * t) *
      (sin(x + 0.08 * sin(32 * t)) + 0.48 * sin(1.004 * x) + 0.35 * sin(2 * x) + 0.18 * sin(3 * x)),
  ],
} satisfies Record<string, [number, number, (t: number, phase: number, noise: number) => number]>;

type Instrument = keyof typeof instruments;
type Cue = 'bounce' | 'boost' | 'shoot' | 'hit' | 'dance' | 'join' | 'pick' | 'star' | 'party' | 'expand';

// Two bars of rising broken chords. Numbers climb the current accompaniment
// in thirds so this fits wherever the expansion happens in the song.
// prettier-ignore
const fanfare = [
  1, 2, 3, 4, 5, 0, 4, 0,  3, 4, 5, 6, 7, 0, 5, 0,
  4, 5, 6, 7, 8, 0, 7, 0,  5, 6, 7, 0, 8, 0, 0, 0,
];

export class ParkSound {
  private ctx?: AudioContext;
  private master!: GainNode;
  private mix!: GainNode;
  private bank = new Map<Instrument, AudioBuffer>();
  private enabled = false;
  private playing = false;
  private timer?: number;
  private idle?: number;
  private step = 0;
  private next = 0;
  private discoUntil = 0;
  private partyUntil = 0;
  private lift?: { start: number; volume: number };
  private last: Partial<Record<Cue, number>> = {};
  private combo = 0;

  enable(on: boolean) {
    if (on && !this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        return; // Play silently on devices without an available audio output.
      }
      const ctx = this.ctx;
      this.mix = ctx.createGain();
      this.master = ctx.createGain();
      this.master.gain.value = 0;
      this.mix.connect(this.master).connect(ctx.destination);
      const echo = ctx.createDelay();
      const wet = ctx.createGain();
      echo.delayTime.value = 0.1875;
      wet.gain.value = 0.11;
      this.mix.connect(echo).connect(wet).connect(this.master);

      for (const name of Object.keys(instruments) as Instrument[]) {
        const [key, duration, wave] = instruments[name];
        const rate = 32000;
        const buffer = ctx.createBuffer(1, Math.ceil(duration * rate), rate);
        const data = buffer.getChannelData(0);
        const freq = 440 * 2 ** ((key - 69) / 12);
        let last = 0;
        for (let i = 0; i < data.length; i++) {
          const t = i / rate;
          const noise = Math.random() - 0.5;
          data[i] = wave(t, tau * freq * t, noise - last) * Math.min(1, t * 350, (duration - t) * 100);
          last = noise;
        }
        this.bank.set(name, buffer);
      }
      document.addEventListener('visibilitychange', this.sync);
    }
    this.enabled = on;
    this.sync();
  }

  setPlaying(playing: boolean) {
    this.playing = playing;
    if (!playing) {
      this.discoUntil = this.partyUntil = 0;
      this.lift = undefined;
    }
  }

  private sync = () => {
    const ctx = this.ctx;
    if (!ctx) return;
    const active = this.enabled && !document.hidden;
    this.master.gain.setTargetAtTime(active ? 0.76 : 0, ctx.currentTime, 0.018);
    window.clearInterval(this.timer);
    window.clearTimeout(this.idle);
    if (!active) {
      this.lift = undefined;
      // Let scheduled notes finish silently so they don't fire on return.
      this.idle = window.setTimeout(() => ctx.suspend(), 1800);
      return;
    }
    void ctx.resume();
    this.next = Math.max(this.next, ctx.currentTime + 0.02);
    this.schedule();
    this.timer = window.setInterval(this.schedule, 50);
  };

  private note(name: Instrument, at: number, key: number, volume: number, length = 1, pan = 0) {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = this.bank.get(name)!;
    source.playbackRate.value = 2 ** ((key - instruments[name][0]) / 12);
    const amp = ctx.createGain();
    amp.gain.value = volume;
    amp.gain.setTargetAtTime(0, at + length, 0.023);
    source.connect(amp);
    if (pan) {
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      amp.connect(stereo).connect(this.mix);
    } else amp.connect(this.mix);
    source.start(at);
    source.stop(at + length + 0.12);
  }

  // Schedule against the audio clock, so frame drops don't bend the tempo.
  private schedule = () => {
    const now = this.ctx!.currentTime;
    if (this.next < now) this.next = now + 0.01;
    while (this.next < now + 0.18) {
      const bar = Math.floor(this.step / 8);
      const i = this.step % 8;
      const at = this.next + (i % 2 ? 0.016 : 0);
      const [chord, melody] = song[bar % song.length];
      const disco = at < this.discoUntil;
      const party = at < this.partyUntil;
      if (this.lift) {
        const k = (this.step - this.lift.start) * 2;
        for (let j = k; j < k + 2; j++) {
          const degree = fanfare[j];
          if (!degree) continue;
          const key = chord[1 + (degree % 3)] + 12 * Math.floor(degree / 3);
          const when = at + (j - k) * 0.125;
          const accent = !fanfare[j + 1];
          const v = this.lift.volume * (0.68 + j / 80);
          this.note(
            j % 2 ? 'mallet' : 'bell',
            when,
            key,
            v * (accent ? 0.155 : 0.115),
            0.45,
            sin(j * 0.37) * 0.52
          );
          if (accent) this.note('horn', when, key - 12, v * 0.105, j === fanfare.length - 4 ? 0.66 : 0.32);
        }
        if (k + 2 >= fanfare.length) this.lift = undefined;
      }
      const answer = bar % 16 >= 8 !== bar % 64 >= 32;
      const pitch = notes[melody[i]];
      if (pitch) {
        let end = i + 1;
        while (melody[end] === '-') end++;
        this.note(
          answer ? 'bell' : 'mallet',
          at,
          pitch,
          this.lift ? 0.046 : answer ? 0.1 : 0.13,
          0.21 * (end - i),
          answer ? 0.16 : -0.12
        );
        if (party && !this.lift) this.note('mallet', at + 0.018, pitch + 12, 0.048, 0.2, -0.36);
      }
      if ((bar % 2 ? [0, 3, 6] : [0, 3, 5]).includes(i)) {
        for (let k = 1; k <= 4; k++) {
          this.note('keys', at + k * 0.008, chord[k], i ? 0.042 : 0.054, i ? 0.16 : 0.33, -0.24);
        }
      }
      if (i === 0 || i === 4 || (this.playing && (i === 3 || i === 7))) {
        this.note('bass', at, chord[0] + (i === 3 || i === 4 ? 7 : 0), i % 2 ? 0.067 : 0.13, i % 2 ? 0.13 : 0.58);
      }
      if (this.playing) {
        if (i % (disco ? 2 : 4) === 0) this.note('kick', at, 60, disco ? 0.19 : 0.14);
        if (i % 4 === 2) this.note(disco ? 'clap' : 'rim', at + 0.01, 60, disco ? 0.16 : 0.055);
        this.note('brush', at, 61 + (i % 3), i % 2 ? 0.081 : 0.036, 0.16, 0.36);
        if (!this.lift && ((disco && i % 2) || (bar % 4 === 3 && i >= 5))) {
          this.note('bell', at, chord[1 + ((i + 3) % 4)] + 12, 0.054, 0.18, 0.35);
        }
        if (party) this.note('brush', at + 0.122, 64, 0.064, 0.12, -0.42);
      }
      this.step++;
      this.next += 0.25;
    }
  };

  play(event: Cue, intensity = 1) {
    if (!this.ctx || !this.enabled || document.hidden || intensity <= 0) return;
    const t = this.ctx.currentTime;
    const elapsed = t - (this.last[event] ?? -10);
    if (elapsed < 0.085) return;
    this.last[event] = t;
    const v = Math.min(1, intensity);
    const flourish = (keys: number[], spacing = 0.075, delay = 0) =>
      keys.forEach((key, i) =>
        this.note(i % 2 ? 'bell' : 'mallet', t + delay + i * spacing, key, 0.135 * v, 0.52, i % 2 ? 0.28 : -0.28)
      );
    switch (event) {
      case 'bounce':
        this.note('spring', t, 52 + 8 * v, 0.17 * v);
        break;
      case 'boost':
        this.note('spring', t, 63, 0.25 * v);
        flourish([65, 72, 77, 81], 0.052);
        break;
      case 'shoot':
        this.note('kiss', t, 58 + Math.random() * 3, 0.088 * v);
        break;
      case 'hit':
        this.combo = elapsed < 1.3 ? (this.combo + 1) % 3 : 0;
        this.note('bell', t, [77, 81, 84][this.combo], 0.144 * v);
        break;
      case 'dance':
        this.discoUntil = Math.max(this.discoUntil, t + 4);
        flourish([65, 69, 72, 77, 81], 0.09);
        break;
      case 'party':
        this.discoUntil = this.partyUntil = t + 8;
        // The third dance and the party arrive together. Join their tunes.
        flourish([77, 74, 77, 81, 84, 81, 84], 0.125, t - (this.last.dance ?? -1) < 0.1 ? 0.49 : 0);
        break;
      case 'expand':
        this.lift = { start: this.step, volume: v };
        this.discoUntil = Math.max(this.discoUntil, t + 4.6);
        this.note('spring', t, 50, v * 0.18);
        break;
      case 'join':
        flourish([65, 72, 74, 77], 0.1);
        break;
      case 'pick':
        this.note('mallet', t, 74, 0.2 * v, 0.12);
        break;
      case 'star':
        flourish([81, 84, 89]);
        break;
    }
  }
}
