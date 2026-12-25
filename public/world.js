import { route, distance, ramps } from "./race.js";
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
function add(x, z, image, w, h, r = 0) {
  const o = { x, z, image, w, h, r };
  objects.push(o);
  if (r) solids.push(o);
}
const trees = Array.from({ length: 7 }, (_, variant) =>
  surface(400, 480, (c) => {
    shape(
      c,
      "#44321e",
      173,
      480,
      193,
      411,
      198,
      127,
      210,
      149,
      215,
      420,
      232,
      480,
    );
    shape(c, "#916340", 175, 480, 194, 411, 198, 169, 202, 419, 192, 480);
    let tips = [];
    function branch(x, y, len, angle, depth) {
      const a = x + len * sin(angle),
        b = y - len * cos(angle);
      c.strokeStyle = depth > 2 ? "#372b21" : "#645333";
      c.lineWidth = depth * 1.8;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(a, b);
      c.stroke();
      if (depth === 1) {
        tips.push([a, b]);
        return;
      }
      for (let j = -1; j <= 1; j++)
        branch(
          a,
          b,
          len * (0.53 + random() * 0.27),
          angle + j * (0.42 + random() * 0.62),
          depth - 1,
        );
    }
    branch(204, 388, 121, 0, 5);
    tips.sort((a, b) => b[1] - a[1]);
    const palette =
      variant === 1
        ? ["#532e16", "#904820", "#c3691e", "#e6981e", "#ffce48"]
        : ["#192d19", "#283f1c", "#476021", "#66812a", "#9ca738"];
    for (let [x, y] of tips) {
      for (let i = 0; i < 210; i++) {
        const t = random() * PI * 2,
          r = 35 * Math.sqrt(random()),
          u = r * cos(t),
          v = r * sin(t);
        const k = Math.max(
          0,
          Math.min(4, floor(1.8 - v / 20 - u / 40 + random() * 1.7 - y / 145)),
        );
        ellipse(
          c,
          x + u,
          y + v,
          2 + random() * 7,
          2 + random() * 5,
          palette[k],
        );
      }
    }
  }),
);
const bale = surface(240, 180, (c) => {
  c.fillStyle = gradient(c, 0, 8, 0, 172, "#fbda7b", "#ae7435", "#684420");
  c.fillRect(76, 0, 90, 180);
  ellipse(c, 166, 90, 73, 90, "#855126");
  ellipse(c, 76, 90, 76, 90, "#dfa348");
  for (let i = 0; i < 8000; i++) {
    let a = random() * 6.28,
      r = random() * 75;
    c.fillStyle = random() < 0.5 ? "#54321f48" : "#fff1aa68";
    c.fillRect(76 + cos(a) * r, 90 + sin(a) * r * 1.18, 3, 2);
    c.fillRect(156 + random() * 37, random() * 180, 6, 1);
  }
});
const barn = surface(600, 390, (c) => {
  c.fillStyle = "#892f28";
  c.fillRect(14, 132, 572, 258);
  shape(c, "#b54531", 14, 132, 300, 10, 586, 132);
  for (let i = 20; i < 582; i += 13) {
    c.fillStyle = "#52191377";
    c.fillRect(i, 135, 3, 255);
  }
  shape(c, "#322f2b", 0, 135, 300, 0, 600, 135, 600, 154, 300, 23, 0, 154);
  c.fillStyle = "#e7dcc3";
  c.fillRect(180, 175, 240, 215);
  c.fillStyle = "#331f1c";
  c.fillRect(193, 189, 214, 201);
  for (let x of [50, 470, 260]) {
    c.fillStyle = "#fff1d8";
    c.fillRect(x, x === 260 ? 65 : 195, 80, 76);
    for (let j = 0; j < 4; j++) {
      c.fillStyle = "#27333a";
      c.fillRect(
        x + 6 + (j % 2) * 36,
        (x === 260 ? 71 : 201) + floor(j / 2) * 34,
        32,
        30,
      );
    }
  }
});
const grass = Array.from({ length: 5 }, () =>
  surface(112, 60, (c) => {
    for (let j = 0; j < 110; j++) {
      const x = random() * 96 + 8;
      shape(
        c,
        ["#52661d", "#829126", "#b6b337", "#788722"][j % 4],
        x,
        60,
        x + random() * 17 - 8,
        random() * 42,
        x + 4,
        60,
      );
    }
  }),
);
for (let i = 0; i < 1500; i++) {
  let x = random() * 512,
    z = random() * 512,
    d = distance(x, z);
  if (d < 15) continue;
  if (i < 510) {
    let h = 7 + random() * 10;
    add(x, z, trees[i % 7], h * 0.88, h, 1.65);
  } else if (i < 610) add(x, z, bale, 2.6, 2, 1.9);
  else if (d < 40) add(x, z, grass[i % 5], 1.2, 0.59);
}
for (let i = 0; i < 2000; i++) {
  let x = random() * 512,
    z = random() * 512;
  if (distance(x, z) < 11) continue;
  add(x, z, grass[i % 5], 1.5, 0.67);
}
for (let [x, z] of [
  [224, 172],
  [370, 341],
  [119, 205],
  [190, 470],
  [324, 82],
])
  add(x, z, barn, 28, 18, 12);
