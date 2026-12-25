const ridge = [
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

const valley = [
  [256, 70],
  [256, 170],
  [329, 248],
  [451, 262],
  [578, 191],
  [713, 174],
  [844, 241],
  [933, 381],
  [894, 530],
  [786, 616],
  [647, 615],
  [548, 692],
  [529, 810],
  [432, 915],
  [285, 926],
  [149, 843],
  [84, 696],
  [130, 560],
  [201, 478],
  [195, 359],
  [109, 249],
  [112, 146],
  [168, 80],
  [256, 70],
];
const timber = [
  [256, 70],
  [256, 205],
  [345, 319],
  [501, 332],
  [621, 256],
  [716, 132],
  [883, 87],
  [1043, 145],
  [1148, 256],
  [1304, 264],
  [1439, 369],
  [1461, 536],
  [1373, 670],
  [1235, 713],
  [1085, 648],
  [948, 696],
  [879, 824],
  [928, 954],
  [1072, 1006],
  [1259, 988],
  [1389, 1089],
  [1412, 1236],
  [1310, 1395],
  [1134, 1455],
  [957, 1423],
  [821, 1309],
  [656, 1282],
  [527, 1395],
  [374, 1461],
  [219, 1392],
  [105, 1248],
  [98, 1091],
  [206, 958],
  [376, 918],
  [525, 822],
  [542, 682],
  [440, 587],
  [270, 612],
  [133, 529],
  [72, 386],
  [85, 220],
  [145, 118],
  [256, 70],
];
export const courses = [ridge, valley, timber].map((path, i) => ({
  path,
  name: ["Fox Ridge", "Dry Creek", "Timber Run"][i],
  size: 512 * (i + 1),
  km: (
    path
      .slice(1)
      .reduce(
        (d, [x, z], j) => d + Math.hypot(x - path[j][0], z - path[j][1]),
        0,
      ) / 1000
  ).toFixed(2),
}));
export let route, ramps, course, bound;
export function selectCourse(index) {
  course = courses[index] || courses[0];
  route = course.path;
  bound = course.size - 3;
  const jumps =
    course === courses[0]
      ? [1, 3, 5, 8, 10, 12]
      : route
          .map((_, i) => i)
          .filter((i) => i % 3 === 1 && i < route.length - 1);
  ramps = jumps.map((i) => {
    const [x, z] = route[i],
      [a, b] = route[i - 1];
    const yaw = Math.atan2(x - a, z - b);
    return { x: x - 30 * Math.sin(yaw), z: z - 30 * Math.cos(yaw), yaw };
  });
}
selectCourse(
  Number(new URLSearchParams(globalThis.location?.search).get("track")),
);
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
export function createRace() {
  return {
    x: 256,
    z: 70,
    yaw: 0,
    v: 0,
    steer: 0,
    bob: 0,
    load: 0,
    slip: 0,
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
// The path is a closed polyline. Find the nearest point, then aim farther
// along the same path, including around the closing corner of the loop.
export function nearest(s) {
  let best = Infinity,
    point;
  for (let i = 1; i < route.length; i++) {
    const [a, b] = route[i - 1],
      [x, z] = route[i];
    const dx = x - a,
      dz = z - b,
      t = clamp(((s.x - a) * dx + (s.z - b) * dz) / (dx * dx + dz * dz), 0, 1);
    const px = a + t * dx,
      pz = b + t * dz,
      d = (s.x - px) ** 2 + (s.z - pz) ** 2;
    if (d >= best) continue;
    best = d;
    point = { x: px, z: pz, yaw: Math.atan2(dx, dz), i };
  }
  return point;
}
export function recover(s) {
  if (s.free) {
    const { x, z, yaw } = nearest(s);
    Object.assign(s, createRace(), {
      x,
      z,
      yaw,
      cruise: 0,
      direction: 0,
      follow: false,
    });
    return;
  }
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
    bob: 0,
    load: 0,
    slip: 0,
    freeze: 2,
    turbo: false,
  });
}
export function step(s, k, dt, obstacles) {
  if (s.end) return;
  if (!s.free) s.elapsed += dt;

  s.impact = max(0, s.impact - dt);
  s.flash = max(0, s.flash - dt);
  if (s.freeze > 0) {
    s.freeze = max(0, s.freeze - dt);
    return;
  }
  const throttle =
    s.free && s.cruise && !k.w && !k.s
      ? clamp((s.cruise - s.v) * 0.65 + 0.21, 0, 1)
      : +!!k.w - !!k.s;
  const off = distance(s.x, s.z) > 8;
  const speed = abs(s.v);
  const grip = (off ? 0.64 : 1) * (1 - (s.wet || 0) * 0.17);
  const terrain = s.free && s.land;
  let grade = 0;
  if (terrain) {
    const dx = sin(s.yaw) * 1.5,
      dz = cos(s.yaw) * 1.5;
    grade =
      (terrain.height(s.x + dx, s.z + dz) -
        terrain.height(s.x - dx, s.z - dz)) /
      3;
    s.slope += (clamp(grade, -0.38, 0.38) - s.slope) * min(1, dt * 6);
  }
  const old = s.v;
  // Steering response decreases with speed. Lateral velocity takes longer
  // to settle on grass, so the vehicle drifts toward the outside of a bend.
  s.steer +=
    ((k.steering ?? +!!k.d - !!k.a) - s.steer) *
    min(1, dt * (s.free ? 5.2 : 7.5));
  const turn =
    s.steer * clamp(s.v / 4, -1, 1) * min(1.8, 19 / max(1, speed)) * grip;
  s.turbo = !!k.shift && s.boost > 0 && s.v > 1 && throttle > 0 && !s.air;
  if (!s.air) {
    s.yaw += turn * dt;
    s.slip += (-turn * (off ? 0.19 : 0.075) - s.slip) * min(1, dt * grip * 11);
    if (s.turbo && !s.free) s.boost = max(0, s.boost - dt * 28);
    const braking = throttle * s.v < 0;
    const force = braking ? 11.8 : 9.65 + (s.turbo ? 4.25 : 0);
    const drag = min(
      speed / dt,
      1.1 + speed * speed * 0.004 + abs(turn) * speed * 0.095 + (off ? 2.4 : 0),
    );
    const top = off ? 12 : s.turbo ? 24 : 18.5;
    s.v += dt * (throttle * force * (off ? 0.79 : 1) - Math.sign(s.v) * drag);
    if (terrain && speed > 0.05) {
      const force = (9.81 * grade) / Math.hypot(1, grade);
      s.v -= dt * force;
      if (!throttle && s.v * old < 0) s.v = 0;
    }
    s.v = clamp(s.v, -5, max(top, old - dt * (off ? 5 : 2.5)));
  }
  s.load += ((s.v - old) / dt - s.load) * min(1, dt * 5);
  s.bob = s.air
    ? 0
    : (sin(s.x * 2.9 + s.z * 1.8) + sin(s.x * 1.1 - s.z * 3.7)) *
      (off ? 0.022 : 0.005) *
      min(1, speed / 12);
  const travel = s.yaw + s.slip;
  let x = s.x + sin(travel) * s.v * dt,
    z = s.z + cos(travel) * s.v * dt;
  if (
    x < 3 ||
    z < 3 ||
    x > bound ||
    z > bound ||
    (terrain && terrain.water(x, z)) ||
    obstacles.some((o) => {
      if (abs(o.x - x) >= o.r) return false;
      const next = hypot(o.x - x, o.z - z);
      // Contact with another mower may have pushed us into a solid.
      // Always allow movement back out of the obstacle.
      return next < o.r && next <= hypot(o.x - s.x, o.z - s.z);
    })
  ) {
    if (s.free) {
      s.cruise = 0;
      s.follow = false;
    }
    s.v *= -0.28;
    s.impact = 0.32;
  } else {
    s.x = x;
    s.z = z;
  }
  if (s.free) return;
  if (
    !s.air &&
    s.v > 6 &&
    ramps.some((r) => hypot(x - r.x, z - r.z) < 3.6 && cos(r.yaw - s.yaw) > 0.5)
  ) {
    s.vy = min(3.65, s.v * 0.168);
    s.boost = min(100, s.boost + 22);
    s.flash = 0.95;
    s.bonus = "AIR  +22 BOOST";
  }
  s.vy -= dt * 9.81;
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
