import { scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Server } from 'socket.io';
import { z } from 'zod';
import { packRoom, packMotor } from './wire';
import { Park } from './game';
import { COLORS, Input, Join, Welcome, skinTones } from './protocol';

const derive = promisify(scrypt);
const key = Buffer.from('c252196b1ee8b064a70a678cf356397320516d98a0a6fb260833b79fae592e52', 'hex');
const color = z
  .number()
  .int()
  .min(0)
  .max(COLORS - 1);
const join = z.object({
  room: z
    .string()
    .regex(/^[a-zA-Z0-9_-]{1,48}$/)
    .default('public'),
  color: color.default(0),
  tone: z
    .number()
    .int()
    .min(0)
    .max(skinTones.length - 1)
    .default(0),
  password: z.string().max(128).optional(),
  compact: z.boolean().default(false),
  predict: z.boolean().default(false),
  solo: z.boolean().default(false),
  exact: z.boolean().default(false),
});
const input = z.object({
  seq: z.number().int().nonnegative().safe().optional(),
  x: z.number().finite().min(-1).max(1),
  z: z.number().finite().min(-1).max(1),
  yaw: z.number().finite(),
  jump: z.boolean(),
  fire: z.boolean(),
  aim: z.object({ x: z.number().finite(), y: z.number().finite(), z: z.number().finite() }),
});

const batch = z.object({
  epoch: z.number().int(),
  steps: z.number().int().min(0).max(10),
  input: input.optional(),
});

export function attachPark(io: Server) {
  const ns = io.of('/park');
  const attempts = new Map<string, { count: number; until: number }>();
  const rooms = new Map<string, Park>();
  const channel = (room: string) => 'park:' + room;

  let epoch = 0;
  const solos = new Map<string, { id: string; epoch: number; credit: number; time: number }>();
  function startSolo(room: string, game: Park) {
    if (game.people !== 1) return;
    const id = game.state.players.find((p) => !p.bot)!.id;
    const client = ns.sockets.get(id);
    if (!client?.data.solo) return;
    solos.set(room, { id, epoch: ++epoch, credit: 60, time: performance.now() });
    client.emit('soloStart', { epoch, checkpoint: game.checkpoint() });
  }
  function share(room: string, game: Park) {
    const previous = solos.get(room);
    if (!previous) return;
    solos.delete(room);
    const host = ns.sockets.get(previous.id);
    host?.emit('shared', game.state, host.data.predict ? game.motor(previous.id) : undefined);
  }

  const loop = setInterval(() => {
    for (const [room, park] of rooms) {
      if (solos.has(room)) continue;
      park.tick();
      const state = park.state;
      let packed: ReturnType<typeof packRoom> | undefined;
      // Acknowledgements and held controls belong only to their sender.
      for (const player of state.players) {
        if (player.bot) continue;
        const client = ns.sockets.get(player.id);
        if (client?.data.compact) {
          packed ??= packRoom(state);
          client.volatile.emit('frame', packed, packMotor(park.motor(player.id)));
        } else client?.volatile.emit('state', state, client.data.predict ? park.motor(player.id) : undefined);
      }
    }
  }, 1000 / 30);
  loop.unref();
  io.httpServer.once('close', () => clearInterval(loop));

  ns.on('connection', (socket) => {
    let park: Park | undefined;
    let room: string;
    let verifying = false;

    socket.on('join', async (data: Join) => {
      if (park || verifying) return;
      const choice = join.safeParse(data);
      if (!choice.success) return;
      const secret = choice.data.password;
      const special = secret !== undefined;
      if (special) {
        const ip = socket.handshake.address;
        const now = Date.now();
        for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k);
        const tries = attempts.get(ip) ?? { count: 0, until: now + 30000 };
        if (tries.count >= 8) return socket.emit('locked', true);
        tries.count++;
        attempts.set(ip, tries);
        verifying = true;
        let valid = false;
        try {
          valid = timingSafeEqual((await derive(secret, 'park-destruction-2026', 32)) as Buffer, key);
        } catch {
          valid = false;
        } finally {
          verifying = false;
        }
        if (!socket.connected) return;
        if (!valid) return socket.emit('locked', false);
        attempts.delete(ip);
      }
      // The separator cannot occur in a client-supplied room code.
      const prefix = special ? 'destruction:' : '';
      room = prefix + choice.data.room;
      if (choice.data.room === 'public' && !choice.data.exact) {
        let suffix = 1;
        while (rooms.get(room)?.people >= COLORS) room = prefix + 'public-' + ++suffix;
      }
      let game = rooms.get(room);
      if (!game) {
        const group = channel(room);
        game = new Park((event) => {
          if (event.kind !== 'join' && solos.has(room)) return;
          // A reliable event makes the transport temporarily unwritable.
          // Send the volatile snapshot first so busy ticks stay smooth.
          if (event.kind === 'join') ns.to(group).emit('event', event);
          else queueMicrotask(() => ns.to(group).emit('event', event));
        }, special);
        rooms.set(room, game);
      }
      if (!game.join(socket.id, choice.data.color, choice.data.tone)) {
        socket.emit('full');
        return;
      }
      socket.data.predict = choice.data.predict;
      socket.data.compact = choice.data.compact && choice.data.predict;
      socket.data.solo = choice.data.solo;
      share(room, game);
      park = game;
      socket.join(channel(room));
      const state = park.state;
      let packed: ReturnType<typeof packRoom> | undefined;
      const yaw = state.players.find((p) => p.id === socket.id)!.yaw;
      const welcome: Welcome = { id: socket.id, room: room.slice(prefix.length), yaw };
      socket.emit('welcome', welcome);
      socket.emit('state', state, socket.data.predict && game.people > 1 ? game.motor(socket.id) : undefined);
      startSolo(room, game);
    });

    socket.on('soloBatch', (data) => {
      const solo = solos.get(room);
      if (!park || !solo || solo.id !== socket.id) return;
      const parsed = batch.safeParse(data);
      if (!parsed.success || parsed.data.epoch !== solo.epoch) return;
      const { steps, input: control } = parsed.data;
      // Allow one second of network jitter, never unlimited fast-forward.
      const now = performance.now();
      solo.credit = Math.min(60, solo.credit + (now - solo.time) * 0.06) - steps;
      solo.time = now;
      if (solo.credit < 0) {
        share(room, park);
        return;
      }
      if (steps) park.tick(steps);
      if (control) park.input(socket.id, control as Input);
    });
    socket.on('input', (data) => {
      if (!park || solos.has(room)) return;
      const parsed = input.safeParse(data);
      if (parsed.success) park.input(socket.id, parsed.data as Input);
    });
    socket.on('tone', (data) => park?.setTone(socket.id, data));
    socket.on('color', (data) => park?.setColor(socket.id, data));
    socket.on('replay', () => park?.replay());
    socket.on('hands', (target) => {
      if (typeof target === 'string' && target.length <= 64) park?.hands(socket.id, target);
    });
    socket.on('wave', () => park?.wave(socket.id));
    socket.on('disconnect', () => {
      if (!park) return;
      park.leave(socket.id);
      if (!park.people) {
        rooms.delete(room);
        solos.delete(room);
      } else startSolo(room, park);
    });
  });
}
