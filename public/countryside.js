import { createTerrain, overlooks } from "./terrain.js";
import {
  trees,
  objects,
  collisionMap,
  surface,
  gradient,
  ground,
  density,
} from "./world.js";
import { course, clamp } from "./race.js";
const { max, min, round, floor } = Math;
let cached;
export function countryside() {
  if (cached) return cached;
  const land = createTerrain(course);
  const { size, stride, bank, heights, paths, forest } = land;
  let seed = 31;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const { spots, spur } = overlooks(course, land);
  const blocks = new Map(),
    trunks = [];
  function plant(o) {
    const { x, z } = o;
    if (spur[round(z) * stride + round(x)] && o.r) return;
    const key = (x >> 5) * 100 + (z >> 5);
    if (!blocks.has(key)) blocks.set(key, []);
    blocks.get(key).push({ ...o, y: land.height(x, z) });
    if (o.r) trunks.push(o);
  }
  for (const o of objects) {
    if (o.raceOnly || land.shore(o.x, o.z) < 1.2) continue;
    plant(o);
  }
  // Dense irregular woodland, open rides and room between trunks for the mower.
  for (let a = 6; a < size - 6; a += 6)
    for (let b = 6; b < size - 6; b += 6) {
      const x = a + rand() * 5,
        z = b + rand() * 5,
        p = round(z) * stride + round(x);
      if (forest[p] < rand() * 355 || paths[p] < 116 || bank[p] < 4) continue;
      const type = rand() < 0.72 ? 2 : floor(rand() * 2);
      const h = 9 + rand() * 12;
      plant({
        x,
        z,
        h,
        w: h * [1.06, 0.59, 0.91][type],
        image: trees[type],
        r: 1.18,
      });
    }
  const post = surface(32, 160, (c) => {
    c.fillStyle = gradient(c, 0, 0, 32, 0, "#30291f", "#856445", "#bda181");
    c.fillRect(0, 0, 32, 160);
    c.fillStyle = "#efe6cd";
    c.fillRect(0, 13, 32, 23);
  });
  for (const b of land.bridges)
    for (const sign of [-1, 1]) {
      const x = b.x + sign * 6.85 * b.dz,
        z = b.z - sign * 6.85 * b.dx;
      if (land.road(x, z) > 6.3 && land.shore(x, z) < 8)
        plant({ x, z, h: 1.18, w: 0.22, image: post });
    }
  const color = new Uint32Array(bank.length);
  // Bake diffuse shading, grass and the road surface once per map.
  for (let z = 0; z <= size; z++)
    for (let x = 0; x <= size; x++) {
      const p = stride * z + x;
      const slope =
        (heights[p - 1] - heights[p + 1]) * 0.36 +
          (heights[p + stride] - heights[p - stride]) * 0.24 || 0;
      const k = clamp(1 + slope, 0.5, 1.4);
      const g =
        ground[
          ((floor(z * density) & 2047) << 11) | (floor(x * density) & 2047)
        ];
      let r = g & 255,
        t = (g >> 8) & 255,
        b = (g >> 16) & 255;
      if (paths[p] > 86) {
        const shade = forest[p] / 255,
          edge = clamp((6 - bank[p]) / 6, 0, 1);
        r = r * 0.83 - 48 * shade + 48 * edge;
        t = t * 1.09 - 43 * shade + 14 * edge;
        b = b * 0.85 - 18 * shade + 29 * edge;
      }
      if (spur[p] === 2 && paths[p] > 86) {
        r = 160;
        t = 129;
        b = 94;
      }
      color[p] =
        0xff000000 |
        min(255, r * k) |
        (min(255, t * k) << 8) |
        (min(255, b * k) << 16);
    }
  // Mark the bridge center line orientation for the wooden deck texture.
  const planks = new Float32Array(bank.length);
  for (const { x, z, dx, dz } of land.bridges) {
    for (let v = round(z) - 10; v <= z + 10; v++)
      for (let u = round(x) - 10; u <= x + 10; u++) {
        planks[v * stride + u] = Math.atan2(dx, dz);
      }
  }
  const map = surface(560, 560, (c, w, h) => {
    const image = c.createImageData(w, h),
      data = new Uint32Array(image.data.buffer);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const p =
          round(((h - 1 - j) * size) / h) * stride + round((i * size) / w);
        let pixel = color[p];
        if (paths[p] < 77) pixel = bank[p] < 7 ? 0xff55b6ff : 0xffd2e8ed;
        else if (bank[p] < 0) pixel = 0xffbc8849;
        else if (heights[p] % 5 < 0.52) pixel = 0xff546565;
        data[j * w + i] = pixel;
      }
    c.putImageData(image, 0, 0);
    c.setLineDash([5, 4]);
    c.lineWidth = 2.5;
    c.strokeStyle = "#fff0af";
    for (const spot of spots) {
      c.beginPath();
      for (const [x, z] of spot.points)
        c.lineTo((x * w) / size, h - (z * h) / size);
      c.stroke();
    }
  });
  cached = {
    ...land,
    color,
    planks,
    blocks,
    obstacles: collisionMap(true, trunks),
    map,
    spots,
  };
  return cached;
}
