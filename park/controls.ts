import type { Input } from './protocol';

const get = (id: string) => document.getElementById(id)!;
const keys = [
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'KeyQ',
  'KeyE',
  'KeyR',
  'KeyF',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
];

export class Controls {
  yaw = 0;
  pitch = 0.29;
  zoom = 6.05;
  active = false;
  pointer?: { x: number; y: number };
  private held = new Set<string>();
  private touchX = 0;
  private touchY = 0;
  private drag?: {
    id: number;
    x: number;
    y: number;
    startX: number;
    startY: number;
    moving: boolean;
    touch: boolean;
  };
  private stickPointer = -1;
  private joy = get('stick').firstElementChild as HTMLElement;

  constructor(
    private emit: () => void,
    private dance: () => void
  ) {
    const world = get('world');
    world.oncontextmenu = (e) => e.preventDefault();
    world.addEventListener(
      'wheel',
      (e) => {
        if (!this.active) return;
        this.zoom = Math.min(10, Math.max(4.7, this.zoom + e.deltaY * 0.007));
        e.preventDefault();
      },
      { passive: false }
    );
    world.onpointerdown = (e) => {
      if (!this.active || this.drag) return;
      const x = e.clientX,
        y = e.clientY;
      const touch = e.pointerType === 'touch';
      this.drag = { id: e.pointerId, x, y, startX: x, startY: y, moving: false, touch };
      this.pointer = { x, y };
      world.setPointerCapture(e.pointerId);
      if (e.button === 0 && !touch) {
        this.held.add('mouse');
        this.emit();
      }
    };
    world.onpointermove = (e) => {
      if (!this.active) return;
      const d = this.drag,
        x = e.clientX,
        y = e.clientY;
      if (!d) {
        if (e.pointerType === 'mouse') this.pointer = { x, y };
        return;
      }
      if (e.pointerId !== d.id) return;
      if (this.held.has('mouse')) {
        this.pointer = { x, y };
        return;
      }
      if (Math.hypot(x - d.startX, y - d.startY) > 5) d.moving = true;
      if (d.moving) {
        this.pointer = undefined;
        this.yaw -= (x - d.x) * (d.touch ? 0.007 : 0.005);
        this.pitch = Math.max(-0.19, Math.min(0.88, this.pitch - (y - d.y) * 0.0035));
        d.x = x;
        d.y = y;
      }
    };
    const release = (e: PointerEvent) => {
      if (this.drag?.id !== e.pointerId) return;
      if (e.type === 'pointerup' && this.drag.touch && !this.drag.moving) {
        this.held.add('mouse');
        this.emit();
      }
      if (this.drag.touch) this.pointer = undefined;
      this.drag = undefined;
      this.held.delete('mouse');
      this.emit();
    };
    world.onpointerup = world.onpointercancel = world.onlostpointercapture = release;
    world.onpointerleave = () => {
      if (!this.drag) this.pointer = undefined;
    };
    window.addEventListener('keydown', (e) => {
      if (!this.active || !keys.includes(e.code) || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'KeyR') {
        this.dance();
        return;
      }
      this.held.add(e.code);
      this.emit();
    });
    window.addEventListener('keyup', (e) => {
      if (this.held.delete(e.code)) this.emit();
    });
    window.addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.reset();
    });
    for (const id of ['hop', 'fire']) {
      const btn = get(id);
      let previous: PointerEvent | undefined;
      btn.onpointermove = (e) => {
        if (!this.active || id !== 'fire' || previous?.pointerId !== e.pointerId) return;
        this.yaw += (e.clientX - previous.clientX) * 0.007;
        this.pitch = Math.max(-0.19, Math.min(0.88, this.pitch + (e.clientY - previous.clientY) * 0.005));
        previous = e;
      };
      btn.onpointerdown = (e) => {
        if (!this.active) return;
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        previous = e;
        this.held.add(id);
        this.pointer = undefined;
        this.emit();
      };
      btn.onpointerup =
        btn.onpointercancel =
        btn.onlostpointercapture =
          () => {
            previous = undefined;
            if (this.held.delete(id)) this.emit();
          };
    }
    get('boogie').onclick = () => {
      if (this.active) this.dance();
    };
    const stick = get('stick');
    const move = (e: PointerEvent) => {
      if (e.pointerId !== this.stickPointer) return;
      const r = stick.getBoundingClientRect(),
        half = r.width / 2;
      const x = e.clientX - r.left - half,
        y = e.clientY - r.top - half;
      const d = Math.max(half * 0.66, Math.hypot(x, y));
      this.touchX = x / d;
      this.touchY = y / d;
      this.joy.style.transform =
        'translate(' + this.touchX * half * 0.64 + 'px,' + this.touchY * half * 0.64 + 'px)';
    };
    stick.onpointerdown = (e) => {
      if (!this.active) return;
      stick.setPointerCapture(e.pointerId);
      this.stickPointer = e.pointerId;
      move(e);
    };
    stick.onpointermove = move;
    stick.onlostpointercapture =
      stick.onpointerup =
      stick.onpointercancel =
        (e) => {
          if (e.pointerId === this.stickPointer) this.centerStick();
        };
  }
  private centerStick() {
    this.stickPointer = -1;
    this.touchX = this.touchY = 0;
    this.joy.style.transform = '';
  }
  reset() {
    this.centerStick();
    this.held.clear();
    this.pointer = undefined;
    this.drag = undefined;
    if (this.active) this.emit();
  }
  get firing() {
    return this.held.has('mouse') || this.held.has('fire') || this.held.has('KeyF');
  }
  turn(dt: number) {
    const dir =
      Number(this.held.has('ArrowRight') || this.held.has('KeyE')) -
      Number(this.held.has('ArrowLeft') || this.held.has('KeyQ'));
    if (dir) {
      this.yaw += dir * dt * 2.53;
      this.pointer = undefined;
    }
  }
  read(aim: Input['aim']): Input {
    const k = this.held;
    const side = Number(k.has('KeyD')) - Number(k.has('KeyA')) + this.touchX;
    const front =
      Number(k.has('KeyW') || k.has('ArrowUp')) - Number(k.has('KeyS') || k.has('ArrowDown')) - this.touchY;
    const len = Math.max(1, Math.hypot(side, front));
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    return {
      x: (side * c + front * s) / len,
      z: (side * s - front * c) / len,
      yaw: this.yaw,
      jump: k.has('Space') || k.has('hop'),
      fire: this.firing,
      aim,
    };
  }
}
