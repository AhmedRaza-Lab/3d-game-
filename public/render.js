import { rider } from "./rider.js";
import { route, clamp } from "./race.js";
import {
  ground,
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
    c.fillStyle = "#dcff25";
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
  c.fillStyle = "#dcff25";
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
  let F = f * (s.turbo ? 0.93 : 1),
    dx = sin(ang),
    dz = cos(ang);
  let first = Math.max(0, floor(horizon) + 1),
    height = 1.65 + s.air;
  // Intersect each screen row with the ground plane, then step along that line.
  for (let y = first; y < h; y++) {
    const depth = (height * F) / (y - horizon),
      step = (4 * depth) / F;
    let a = 4 * (s.x + depth * dx) - w * 0.5 * step * dz,
      b = 4 * (s.z + depth * dz) + w * 0.5 * step * dx;
    for (
      let i = w * y, last = i + w;
      i < last;
      i++, a += step * dz, b -= step * dx
    ) {
      const p = ((b & 2047) << 11) | (a & 2047);
      if (depth > 14) {
        data[i] = ground[p];
        continue;
      }
      const tx = (a * 256) & 255,
        ty = (b * 256) & 255;
      data[i] = blend(
        blend(ground[p], ground[p + 1], tx),
        blend(ground[p + 2048], ground[p + 2049], tx),
        ty,
      );
    }
  }
  if (first < h) c.putImageData(buffer, 0, 0, 0, first, w, h - first);
  const span = F * 2 * PI,
    skyHeight = (span * 640) / 4096;
  const left = w / 2 - ((((ang / (2 * PI)) % 1) + 1) % 1) * span;
  c.fillStyle = "#3274aa";
  c.fillRect(0, 0, w, first);
  c.save();
  c.beginPath();
  c.rect(0, 0, w, first);
  c.clip();
  for (let i = -1; i <= 1; i++)
    c.drawImage(
      panorama,
      left + i * span,
      horizon - skyHeight * 0.78,
      span + 1,
      skyHeight,
    );
  c.restore();
  c.fillStyle = gradient(c, 0, horizon, 0, F * 0.09, "#dce5cecc", "#dce5ce00");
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
  for (let o of objects) project(o);
  for (const r of field) if (r.id && !r.end) project(r);
  project(gate);
  list.sort((a, b) => b.depth - a.depth);
  for (let o of list) {
    let k = F / o.depth,
      x = w / 2 + o.side * k,
      y = horizon + height * k;
    c.globalAlpha = clamp(1 - (o.depth - 60) / 158, 0.06, 1);
    if (o.id) {
      rider(c, o, x, y, k, ang, height);
      if (o.depth < 47 && o.depth > 3.2) {
        const top = y - (2.26 + o.air) * k;
        c.fillStyle = "#0d1524ea";
        c.fillRect(x - 26, top - 22, 52, 17);
        c.fillStyle = o.color;
        c.fillRect(x - 26, top - 5, 52, 2);
        c.textAlign = "center";
        c.font = "italic 900 11px Arial";
        c.fillStyle = "white";
        c.fillText(o.name, x, top - 9);
      }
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
}
const hood = surface(840, 445, (c) => {
  const metal = gradient(
    c,
    0,
    0,
    840,
    0,
    "#390f08",
    "#ba240c",
    "#ff6127",
    "#ff4211",
    "#e4240a",
    "#851406",
    "#280b06",
  );
  for (let x of [16, 680]) {
    c.fillStyle = "#181719";
    c.beginPath();
    c.roundRect(x, 213, 140, 230, 45);
    c.fill();
    for (let j = 0; j < 7; j++)
      shape(
        c,
        "#353334",
        x + 4,
        249 + j * 28,
        x + 67,
        262 + j * 28,
        x + 136,
        248 + j * 28,
        x + 136,
        261 + j * 28,
        x + 67,
        276 + j * 28,
        x + 4,
        262 + j * 28,
      );
  }
  shape(c, metal, 118, 420, 236, 31, 270, 8, 570, 8, 604, 31, 722, 420);
  shape(
    c,
    gradient(c, 0, 8, 0, 285, "#ff9160", "#ff4314", "#a01904"),
    170,
    344,
    258,
    29,
    285,
    11,
    555,
    11,
    582,
    29,
    670,
    344,
  );
  shape(c, "#ffe1ac", 180, 301, 256, 28, 280, 14, 263, 34);
  shape(c, "#660d06", 658, 301, 584, 28, 560, 14, 577, 34);
  shape(c, "#2a2623", 338, 13, 502, 13, 548, 283, 292, 283);
  for (let i = 0; i < 11; i++) {
    let y = 24 + 14 * i;
    c.fillStyle = "#141515";
    c.fillRect(348 - i * 2, y, 144 + 4 * i, 8);
    c.fillStyle = "#5a5450";
    c.fillRect(348 - i * 2, y + 8, 144 + 4 * i, 2);
  }
  shape(
    c,
    gradient(c, 0, 178, 0, 420, "#595b57", "#131515", "#292a26", "#0c0d0b"),
    80,
    445,
    133,
    242,
    270,
    185,
    570,
    185,
    707,
    242,
    760,
    445,
  );
  for (let x of [205, 635]) {
    ellipse(c, x, 313, 47, 42, "#101312");
    ellipse(c, x, 310, 40, 35, "#8b8981");
    ellipse(c, x, 311, 35, 32, "#252929");
    for (let i = 0; i < 10; i++)
      ellipse(
        c,
        x + 27 * sin(i * 0.51 - 2.3),
        311 - 25 * cos(i * 0.51 - 2.3),
        1.8,
        3,
        "#ffe7c4",
      );
    shape(c, "#f65624", x - 3, 314, x + 3, 314, x + 17, 296);
  }
});
function cockpit(s, look, hy) {
  if (abs(look) > 1.36) return;
  c.save();
  let size = Math.min(w / 1500, h / 785);
  c.translate(
    w / 2 - Math.tan(look) * f,
    hy +
      Math.min(f * 0.216, h * 0.235) +
      f * s.vy * 0.006 +
      sin(s.elapsed * 40) * abs(s.v) * 0.046,
  );
  c.scale(size, size);
  c.drawImage(hood, -420, 0);
  c.translate(0, 316);
  c.scale(1, 0.73);
  c.rotate(s.steer * 0.94);
  for (let j = 0; j < 3; j++) {
    c.rotate((PI * 2) / 3);
    shape(c, "#101212", -90, -12, -31, -275, 31, -275, 90, -12);
    shape(c, "#484947", -55, -66, -23, -247, 23, -247, 55, -66);
  }
  for (let [r, line, col] of [
    [265, 65, "#0a0a09"],
    [265, 55, "#202221"],
    [269, 39, "#343534"],
    [274, 7, "#575851"],
  ]) {
    c.beginPath();
    c.arc(0, 0, r, 0, PI * 2);
    c.strokeStyle = col;
    c.lineWidth = line;
    c.stroke();
  }
  c.fillStyle = "#e0fe2d";
  c.fillRect(-12, -296, 24, 61);
  ellipse(c, 0, 0, 100, 100, "#101110");
  ellipse(c, 0, 0, 90, 90, "#303332");
  c.fillStyle = "#dfff26";
  c.font = "italic 1000 61px Arial";
  c.textAlign = "center";
  c.fillText("MR", 0, 20);
  // Keep the hands on the moving rim while the sleeves reach back to the seat.
  c.rotate(-s.steer * 0.94);
  for (let side of [-1, 1]) {
    const angle = side * 1.08 + s.steer * 0.94;
    const px = 265 * sin(angle),
      py = -265 * cos(angle);
    c.save();
    c.translate(px, py);
    c.scale(side, 1);
    shape(
      c,
      gradient(c, 0, 0, 150, 0, "#1a202b", "#495365", "#161b22"),
      -40,
      40,
      55,
      8,
      360,
      440,
      190,
      440,
    );
    c.rotate(0.38 + s.steer * side * 0.45);
    c.fillStyle = "#0e1219";
    c.beginPath();
    c.roundRect(-56, -57, 115, 152, 36);
    c.fill();
    c.fillStyle = gradient(c, -48, 0, 98, 0, "#252a31", "#424959", "#161922");
    c.beginPath();
    c.roundRect(-51, -53, 103, 139, 32);
    c.fill();
    for (let j = 0; j < 4; j++) {
      c.fillStyle = "#11161c";
      c.beginPath();
      c.roundRect(-51 + j * 26, -58, 25, 55, 11);
      c.fill();
      c.fillStyle = "#333942";
      c.beginPath();
      c.roundRect(-48 + j * 26, -54, 19, 33, 8);
      c.fill();
    }
    ellipse(c, -46, 9, 21, 40, "#111720");
    shape(c, "#dbff24", -44, 8, 43, 27, 36, 42, -36, 26);
    shape(c, "#dae1ea", -38, 30, 35, 46, 28, 53, -31, 40);
    c.fillStyle = "#0f151d";
    c.fillRect(-49, 66, 100, 24);
    c.restore();
  }
  c.restore();
}
function guide(s, ang, field) {
  let [a, b] = route[Math.min(s.gate, route.length - 1)],
    dist = hypot(a - s.x, b - s.z);
  let turn = atan2(a - s.x, b - s.z) - ang;
  turn = atan2(sin(turn), cos(turn));
  const x = clamp(w * 0.5 + turn * f, 46, w - 46);
  c.save();
  c.translate(x, x > w * 0.78 ? h * 0.36 : h * 0.245);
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
  shape(c, "#dfff25", -15, -7, 0, 1, 15, -7, 15, 1, 0, 10, -15, 1);
  c.restore();
  // North-up course map
  let scale = Math.min(w / 1050, h / 620);
  c.save();
  c.translate(w - 85 * scale - 12, 85 * scale + 12);
  c.scale(scale, scale);
  ellipse(c, 0, 0, 85, 85, "#111922bb");
  c.beginPath();
  for (let [u, v] of route) c.lineTo((u - 256) * 0.29, (256 - v) * 0.29);
  c.lineWidth = 7;
  c.strokeStyle = "#ffffff77";
  c.stroke();
  ellipse(c, (a - 256) * 0.29, (256 - b) * 0.29, 8, 8, "#dcff26");
  for (const r of field)
    if (r.id && !r.end) {
      ellipse(c, (r.x - 256) * 0.29, (256 - r.z) * 0.29, 5, 5, "#162031");
      ellipse(c, (r.x - 256) * 0.29, (256 - r.z) * 0.29, 3.8, 3.8, r.color);
    }
  c.translate((s.x - 256) * 0.29, (256 - s.z) * 0.29);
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
  const horizon = h * 0.465 + pitch * f + s.impact * 12 * sin(s.elapsed * 99);
  landscape(s, s.yaw + look, horizon, field);
  cockpit(s, look, horizon);
  if (ui && !rear) guide(s, s.yaw + look, field);
}
