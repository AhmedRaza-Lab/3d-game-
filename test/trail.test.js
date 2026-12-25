import test from "node:test";
import assert from "node:assert/strict";
import {
  courses,
  createRace,
  route,
  selectCourse,
  step,
  recover,
  distance,
} from "../public/race.js";
import { follow } from "../public/trail.js";
const dt = 1 / 90;
test("trail following loops every course both ways without race events", () => {
  for (let i = 0; i < courses.length; i++) {
    selectCourse(i);
    for (const yaw of [0, Math.PI]) {
      const s = { ...createRace(), free: true, cruise: 10, yaw };
      const visited = new Set();
      for (let j = 0; j < courses[i].km * 10500; j++) {
        step(s, follow(s), dt, []);
        if (j % 15 === 0) {
          assert.ok(distance(s.x, s.z) < 7);
          route.forEach(([x, z], index) => {
            if (Math.hypot(s.x - x, s.z - z) < 9) visited.add(index);
          });
        }
      }
      assert.equal(visited.size, route.length);
      assert.equal(s.elapsed, 0);
      assert.equal(s.gate, 1);
      assert.equal(s.end, "");
      assert.equal(s.air, 0);
    }
  }
});
test("free recovery returns to the closest path without a penalty", () => {
  const s = { ...createRace(), free: true, x: 274, z: 117, cruise: 12 };
  recover(s);
  assert.ok(distance(s.x, s.z) < 0.001);
  assert.equal(s.cruise, 0);
  assert.equal(s.freeze, 0);
});
test("quick launch, braking and lower grip off the trail", () => {
  const road = createRace(),
    grass = { ...createRace(), x: 290 };
  for (let i = 0; i < 155; i++) {
    step(road, { w: true }, dt, []);
    step(grass, { w: true }, dt, []);
  }
  assert.ok(road.v > 50 / 3.6 && grass.v < road.v);
  const speed = road.v;
  step(road, { s: true }, dt, []);
  assert.ok(road.v > 0 && road.v < speed);
});
