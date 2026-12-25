// One metre elevation grid. The camera, vehicle and map use the same samples.
const { sin, cos, abs, min, max, floor, hypot } = Math;
const unit = (x) => max(0, min(1, x));
export function smooth(t) {
  t = unit(t);
  return t * t * (3 - 2 * t);
}
export const cycleSeconds = 720;
export function conditions(s) {
  const hour =
    (16 + (s.outdoors * 24) / cycleSeconds + (s.timeOffset || 0)) % 24;
  const sun = sin(((hour - 6) * Math.PI) / 12);
  const day = smooth((sun + 0.19) / 0.42);
  const sunset = max(0, 1 - abs(sun) / 0.36);
  const phase = s.outdoors % 189;
  const auto = smooth((phase - 37) / 14) * smooth((104 - phase) / 21);
  const rain = s.weather === 1 ? 1 : s.weather === 2 ? 0 : auto;
  return { hour, sun, day, sunset, rain };
}
export function createTerrain(course) {
  const size = course.size,
    stride = size + 1,
    count = stride * stride;
  const heights = new Float32Array(count),
    bank = new Float32Array(count);
  const paths = new Uint8Array(count),
    forest = new Uint8Array(count);
  const bridges = [],
    streams = [],
    peaks = [];
  const path = course.path;
  // Hairpins can share cells. Keep the nearest road, including across seams.
  paths.fill(255);
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1],
      [x, z] = path[i],
      dx = x - a,
      dz = z - b,
      ll = dx * dx + dz * dz;
    const n = Math.ceil(Math.sqrt(ll));
    for (let j = 0; j <= n; j += 6) {
      const cx = Math.round(a + (dx * j) / n),
        cz = Math.round(b + (dz * j) / n);
      for (let u = cx - 18; u <= cx + 18; u++)
        for (let v = cz - 18; v <= cz + 18; v++) {
          const t = unit(((u - a) * dx + (v - b) * dz) / ll);
          const d = Math.sqrt((u - a - t * dx) ** 2 + (v - b - t * dz) ** 2);
          const p = v * stride + u;
          paths[p] = min(paths[p], Math.round(d * 10));
        }
    }
  }
  for (let i = 0; i < Math.max(2, size / 384); i++) {
    const center =
      i === 0
        ? 157
        : 157 + (i * (size - 260)) / Math.max(1, Math.ceil(size / 384) - 1);
    streams.push({ center, phase: i * 2.5 });
  }
  // The sinuous valleys drain toward the low-water plane. The main road
  // becomes a raised timber deck between banks. Deep water stays impassable.
  const channels = streams.map(({ center, phase }) => {
    const line = new Float32Array(stride),
      width = new Float32Array(stride);
    for (let x = 0; x <= size; x++) {
      line[x] =
        center + 24 * sin(x * 0.023 + phase) + 10 * cos(x * 0.049 - phase);
      width[x] = 13 + 6 * sin(x * 0.014 + phase) + 3 * cos(x * 0.036);
    }
    return { line, width };
  });
  for (let x = 0; x <= size; x++) {
    for (let z = 0; z <= size; z++) {
      let shore = Infinity;
      for (const river of channels)
        shore = min(shore, abs(z - river.line[x]) - river.width[x]);
      const p = z * stride + x;
      bank[p] = shore;
      const ridge =
        sin(x * 0.018 + z * 0.011) +
        0.68 * cos(z * 0.024 - x * 0.008) +
        0.33 * sin(z * 0.041 + x * 0.032);
      const base =
        12 +
        7.2 * ridge +
        5 * cos(x * 0.009 - z * 0.006) +
        2.2 * cos(z * 0.057) * sin(x * 0.047);
      const rise = max(0, shore);
      const land = rise * 0.123 + smooth(rise / 83) * (0.82 * base - 4);
      const hill = min(1, rise / 105);
      const elevation = max(
        0.02 * rise,
        land * (1 - hill) + max(3, base + 7) * hill,
      );
      const deck = paths[p] <= 74;
      heights[p] = max(deck ? 1.22 : 0, elevation);
      const woods =
        0.51 * sin(x * 0.033 + cos(z * 0.018)) +
        0.55 * cos(z * 0.029 + x * 0.016) +
        0.21 * cos(x * 0.077 - z * 0.054);
      forest[p] = 255 * unit((woods + 0.12) * 1.75) * smooth(shore / 13);
    }
  }
  function sample(array, x, z) {
    x = max(0, min(size - 0.001, x));
    z = max(0, min(size - 0.001, z));
    const a = floor(x),
      b = floor(z),
      p = b * stride + a;
    const ax = x - a,
      bz = z - b;
    return (
      (array[p] * (1 - ax) + array[p + 1] * ax) * (1 - bz) +
      (array[p + stride] * (1 - ax) + array[p + stride + 1] * ax) * bz
    );
  }
  const height = (x, z) => sample(heights, x, z);
  const shore = (x, z) => sample(bank, x, z);
  const road = (x, z) => sample(paths, x, z) * 0.1;
  const water = (x, z) => shore(x, z) < 0 && road(x, z) > 7.2;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1],
      [x, z] = path[i],
      dx = x - a,
      dz = z - b,
      len = hypot(dx, dz);
    for (let t = 0; t < len; t += 4) {
      const px = a + (dx * t) / len,
        pz = b + (dz * t) / len;
      if (shore(px, pz) < 6)
        bridges.push({ x: px, z: pz, dx: dx / len, dz: dz / len });
    }
  }
  for (let z = 32; z < size - 32; z += 6)
    for (let x = 32; x < size - 32; x += 6) {
      const y = height(x, z);
      if (
        y > 14 &&
        y >= height(x - 6, z) &&
        y >= height(x + 6, z) &&
        y >= height(x, z - 6) &&
        y >= height(x, z + 6)
      )
        peaks.push({ x, z, y });
    }
  peaks.sort((a, b) => b.y - a.y);
  return {
    size,
    stride,
    heights,
    bank,
    paths,
    forest,
    bridges,
    peaks,
    height,
    shore,
    road,
    water,
  };
}

