import test from "node:test";
import assert from "node:assert/strict";
import { createRace, route, step, recover } from "../public/race.js";
test("a driver steering toward the active gate can finish the course", () => {
  const s = createRace();
  let jumps = 0;
  while (!s.end) {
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
  for (let i = 0; i < 180; i++) step(s, { w: true, shift: true }, 1 / 90, []);
  assert.ok(s.boost < 100 && s.v > 20);
});
test("timeout stops the run", () => {
  const s = createRace();
  s.time = 0.001;
  step(s, { w: true }, 0.01, []);
  assert.equal(s.end, "Time up");
});
test("collision bounces and recovery costs two seconds", () => {
  const s = createRace();
  s.v = 18;
  step(s, {}, 0.01, [{ x: 256, z: 71, r: 1 }]);
  assert.ok(s.v < 0);
  const before = s.time;
  recover(s);
  assert.equal(s.time, before - 2);
  assert.equal(s.v, 0);
});
