import { packRoom, packMotor, unpackRoom, unpackMotor } from './wire';
import { Prediction } from './prediction';
import { Solo, SoloBatch } from './solo';
// node -r ts-node/register/transpile-only --test park/game.test.ts
import { targets, SkyTargets, skyLayout } from './targets';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Park } from './game';
import { readRoom, roomLink, invitePath } from './rooms';
import {
  COLORS,
  EDGE,
  EXPANSION_DURATION,
  GRAVITY,
  HEART_SPEED,
  Input,
  MEGA_SIZE,
  origin,
  parkEdge,
  ParkEvent,
  SPEED,
  STARS,
  tilePitch,
} from './protocol';

function setup() {
  const events: ParkEvent[] = [];
  const game = new Park((event) => events.push(event));
  game.join('one', 4);
  const player = (id = 'one') => game.state.players.find((p) => p.id === id)!;
  const aimAt = (id: string) => {
    const from = origin(player()),
      to = origin(player(id));
    return { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  };
  const run = (frames: number, input: Partial<Input> = {}, id = 'one') => {
    let peak = 0;
    for (let i = 0; i < frames; ++i) {
      game.input(id, { x: 0, z: 0, yaw: 0, jump: false, fire: false, aim: { x: 0, y: 0, z: -1 }, ...input });
      game.tick();
      peak = Math.max(peak, player(id).y);
    }
    return peak;
  };
  return { game, events, player, run, aimAt };
}

test('the second human clears every bot and its shots until only one human remains', () => {
  const { game, run, player } = setup();
  const bot = game.state.players.find((p) => p.bot)!;
  game.input(bot.id, { x: 0, z: 0, yaw: 0, jump: false, fire: true, aim: { x: 0, y: 1, z: 0 } });
  run(1);
  assert.ok(game.state.shots.some((s) => s.owner === bot.id));
  game.join('two', bot.color);
  assert.deepEqual(
    game.state.players.map((p) => p.id),
    ['one', 'two']
  );
  assert.equal(game.state.shots.length, 0);
  assert.equal(player('two').color, bot.color);
  game.join('three', 2);
  game.leave('one');
  assert.deepEqual(
    game.state.players.map((p) => p.id),
    ['two', 'three']
  );
  game.leave('two');
  assert.equal(game.state.players.filter((p) => p.bot).length, 3);
});

test('friends replace bots, never a human’s chosen outfit', () => {
  const { game, player } = setup();
  assert.equal(game.state.players.filter((p) => p.bot).length, 3);
  game.setColor('one', 0);
  assert.equal(player().color, 0);
  for (let i = 1; i < COLORS; ++i) assert.ok(game.join(String(i), 0));
  assert.equal(game.state.players.length, COLORS);
  assert.equal(new Set(game.state.players.map((p) => p.color)).size, COLORS);
  assert.equal(player().color, 0);
  assert.equal(game.join('extra', 1), false);
  for (let i = 1; i < COLORS; ++i) game.leave(String(i));
  assert.equal(game.state.players.filter((p) => p.bot).length, 3);
});

test('a press interrupts a hop, gold mats auto-launch, diagonal speed stays capped', () => {
  const { player, run, events } = setup();
  assert.ok(run(4) < 0.55);
  const peak = run(25, { jump: true });
  assert.ok(peak >= 4.99 && peak <= 5.01);
  run(14, { z: 1 });
  assert.ok(Math.abs(run(35) - 10) < 0.01);
  assert.ok(events.some((e) => e.kind === 'bounce' && e.id === 'one' && e.boost));
  run(30, { x: 1, z: 1 });
  assert.ok(Math.hypot(player().vx, player().vz) <= SPEED);
  run(90, { x: 1, z: 1 });
  assert.ok(player().x < EDGE && player().z < EDGE);
});

test('a gold launch coasts onto a normal mat and retains most of the rebound before settling', () => {
  const { game, player, run, events } = setup();
  for (const id of ['a', 'b', 'c']) game.join(id, 1);
  run(13, { z: 1 });
  const launchSpeed = player().vz;
  run(15);
  assert.ok(player().vz > launchSpeed * 0.5);
  assert.ok(Math.abs(run(35) - 10) < 0.01);
  const rebound = run(40);
  assert.ok(Math.abs(rebound - 8.1) < 0.02);
  const contacts = events.filter((e) => e.kind === 'bounce' && e.id === 'one');
  assert.deepEqual(
    contacts.map((e) => e.kind === 'bounce' && e.boost),
    [true, false]
  );
  run(95);
  assert.ok(run(45) < 0.56);
});

test('idle hops grow with size and still allow immediate jumping', () => {
  const { player, run } = setup();
  assert.ok(Math.abs(run(30) - 0.48) < 0.01);
  player().size = 4;
  assert.ok(Math.abs(run(45) - 0.96) < 0.01);
  run(1, { jump: true });
  assert.ok(player().vy > 13);
});

test('size increases normal, boosted and chained jumps without multiplying stored momentum', () => {
  function peak(size: number, gold: boolean, frames: number) {
    const { game, player, run } = setup();
    game.join('friend', 1);
    Object.assign(player('friend'), { x: -18, z: -18 });
    Object.assign(player(), { size, z: gold ? 10 : 5 });
    return run(frames, { jump: true });
  }
  for (const gold of [false, true]) {
    const base = gold ? 10 : 5;
    assert.ok(Math.abs(peak(1, gold, 35) - base) < 0.02);
    assert.ok(Math.abs(peak(4, gold, 40) - 1.7 * base) < 0.02);
    assert.ok(peak(10, gold, 50) > 2.5 * base);
    assert.ok(peak(4, gold, 105) > peak(1, gold, 105));
  }
});

test('holding keeps building beyond 20m with diminishing gains; only effects saturate', () => {
  const { game, run, events } = setup();
  for (const id of ['a', 'b', 'c']) game.join(id, 1);
  assert.ok(Math.abs(run(72, { jump: true }) - 9.1) < 0.02);
  const peak = run(1200, { jump: true });
  const later = run(1200, { jump: true });
  assert.ok(peak > 25 && later > peak && later - peak < peak - 10);
  assert.ok(events.every((e) => e.kind !== 'bounce' || e.power <= 1));
});

test('precise taps reward normal, gold and very high landings on either side of contact', () => {
  function launch(height: number, offset: number, gold = false) {
    const { game, player, run } = setup();
    for (const id of ['a', 'b', 'c']) game.join(id, 1);
    const p = player();
    run(1, { jump: true });
    run(1);
    // Set up a descent that touches the mat in exactly six network frames.
    const speed = Math.sqrt(2 * GRAVITY * height);
    p.vy = -speed + GRAVITY * 0.2;
    p.y = speed * 0.2 - GRAVITY * 0.02;
    p.z = gold ? 10 : 7;
    run(6 + offset);
    run(1, { jump: true });
    run(6 - offset);
    return p.y + (p.vy * p.vy) / (2 * GRAVITY);
  }
  assert.ok(launch(6, -1) > launch(6, -5));
  assert.ok(launch(6, 1) > launch(6, 3));
  for (const offset of [-1, 1]) {
    assert.ok(launch(6, offset, true) > 15);
    assert.ok(launch(150, offset) > 154);
  }
});

test('a solo buddy returns the first dance without filling the party meter', () => {
  const { game, player, run, aimAt } = setup();
  const friend = game.state.players.find((p) => p.bot)!;
  run(27, { fire: true, aim: aimAt(friend.id) });
  run(61);
  assert.ok(player().dance > 0 && friend.dance > 0);
  assert.equal(game.state.progress, 1);
});

test('switching targets breaks the chain, three hits share a dance, three dances start a party', () => {
  const { player, run, events, game, aimAt } = setup();
  for (const id of ['a', 'b', 'c']) game.join(id, 1);
  const shoot = (target: string, n: number) => {
    run(n * 9, { fire: true, aim: aimAt(target) });
    run(12);
  };
  shoot('a', 2);
  assert.equal(player().streak, 2);
  shoot('b', 1);
  assert.equal(player().streak, 1);
  assert.equal(player().score, 0);
  shoot('b', 2);
  assert.equal(player().score, 1);
  assert.equal(game.state.progress, 1);
  assert.ok(player('b').dance > 3);
  const before = player('b').x;
  run(9, { x: 1 }, 'b');
  assert.ok(player('b').x > before);
  shoot('b', 3);
  assert.equal(game.state.progress, 1);
  shoot('a', 3);
  shoot('c', 3);
  assert.equal(game.state.progress, 0);
  assert.equal(player().score, 3);
  assert.ok(game.state.party > 7);
  assert.ok(game.state.players.every((p) => p.dance > 7));
  assert.equal(events.filter((e) => e.kind === 'party').length, 1);
  run(250);
  assert.equal(game.state.party, 0);
  assert.ok(game.state.players.every((p) => p.dance === 0));
});

test('a tap keeps its original direction if the pointer lifts before a tick', () => {
  const { game, player, run, aimAt } = setup();
  const friend = game.state.players.find((p) => p.bot)!;
  game.input('one', { x: 0, z: 0, yaw: 0, jump: false, fire: true, aim: aimAt(friend.id) });
  run(12);
  assert.equal(player().target, friend.id);
  assert.equal(player().streak, 1);
});

function firingLane() {
  const context = setup();
  const { game, player, run, aimAt } = context;
  for (const id of ['a', 'b', 'c']) game.join(id, 1);
  // Leave an entire row of ordinary mats clear so a growing bunny can't
  // bump a neighbour onto a launch pad or get pushed out of the firing lane.
  Object.assign(player(), { x: -5, z: 5 });
  Object.assign(player('a'), { x: 1, z: 5 });
  Object.assign(player('b'), { x: -10, z: -10 });
  Object.assign(player('c'), { x: 10, z: -10 });
  const hit = (id: string) => {
    run(1, { fire: true, aim: aimAt(id) });
    run(9);
  };
  return { ...context, hit };
}

test('each heart gives the recipient 10% more growth throughout the uncapped curve', () => {
  const { game, player, run, hit } = firingLane();
  const sixteenth = 1 + 1.14 * Math.log1p(16 * 0.18);
  for (let hits = 1; hits <= 1000; ++hits) {
    const before = player('a').size;
    hit('a');
    const size = player('a').size;
    assert.ok(size > before, 'No growth after hit ' + hits);
    if (hits <= 16) assert.ok(Math.abs(size - 1 - 1.1 * 1.14 * Math.log1p(hits * 0.18)) < 1e-10);
    else if (hits <= 150) assert.ok(Math.abs(size - before - (1.1 * (MEGA_SIZE - sixteenth)) / 134) < 1e-10);
    if (hits === 4) assert.ok(player('a').dance > 0);
    assert.equal(player().size, 1);
  }
  const grown = player('a').size;
  assert.ok(grown > 14);
  run(410, { x: 1 }, 'a');
  assert.equal(player('a').size, grown);
  assert.ok(Math.abs(player('a').x + 0.62 * grown - parkEdge(EXPANSION_DURATION)) < 0.2);
  game.leave('a');
  game.join('a', 1);
  assert.equal(player('a').size, 1);
});

test('the first 10× bunny opens the whole park once, including for friends joining mid-expansion', () => {
  const { game, player, run, events, hit, aimAt } = firingLane();
  for (let i = 0; i < 135; ++i) hit('a');
  assert.ok(player('a').size < MEGA_SIZE);
  assert.equal(game.state.expansionElapsed, -1);
  hit('a');
  assert.ok(player('a').size >= MEGA_SIZE);
  assert.equal(events.find((e) => e.kind === 'expand')?.id, 'a');
  assert.ok(game.state.expansionElapsed >= 0 && game.state.expansionElapsed < 0.4);

  Object.assign(player('c'), { x: 21, z: -5 });
  run(45, { x: 1 }, 'c');
  const elapsed = game.state.expansionElapsed;
  assert.ok(player('c').x > EDGE && player('c').x < parkEdge(elapsed));
  assert.ok(Math.abs(player('b').z + 2 * tilePitch(elapsed)) < 1e-8);
  game.join('late', 5);
  assert.equal(game.state.expansionElapsed, elapsed);
  run(240, { x: 1 }, 'c');
  assert.equal(game.state.expansionElapsed, EXPANSION_DURATION);
  assert.equal(tilePitch(EXPANSION_DURATION), 7);
  assert.equal(parkEdge(EXPANSION_DURATION), 94.5);
  assert.ok(player('c').x > 93 && player('c').x < 94.5);

  // Standing still carries a player with the original mat. The tall
  // pickup in the corner now sits above the new 7 m grid too.
  assert.ok(Math.abs(player('b').z + 14) < 1e-8);
  const elevated = STARS.find((s) => s.x === -15 && s.z === 15)!;
  Object.assign(player('b'), { x: -21, z: 21, y: 21, vy: 0 });
  run(1, {}, 'b');
  assert.ok(player('b').stars & elevated.bit);

  // The outer courts have real gold pads and support cross-park shots.
  Object.assign(player('b'), { x: 63, z: 0, y: 0, vy: 0 });
  assert.ok(run(55, {}, 'b') > 9.98);
  assert.ok(events.some((e) => e.kind === 'bounce' && e.boost && e.id === 'b'));
  Object.assign(player(), { x: -50, z: 35 });
  Object.assign(player('a'), { x: 48, z: 35 });
  run(1, { fire: true, aim: aimAt('a') });
  run(120);
  assert.ok(player('a').size > MEGA_SIZE);
  game.leave('a');
  assert.equal(game.state.expansionElapsed, EXPANSION_DURATION);
  Object.assign(player(), { x: -5, z: 5 });
  Object.assign(player('c'), { x: 1, z: 5, vx: 0 });
  for (let i = 0; i < 136; ++i) hit('c');
  assert.ok(player('c').size >= MEGA_SIZE);
  assert.equal(events.filter((e) => e.kind === 'expand').length, 1);
});

test('a sidestep dodges a heart, which stays on its original line at constant speed', () => {
  const { game, player, run, aimAt, events } = setup();
  for (const id of ['a', 'b', 'c']) game.join(id, 1);
  const aim = aimAt('a');
  run(1, { fire: true, aim });
  const { vx, vy, vz } = game.state.shots[0];
  assert.ok(Math.abs(Math.hypot(vx, vy, vz) - HEART_SPEED) < 1e-6);
  run(12, { x: 1 }, 'a');
  const after = game.state.shots[0];
  assert.deepEqual([after.vx, after.vy, after.vz], [vx, vy, vz]);
  run(40);
  assert.ok(game.state.players.every((p) => p.size === 1));
  assert.equal(events.filter((e) => e.kind === 'hit').length, 0);
  assert.equal(player().score, 0);
});

test('an ear hit counts, and firing into empty sky breaks a streak even while the miss is in flight', () => {
  const { game, player, run, aimAt } = setup();
  for (const id of ['a', 'b', 'c']) game.join(id, 1);
  const ear = aimAt('a');
  ear.y += 1.1;
  ear.x += 0.2;
  run(9, { fire: true, aim: ear });
  assert.equal(player().streak, 1);
  run(9, { fire: true, aim: { x: 0, y: 1, z: 0 } });
  run(18, { fire: true, aim: aimAt('a') });
  assert.equal(player().streak, 2);
  assert.equal(player().score, 0);
  assert.equal(game.state.shots.length, 1);
  run(9, { fire: true, aim: aimAt('a') });
  assert.equal(player().score, 1);
});

test('a sky star is personal and can only be collected once per launch pad', () => {
  const { events, player, run } = setup();
  run(13, { z: 1 });
  run(140);
  assert.ok(player().rainbow > 0);
  assert.ok(player().stars);
  assert.equal(events.filter((e) => e.kind === 'star').length, 1);
});

test('corner stars need a taller bounce than a single automatic launch', () => {
  const { game, player, run } = setup();
  for (const id of ['a', 'b', 'c']) game.join(id, 1);
  assert.deepEqual(
    [...new Set(STARS.map((s) => s.y))].sort((a, b) => a - b),
    [6.8, 14, 22]
  );
  const star = STARS.find((s) => s.y === 22)!;
  const p = player();
  Object.assign(p, { x: star.x, z: star.z });
  assert.ok(Math.abs(run(50) - 10) < 0.01);
  assert.equal(p.stars & star.bit, 0);
  run(500, { jump: true });
  assert.equal(p.stars & star.bit, star.bit);
});

test('short links return to the exact park, including public overflow and legacy invites', () => {
  const site = 'https://example.test';
  for (const name of ['4ju9', 'public', 'public-2', 'public-120']) {
    const link = roomLink(site, name);
    assert.match(link.pathname, invitePath);
    assert.equal(link.pathname.length, 5);
    assert.equal(link.search, '');
    assert.equal(readRoom(link), name);
  }
  for (const name of ['public-1', 'hop-up_14']) assert.equal(readRoom(roomLink(site, name)), name);
  assert.equal(readRoom(new URL('/4JU9/', site)), '4ju9');
  assert.equal(readRoom(new URL('/park/', site)), undefined);
  assert.ok(!invitePath.test('/park/'));
});

test('dance button cycles all six routines before repeating and respects cooldown', () => {
  const { game, player, run } = setup();
  for (const id of ['a', 'b', 'c']) game.join(id, 1);
  const routines = new Set<number>();
  const first = player().color;
  for (let i = 0; i < 6; ++i) {
    game.wave('one');
    assert.equal(player().dance, 4);
    const routine = player().routine;
    assert.ok(!routines.has(routine));
    routines.add(routine);
    game.wave('one');
    assert.equal(player().routine, routine);
    run(62);
  }
  game.wave('one');
  assert.equal(player().routine, first);
  run(122);
  assert.equal(player().dance, 0);
});

test('hearts fly beyond the fence and grow only the struck sky object for the room', () => {
  const { game, player, run, events } = setup();
  game.join('two', 1);
  const p = player();
  const index = targets.findIndex((o) => o.kind === 'pup');
  const dog = targets[index];
  const shoot = () => {
    Object.assign(p, { x: dog.x, y: dog.y - 1, z: -12, vy: 0 });
    run(1, { fire: true, aim: { x: 0, y: 0, z: -1 } });
    run(28);
  };
  shoot();
  const first = game.state.skySizes[index];
  assert.ok(first > 1);
  assert.equal(game.state.shots.length, 0);
  shoot();
  game.join('three', 2);
  assert.ok(game.state.skySizes[index] > first);
  assert.equal(game.state.skySizes.filter((s) => s > 1).length, 1);
  assert.equal(events.filter((e) => e.kind === 'skyHit').length, 2);
  assert.equal(p.score, 0);
  assert.equal(setup().game.state.skySizes[index], 1);
});

test('each sky target is reachable in both park layouts', () => {
  const sky = new SkyTargets();
  for (const elapsed of [-1, EXPANSION_DURATION]) {
    sky.update(elapsed);
    const { size, spread, court } = skyLayout(elapsed);
    targets.forEach((o, index) => {
      const wide = o.polar ? skyLayout(elapsed).stretch : o.kind === 'balloon' ? court : spread;
      const high = o.polar ? 1 : o.kind === 'balloon' ? court : size;
      const start = { x: o.x * wide + o.sin * 12 * high, y: o.y * high, z: o.z * wide + o.cos * 12 * high };
      const hit = sky.contact(start, { x: -o.sin, y: 0, z: -o.cos }, 15 * high);
      assert.equal(hit?.index, index, o.kind);
    });
  }
});

test('visitors arrive gradually, jump across the floor and transform once per round', () => {
  const events: ParkEvent[] = [];
  const game = new Park((event) => events.push(event), true);
  game.join('tester', 0);
  assert.equal(game.state.players.length, 1);
  assert.equal(setup().game.state.visitors, undefined);
  game.tick();
  assert.equal(game.state.visitors.length, 1);
  const first = game.state.visitors[0],
    start = first.x;
  for (let i = 0; i < 6; i++) game.tick();
  assert.notEqual(first.x, start);
  assert.ok(first.y > 0);
  for (let i = 0; i < 450; i++) game.tick();
  assert.equal(game.state.visitors.length, 3);
  const p = game.state.players[0];
  for (let index = 0; index < 7; index++) {
    for (let n = 0; n < 180 && !game.state.visitors.some((v) => v.index === index); n++) game.tick();
    const v = game.state.visitors.find((v) => v.index === index)!;
    assert.ok(v);
    // Fire from very close range, independent of the chosen jump path.
    Object.assign(p, { x: v.x, y: v.y, z: v.z + 0.48, vy: 0 });
    const input = { x: 0, z: 0, yaw: 0, jump: false, fire: true, aim: { x: 0, y: 0, z: -1 } };
    game.input('tester', input);
    game.tick();
    game.input('tester', { ...input, fire: false });
    assert.equal(game.state.reveals, (1 << (index + 1)) - 1);
    if (index === 0) {
      game.replay();
      assert.equal(game.state.reveals, 1);
    }
    assert.ok(v.remaining > 0);
    for (let n = 0; n < 15; n++) game.tick();
  }
  assert.equal(events.filter((e) => e.kind === 'reveal').length, 7);
  assert.equal(events.filter((e) => e.kind === 'reveal' && e.complete).length, 1);
  for (let n = 0; n < 360; n++) game.tick();
  assert.equal(game.state.reveals, 127);
  game.replay();
  game.tick();
  assert.equal(game.state.reveals, 0);
  assert.equal(game.state.visitors.length, 1);
});

for (const special of [false, true])
  test('solo steps match the server through delayed packets, destruction=' + special, () => {
    const server = new Park(() => {}, special);
    server.join('one', 0);
    for (let n = 0; n < 120; n++) server.tick();
    const packets: SoloBatch[] = [];
    const events: ParkEvent[] = [];
    const copy = (v: unknown) => JSON.parse(JSON.stringify(v));
    const local = new Solo(
      { epoch: 1, checkpoint: copy(server.checkpoint()) },
      'one',
      (e) => events.push(e),
      (p) => packets.push(copy(p))
    );
    for (let i = 0; i < 1200; i++) {
      local.input({
        x: Math.sin(i * 0.01),
        z: 0,
        yaw: 0,
        fire: i % 29 < 4,
        jump: i % 91 === 0,
        aim: { x: 0, y: 0.1, z: -1 },
      });
      local.advance([1 / 60, 1 / 120, 1 / 40, 1 / 60][i % 4]);
      if (!i) {
        assert.ok(events.some((e) => e.kind === 'shoot'));
        assert.equal(server.state.shots.filter((s) => s.owner === 'one').length, 0);
      }
      if (i % 60 === 59) {
        local.flush();
        for (const packet of packets.splice(0)) {
          if (packet.steps) server.tick(packet.steps);
          if (packet.input) server.input('one', packet.input);
        }
        assert.deepEqual(copy(local.game.checkpoint()), copy(server.checkpoint()));
      }
    }
  });

test('idle solo batches are compact and held movement survives idle timeout', () => {
  const server = new Park(() => {});
  server.join('one', 0);
  const inputs: SoloBatch[] = [];
  const solo = new Solo(
    { epoch: 1, checkpoint: structuredClone(server.checkpoint()) },
    'one',
    () => {},
    (batch) => inputs.push(batch)
  );
  const control = { x: 1, z: 0, yaw: 0, fire: false, jump: false, aim: { x: 0, y: 0, z: -1 } };
  for (let i = 0; i < 120; i++) solo.advance(1 / 120, () => control);
  solo.flush();
  assert.ok(inputs.length <= 18);
  assert.ok(inputs.filter((b) => b.input).length <= 5);
  for (const packet of inputs) {
    if (packet.steps) server.tick(packet.steps);
    if (packet.input) server.input('one', packet.input);
  }
  assert.deepEqual(server.state, solo.game.state);
  assert.ok(server.state.players[0].vx > 0);
});

test('local tap predicts the next physics step and confirmation never double plays it', () => {
  const { game, player, events } = setup();
  game.join('friend', 1);
  const effects: ParkEvent[] = [];
  const prediction = new Prediction('one', (e) => effects.push(e));
  const sync = () => prediction.reconcile(game.state, game.motor('one'));
  sync();
  const press = prediction.input({ x: 1, z: 0, yaw: 0, jump: true, fire: true, aim: { x: 0, y: 1, z: 0 } });
  const release = prediction.input({ ...press, jump: false, fire: false });
  prediction.advance(1 / 60);
  assert.ok(prediction.player!.x > player().x);
  assert.ok(prediction.player!.vy > player().vy);
  assert.equal(game.state.shots.length, 0);
  assert.equal(prediction.shots([]).length, 1);
  sync(); // input packet still in flight
  assert.equal(prediction.shots([]).length, 1);
  game.input('one', press);
  game.input('one', release);
  game.tick();
  for (const event of events) prediction.event(event);
  sync();
  assert.equal(effects.filter((e) => e.kind === 'shoot').length, 1);
  assert.equal(effects.filter((e) => e.kind === 'bounce' && e.id === 'one').length, 1);
  assert.equal(prediction.shots(game.state.shots).length, 1);
  assert.equal(prediction.player!.x, player().x);
  assert.equal(prediction.player!.y, player().y);
});

test('delayed controls, missing snapshots and midair growth reconcile without inventing hits', () => {
  const { game, player, events } = setup();
  game.join('friend', 1);
  game.join('third', 2);
  const seen: ParkEvent[] = [];
  const pred = new Prediction('one', (e) => seen.push(e));
  const sync = () => pred.reconcile(game.state, game.motor('one'));
  sync();
  const queue: { at: number; input: Input }[] = [];
  let sent = 0;
  for (let frame = 0; frame < 240; frame++) {
    const input = pred.input({
      x: frame < 30 ? 0.55 : 0,
      z: 0,
      yaw: 0,
      jump: frame === 1,
      fire: frame < 60,
      aim: { x: 0, y: 1, z: 0 },
    });
    queue.push({ at: frame + 2 + (frame % 5 === 2 ? 1 : 0), input });
    while (queue[0]?.at <= frame) game.input('one', queue.shift()!.input);
    pred.advance(1 / 30);
    if (frame === 8) {
      assert.ok(player().y > 0);
      player().size = 2;
      assert.equal(pred.player!.size, 1);
    }
    game.tick();
    if (frame % 7 !== 0 && !(frame >= 45 && frame < 56)) sync();
    if (frame === 8) assert.equal(pred.player!.size, 2);
    while (sent < events.length) pred.event(events[sent++]);
    const shots = pred.shots(game.state.shots).filter((s) => s.owner === 'one');
    assert.equal(shots.length, new Set(shots.map((s) => s.serial)).size);
    assert.equal(player().score, 0);
  }
  assert.equal(seen.filter((e) => e.kind === 'shoot').length, events.filter((e) => e.kind === 'shoot').length);
  assert.equal(seen.filter((e) => e.kind === 'hit').length, 0);
  assert.ok(Math.abs(pred.player!.x - player().x) < 0.05);
});

test('multiplayer jumps stay continuous through jitter, bunched updates and missed snapshots', () => {
  for (const fps of [60, 120]) {
    const { game } = setup();
    game.join('friend', 1);
    const client = new Prediction('one', () => {});
    client.reconcile(game.state, game.motor('one'));
    let seed = 44;
    const random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
    const inputs: { when: number; data: Input }[] = [];
    const packets: { when: number; state: typeof game.state; motor: ReturnType<Park['motor']> }[] = [];
    let server = 0,
      send = 0,
      previousY = 0,
      previousVy = 0,
      airborne = 0;
    for (let frame = 0; frame < fps * 20; frame++) {
      const now = frame / fps;
      if (now >= send) {
        const data = client.input({
          x: 0,
          z: 0,
          yaw: 0,
          jump: fps === 60 || send % 2 < 0.09,
          fire: false,
          aim: { x: 0, y: 0, z: -1 },
        });
        inputs.push({ when: now + 0.035 + random() * 0.02, data });
        send += 1 / 30;
      }
      while (server <= now) {
        while (inputs.length && inputs[0].when <= server) game.input('one', inputs.shift()!.data);
        game.tick();
        if (random() > 0.07)
          packets.push(
            structuredClone({
              when: server + 0.026 + random() * 0.04,
              state: game.state,
              motor: game.motor('one'),
            })
          );
        server += 0.033;
      }
      while (packets.length && packets[0].when <= now) {
        const { state, motor } = packets.shift()!;
        const before = client.renderY;
        client.reconcile(state, motor);
        assert.ok(Math.abs(client.renderY - before) < 0.001);
      }
      client.advance(1 / fps);
      const y = client.renderY,
        vy = client.player!.vy;
      if (now > 1 && y > 1 && Math.abs(vy) > 4 && vy * previousVy > 0) {
        airborne++;
        assert.ok((y - previousY) * vy > 0, 'paused or reversed during a jump');
      }
      previousY = y;
      previousVy = vy;
    }
    assert.ok(airborne > fps * 3);
  }
});

test('the 225m court catches descending feet, keeps jump timing local, and has open edges', () => {
  const { game, player, events } = setup();
  game.join('two', 1);
  const p = player();
  Object.assign(p, { x: 5, z: 5, y: 224.95, vy: 12 });
  game.tick(1);
  assert.ok(p.y > 225 && p.vy > 0);
  assert.equal(p.deck, undefined);
  Object.assign(p, { y: 225.06, vy: -12 });
  game.tick(1);
  assert.equal(p.y, 225);
  assert.ok(p.deck && p.vy > 0);
  assert.ok(events.some((e) => e.kind === 'bounce' && e.y === 225));
  game.input('one', { x: 0, z: 0, yaw: 0, jump: true, fire: false, aim: { x: 0, y: 0, z: 1 } });
  game.tick(1);
  assert.ok(Number.isFinite(p.vy) && p.vy > 0);
  Object.assign(p, { x: 15, y: 225.03, vy: -5 });
  game.tick(1);
  assert.equal(p.y, 225);
  Object.assign(p, { x: 18, y: 225.03, vy: -5 });
  game.tick(1);
  assert.ok(!p.deck && p.y < 225);
});

test('hand holding is human-only, mutual, proximity checked, expires and cleans up when either leaves', () => {
  const { game, player, run } = setup();
  const bot = game.state.players.find((p) => p.bot)!;
  bot.z = player().z;
  game.hands('one', bot.id);
  assert.ok(!player().partner);
  game.join('two', 1);
  game.hands('one', 'two');
  assert.ok(!player().partner);
  const a = player(),
    b = player('two');
  b.x = a.x + 1.2;
  b.z = a.z;
  game.hands('one', 'two');
  run(35);
  assert.equal(a.partner, b.id);
  assert.equal(b.partner, a.id);
  assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 1.14) < 1e-6);
  game.hands('two', '');
  assert.ok(!a.partner && !b.partner);
  game.hands('two', 'one');
  run(181);
  assert.ok(!a.partner && !b.partner);
  game.hands('two', 'one');
  assert.equal(a.partner, 'two');
  game.leave('two');
  assert.ok(!a.partner && !a.duet);
});

