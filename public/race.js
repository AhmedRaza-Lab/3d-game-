export const route = [
  [256, 70],
  [256, 138],
  [304, 200],
  [409, 218],
  [452, 297],
  [394, 410],
  [292, 453],
  [194, 410],
  [170, 325],
  [76, 284],
  [63, 167],
  [130, 86],
  [202, 54],
  [256, 70],
];
const { sin, cos, hypot, atan2, min, max, abs } = Math;
export const clamp = (v, a, b) => max(a, min(b, v));
export function segment(x, z, [a, b], [c, d]) {
  const u = c - a,
    v = d - b,
    t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v), 0, 1);
  return hypot(x - a - u * t, z - b - v * t);
}
export function distance(x, z) {
  let d = Infinity;
  for (let i = 1; i < route.length; i++)
    d = min(d, segment(x, z, route[i - 1], route[i]));
  return d;
}
export const ramps = [1, 3, 5, 8, 10, 12].map((i) => {
  const [x, z] = route[i],
    [a, b] = route[i - 1];
  const yaw = atan2(x - a, z - b);
  return { x: x - 24 * sin(yaw), z: z - 24 * cos(yaw), yaw };
});
export function createRace() {
  return {
    x: 256,
    z: 70,
    yaw: 0,
    v: 0,
    steer: 0,
    boost: 100,
    freeze: 0,
    elapsed: 0,
    gate: 1,
    air: 0,
    vy: 0,
    impact: 0,
    flash: 0,
    bonus: "",
    end: "",
    turbo: false,
  };
}
export function recover(s) {
  const [x, z] = route[s.gate - 1],
    [a, b] = route[s.gate];
  Object.assign(s, {
    x,
    z,
    yaw: atan2(a - x, b - z),
    air: 0,
    vy: 0,
    v: 0,
    steer: 0,
    freeze: 2,
    turbo: false,
  });
}
export function step(s, k, dt, obstacles) {
  if (s.end) return;
  s.elapsed += dt;

  s.impact = max(0, s.impact - dt);
  s.flash = max(0, s.flash - dt);
  if (s.freeze > 0) {
    s.freeze = max(0, s.freeze - dt);
    return;
  }
  const throttle = +!!k.w - !!k.s;
  const grip = s.air > 0 ? 0.13 : 1;
  s.steer += (+!!k.d - !!k.a - s.steer) * min(1, dt * 8);
  s.yaw +=
    s.steer * clamp(s.v / 4, -1, 1) * (2.1 - abs(s.v) * 0.033) * dt * grip;
  s.turbo = !!k.shift && s.boost > 0 && s.v > 1;
  if (s.turbo) s.boost = max(0, s.boost - dt * 28);
  const off = distance(s.x, s.z) > 8;
  const top = s.turbo ? 32 : off ? 14 : 20;
  s.v +=
    dt *
    ((throttle * (throttle * s.v < 0 ? 24 : 12) -
      Math.sign(s.v) * min(abs(s.v) * 5, 2.2)) *
      grip +
      (s.turbo ? 16 : 0));
  s.v = clamp(s.v, -8, max(top, s.v - 10 * dt * grip));
  let x = s.x + sin(s.yaw) * s.v * dt,
    z = s.z + cos(s.yaw) * s.v * dt;
  if (
    x < 3 ||
    z < 3 ||
    x > 509 ||
    z > 509 ||
    obstacles.some((o) => {
      if (abs(o.x - x) >= o.r) return false;
      const next = hypot(o.x - x, o.z - z);
      // Contact with another mower may have pushed us into a solid.
      // Always allow movement back out of the obstacle.
      return next < o.r && next <= hypot(o.x - s.x, o.z - s.z);
    })
  ) {
    s.v *= -0.28;
    s.impact = 0.32;
  } else {
    s.x = x;
    s.z = z;
  }
  if (
    !s.air &&
    s.v > 6 &&
    ramps.some((r) => hypot(x - r.x, z - r.z) < 3.6 && cos(r.yaw - s.yaw) > 0.5)
  ) {
    s.vy = 5 + s.v * 0.22;
    s.boost = min(100, s.boost + 22);
    s.flash = 0.95;
    s.bonus = "AIR  +22 BOOST";
  }
  s.vy -= dt * 16;
  if (s.air > 0 && s.air + s.vy * dt <= 0) s.impact = 0.16;
  s.air = max(0, s.air + s.vy * dt);
  if (!s.air) s.vy = 0;
  const [gx, gz] = route[s.gate];
  if (hypot(s.x - gx, s.z - gz) < 8) {
    s.gate++;
    s.boost = min(100, s.boost + 18);
    s.flash = 0.85;
    s.bonus = "GATE  +18 BOOST";
    if (s.gate === route.length) s.end = "Finish";
  }
}