for (let x of [235, 275])
  for (let z = 81; z < 154; z += 15) add(x, z, trees[z % 7], 11, 13, 1.65);
for (let i = 0; i < 25; i++)
  add(i % 2 ? 246 : 266, 79 + i * 2.4, bale, 2.7, 2, 1.6);
export const panorama = surface(4096, 640, (c, w, h) => {
  c.fillStyle = gradient(c, 0, 0, 0, 480, "#25679d", "#66b6de", "#f8f3d8");
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 54; i++) {
    let x = random() * w,
      y = 165 + random() * 234;
    for (let j = 0; j < 58; j++) {
      let px = (x + random() * 260) % w,
        py = y - random() * 41,
        r = 15 + random() * 55,
        t = random() * 21;
      ellipse(c, px, py, r, t, "#fff9eb20");
      if (px < 80 || px > w - 80)
        ellipse(c, px < w / 2 ? px + w : px - w, py, r, t, "#fff9eb20");
    }
  }
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < w; i++) {
      let u = (i * 2 * PI) / w;
      c.fillStyle = ["#97b3b5", "#79969b", "#547779", "#405e49"][j];
      c.fillRect(
        i,
        408 +
          j * 22 +
          (28 * sin(8 * u + j) +
            13 * sin(u * 19 - j) +
            8 * cos(41 * u + j) +
            4 * sin(97 * u) +
            random() * 6) *
            (1 - j * 0.16),
        1,
        240,
      );
    }
});
const size = 2048;
export const texture = surface(size, size, (c) => {
  c.fillStyle = "#899337";
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < 45000; i++)
    ellipse(
      c,
      random() * size,
      random() * size,
      random() * 24,
      random() * 22,
      random() > 0.5 ? "#344b121c" : "#ffdd471c",
    );
  c.scale(4, 4);
  c.lineJoin = "round";
  for (let [width, color] of [
    [18, "#a49b47"],
    [17, "#ba995b"],
    [15, "#c3a06e"],
    [12, "#d4b57c"],
    [8, "#b18d5e"],
    [6, "#ceb078"],
    [2, "#baa46a"],
  ]) {
    c.beginPath();
    for (let [x, z] of route) c.lineTo(x, z);
    c.closePath();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  for (let o of solids)
    ellipse(c, o.x + o.h * 0.28, o.z, o.h * 0.55, o.h * 0.22, "#201f1045");
  const pixels = c.getImageData(0, 0, size, size);
  for (let i = 0; i < pixels.data.length; i += 4) {
    let noise = (random() - 0.5) * 28;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += noise;
  }
  c.putImageData(pixels, 0, 0);
});
export const ground = new Uint32Array(
  texture.getContext("2d").getImageData(0, 0, size, size).data.buffer,
);
const ramp = surface(440, 95, (c) => {
  shape(c, "#352b25", 0, 95, 28, 0, 412, 0, 440, 95);
  for (let j = 0; j < 3; j++)
    shape(
      c,
      "#fbd524",
      22,
      32 * j + 31,
      220,
      32 * j,
      418,
      32 * j + 31,
      320,
      32 * j + 31,
      220,
      32 * j + 16,
      120,
      32 * j + 31,
    );
});
for (let r of ramps) add(r.x, r.z, ramp, 7.2, 1.2);

