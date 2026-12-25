import { createRace, step, recover, route, clamp, bound } from "./race.js";
const { sin, cos, atan2, hypot, abs, min, max } = Math;
const drivers = [
  // Name, number, livery, shadow, start offsets, race pace
  ["YOU", "01", "#dcff25", "#657723", 0, 0, 0],
  ["NOVA", "27", "#23caff", "#0056b5", -2.9, 5.9, 1],
  ["JAX", "08", "#ffae1c", "#c0440a", 2.9, 5.9, 2],
  ["RIO", "19", "#fb456d", "#920a45", -3.6, 13.6, 3],
  ["KAI", "46", "#27e6ad", "#007373", 0, 13.6, 4],
  ["ZARA", "55", "#b087ff", "#5423ae", 3.6, 13.6, 0],
];
export const levels = ["Rookie", "Sport", "Expert"];
export const tick = 1 / 90;

export function grid(level = 1, seed = 0) {
  return drivers.map(([name, number, color, dark, dx, dz, pace], id) => ({
    ...createRace(),
    id,
    name,
    number,
    color,
    dark,
    x: 256 + dx,
    z: 70 + dz,
    phase: seed * id * 3,
    pace,
    level,
    lane: dx,
    pass: 0,
    stuck: 0,
    drafting: false,
    reaction:
      [0.68, 0.38, 0.13][level] +
      (4 - pace) * 0.085 +
      0.08 * sin(seed * id * 9),
  }));
}
function remaining(s) {
  const [x, z] = route[s.gate];
  return hypot(s.x - x, s.z - z);
}
export function standings(field) {
  return [...field].sort(
    (a, b) =>
      b.gate - a.gate ||
      (a.end ? a.elapsed - b.elapsed : remaining(a) - remaining(b)) ||
      a.id - b.id,
  );
}
function nearby(s, field) {
  // Find the closest driver in a narrow cone ahead in local coordinates.
  const dx = sin(s.yaw),
    dz = cos(s.yaw);
  let lead = null,
    gap = 15,
    side = 0;
  for (const r of field) {
    if (r === s || r.end || abs(s.air - r.air) > 1.6) continue;
    const x = r.x - s.x,
      z = r.z - s.z,
      a = x * dx + z * dz,
      b = x * dz - z * dx;
    if (a > 0 && a < gap && abs(b) < 2.05 && cos(r.yaw - s.yaw) > 0.72) {
      lead = r;
      gap = a;
      side = b;
    }
  }
  return { lead, gap, side };
}
function pilot(r, traffic) {
  if (r.elapsed < r.reaction) return {};
  const [x, z] = route[r.gate],
    [a, b] = route[r.gate - 1];
  const distance = remaining(r),
    heading = atan2(x - a, z - b);
  const { lead, gap, side } = traffic;
  // A blocked racer commits to one side of the pass instead of weaving every tick.
  if (lead && gap < 10 && r.pass <= 0 && distance > 20) {
    r.pass = 0.85;
    r.passSide = abs(r.lane) > 2 ? -Math.sign(r.lane) : side > 0 ? -1 : 1;
  }
  r.pass -= tick;
  const line = sin(r.phase + r.id * 4.1 + r.gate * 2.6) * 2.7;
  const target = clamp(line + (r.pass > 0 ? 3.5 * r.passSide : 0), -5, 5);
  r.lane += clamp(target - r.lane, -tick * 5, tick * 5);
  // Aim down the segment to straighten out of corners and line up jumps.
  const cross = (r.x - a) * cos(heading) - (r.z - b) * sin(heading);
  const along = (x - r.x) * sin(heading) + (z - r.z) * cos(heading);
  const offset = r.lane * clamp(distance / 24, 0.2, 1);
  const angle =
    heading + atan2(offset - cross, min(along, 20 + r.v * 0.52)) - r.yaw;
  const error = atan2(sin(angle), cos(angle));
  const steer = error - r.steer * 0.14;
  const pace =
    [11.8, 15.1, 17.6][r.level] + r.pace * [0.66, 0.66, 0.34][r.level];
  const blocked = lead && gap < 3.6;
  const fast =
    r.level > 0 &&
    r.boost > 1 &&
    abs(error) < 0.12 &&
    distance > [0, 65, 31][r.level] + (4 - r.pace) * 4 &&
    !blocked &&
    r.v > 10;
  const targetSpeed = blocked
    ? max(6, lead.v - 2)
    : abs(error) > 0.64
      ? 13
      : fast
        ? 24
        : pace;
  return {
    w: r.v < targetSpeed,
    s: r.v > targetSpeed + 3,
    a: steer < -0.032,
    d: steer > 0.032,
    shift: fast,
  };
}
function contact(a, b) {
  if (a.end || b.end || a.freeze || b.freeze || abs(a.air - b.air) > 1) return;
  let dx = b.x - a.x,
    dz = b.z - a.z,
    d = hypot(dx, dz);
  if (d >= 2.15) return;
  if (!d) {
    dx = 1;
    dz = 0;
  } else {
    dx /= d;
    dz /= d;
  }
  const move = (2.15 - d) * 0.5;
  a.x = clamp(a.x - move * dx, 3, bound);
  a.z = clamp(a.z - move * dz, 3, bound);
  b.x = clamp(b.x + move * dx, 3, bound);
  b.z = clamp(b.z + move * dz, 3, bound);
  const an = dx * sin(a.yaw) + dz * cos(a.yaw),
    bn = dx * sin(b.yaw) + dz * cos(b.yaw);
  const impulse = max(0, (an * a.v - bn * b.v) * 0.46);
  a.v = clamp(a.v - impulse * an, -5, 24);
  b.v = clamp(b.v + impulse * bn, -5, 24);
  if (impulse > 1.3) a.impact = b.impact = 0.14;
}
// All drivers decide from the same state before any one vehicle advances.
export function advance(field, keys, obstacles) {
  const inputs = field.map((s) => {
    if (s.end) return {};
    const traffic = nearby(s, field);
    s.drafting =
      !!traffic.lead && traffic.gap > 2 && s.v > 8 && !s.air && !s.freeze;
    if (s.drafting) s.boost = min(100, s.boost + tick * 13);
    return s.id ? pilot(s, traffic) : keys;
  });
  for (const s of field) {
    if (s.end) continue;
    const before = remaining(s);
    step(
      s,
      inputs[s.id],
      tick,
      typeof obstacles === "function" ? obstacles(s) : obstacles,
    );
    if (s.end) {
      // Interpolate the final crossing for close finishes within a physics tick.
      const after = hypot(s.x - route.at(-1)[0], s.z - route.at(-1)[1]);
      if (before > 8)
        s.elapsed -= tick * clamp((8 - after) / (before - after), 0, 1);
    }
    s.stuck = s.v < 2 && !s.freeze && inputs[s.id].w ? s.stuck + tick : 0;
    if (s.id && s.stuck > 2.4) {
      recover(s);
      s.stuck = 0;
    }
  }
  for (let i = 1; i < field.length; i++)
    for (let j = 0; j < i; j++) contact(field[i], field[j]);
}
