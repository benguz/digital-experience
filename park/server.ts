import { scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Server } from 'socket.io';
import { z } from 'zod';
import { Park } from './game';
import { COLORS, Input, Join, Welcome } from './protocol';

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
  password: z.string().max(128).optional(),
  exact: z.boolean().default(false),
});
const input = z.object({
  x: z.number().finite().min(-1).max(1),
  z: z.number().finite().min(-1).max(1),
  yaw: z.number().finite(),
  jump: z.boolean(),
  fire: z.boolean(),
  aim: z.object({ x: z.number().finite(), y: z.number().finite(), z: z.number().finite() }),
});

export function attachPark(io: Server) {
  const ns = io.of('/park');
  const attempts = new Map<string, { count: number; until: number }>();
  const rooms = new Map<string, Park>();
  const channel = (room: string) => 'park:' + room;

  const loop = setInterval(() => {
    for (const [room, park] of rooms) {
      park.tick();
      ns.to(channel(room)).volatile.emit('state', park.state);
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
          // A reliable event makes the transport temporarily unwritable.
          // Send the volatile snapshot first so busy ticks stay smooth.
          if (event.kind === 'join') ns.to(group).emit('event', event);
          else queueMicrotask(() => ns.to(group).emit('event', event));
        }, special);
        rooms.set(room, game);
      }
      if (!game.join(socket.id, choice.data.color)) {
        socket.emit('full');
        return;
      }
      park = game;
      socket.join(channel(room));
      const state = park.state;
      const yaw = state.players.find((p) => p.id === socket.id)!.yaw;
      const welcome: Welcome = { id: socket.id, room: room.slice(prefix.length), yaw };
      socket.emit('welcome', welcome);
      socket.emit('state', state);
    });

    socket.on('input', (data) => {
      if (!park) return;
      const parsed = input.safeParse(data);
      if (parsed.success) park.input(socket.id, parsed.data as Input);
    });
    socket.on('color', (data) => park?.setColor(socket.id, data));
    socket.on('replay', () => park?.replay());
    socket.on('wave', () => park?.wave(socket.id));
    socket.on('disconnect', () => {
      if (!park) return;
      park.leave(socket.id);
      if (!park.people) rooms.delete(room);
    });
  });
}