test('only new personal records from 75m earn an apex celebration and sky dances', () => {
  const { game, player, events } = setup();
  game.join('two', 1);
  const p = player();
  const apex = (height: number) => {
    const vy = 0.2;
    Object.assign(p, { y: height - (vy * vy) / (2 * GRAVITY), vy });
    game.tick(1);
    assert.ok(p.vy < 0);
  };
  apex(74.999);
  assert.equal(p.dance, 0);
  apex(75);
  assert.equal(p.routine, 6);
  apex(75);
  apex(74);
  apex(88);
  assert.deepEqual(
    events.filter((e) => e.kind === 'record').map((e) => [e.height, e.first]),
    [
      [75, true],
      [88, false],
    ]
  );
  game.wave('one');
  assert.equal(p.routine, 8);
  assert.equal(player('two').dance, 0);
});

test('every record gets a dance but only milestone text repeats after three records and handoff', () => {
  const { game, events } = setup();
  game.join('two', 1);
  function apex(room: Park, height: number, id = 'one') {
    const p = room.state.players.find((p) => p.id === id)!;
    const vy = 0.2;
    Object.assign(p, { dance: 0, y: height - vy ** 2 / (2 * GRAVITY), vy });
    room.tick(1);
    return p.dance > 0;
  }
  for (const h of [75, 80, 90]) assert.ok(apex(game, h));
  const resumed = Park.resume(structuredClone(game.checkpoint()), (e) => events.push(e));
  for (const h of [99.9, 100, 108]) assert.ok(apex(resumed, h));
  for (const h of [95, 100]) assert.equal(apex(resumed, h), false);
  for (const h of [150, 263, 270]) assert.ok(apex(resumed, h));
  assert.ok(apex(resumed, 86, 'two'));
  assert.deepEqual(
    events.filter((e) => e.kind === 'record').map((e) => [e.height, e.announce]),
    [
      [75, true],
      [80, true],
      [90, true],
      [99.9, false],
      [100, true],
      [108, false],
      [150, true],
      [263, true],
      [270, false],
      [86, true],
    ]
  );
});