// Connect high ground to the nearest reachable section of trail. Only keep
// paths on dry land, and clear enough space at the end to turn around.
export function overlooks(course, land) {
  const { stride, size, peaks, shore, road } = land;
  const spots = [],
    spur = new Uint8Array(stride * stride),
    starts = [];
  for (let i = 1; i < course.path.length; i++) {
    const [a, b] = course.path[i - 1],
      [x, z] = course.path[i];
    const n = Math.ceil(hypot(x - a, z - b) / 9);
    for (let j = 0; j < n; j++)
      starts.push([a + ((x - a) * j) / n, b + ((z - b) * j) / n]);
  }
  function clear(x, z, r) {
    for (let i = Math.round(x) - r; i <= Math.round(x) + r; i++)
      for (let j = Math.round(z) - r; j <= Math.round(z) + r; j++) {
        const d = (i - x) ** 2 + (j - z) ** 2,
          p = j * stride + i;
        if (d < r * r) spur[p] = max(spur[p], r > 6 ? 1 : d < 6 ? 2 : 1);
      }
  }

  for (const peak of peaks) {
    if (
      road(peak.x, peak.z) < 20 ||
      spots.some((o) => hypot(o.x - peak.x, o.z - peak.z) < size * 0.23)
    )
      continue;
    const candidates = starts
      .map(([x, z]) => ({ x, z, len: hypot(x - peak.x, z - peak.z) }))
      .sort((a, b) => a.len - b.len);
    for (const { x, z, len } of candidates) {
      if (len > size * 0.53) break;
      const dx = peak.x - x,
        dz = peak.z - z;
      const points = [];
      for (let j = 0; j <= len; j++) {
        const t = j / len,
          wave = sin(t * 2 * Math.PI) * min(18, len * 0.085);
        const a = x + dx * t + (wave * dz) / len,
          b = z + dz * t - (wave * dx) / len;
        if (shore(a, b) < 5 || a < 8 || b < 8 || a > size - 8 || b > size - 8)
          break;
        points.push([a, b]);
      }
      if (points.length <= len) continue;
      for (const [a, b] of points) clear(a, b, 5);
      clear(peak.x, peak.z, 16);
      // Keep an open sightline to the closest river, even in dense woodland.
      const direction =
        shore(peak.x, peak.z + 16) < shore(peak.x, peak.z - 16) ? 1 : -1;
      for (let i = 0; i < 95; i++) {
        const z = peak.z + direction * i;
        if (z < 6 || z > size - 6) break;
        const radius = 12 + i * 0.52;
        for (
          let x = max(0, Math.round(peak.x - radius));
          x < min(size, peak.x + radius);
          x++
        ) {
          const p = z * stride + x;
          if (!spur[p]) spur[p] = 1;
        }
      }
      spots.push({ ...peak, points });
      break;
    }
    if (spots.length >= 4) break;
  }
  return { spots, spur };
}
