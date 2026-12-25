import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import { Server } from 'socket.io';
import { io, Socket } from 'socket.io-client';
import { unpackRoom, unpackMotor } from './wire';
import { targets } from './targets';
import { attachPark } from './server';
import type { SoloStart } from './solo';
import { origin, State, Motor } from './protocol';

function snapshot(client: Socket, ready: (s: State) => boolean): Promise<State> {
  return new Promise((resolve) => {
    function compact(data: Parameters<typeof unpackRoom>[0], motor: Parameters<typeof unpackMotor>[0]) {
      assert.ok(unpackMotor(motor).input);
      receive(unpackRoom(data));
    }
    function receive(s: State) {
      if (!ready(s)) return;
      client.off('state', receive);
      client.off('frame', compact);
      resolve(s);
    }
    client.on('state', receive);
    client.on('frame', compact);
  });
}

test(
  'a third player sees the same growth as the shooter and recipient, including after rejoining',
  { timeout: 6000 },
  async (t) => {
    const http = createServer();
    const server = new Server(http);
    attachPark(server);
    const clients: Socket[] = [];
    t.after(async () => {
      clients.forEach((c) => c.close());
      await server.close();
    });
    http.listen(0, '127.0.0.1');
    await once(http, 'listening');
    const address = http.address();
    assert.ok(address && typeof address !== 'string');
    const url = 'http://127.0.0.1:' + address.port + '/park';
    async function join(color: number) {
      const client = io(url, { forceNew: true, transports: ['websocket'], reconnection: false });
      clients.push(client);
      const first = snapshot(client, () => true);
      client.emit('join', { room: 'three', color, compact: color === 2, predict: color === 2 });
      await first;
      return client;
    }
    const a = await join(0),
      b = await join(1),
      c = await join(2);
    const initial = await snapshot(c, (s) => s.players.length === 3);
    assert.ok(initial.players.every((p) => !p.bot));
    const size = (s: State) => s.players.find((p) => p.id === b.id)?.size;
    const from = origin(initial.players.find((p) => p.id === a.id)!);
    const to = origin(initial.players.find((p) => p.id === b.id)!);
    const updates = clients.map((client) => snapshot(client, (s) => size(s) > 1));
    const input = {
      x: 0,
      z: 0,
      yaw: 0,
      jump: false,
      aim: { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z },
    };
    a.emit('input', { ...input, fire: true });
    a.emit('input', { ...input, fire: false });
    const states = await Promise.all(updates);
    const grown = size(states[1]);
    assert.ok(grown > 1);
    for (const state of states) {
      assert.equal(size(state), grown);
      assert.ok(state.players.filter((p) => p.id !== b.id).every((p) => p.size === 1));
    }
    const dog = targets.findIndex((o) => o.kind === 'pup');
    const rocket = targets[dog];
    const pilot = origin(states[0].players.find((p) => p.id === a.id)!);
    const skyUpdates = clients.map((client) => snapshot(client, (s) => s.skySizes[dog] > 1));
    const aim = { x: rocket.x - pilot.x, y: rocket.y - pilot.y, z: rocket.z - pilot.z };
    a.emit('input', { ...input, aim, fire: true });
    a.emit('input', { ...input, aim, fire: false });
    const views = await Promise.all(skyUpdates);
    for (const view of views) assert.deepEqual(view.skySizes, views[0].skySizes);
    c.close();
    await snapshot(a, (s) => s.players.length === 2);
    const returning = await join(2);
    const after = await snapshot(returning, () => true);
    assert.equal(size(after), grown);
    assert.deepEqual(after.skySizes, views[0].skySizes);
  }
);

test(
  'solo handoff keeps motion, removes bots, and restores solo after the friend leaves',
  { timeout: 5000 },
  async (t) => {
    const http = createServer(),
      server = new Server(http);
    attachPark(server);
    http.listen(0, '127.0.0.1');
    await once(http, 'listening');
    const address = http.address();
    assert.ok(address && typeof address !== 'string');
    const connect = () =>
      io('http://127.0.0.1:' + address.port + '/park', {
        forceNew: true,
        transports: ['websocket'],
        reconnection: false,
      });
    const a = connect(),
      b = connect();
    t.after(async () => {
      a.close();
      b.close();
      await server.close();
    });
    const start = new Promise<SoloStart>((resolve) => a.once('soloStart', resolve));
    a.emit('join', { room: 'pair', color: 0, tone: 3, solo: true, predict: true });
    const { epoch, checkpoint } = await start;
    assert.equal(checkpoint.actors.length, 4);
    assert.equal(checkpoint.actors[0].player.tone, 3);
    a.emit('tone', 5);
    a.emit('tone', -1);
    let snapshots = 0;
    a.on('state', () => snapshots++);
    a.emit('soloBatch', {
      epoch,
      steps: 0,
      input: { x: 1, z: 0, yaw: 0, fire: false, jump: false, aim: { x: 0, y: 0, z: -1 } },
    });
    a.emit('soloBatch', { epoch, steps: 4 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal(snapshots, 0);
    const shared = new Promise<State>((resolve) =>
        a.once('shared', (state: State, motor: Motor) => {
          assert.ok(motor);
          resolve(state);
        })
      ),
      friend = snapshot(b, (s) => s.players.length === 2);
    b.emit('join', { room: 'pair', color: 1, tone: 5, solo: true });
    const state = await shared;
    assert.ok(state.players[0].x > 0);
    assert.deepEqual(state, await friend);
    assert.deepEqual(
      state.players.map((p) => p.tone),
      [5, 5]
    );
    const change = snapshot(b, (s) => s.players.some((p) => p.id === a.id && p.tone === 2));
    a.emit('tone', 2);
    const changed = await change;
    assert.equal(changed.players.find((p) => p.id === b.id)?.tone, 5);
    const ack = new Promise<Motor>((resolve) => {
      a.on('state', (_state: State, motor?: Motor) => {
        if (motor?.input.seq === 42) resolve(motor);
      });
    });
    a.emit('input', { seq: 42, x: 0, z: 0, yaw: 0, jump: true, fire: true, aim: { x: 0, y: 1, z: 0 } });
    const motor = await ack;
    assert.equal(motor.fired, 1);
    assert.equal(motor.gentle, false);
    const again = new Promise<SoloStart>((resolve) => a.once('soloStart', resolve));
    b.close();
    const next = await again;
    assert.notEqual(next.epoch, epoch);
    assert.equal(next.checkpoint.actors.length, 4);
    assert.equal(next.checkpoint.actors[0].player.id, a.id);
    assert.equal(next.checkpoint.actors[0].player.tone, 2);
  }
);
