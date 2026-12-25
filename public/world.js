import { route, distance, ramps, course } from "./race.js";
const { sin, cos, PI, floor } = Math;
let seed = 476;
const random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
export function surface(w, h, draw) {
  const a = document.createElement("canvas");
  a.width = w;
  a.height = h;
  draw(a.getContext("2d"), w, h);
  return a;
}
export function shape(c, color, ...points) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
}
export function gradient(c, x, y, w, h, ...colors) {
  const g = c.createLinearGradient(x, y, x + w, y + h);
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
  return g;
}
export function ellipse(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, 2 * PI);
  c.fill();
}
export const objects = [],
  solids = [];
function add(x, z, image, w, h, r = 0, raceOnly = false) {
  if (r && distance(x, z) < 8 + r) return;
  const o = {
    x,
    z,
    image,
    w,
    h,
    r,
    raceOnly: raceOnly || image === barn || image === bale || image === fans,
  };
  objects.push(o);
  if (r) solids.push(o);
}

export function sprite(image, x, y, w, h) {
  return surface(w, h, (c) => c.drawImage(image, x, y, w, h, 0, 0, w, h));
}
const names = ["country", "dash", "sky", "racer", "dirt", "crowd"];
const [country, dashboard, sky, racers, dirt, fans] = await Promise.all(
  names.map(async (name) => {
    const image = new Image();
    image.src = "./assets/" + name + ".webp";
    await image.decode();
    return image;
  }),
);
export { dashboard, racers };
export const trees = [
  sprite(country, 0, 5, 550, 490),
  sprite(country, 584, 0, 365, 505),
  sprite(country, 1012, 0, 524, 506),
];
const barn = sprite(country, 0, 568, 538, 382),
  bale = sprite(country, 539, 581, 437, 387),
  grass = sprite(country, 980, 551, 556, 411);

export const density = 2048 / course.size;
// Scatter fields along the route rather than filling unused square kilometres.
for (let n = 1; n < route.length; n++) {
  const [a, b] = route[n - 1],
    [x, z] = route[n];
  const len = Math.hypot(x - a, z - b),
    dx = (x - a) / len,
    dz = (z - b) / len;
  for (let i = 0; i < len * 1.08; i++) {
    const d = random() * len,
      side = (random() < 0.5 ? -1 : 1) * (12 + random() ** 1.8 * 92);
    const px = a + dx * d + dz * side,
      pz = b + dz * d - dx * side;
    if (px < 3 || pz < 3 || px > course.size - 3 || pz > course.size - 3)
      continue;
    const dist = distance(px, pz);
    if (dist < 11) continue;
    if (dist > 32 && i % 73 === 0) add(px, pz, barn, 25, 15, 12);
    else if (dist > 16 && i % 3 === 0) {
      const type =
        random() < 0.52
          ? course.size === 512
            ? 0
            : course.size === 1024
              ? 1
              : 2
          : Math.floor(random() * 3);
      let h = 7 + random() * 11;
      add(px, pz, trees[type], h * [1.14, 0.65, 1][type], h, 1.65);
    } else if (dist < 18 && i % 7 === 0) add(px, pz, bale, 1.95, 1.68, 1.5);
    else if (dist < 37)
      add(px, pz, grass, 1.2 + random() * 1.4, 0.7 + random() * 0.6);
  }
}
for (let x of [235, 275])
  for (let z = 81; z < 136; z += 15) add(x, z, trees[z % 3], 13, 13, 1.65);
for (let i = 0; i < 25; i++)
  add(i % 2 ? 246 : 266, 79 + i * 2.4, bale, 1.85, 1.55, 1.4);

// A wooded edge frames the drive. Keep the roads open across every course.
for (let i = 0; i < course.size; i += 7) {
  for (const j of [4, course.size - 4]) {
    for (const [x, z] of [
      [i, j],
      [j, i],
    ])
      add(x, z, trees[2], 14, 14 + random() * 7, 1.5);
  }
}
// Denser undergrowth and clearings beyond the racing line.
for (let i = 0; i < course.size * 2; i++) {
  const x = random() * course.size,
    z = random() * course.size;
  if (distance(x, z) < 13) continue;
  if (i % 4 === 0) add(x, z, trees[i % 3], 11, 13, 1.6);
  else add(x, z, grass, 2.7, 1.5);
}
// Low clumps of meadow flowers along the verge.
const flowers = Array.from({ length: 5 }, (_, i) =>
  surface(146, 64, (c) => {
    for (let j = 0; j < 105; j++) {
      const x = random() * 142,
        y = 10 + random() * 49;
      c.strokeStyle = ["#6a6c33", "#6e642c", "#ad9e65", "#443f22"][j % 4];
      c.beginPath();
      c.moveTo(x, 64);
      c.lineTo(x + 3, y);
      c.stroke();
      if (j % 3 === 0)
        ellipse(
          c,
          x + 3,
          y,
          random() * 2 + 0.4,
          random() + 0.6,
          ["#e7c270", "#e1ddd2", "#c99949", "#ffd890", "#ede4ce"][i],
        );
    }
  }),
);
for (let i = 1; i < route.length; i++) {
  const [a, b] = route[i - 1],
    [x, z] = route[i];
  const len = Math.hypot(x - a, z - b),
    dx = (x - a) / len,
    dz = (z - b) / len;
  for (let m = 0; m < 16; m++) {
    const d = len * random(),
      side = random() < 0.5 ? -1 : 1;
    for (let j = 0; j < 5; j++) {
      const k = d + random() * 8,
        l = side * (9 + random() * 3.5);
      const px = a + dx * k + dz * l,
        pz = b + dz * k - dx * l;
      if (distance(px, pz) > 8.7)
        add(px, pz, flowers[i % 5], 1.8, 0.45 + random() * 0.35);
    }
  }
}
// Mirror the far landscape at the seams so a complete turn is continuous.
export const panorama = surface(sky.width * 2, sky.height, (c) => {
  c.drawImage(sky, 0, 0);
  c.translate(2 * sky.width, 0);
  c.scale(-1, 1);
  c.drawImage(sky, 0, 0);
});
// Gravel detail is sampled in world space separately from the 25 cm color map.
const gravel = surface(512, 512, (c) => c.drawImage(dirt, 0, 0, 512, 512))
  .getContext("2d")
  .getImageData(0, 0, 512, 512).data;
