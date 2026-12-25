import test from "node:test";
import assert from "node:assert/strict";
import { advance, grid, levels, standings, tick } from "../public/pack.js";
import { route } from "../public/race.js";
test("the field starts ahead, clears the course and gets faster with difficulty", () => {
  for (const seed of [0, 0.24, 0.77]) {
    let winner = Infinity;
    for (let level = 0; level < levels.length; level++) {
      const field = grid(level, seed);
      assert.equal(standings(field).at(-1).id, 0);
      for (let i = 0; i < 110 / tick && field.some((r) => r.id && !r.end); i++)
        advance(field, {}, []);
      const order = standings(field);
      assert.equal(order.at(-1).id, 0);
      assert.ok(order.slice(0, 5).every((r) => r.end === "Finish"));
      assert.ok(order[0].elapsed < winner);
      winner = order[0].elapsed;
    }
  }
});
test("slipstream charges boost only behind an aligned moving opponent", () => {
  const field = grid().slice(0, 2),
    [s, r] = field;
  s.boost = 10;
  s.v = r.v = 12;
  r.x = s.x;
  advance(field, { w: true }, []);
  assert.ok(s.drafting && s.boost > 10);
  r.x += 4;
  advance(field, {}, []);
  assert.equal(s.drafting, false);
});
test("contact separates mowers and transfers speed without exceeding the cap", () => {
  const field = grid().slice(0, 2),
    [s, r] = field;
  r.x = s.x;
  r.z = s.z + 2;
  s.v = 32;
  r.v = 3;
  advance(field, { w: true, shift: true }, []);
  assert.ok(s.v < 32 && r.v > 3 && r.v <= 32);
  assert.ok(r.z - s.z >= 2.149);
});
test("a close finish is scored by crossing time, not array position", () => {
  const field = grid().slice(0, 2);
  for (const s of field) {
    s.gate = route.length - 1;
    s.x = 256;
    s.z = 61.91 + s.id * 0.05;
    s.v = 18;
  }
  advance(field, {}, []);
  assert.equal(standings(field)[0].id, 1);
  assert.ok(field.every((s) => s.end && s.elapsed < tick));
});
test("a controlled driver can pass all five rivals and win", () => {
  const field = grid(0),
    s = field[0];
  while (!s.end && s.elapsed < 85) {
    const [x, z] = route[s.gate];
    const turn = Math.atan2(x - s.x, z - s.z) - s.yaw;
    const e = Math.atan2(Math.sin(turn), Math.cos(turn)) - s.steer * 0.21;
    advance(field, { w: true, a: e < -0.035, d: e > 0.035 }, []);
  }
  assert.equal(s.end, "Finish");
  assert.equal(standings(field)[0].id, 0);
});