test('compact frames retain full precision, motor inputs and optional room fields after packet loss', () => {
  const { game, player, run } = setup();
  game.join('two', 1);
  game.setTone('one', 4);
  run(3, { fire: true, seq: 42, jump: true, aim: { x: 0, y: 1, z: 0 } });
  const packet = (data: unknown) => JSON.parse(JSON.stringify(data));
  const check = () => {
    const state = game.state,
      motor = game.motor('one');
    state.skySizes[3] = 1.72465;
    assert.deepEqual(packet(unpackRoom(packet(packRoom(state)))), packet(state));
    assert.deepEqual(packet(unpackMotor(packet(packMotor(motor)))), packet(motor));
  };
  check();
  Object.assign(player('two'), { x: player().x + 1.2, z: player().z, y: player().y });
  game.hands('one', 'two');
  check();
});

test('a whale swims with its hitbox and repeated hits do not reset the loop', () => {
  const { game, player, run } = setup();
  game.join('two', 1);
  const i = targets.findIndex((o) => o.kind === 'whale'),
    whale = targets[i];
  Object.assign(player(), { x: whale.x, y: whale.y - 1, z: -12, vy: 0 });
  run(1, { fire: true, aim: { x: 0, y: 0, z: -1 } });
  run(28);
  const start = game.state.swims?.[i];
  assert.ok(start !== undefined);
  game.tick(start + 210 - game.state.step);
  const state = unpackRoom(JSON.parse(JSON.stringify(packRoom(game.state))));
  const sky = new SkyTargets();
  sky.update(state.expansionElapsed, state.swims, state.step);
  const pose = sky.poses[i];
  assert.ok(Math.hypot(pose.x - whale.x, pose.z - whale.z) > 8);
  assert.equal(sky.contact(pose, { x: 0, y: 0, z: 1 }, 0.1)?.index, i);
  Object.assign(player(), { x: pose.x, y: pose.y - 1, z: pose.z + 5, vy: 0 });
  run(1, { fire: true, aim: { x: 0, y: 0, z: -1 } });
  run(10);
  assert.ok(game.state.skySizes[i] > state.skySizes[i]);
  assert.equal(game.state.swims[i], start);
  game.tick(210);
  assert.equal(game.state.swims, undefined);
  sky.update(-1, game.state.swims, game.state.step);
  assert.deepEqual(sky.poses[i], whale);
});

test('walking ear-first into the highest star counts without a jump or a pad launch', () => {
  const { game, player, events, run } = setup();
  game.join('friend', 1);
  const star = STARS.find((s) => s.y === 22)!;
  const p = player();
  Object.assign(p, { x: star.x - Math.sign(star.x) * 3, z: star.z, y: 0.1, vy: 0, size: 10.5 });
  run(1, { x: Math.sign(star.x) });
  assert.ok(p.stars & star.bit);
  assert.equal(events.filter((e) => e.kind === 'bounce' && e.id === p.id).length, 0);
  assert.equal(player('friend').stars, 0);
});
