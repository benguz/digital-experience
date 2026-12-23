import type { Visitor } from './protocol';
import { revealContact } from './reveals';
import type { SkyTargets } from './targets';
import * as T from 'three';

// Reused in the render and input loops. All offsets are relative to the camera.
const forward = new T.Vector3();
const eye = new T.Vector3();
const muzzle = new T.Vector3();
const center = new T.Vector3();
const aimPoint = new T.Vector3();
const closest = new T.Vector3();
const ray = new T.Vector3();
const scale = new T.Vector3();

export function aimDirection(
  out: T.Vector3,
  camera: T.PerspectiveCamera,
  ndcX: number,
  ndcY: number,
  shooter: T.Object3D,
  actors: Iterable<{ bunny: { root: T.Object3D } }>,
  sky?: SkyTargets,
  visitors?: Visitor[]
): void {
  camera.getWorldDirection(forward);
  eye.setFromMatrixPosition(camera.matrixWorld);
  shooter.getWorldPosition(muzzle);
  const height = muzzle.y;
  muzzle.sub(eye);
  muzzle.y += scale.setFromMatrixScale(shooter.matrixWorld).y;
  ray.set(ndcX, ndcY, 0.5).unproject(camera).sub(eye).normalize();
  const cosine = ray.dot(forward);
  const gunDepth = muzzle.dot(forward);
  const freeDepth = gunDepth + 7.5 + height * 0.7;
  out.copy(ray).multiplyScalar(freeDepth / cosine);

  const horizontal = ray.x * ray.x + ray.z * ray.z;
  let best = 0;
  let nearest = Infinity;
  if (Math.abs(ndcX) <= 1 && Math.abs(ndcY) <= 1) {
    for (const { bunny } of actors) {
      const root = bunny.root;
      if (root === shooter || !root.visible) continue;
      root.getWorldPosition(center).sub(eye);
      const size = scale.setFromMatrixScale(root.matrixWorld).y;
      if (size <= 0) continue;
      center.y += size;
      const depth = center.dot(forward);
      if (depth <= Math.max(camera.near, gunDepth) || depth >= camera.far) continue;

      // Find the point on the upright bunny closest to the cursor ray. At
      // steep overhead angles bias toward the head to avoid an unstable
      // division when the ray is nearly parallel to the ears.
      const along = center.x * ray.x + center.z * ray.z;
      const dy = T.MathUtils.clamp(
        (ray.y * along - center.y * horizontal) / Math.max(0.16, horizontal),
        -0.62 * size,
        0.7 * size
      );
      closest.copy(center);
      closest.y += dy;
      const distance = closest.addScaledVector(ray, -closest.dot(ray)).length();
      const radius = size * (0.55 - 0.18 * T.MathUtils.smoothstep(Math.abs(dy / size), 0.1, 0.6));
      const weight = 1 - T.MathUtils.smoothstep(distance, radius, radius + 0.25 + size * 0.05);
      if (weight === 0 || weight < best || (weight === best && depth >= nearest)) continue;

      // An offscreen bunny should not pull the cursor at the viewport
      // edge. Still allow a direct hit on a partially visible silhouette.
      if (weight < 1) {
        closest.copy(center).add(eye);
        closest.y += dy;
        closest.project(camera);
        if (Math.abs(closest.x) > 1 || Math.abs(closest.y) > 1) continue;
      }

      // Intersect the camera ray at the depth under the pointer, then
      // offset just 5% toward the centre. The server gets a straight
      // launch direction only, with no target identity or motion tracking.
      const pointDepth = depth + dy * forward.y;
      if (pointDepth <= gunDepth) continue;
      aimPoint
        .copy(ray)
        .multiplyScalar(pointDepth / cosine)
        .lerp(center, 0.05);
      best = weight;
      nearest = depth;
    }
  }
  // Resolve third-person parallax at the surface under the cursor.
  // No magnetism for scenery, and player targeting retains priority.
  if (!best && sky) {
    const visitor = visitors ? revealContact(eye, ray, camera.far, visitors) : null;
    const hit = sky.contact(eye, ray, visitor?.time ?? camera.far) ?? visitor;
    if (hit && hit.time * cosine > gunDepth) out.copy(ray).multiplyScalar(hit.time);
  }
  if (best) out.lerp(aimPoint, best);
  out.sub(muzzle).normalize();
}
