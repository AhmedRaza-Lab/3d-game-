import { route, clamp, nearest } from "./race.js";

export function follow(s) {
  const anchor = nearest(s);
  if (!s.direction) s.direction = Math.cos(anchor.yaw - s.yaw) < 0 ? -1 : 1;
  let x = anchor.x,
    z = anchor.z;
  let j = s.direction > 0 ? anchor.i : anchor.i - 1;
  let lookAhead = 6 + Math.abs(s.v) * 0.64;
  const n = route.length - 1;
  while (lookAhead > 0) {
    const [tx, tz] = route[j];
    const length = Math.hypot(tx - x, tz - z);
    if (length >= lookAhead) {
      x += ((tx - x) * lookAhead) / length;
      z += ((tz - z) * lookAhead) / length;
      break;
    }
    x = tx;
    z = tz;
    lookAhead -= length;
    j = (j + s.direction + n) % n;
  }
  const delta = Math.atan2(x - s.x, z - s.z) - s.yaw;
  const error = Math.atan2(Math.sin(delta), Math.cos(delta));
  const steering = clamp((error - s.steer * 0.13) * 2.2, -1, 1);
  return { steering, s: Math.abs(error) > 0.54 && s.v > 10 };
}