// Spectator groups share cached poses. Animate their flags at a lower cadence
// than the race so they add no per-frame geometry to the software renderer.
const fans = Array.from({ length: 7 }, (_, i) =>
  Array.from({ length: 4 }, (_, pose) =>
    surface(120, 208, (c) => {
      const skin = ["#ecaf78", "#b66c42", "#824637", "#ffd7ae"][i % 4];
      const jersey = [
        "#ee5440",
        "#eff1ef",
        "#0090bb",
        "#eab630",
        "#493799",
        "#18b895",
        "#fb8f35",
      ][i];
      const wave = Math.sin(pose * Math.PI * 0.5);
      function stroke(col, width, ...points) {
        c.strokeStyle = col;
        c.lineWidth = width;
        c.lineCap = "round";
        c.beginPath();
        for (let j = 0; j < points.length; j += 2)
          c.lineTo(points[j], points[j + 1]);
        c.stroke();
      }
      for (let sign of [-1, 1]) {
        stroke("#242e46", 16, 55 + sign * 9, 132, 55 + sign * 15, 198);
        stroke("#29292b", 11, 55 + sign * 15, 202, 55 + sign * 22, 202);
        const hand = 55 + sign * (36 + wave * 9);
        stroke(
          skin,
          10,
          55 + sign * 19,
          95,
          55 + sign * 40,
          77,
          hand,
          46 - sign * wave * 10,
        );
        ellipse(c, hand, 46 - sign * wave * 10, 6, 8, skin);
        stroke(jersey, 17, 55 + sign * 16, 98, 55 + sign * 31, 83);
      }
      stroke(jersey, 44, 55, 122, 55, 91);
      stroke("#ffffffaa", 7, 36, 109, 74, 109);
      stroke(skin, 13, 55, 79, 55, 65);
      ellipse(c, 55, 59, 16, 19, skin);
      ellipse(c, 55, 49, 17, 10, "#37261e");
      if (i % 2 === 0) {
        ellipse(c, 55, 46, 18, 10, jersey);
        stroke(jersey, 6, 39, 51, 76, 51);
      }
      if (i % 3 === 0) stroke("#182433", 6, 44, 59, 67, 59);
      else for (let x of [49, 61]) ellipse(c, x, 60, 1.9, 2.8, "#28191d");
      stroke("#72372b", 3, 51, 68, 55, 70, 59, 68);
      if (i % 2 === 1) {
        let pole = 91 + wave * 12;
        stroke("#252b2d", 2, 91 + wave * 9, 50 - wave * 10, pole, 3);
        for (let j = 0; j < 6; j++)
          for (let l = 0; l < 4; l++) {
            c.fillStyle = (j + l) % 2 ? "#151926" : "white";
            c.fillRect(
              pole - 36 + j * 6,
              3 + l * 6 + Math.round(3 * wave * sin(j)),
              6,
              6,
            );
          }
      }
    }),
  ),
);
const stand = surface(180, 100, (c) => {
  c.fillStyle = "#303a47";
  c.fillRect(0, 0, 180, 100);
  c.fillStyle = "#171f2a";
  c.fillRect(0, 13, 180, 87);
  c.fillStyle = "#dfff27";
  c.fillRect(0, 13, 180, 6);
  for (let i = 0; i < 5; i++)
    shape(
      c,
      "#576271",
      i * 40,
      29,
      i * 40 + 20,
      29,
      i * 40 - 5,
      90,
      i * 40 - 25,
      90,
    );
});
for (const gate of [0, 2, 4, 6, 8, 10, 12]) {
  const [x, z] = route[gate],
    [a, b] = route[gate + 1];
  const yaw = Math.atan2(a - x, b - z);
  for (let i = 0; i < 16; i++) {
    const d = 10 + Math.floor(i / 2) * 1.7,
      side = (i % 2 ? 1 : -1) * 13;
    const frames = fans[(i * 3 + gate) % 7];
    const px = x + d * sin(yaw) + side * cos(yaw),
      pz = z + d * cos(yaw) - side * sin(yaw);
    if (gate === 0)
      objects.push({ x: px, z: pz, w: 3.5, h: 1.75, image: stand });
    if (distance(px, pz) > 10)
      objects.push({
        x: px,
        z: pz,
        w: 1.4,
        h: 2.2 + random() * 0.32,
        frames,
        phase: i % 4,
        lift: gate === 0 ? 1.68 : 0,
      });
  }
}
