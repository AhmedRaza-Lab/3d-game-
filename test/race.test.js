import test from "node:test";
import assert from "node:assert/strict";
import { createRace, route, step, recover } from "../public/race.js";
test("a driver steering toward the active gate can finish the course", () => {
  const s = createRace();
  let jumps = 0;
  while (!s.end && s.elapsed < 110) {
    const [x, z] = route[s.gate];
    const angle = Math.atan2(x - s.x, z - s.z) - s.yaw;
    const steer = Math.atan2(Math.sin(angle), Math.cos(angle)) - s.steer * 0.21;
    const airborne = s.air > 0;
    step(s, { w: true, a: steer < -0.035, d: steer > 0.035 }, 1 / 90, []);
    if (!airborne && s.air) jumps++;
  }
  assert.equal(s.end, "Finish");
  assert.equal(s.gate, route.length);
  assert.ok(jumps >= 3);
});
test("boost consumes charge and increases speed", () => {
  const s = createRace();
  for (let i = 0; i < 295; i++) step(s, { w: true, shift: true }, 1 / 90, []);
  assert.ok(s.boost < 100 && s.v > 20);
});
test("race continues after 90 seconds", () => {
  const s = createRace();
  s.elapsed = 90;
  step(s, { w: true }, 0.01, []);
  assert.equal(s.end, "");
});
test("collision bounces and recovery costs two seconds", () => {
  const s = createRace();
  s.v = 18;
  step(s, {}, 0.01, [{ x: 256, z: 71, r: 1 }]);
  assert.ok(s.v < 0);

  recover(s);
  assert.equal(s.freeze, 2);
  step(s, { w: true }, 1 / 90, []);
  assert.equal(s.v, 0);
});
