import { sprite, racers, ellipse } from "./world.js";
import { clamp } from "./race.js";

// Cache each camera angle and team paint once, keeping pixel work out of the race loop.
const angles = [
  [101, 12, 467, 604],
  [631, 16, 593, 605],
  [42, 651, 645, 594],
  [726, 629, 484, 620],
];
const paint = [
  [1, 0, 0],
  [0.12, 0.5, 0.94],
  [1, 0.57, 0.06],
  [0.95, 0.06, 0.04],
  [0.12, 0.64, 0.47],
  [0.48, 0.28, 0.85],
];
const cache = new Map();
function livery(r, index, flip) {
  const key = r.id * 10 + index * 2 + Number(flip);
  if (cache.has(key)) return cache.get(key);
  const shot = sprite(racers, ...angles[index]),
    c = shot.getContext("2d");
  const pixels = c.getImageData(0, 0, shot.width, shot.height),
    p = pixels.data;
  const [red, green, blue] = paint[r.id];
  for (let i = 0; i < p.length; i += 4) {
    const chroma = Math.max(0, p[i] - p[i + 1] * 1.18 - 5);
    p[i] -= chroma * (1 - red);
    p[i + 1] += chroma * green;
    p[i + 2] += chroma * blue;
  }
  c.putImageData(pixels, 0, 0);
  if (index < 2) {
    // Paint the race number on the plate, including the mirrored left-facing view.
    c.save();
    if (index === 0) c.translate(233, 330);
    else c.transform(0.76, 0.065, -0.02, 1, 174, 334);
    if (flip) c.scale(-1, 1);
    c.fillStyle = "#cbb386";
    c.fillRect(-49, -47, 98, 94);
    c.scale(0.88, 1);
    c.font = "italic 900 88px Arial";
    c.textAlign = "center";
    c.fillStyle = "#241e19";
    c.fillText(r.number, 0, 33);
    c.restore();
  }
  cache.set(key, shot);
  return shot;
}
export function rider(c, r, x, y, k, ang, height) {
  const bearing = r.yaw - ang - Math.atan2(r.side, r.depth);
  const angle = Math.acos(Math.cos(bearing));
  const index = angle < 0.36 ? 0 : angle < 1.19 ? 1 : angle < 2.15 ? 2 : 3;
  const flip = index !== 0 && Math.sin(bearing) < 0;
  const image = livery(r, index, flip);
  const h = k * 1.76,
    w = (h * image.width) / image.height;
  const tilt = clamp(height / r.depth, 0.05, 0.62);
  c.save();
  c.translate(x, y);
  ellipse(c, -0.2 * k, 0, k * 1.04, k * tilt * 0.68, "#281d1440");
  if (!r.air) ellipse(c, 0, 0, w * 0.48, k * tilt * 0.53, "#17120da3");
  if (r.v > 7 && !r.air && r.depth < 48) {
    for (let i = 0; i < 8; i++) {
      const t = (r.elapsed * 1.8 + i * 0.321) % 1;
      ellipse(
        c,
        (i % 2 ? 1 : -1) * k * (0.46 + t * 0.45),
        -k * t * 0.29,
        k * (0.09 + t * 0.45),
        k * (0.06 + t * 0.21),
        "rgba(220,191,147," + (1 - t) * r.v * 0.007 + ")",
      );
    }
  }
  c.translate(0, -k * r.air);
  if (flip) c.scale(-1, 1);
  c.drawImage(image, -w / 2, -h * 0.984, w, h);
  c.restore();
}
