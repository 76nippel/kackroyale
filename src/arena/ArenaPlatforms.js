// Climbable structures: crate stacks, steps and concrete blocks the player can jump onto.
// Each collider gets a `top`: below it blocks like a wall, at or above it is ground (Arena.groundAt).
import * as THREE from 'three';
import { mat } from '../render/ps1.js';

// [type, x, z, rotated] – candidate spots; a spot is skipped when something else already stands near it
const SPOTS = [
  ['steps', -14, 10, 0], ['block', 14, 9, 1], ['crates', -9, 20, 0], ['steps', 10, 22, 1],
  ['block', -20, -14, 0], ['crates', 18, -18, 0], ['steps', -8, -16, 1], ['block', 6, -22, 0],
  ['crates', -24, 20, 1], ['block', 24, 14, 0], ['steps', 22, 4, 0], ['crates', -18, 2, 0],
];
const PARTS = {
  // [dx, dz, w, d, h]
  crates: [[0, 0, 1.8, 1.8, 1.2], [1.8, 0.2, 1.6, 1.6, 2.4]],
  steps: [[0, 0, 2.4, 2.4, 1.1], [2.4, 0, 2.4, 2.4, 2.2], [4.8, 0, 2.4, 2.4, 3.2]],
  block: [[0, 0, 5, 2.6, 1.5]],
};

export function buildPlatforms(a, reserved) {
  const kit = a.kit;
  const crate = mat('#8a5a2a');
  const edge = mat('#d8a81a');
  let built = 0;
  for (const [type, x, z, rot] of SPOTS) {
    const parts = PARTS[type].map(([dx, dz, w, d, h]) => (rot ? [x + dz, z + dx, d, w, h] : [x + dx, z + dz, w, d, h]));
    const clear = parts.every(([px, pz, w, d]) =>
      reserved.every(([rx, rz]) => Math.abs(rx - px) > w / 2 + 3 || Math.abs(rz - pz) > d / 2 + 3) &&
      a.colliders.every((c) => c.maxX < px - w / 2 - 1.5 || c.minX > px + w / 2 + 1.5 || c.maxZ < pz - d / 2 - 1.5 || c.minZ > pz + d / 2 + 1.5));
    if (!clear) continue;
    for (const [px, pz, w, d, h] of parts) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), type === 'crates' ? crate : type === 'steps' ? kit.mats.metal : kit.mats.brick);
      m.position.set(px, h / 2, pz);
      a.scene.add(m);
      // yellow warning trim on the top edge so the walkable surface reads at a glance
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.12, d + 0.04), edge);
      trim.position.set(px, h - 0.06, pz);
      a.scene.add(trim);
      a.colliders.push({ minX: px - w / 2, maxX: px + w / 2, minZ: pz - d / 2, maxZ: pz + d / 2, top: h });
    }
    built++;
  }
  return built;
}
