import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import { Server } from 'socket.io';
import { io, Socket } from 'socket.io-client';
import { targets } from './targets';
import { attachPark } from './server';
import { origin, State } from './protocol';

function snapshot(client: Socket, ready: (s: State) => boolean): Promise<State> {
  return new Promise((resolve) => {
    function receive(s: State) {
      if (!ready(s)) return;
      client.off('state', receive);
      resolve(s);
    }
    client.on('state', receive);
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
      client.emit('join', { room: 'three', color });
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
