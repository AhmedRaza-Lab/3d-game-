import test from "node:test";
import assert from "node:assert/strict";
import {
  conditions,
  cycleSeconds,
  createTerrain,
  overlooks,
} from "../public/terrain.js";
import { courses, createRace, step } from "../public/race.js";

test("every region has elevated viewpoints, dry access paths and bridge crossings", () => {
  for (const course of courses) {
    const land = createTerrain(course),
      { spots } = overlooks(course, land);
    assert.ok(spots.length >= 2);
    for (const peak of spots) {
      assert.ok(peak.y > 14);
      assert.ok(peak.points.every(([x, z]) => land.shore(x, z) > 4));
    }
    assert.ok(land.bridges.some((b) => land.shore(b.x, b.z) < -2));
    for (const b of land.bridges) {
      assert.equal(land.water(b.x, b.z), false);
      assert.ok(land.height(b.x, b.z) >= 1.2);
    }
  }
});
test("water blocks the mower while the road crosses the same channel", () => {
  const land = createTerrain(courses[2]);
  const s = {
    ...createRace(),
    x: 256,
    z: 156,
    yaw: Math.PI / 2,
    v: 9,
    slope: 0,
    land,
    free: true,
  };
  assert.ok(land.shore(s.x, s.z) < 0);
  assert.equal(land.water(s.x, s.z), false);
  for (let i = 0; i < 150 && s.v > 0; i++) step(s, { w: true }, 1 / 90, []);
  assert.ok(s.v < 0);
  assert.equal(land.water(s.x, s.z), false);
  assert.ok(land.water(s.x + 1, s.z));
});
test("climbing costs speed and wet ground reduces steering grip", () => {
  const land = createTerrain(courses[2]);
  const start = {
    ...createRace(),
    x: 256,
    z: 125,
    v: 10,
    free: true,
    land,
    slope: 0,
  };
  const up = { ...start, yaw: Math.PI },
    down = { ...start },
    rain = { ...start, wet: 1 };
  for (const s of [up, down, rain]) step(s, { w: true, d: true }, 1 / 90, []);
  assert.ok(up.v < down.v);
  assert.ok(up.slope > 0 && down.slope < 0);
  assert.ok(rain.yaw < down.yaw);
});
test("sun, darkness and showers cycle and manual weather can override them", () => {
  const at = (outdoors, weather) => conditions({ outdoors, weather });
  assert.equal(at(0).day, 1);
  assert.equal(at(cycleSeconds / 3).day, 0);
  assert.equal(at(cycleSeconds).hour, at(0).hour);
  assert.equal(at(60).rain, 1);
  assert.equal(at(60, 2).rain, 0);
  assert.equal(at(0, 1).rain, 1);
});
