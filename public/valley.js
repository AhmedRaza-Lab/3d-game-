import {
  gradient,
  ellipse,
  panorama,
  detail,
  surface,
  shape,
} from "./world.js";
import { clamp, course } from "./race.js";
const { sin, cos, PI, abs, min, max, floor, round } = Math;
let layer,
  image,
  pixels,
  depths,
  reflections,
  mask,
  waterPixels,
  waterStart,
  waterEnd;
const visible = [];
function sky(c, w, h, f, horizon, ang, env) {
  const { day, sun, rain, sunset, hour } = env;
  const span = 2 * PI * f,
    height = span / 6;
  const left = w / 2 - span * (0.29 + ((((ang / (2 * PI)) % 1) + 1) % 1));
  c.fillStyle = "#798fa0";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2; i++)
    c.drawImage(
      panorama,
      left + i * span,
      horizon - height * 0.957,
      span + 1,
      height,
    );
  c.globalAlpha = 0.62 * sunset;
  c.fillStyle = gradient(
    c,
    0,
    horizon - h * 0.64,
    0,
    h * 0.64,
    "#342e5b",
    "#c65b52",
    "#ffc472",
  );
  c.fillRect(0, 0, w, h);
  c.globalAlpha = 1 - day;
  c.fillStyle = gradient(c, 0, 0, 0, h * 0.67, "#050919", "#16243e", "#354361");
  c.fillRect(0, 0, w, h);
  if (day < 1) {
    for (let i = 0; i < 780; i++) {
      const a = i * 2.39996 - ang;
      if (cos(a) < 0.55) continue;
      const x = w / 2 + f * Math.tan(a),
        y = horizon - f * ((i * 0.6235) % 1);
      c.fillStyle = i % 4 ? "#d6e3ff99" : "#fff9e8";
      c.fillRect(x, y, i % 3 ? 0.95 : 1.6, 1.3);
    }
  }
  c.globalAlpha = 1;
  const moon = hour < 6 || hour > 18;
  const a = moon ? (hour < 6 ? hour + 6 : hour - 18) : hour - 6;
  const bearing = (a / 12 - 0.5) * 2.65 + 0.48 - ang;
  if (cos(bearing) > 0.5) {
    const x = w * 0.5 + f * Math.tan(bearing),
      y = horizon - f * (0.09 + 0.38 * abs(sun));
    const glow = c.createRadialGradient(x, y, 0, x, y, w * 0.27);
    glow.addColorStop(0, moon ? "#c9deff7a" : "#fff6c5f0");
    glow.addColorStop(1, "#ffb75d00");
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    ellipse(c, x, y, f * 0.021, f * 0.021, moon ? "#e2e9fc" : "#fffddd");
  }
  c.globalAlpha = rain * 0.87;
  c.fillStyle = gradient(
    c,
    0,
    0,
    0,
    h * 0.55,
    day > 0.5 ? "#465765" : "#0b1421",
    day > 0.5 ? "#afbbc0" : "#283140",
  );
  c.fillRect(0, 0, w, h);
  c.globalAlpha = 1;
}
// March each screen column outwards, filling only newly exposed spans.
// Depths are retained so trees beyond a ridge disappear behind the crest.
function mix(a, b, t) {
  const u = 256 - t;
  return (
    ((((a & 0xff00ff) * u + (b & 0xff00ff) * t) >>> 8) & 0xff00ff) |
    ((((a & 65280) * u + (b & 65280) * t) >>> 8) & 65280)
  );
}
function hills(s, w, h, f, horizon, ang, eye, env) {
  const { heights, stride, size, bank, paths, color, planks } = s.land;
  const dx = sin(ang),
    dz = cos(ang),
    time = s.outdoors;
  const far = 360 - env.rain * 156;
  pixels.fill(0);
  depths.fill(1000);
  if (waterEnd > waterStart) waterPixels.fill(0);
  waterStart = h;
  waterEnd = 0;
  for (let x = 0; x < w; x++) {
    const side = (x - w * 0.5) / f;
    const vx = dx + side * dz,
      vz = dz - side * dx;
    let bottom = h,
      prev = h + 1,
      prior = 0.25;
    for (let d = 0.5; d < far && bottom > 0; d += min(3.6, 0.185 + d * 0.023)) {
      const u = s.x + d * vx,
        v = s.z + d * vz;
      if (u < 0 || v < 0 || u >= size || v >= size) break;
      const i = u | 0,
        j = v | 0,
        p = j * stride + i,
        a = u - i,
        b = v - j;
      const alt =
        (heights[p] * (1 - a) + heights[p + 1] * a) * (1 - b) +
        (heights[p + stride] * (1 - a) + heights[p + stride + 1] * a) * b;
      const y = horizon + (f * (eye - alt)) / d;
      const top = max(0, Math.ceil(y));
      if (top < bottom) {
        const q = p + (a > 0.5 ? 1 : 0) + (b > 0.5 ? stride : 0);
        const channel = bank[q] < 10;
        const bankDist = channel
          ? (bank[p] * (1 - a) + bank[p + 1] * a) * (1 - b) +
            (bank[p + stride] * (1 - a) + bank[p + stride + 1] * a) * b
          : 100;
        const crossing =
          channel &&
          (paths[p] * (1 - a) + paths[p + 1] * a) * (1 - b) +
            (paths[p + stride] * (1 - a) + paths[p + stride + 1] * a) * b <=
            73;
        const shallow = bankDist < 10 && bankDist > -4;
        const lastShore = shallow
          ? s.land.shore(s.x + vx * prior, s.z + vz * prior)
          : bankDist;
        const fog = min(0.99, max(0, (d - 23) / (far - 23)));
        const fade = 1 - fog;
        const tx = (a * 256) | 0,
          ty = (b * 256) | 0;
        const col = mix(
          mix(color[p], color[p + 1], tx),
          mix(color[p + stride], color[p + stride + 1], tx),
          ty,
        );
        const r = (col & 255) * fade + 179 * fog,
          g = ((col >> 8) & 255) * fade + 182 * fog,
          blue = ((col >> 16) & 255) * fade + 175 * fog;
        const plankX = crossing ? sin(planks[q]) : 0,
          plankZ = crossing ? cos(planks[q]) : 0;
        const delta = (d - prior) / max(0.00001, prev - y);
        for (let row = top; row < bottom; row++) {
          const t = d - (row - y) * delta,
            index = row * w + x;
          const wx = s.x + vx * t,
            wz = s.z + vz * t;
          let rr = r,
            gg = g,
            bb = blue;
          const shore = shallow
            ? bankDist +
              (lastShore - bankDist) * clamp((d - t) / (d - prior), 0, 1)
            : bankDist;
          if (shore < 0 && !crossing) {
            waterPixels[index] = 0xff000000;
            waterStart = min(waterStart, row);
            waterEnd = max(waterEnd, row + 1);
            const wave =
              sin(wx * 2.3 + wz * 5 + time * 1.8) + cos(wz * 9 - time * 2 + wx);
            const glint = wave > 1.67 ? 45 : 0;
            const reflect = min(1, d / 42);
            const shimmer =
              wave * 6 +
              glint +
              detail[(((wz * 43 + time * 7) & 511) << 9) | ((wx * 8) & 511)] *
                0.5;
            const foam = clamp(1 + shore * 0.8, 0, 1) * 43;
            rr = 34 + reflect * 74 + shimmer + foam;
            gg = 87 + reflect * 61 + shimmer + foam;
            bb = 87 + reflect * 86 + shimmer + foam;
          } else if (crossing && shore < 7) {
            const plank = (wx * plankX + wz * plankZ) * 2.4;
            const noise =
              (plank - floor(plank) < 0.063 ? -52 : 0) +
              sin(floor(plank) * 23) * 10 +
              detail[(((wz * 34) & 511) << 9) | ((wx * 19) & 511)] * 0.42;
            rr = 131 + noise;
            gg = 101 + noise;
            bb = 70 + noise;
          } else if (d < 88) {
            const noise =
              detail[(((wz * 64) & 511) << 9) | ((wx * 64) & 511)] *
              min(1, (88 - d) / 66);
            rr += noise;
            gg += noise;
            bb += noise;
          }
          depths[index] = t;
          pixels[index] =
            0xff000000 |
            clamp(rr, 0, 255) |
            (clamp(gg, 0, 255) << 8) |
            (clamp(bb, 0, 255) << 16);
        }
        bottom = top;
      }
      prior = d;
      prev = y;
    }
  }
  layer.getContext("2d").putImageData(image, 0, 0);
}
function woodland(c, s, w, h, f, horizon, ang, eye, env) {
  const dx = sin(ang),
    dz = cos(ang),
    blocks = s.land.blocks;
  const range = 177 - env.rain * 56,
    reach = Math.ceil(range / 32) + 1;
  const cx = s.x >> 5,
    cz = s.z >> 5;
  visible.length = 0;
  for (let i = cx - reach; i <= cx + reach; i++)
    for (let j = cz - reach; j <= cz + reach; j++) {
      const group = blocks.get(i * 100 + j);
      if (!group) continue;
      for (const o of group) {
        const a = o.x - s.x,
          b = o.z - s.z,
          d = dx * a + dz * b;
        if (d < 0.55 || d > range || (o.h < 1 && d > 31)) continue;
        const side = a * dz - b * dx;
        if (abs(side) > (d * w) / (2 * f) + o.w * 0.5) continue;
        o.depth = d;
        o.side = side;
        visible.push(o);
      }
    }
  visible.sort((a, b) => b.depth - a.depth);
  for (const o of visible) {
    const d = o.depth,
      k = f / d,
      x = w * 0.5 + o.side * k,
      y = horizon + (eye - o.y) * k;
    const height = o.h * k,
      width = o.w * k,
      top = y - height;
    if (top > h || y < 0) continue;
    // Binary search for the horizon at this object's distance.
    let lo = 0,
      hi = h;
    const col = clamp(round(x), 0, w - 1);
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (depths[m * w + col] < d - 0.45) hi = m;
      else lo = m + 1;
    }
    const cut = min(y, lo + 1);
    if (cut <= top) continue;
    c.globalAlpha = clamp((range - d) / (range * 0.56), 0, 1);
    c.drawImage(
      o.image,
      0,
      0,
      o.image.width,
      (o.image.height * (cut - top)) / height,
      x - width * 0.5,
      top,
      width,
      cut - top,
    );
  }
  c.globalAlpha = 1;
}
export function valley(c, s, w, h, f, base, ang, env) {
  if (!layer || layer.width !== w || layer.height !== h) {
    layer = surface(w, h, () => {});
    image = layer.getContext("2d").createImageData(w, h);
    pixels = new Uint32Array(image.data.buffer);
    depths = new Float32Array(w * h);
    reflections = surface(w, h, () => {});
    mask = reflections.getContext("2d").createImageData(w, h);
    waterPixels = new Uint32Array(mask.data.buffer);
    waterStart = h;
    waterEnd = 0;
  }
  const eye = s.land.height(s.x, s.z) + 1.43 + s.bob;
  const horizon = base + s.slope * f * cos(s.yaw - ang);
  sky(c, w, h, f, horizon, ang, env);
  if (env.day > 0.65 && env.rain < 0.3) {
    // A distant flock circles above the tree line.
    for (let j = 0; j < 7; j++) {
      const phi = 0.45 + 0.72 * sin(s.outdoors * 0.062) + j * 0.028 - ang;
      if (cos(phi) < 0.65) continue;
      const x = w * 0.5 + f * Math.tan(phi),
        y =
          horizon -
          f * (0.164 + 0.028 * cos(j * 1.18) + 0.04 * sin(s.outdoors * 0.25));
      const wing = 2.7 * sin(s.outdoors * 5 + j * 1.3);
      c.strokeStyle = "#292d2c99";
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x - 5, y - wing);
      c.lineTo(x, y);
      c.lineTo(x + 5, y - wing);
      c.stroke();
    }
  }
  hills(s, w, h, f, horizon, ang, eye, env);
  c.drawImage(layer, 0, 0);
  woodland(c, s, w, h, f, horizon, ang, eye, env);
  // Mirror sky and treeline only where the visible terrain is the water plane.
  if (waterEnd > waterStart && horizon > 0) {
    const ctx = reflections.getContext("2d");
    ctx.putImageData(mask, 0, 0, 0, waterStart, w, waterEnd - waterStart);
    ctx.save();
    ctx.globalCompositeOperation = "source-in";
    ctx.translate(0, horizon * 2);
    ctx.scale(1, -1);
    ctx.drawImage(c.canvas, 0, 0);
    ctx.restore();
    c.globalAlpha = 0.39;
    for (let row = waterStart; row < waterEnd; row += 3) {
      const offset =
        4 * sin(row * 0.41 + s.outdoors * 3) + 2 * cos(row * 1.85 + s.outdoors);
      const n = min(3, waterEnd - row);
      c.drawImage(reflections, 0, row, w, n, offset, row, w, n);
    }
    c.globalAlpha = 1;
  }
  const { day, rain, sunset } = env;
  c.fillStyle = "rgba(222,105,38," + sunset * 0.14 + ")";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "rgba(95,119,140," + rain * 0.24 + ")";
  c.fillRect(0, 0, w, h);
  if (day < 1) {
    const x = w / 2 + f * Math.tan(s.yaw - ang),
      y = base + h * 0.14;
    const beam = c.createRadialGradient(x, y, 0, x, y, w * 0.37);
    const intensity = cos(s.yaw - ang) > 0.5 ? 0.21 : 0.88;
    beam.addColorStop(0, "rgba(4,12,29," + intensity + ")");
    beam.addColorStop(1, "rgba(4,12,29,.875)");
    c.globalAlpha = 1 - day;
    c.fillStyle = beam;
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 1;
  }
}
export function rainAndMap(c, s, w, h, env) {
  if (env.rain > 0.01) {
    c.lineWidth = 1;
    for (let j = 0; j < 3; j++) {
      c.strokeStyle = "rgba(219,233,242," + (0.15 + j * 0.07) + ")";
      c.beginPath();
      for (let i = 0; i < env.rain * w * 0.32; i++) {
        const t = s.outdoors * (0.6 + (i % 13) * 0.018 + j * 0.25);
        const x = ((i * 0.618 + j * 0.34 + t * 0.18) % 1) * w,
          y = ((i * 0.7351 + t) % 1) * h;
        const len = (j + 1) * 4 + (i % 6);
        c.moveTo(x, y);
        c.lineTo(x + len * 0.21, y + len);
      }
      c.stroke();
    }
  }
  if (!s.mapOpen) return;
  c.fillStyle = "#07101ba8";
  c.fillRect(0, 0, w, h);
  const box = min(h * 0.73, w * 0.78),
    left = (w - box) * 0.5,
    top = (h - box) * 0.5;
  const k = box / s.land.size;
  c.save();
  c.translate(left, top);
  c.fillStyle = "#141e23";
  c.fillRect(-12, -45, box + 24, box + 100);
  c.drawImage(s.land.map, 0, 0, box, box);
  c.font = "bold 15px Arial";
  c.fillStyle = "#ffffff";
  c.textAlign = "left";
  c.fillText(course.name, 0, -17);
  c.textAlign = "right";
  const time = floor(env.hour * 60);
  c.fillText(
    String(floor(time / 60)).padStart(2, "0") +
      ":" +
      String(time % 60).padStart(2, "0") +
      "   /   " +
      round(s.land.height(s.x, s.z)) +
      " m",
    box,
    -17,
  );
  for (const { x, z, y } of s.land.spots) {
    const u = x * k,
      v = box - z * k;
    shape(c, "white", u, v - 6, u - 5, v + 4, u + 5, v + 4);
    c.fillStyle = "#111c20";
    c.fillRect(u - 17, v + 5, 34, 15);
    c.textAlign = "center";
    c.fillStyle = "#fff";
    c.font = "bold 11px Arial";
    c.fillText(round(y) + " m", u, v + 17);
  }
  c.textAlign = "left";
  c.fillStyle = "#f1f2f0";
  c.font = "bold 12px Arial";
  c.fillText(
    "N ↑    /    White trail    /    Gold crossings    /    ▲ Peaks",
    0,
    box + 22,
  );
  c.fillStyle = "#afbdc1";
  c.fillText("Dashed paths to overlooks     /     B   Close map", 0, box + 41);
  c.translate(s.x * k, box - s.z * k);
  c.rotate(s.yaw);
  ellipse(c, 0, 0, 13, 13, "#13191c");
  shape(c, "#ff9952", 0, -11, 8, 8, 0, 4, -8, 8);
  c.restore();
}