export const detail = new Int8Array(512 * 512);
let mean = 0;
for (let i = 0; i < detail.length; i++)
  mean += gravel[i * 4 + 1] / detail.length;
for (let i = 0; i < detail.length; i++)
  detail[i] = Math.max(-65, Math.min(65, (gravel[i * 4 + 1] - mean) * 1.45));
const size = 2048;
const texture = surface(size, size, (c) => {
  c.fillStyle = "#82784d";
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < 40000; i++)
    ellipse(
      c,
      random() * size,
      random() * size,
      random() * 24,
      random() * 22,
      random() > 0.5 ? "#27331632" : "#bd994e26",
    );
  c.scale(density, density);
  c.lineJoin = "round";
  function path(width, color) {
    c.beginPath();
    for (let [x, z] of route) c.lineTo(x, z);
    c.closePath();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  path(19, "#897450");
  path(17, "#a58a68");
  path(16, "#ae9270");
  // Irregular, overlapping wheel paths and loose material on the shoulders.
  for (let n = 1; n < route.length; n++) {
    const [a, b] = route[n - 1],
      [x, z] = route[n];
    const yaw = Math.atan2(x - a, z - b),
      len = Math.hypot(x - a, z - b);
    c.save();
    c.translate(a, b);
    c.rotate(-yaw);
    for (let i = 0; i < 55; i++) {
      const center = (random() - 0.5) * 14;
      const shift = (random() - 0.5) * 2;
      for (let offset of [-0.66, 0.66]) {
        c.strokeStyle = random() < 0.7 ? "#4f34180f" : "#ffe2ab0c";
        c.lineWidth = 0.09 + random() * 0.36;
        c.beginPath();
        c.moveTo(center + offset, 0);
        c.bezierCurveTo(
          center + offset + shift,
          len * 0.35,
          center + offset - shift,
          len * 0.7,
          center + offset,
          len,
        );
        c.stroke();
      }
    }
    for (let i = 0; i < 500; i++) {
      const at = random() * len;
      ellipse(
        c,
        (random() < 0.5 ? 1 : -1) * (8.4 + random() * 1.9),
        at,
        random() * 0.92,
        random() * 2,
        "#64513021",
      );
    }
    c.restore();
  }
  for (let o of solids) {
    if (o.raceOnly) continue;
    ellipse(
      c,
      o.x - o.h * 0.21,
      o.z + o.h * 0.13,
      o.h * 0.52,
      o.h * 0.19,
      "#211b123c",
    );
    ellipse(c, o.x, o.z, o.w * 0.42, o.w * 0.15, "#130f0940");
  }
  const pixels = c.getImageData(0, 0, size, size);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const noise = (random() - 0.5) * 24;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += noise;
  }
  c.putImageData(pixels, 0, 0);
});
export const ground = new Uint32Array(
  texture.getContext("2d").getImageData(0, 0, size, size).data.buffer,
);
const ramp = surface(540, 80, (c) => {
  for (let j = 0; j < 13; j++) {
    const d = j * 6;
    shape(
      c,
      j % 2 ? "#76543a" : "#65462f",
      32 - d * 0.42,
      d,
      508 + d * 0.42,
      d,
      511 + d * 0.42,
      d + 6,
      29 - d * 0.42,
      d + 6,
    );
  }
  for (let x of [24, 516])
    for (let i = 0; i < 6; i++)
      ellipse(c, x, i * 13, 7, 6, i % 2 ? "#e59a4d" : "#26221d");
});
for (let r of ramps) add(r.x, r.z, ramp, 7.2, 0.78, 0, true);
for (let gate = 0; gate < route.length - 1; gate += 3) {
  const [x, z] = route[gate],
    [a, b] = route[gate + 1];
  const yaw = Math.atan2(a - x, b - z);
  for (let side of [-1, 1]) {
    const d = 26 + side * 6;
    add(
      x + d * sin(yaw) + side * 14 * cos(yaw),
      z + d * cos(yaw) - side * 14 * sin(yaw),
      fans,
      8.1,
      2.68,
    );
  }
}

// Keep collision checks local, even on the long course.
export function collisionMap(free, obstacles = solids) {
  const blocks = new Map();
  for (const o of obstacles) {
    if (free && o.raceOnly) continue;
    for (
      let x = Math.floor((o.x - o.r - 1) / 32);
      x <= Math.floor((o.x + o.r + 1) / 32);
      x++
    )
      for (
        let z = Math.floor((o.z - o.r - 1) / 32);
        z <= Math.floor((o.z + o.r + 1) / 32);
        z++
      ) {
        const key = x * 100 + z;
        if (!blocks.has(key)) blocks.set(key, []);
        blocks.get(key).push(o);
      }
  }
  return (s) =>
    blocks.get(Math.floor(s.x / 32) * 100 + Math.floor(s.z / 32)) || [];
}
