import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { aimDirection } from './aim';

function bunny(x: number, y: number, z: number, size = 1) {
  const root = new T.Group();
  root.position.set(x, y, z);
  root.scale.setScalar(size);
  return root;
}

function view(x: number, y: number, z: number, lookAt: T.Vector3) {
  const c = new T.PerspectiveCamera(60, 1.6, 0.05, 165);
  c.position.set(x, y, z);
  c.lookAt(lookAt);
  c.updateMatrixWorld();
  return c;
}

const center = (b: T.Group) => b.position.clone().add(new T.Vector3(0, b.scale.y, 0));

function shoot(c: T.PerspectiveCamera, shooter: T.Group, cursor: T.Vector3, ...others: T.Group[]) {
  const ndc = cursor.clone().project(c);
  const out = new T.Vector3();
  const actors = [shooter, ...others].map((root) => ({ bunny: { root } }));
  aimDirection(out, c, ndc.x, ndc.y, shooter, actors.values());
  assert.ok(Math.abs(out.length() - 1) < 1e-10);
  return out;
}

test('a cursor on a bunny converges from the muzzle at short, long and very high angles', () => {
  for (const [shooter, target, eye] of [
    [bunny(0, 0, 0), bunny(0.65, 0, -4.1), [0, 4, 5.5]],
    [bunny(0, 0, 0), bunny(-7, 4, -26, 3), [0, 4, 5.5]],
    [bunny(0, 20, 0), bunny(1, 0, -2), [1, 31, 4]],
    [bunny(0, 8, 0, 10), bunny(-3, 2, -12), [12, 37, 28]],
  ] as const) {
    const mark = center(target);
    const c = view(eye[0], eye[1], eye[2], mark.clone().addScalar(0.6));
    const shot = shoot(c, shooter, mark, target);
    assert.ok(shot.distanceTo(mark.sub(center(shooter)).normalize()) < 1e-9);
  }
});

test('5% of the cursor error is corrected, including when two bunnies overlap', () => {
  const s = bunny(0, 0, 0);
  const near = bunny(0, 0, -3);
  const far = bunny(0, 0, -11);
  const c = view(0, 1, 5, center(near));
  const mark = new T.Vector3(0.2, 1, -3);
  const expected = new T.Vector3(0.19, 0, -3).normalize();
  for (const pair of [
    [near, far],
    [far, near],
  ]) {
    assert.ok(shoot(c, s, mark, ...pair).distanceTo(expected) < 1e-9);
  }
});

test('free aim is unchanged outside the silhouette, with hidden or rear bunnies, or after a shot', () => {
  const s = bunny(0, 0, 0);
  const c = view(0, 2, 5, new T.Vector3(0, 2, -5));
  const mark = new T.Vector3(0, 2, -4);
  const expected = new T.Vector3(0, 1, -7.5).normalize();
  const hidden = bunny(0, 1, -4);
  hidden.visible = false;
  const shot = shoot(c, s, mark, hidden, bunny(0, 1, 2), bunny(0, 1, 8), bunny(1.5, 1, -4));
  assert.ok(shot.distanceTo(expected) < 1e-9);
  hidden.visible = true;
  assert.ok(shoot(c, s, mark, hidden).distanceTo(expected) > 0.05);
  assert.ok(shot.distanceTo(expected) < 1e-9);
});

test('convergence fades smoothly at the edge of an aimable bunny', () => {
  const s = bunny(0, 0, 0);
  const c = view(0, 2, 5, new T.Vector3(0, 2, -4));
  const mark = new T.Vector3(0, 2, -4);
  const pull = (x: number) => shoot(c, s, mark, bunny(x, 1, -4)).y;
  assert.ok(pull(0.5) > pull(0.7) && pull(0.7) > pull(0.9));
  assert.ok(Math.abs(pull(0.849) - pull(0.851)) < 0.00001);
});

test('near misses at the screen edge do not respond to offscreen bunnies', () => {
  const s = bunny(0, 0, 0);
  const c = view(0, 2, 5, new T.Vector3(0, 2, -4));
  const edge = 9 * c.aspect * Math.tan(T.MathUtils.degToRad(c.fov * 0.5));
  const mark = new T.Vector3(edge - 0.01, 2, -4);
  const outside = bunny(edge + 1, 1, -4);
  assert.ok(shoot(c, s, mark, outside).distanceTo(shoot(c, s, mark)) < 1e-10);
  outside.position.x = edge + 0.1;
  assert.ok(shoot(c, s, mark, outside).distanceTo(shoot(c, s, mark)) > 0.01);
});
