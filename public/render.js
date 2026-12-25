import { rider } from "./rider.js";
import { route, clamp } from "./race.js";
import {
  ground,
  dashboard,
  detail,
  density,
  objects,
  panorama,
  shape,
  gradient,
  ellipse,
  surface,
} from "./world.js";
const { abs, sin, cos, atan2, PI, hypot, floor } = Math;
const canvas = document.querySelector("canvas"),
  c = canvas.getContext("2d", { alpha: false });
let w, h, f, buffer, data;
export function resize() {
  w = canvas.width = Math.min(
    innerWidth,
    1100,
    Math.round((690 * innerWidth) / innerHeight),
  );
  h = canvas.height = Math.round((w * innerHeight) / innerWidth);
  f = Math.max(w * 0.595, h * 0.69);
  buffer = c.createImageData(w, h);
  data = new Uint32Array(buffer.data.buffer);
}
const gateImage = surface(800, 320, (c) => {
  for (let x of [0, 760]) {
    c.fillStyle = "#192023";
    c.fillRect(x, 0, 40, 320);
    c.fillStyle = "#eeac61";
    c.fillRect(x + 5, 0, 30, 320);
    for (let j = 0; j < 4; j++)
      shape(
        c,
        "#172127",
        x,
        240 + j * 22,
        x + 40,
        225 + j * 22,
        x + 40,
        237 + j * 22,
        x,
        252 + j * 22,
      );
  }
  c.fillStyle = "#141920";
  c.fillRect(0, 0, 800, 70);
  c.fillStyle = "#eeac61";
  c.fillRect(0, 66, 800, 6);
  for (let x of [0, 656])
    for (let j = 0; j < 8; j++)
      for (let k = 0; k < 4; k++)
        if ((j + k) % 2 === 0) c.fillRect(x + 18 * j, k * 16, 18, 16);
  c.font = "italic 1000 47px Arial";
  c.textAlign = "center";
  c.fillText("MOWER RUSH", 400, 51);
});
const gate = { image: gateImage, w: 16, h: 6.4 };
const list = [];
// Blend neighboring texels using packed red/blue and separate green channels.
function blend(a, b, t) {
  const u = 256 - t;
  return (
    0xff000000 |
    ((((a & 0xff00ff) * u + (b & 0xff00ff) * t) >>> 8) & 0xff00ff) |
    ((((a & 65280) * u + (b & 65280) * t) >>> 8) & 65280)
  );
}
function landscape(s, ang, horizon, field) {
  let F = f * (1 - 0.0015 * Math.abs(s.v)),
    dx = sin(ang),
    dz = cos(ang);
  let first = Math.max(0, floor(horizon) + 1),
    height = 1.36 + s.air + s.bob;
  // Intersect each screen row with the ground plane, then step along that line.
  for (let y = first; y < h; y++) {
    const depth = (height * F) / (y - horizon),
      step = (density * depth) / F;
    let a = density * (s.x + depth * dx) - w * 0.5 * step * dz,
      b = density * (s.z + depth * dz) + w * 0.5 * step * dx;
    for (
      let i = w * y, last = i + w;
      i < last;
      i++, a += step * dz, b -= step * dx
    ) {
      const p = ((b & 2047) << 11) | (a & 2047);
      if (depth > 22) {
        data[i] = ground[p];
        continue;
      }
      const tx = (a * 256) & 255,
        ty = (b * 256) & 255;
      const base = blend(
        blend(ground[p], ground[p + 1], tx),
        blend(ground[p + 2048], ground[p + 2049], tx),
        ty,
      );
      // Fade out the fine gravel with distance to suppress aliasing.
      const d =
        detail[
          (((b * (64 / density)) & 511) << 9) | ((a * (64 / density)) & 511)
        ];
      const noise = (d * Math.min(1, (22 - depth) / 15)) | 0;
      data[i] = base + noise * 65793;
    }
  }
  if (first < h) c.putImageData(buffer, 0, 0, 0, first, w, h - first);
  const span = F * 2 * PI,
    skyHeight = span / 6;
  const left = w / 2 - span * 0.29 - ((((ang / (2 * PI)) % 1) + 1) % 1) * span;
  c.fillStyle = "#8297aa";
  c.fillRect(0, 0, w, first);
  c.save();
  c.beginPath();
  c.rect(0, 0, w, first);
  c.clip();
  for (let i = 0; i <= 1; i++)
    c.drawImage(
      panorama,
      left + i * span,
      horizon - skyHeight * 0.957,
      span + 1,
      skyHeight,
    );
  c.restore();
  c.fillStyle = gradient(c, 0, horizon, 0, F * 0.038, "#e7d6bccc", "#e7d6bc00");
  c.fillRect(0, horizon, w, F * 0.09);
  list.length = 0;
  [gate.x, gate.z] = route[Math.min(s.gate, route.length - 1)];
  function project(o) {
    let a = o.x - s.x,
      b = o.z - s.z,
      depth = a * dx + b * dz,
      side = a * dz - b * dx;
    if (
      depth < 0.55 ||
      depth > 210 ||
      abs(side) > (depth * w) / (2 * F) + (o.w || 3) / 2 ||
      (o.h < 1 && depth > 34)
    )
      return;
    o.depth = depth;
    o.side = side;
    list.push(o);
  }
  for (let o of objects) if (!(s.free && o.raceOnly)) project(o);
  for (const r of field) if (r.id && !r.end) project(r);
  if (!s.free) project(gate);
  list.sort((a, b) => b.depth - a.depth);
  for (let o of list) {
    let k = F / o.depth,
      x = w / 2 + o.side * k,
      y = horizon + height * k;
    c.globalAlpha = clamp(1 - (o.depth - 60) / 158, 0.06, 1);
    if (o.id) {
      rider(c, o, x, y, k, ang, height);
      continue;
    }
    const image = o.frames
      ? o.frames[(floor(s.elapsed * 6) + o.phase) % 4]
      : o.image;
    c.drawImage(
      image,
      x - (o.w * k) / 2,
      y - (o.h + (o.lift || 0)) * k,
      o.w * k,
      o.h * k,
    );
  }
  c.globalAlpha = 1;
  if (s.free) {
    // A distant flock circles above the tree line.
    for (let j = 0; j < 7; j++) {
      const phi = 0.45 + 0.72 * sin(s.outdoors * 0.062) + j * 0.028 - ang;
      if (cos(phi) < 0.65) continue;
      const x = w * 0.5 + F * Math.tan(phi),
        y =
          horizon -
          F * (0.164 + 0.028 * cos(j * 1.18) + 0.04 * sin(s.outdoors * 0.25));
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
  const sun = cos(ang - 0.69);
  if (sun > 0.4) {
    const glow = c.createRadialGradient(
      w * 0.8,
      horizon,
      0,
      w * 0.8,
      horizon,
      w * 0.58,
    );
    glow.addColorStop(0, "rgba(255,210,146," + (sun - 0.4) * 0.31 + ")");
    glow.addColorStop(1, "#fff1d000");
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
  }
}

// Seat camera: braking transfers weight forward, rough terrain shakes the chassis.
function cockpit(s, look, hy) {
  if (abs(look) > 1.32) return;
  const width = Math.min(w * 0.58, h * 0.97);
  const x = w / 2 - Math.tan(look) * f - s.steer * s.v * 0.67;
  const top = Math.max(
    h - (width * 2) / 3,
    hy + h * 0.178 + f * (s.vy * 0.005 + s.bob * 0.09 + s.load * 0.006),
  );
  c.drawImage(dashboard, x - width * 0.5, top, width, (width * 2) / 3);
}
function guide(s, ang, field) {
  let [a, b] = route[Math.min(s.gate, route.length - 1)],
    dist = hypot(a - s.x, b - s.z);
  let turn = atan2(a - s.x, b - s.z) - ang;
  turn = atan2(sin(turn), cos(turn));
  const x = clamp(w * 0.5 + turn * f, 46, w - 46);
  c.save();
  c.translate(x, x > w * 0.78 ? h * 0.36 : h * 0.18);
  c.fillStyle = "#101820ed";
  c.beginPath();
  c.roundRect(-36, -16, 72, 29, 5);
  c.fill();
  c.textAlign = "center";
  c.fillStyle = "white";
  c.font = "bold 15px Arial";
  c.fillText(Math.ceil(dist) + " m", 0, 4);
  c.translate(0, 25);
  c.rotate(abs(turn) > 0.68 ? (-Math.sign(turn) * PI) / 2 : 0);
  shape(c, "#edb75f", -15, -7, 0, 1, 15, -7, 15, 1, 0, 10, -15, 1);
  c.restore();
  // North-up course map
  let scale = Math.min(w / 1050, h / 620);
  c.save();
  c.translate(w - 85 * scale - 12, 85 * scale + 12);
  c.scale(scale, scale);
  ellipse(c, 0, 0, 85, 85, "#1015168a");
  c.beginPath();
  const factor = density / 4;
  const center = 1024 / density,
    scaleMap = 0.29 * factor;
  for (let [u, v] of route)
    c.lineTo((u - center) * scaleMap, (center - v) * scaleMap);
  c.lineWidth = 3.5;
  c.strokeStyle = "#ffffff77";
  c.stroke();
  ellipse(c, (a - center) * scaleMap, (center - b) * scaleMap, 8, 8, "#edac64");
  for (const r of field)
    if (r.id && !r.end) {
      ellipse(
        c,
        (r.x - center) * scaleMap,
        (center - r.z) * scaleMap,
        5,
        5,
        "#162031",
      );
      ellipse(
        c,
        (r.x - center) * scaleMap,
        (center - r.z) * scaleMap,
        3.8,
        3.8,
        r.color,
      );
    }
  c.translate((s.x - center) * scaleMap, (center - s.z) * scaleMap);
  c.rotate(s.yaw);
  shape(c, "white", 0, -14, 10, 9, 0, 5, -10, 9);
  c.restore();
}
export function render(field, look, pitch, ui, rear = false) {
  const s = field[0];
  if (rear) {
    look = PI;
    pitch = 0;
  }
  const horizon =
    h * (s.scenic ? 0.53 : 0.435) +
    pitch * f +
    s.impact * 12 * sin(s.elapsed * 99);
  landscape(s, s.yaw + look, horizon, field);
  if (!s.scenic) cockpit(s, look, horizon);
  const vignette = c.createRadialGradient(
    w / 2,
    h * 0.44,
    h * 0.28,
    w / 2,
    h * 0.44,
    Math.hypot(w, h) * 0.55,
  );
  vignette.addColorStop(0, "#100e0900");
  vignette.addColorStop(1, "#100e0955");
  c.fillStyle = vignette;
  c.fillRect(0, 0, w, h);
  if (ui && !rear && !s.free) guide(s, s.yaw + look, field);
}
