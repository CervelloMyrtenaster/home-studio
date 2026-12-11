import { beforeAll, expect, it } from "vitest";
import R from "@dimforge/rapier3d-compat";
import { obstacles, roomAt } from "../src/model";
beforeAll(async () => {
  await R.init();
});
function walk(x: number, z: number, chair = false) {
  const world = new R.World({ x: 0, y: 0, z: 0 });
  try {
    for (const o of obstacles) {
      const [w, h, d] = o.size,
        [a, b, c] = o.position;
      world.createCollider(
        R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(a, b, c),
      );
    }
    if (chair)
      world.createCollider(
        R.ColliderDesc.cuboid(0.28, 0.4, 0.28).setTranslation(x, 0.4, z + 0.85),
      );
    const body = world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, 0.8, z),
    );
    const person = world.createCollider(
        R.ColliderDesc.capsule(0.55, 0.19),
        body,
      ),
      cc = world.createCharacterController(0.012);
    world.step();
    for (let i = 0; i < 35; i++) {
      cc.computeColliderMovement(person, { x: 0, y: 0, z: 0.04 });
      const p = body.translation(),
        delta = cc.computedMovement();
      if (roomAt(p.x + delta.x, p.z + delta.z))
        body.setNextKinematicTranslation({
          x: p.x + delta.x,
          y: 0.8,
          z: p.z + delta.z,
        });
      world.step();
    }
    return body.translation().z;
  } finally {
    world.free();
  }
}
it("角色能穿過小臥室門洞，並在同一牆面的實牆前停下", () => {
  expect(walk(1.48, -0.62)).toBeGreaterThan(0.45);
  expect(walk(0.3, -0.62)).toBeLessThan(-0.42);
});
it("家具碰撞會阻止前進", () => {
  expect(walk(3.6, 0.4, true)).toBeLessThan(0.85);
});
