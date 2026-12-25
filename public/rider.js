import { shape, gradient, ellipse } from "./world.js";
const { abs, sin, cos, min, max } = Math;

// Project the moving parts in rider-local space. The horizontal basis rotates
// with the mower, so a rider beside the player is seen in profile.
export function rider(c, r, x, y, k, ang, height) {
  const a = r.yaw - ang + Math.atan2(-r.side, r.depth);
  const u = cos(a),
    v = sin(a),
    front = u < 0,
    side = abs(v);
  const near = v >= 0 ? 1 : -1,
    tilt = min(0.62, (height - r.air) / r.depth);
  const light = r.color,
    dark = r.dark,
    black = "#131821";
  c.save();
  c.translate(x, y);
  c.scale(k / 100, k / 100);
  ellipse(c, 10, 0, 115 + side * 19, Math.max(5, tilt * 119), "#2b1d1270");
  c.translate(0, -100 * r.air);
  const point = (l, h, d) => [u * l + v * d, -h - tilt * (u * d - v * l)];
  function oval(l, h, d, w, b, col) {
    ellipse(c, ...point(l, h, d), w, b, col);
  }
  function line(color, width, ...points) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    for (let p of points) c.lineTo(...point(...p));
    c.stroke();
  }
  function block(l, h, d, w, b, len, col, shade, top) {
    const p = (i, j, m) => point(l + (i * w) / 2, h + j * b, d + (m * len) / 2);
    const end = front ? 1 : -1;
    shape(
      c,
      shade,
      ...p(near, 0, -1),
      ...p(near, 0, 1),
      ...p(near, 1, 1),
      ...p(near, 1, -1),
    );
    shape(
      c,
      col,
      ...p(-1, 0, end),
      ...p(1, 0, end),
      ...p(1, 1, end),
      ...p(-1, 1, end),
    );
    shape(
      c,
      top,
      ...p(-1, 1, -1),
      ...p(1, 1, -1),
      ...p(1, 1, 1),
      ...p(-1, 1, 1),
    );
  }
  function tire(i, d, radius) {
    const l = 77 * i,
      [px, py] = point(l, radius, d);
    c.save();
    c.translate(px, py);
    const w = radius * (0.63 + 0.44 * side);
    c.fillStyle = gradient(
      c,
      -w,
      0,
      2 * w,
      0,
      "#11151a",
      "#41444a",
      "#222328",
      "#090c11",
    );
    c.beginPath();
    c.roundRect(-w, -radius, w * 2, 2 * radius, 9 + side * radius * 0.6);
    c.fill();
    if (k > 24) {
      for (let j = 0; j < 6; j++) {
        let t = (j + (Math.floor(r.elapsed * r.v * 2) % 2) * 0.5) / 6;
        let b = (t - 0.5) * radius * 1.65;
        shape(
          c,
          "#121519",
          -w * 0.88,
          b,
          w * 0.84,
          b - 4,
          w * 0.84,
          b + 1,
          -w * 0.88,
          b + 6,
        );
      }
    }
    if (i === near && side > 0.03) {
      const off = (1 - side) * i * radius * 0.47;
      ellipse(c, off, 0, side * radius, radius, "#11151e");
      ellipse(c, off, 0, side * radius * 0.65, radius * 0.65, dark);
      ellipse(c, off, 0, side * radius * 0.53, radius * 0.52, light);
      ellipse(c, off, 0, side * radius * 0.25, radius * 0.25, "#3b3d46");
    }
    c.restore();
  }
  const wheels = (i) => {
    tire(i, 70, 30);
    tire(i, -61, 43);
  };
  const hood = () => {
    block(0, 42, 64, 101, 53, 83, light, dark, "#f4f6fa");
    block(0, 95, 66, 83, 4, 72, dark, black, light);
    for (let j = 0; j < 4; j++)
      block(0, 99, 53 + j * 11, 45, 1, 5, black, black, black);
    if (front) {
      block(0, 51, 107, 85, 28, 5, black, black, "#47505c");
      for (let i of [-1, 1])
        block(i * 31, 68, 110, 19, 8, 4, "#ffffc7", "#fbd778", "white");
    }
  };
  wheels(-near);
  block(0, 15, 0, 192, 14, 105, dark, black, light);
  block(0, 30, 0, 120, 24, 197, black, "#242936", "#485162");
  wheels(near);
  block(0, 67, -57, 187, 14, 81, dark, dark, light);
  if (!front) hood();
  const lean = r.steer * 17,
    bob = sin(r.elapsed * 20) * min(1.7, r.v * 0.1);
  const head = lean * 1.35,
    h = 185 + bob,
    neck = r.turbo ? 9 : 0;
  function limb(i) {
    // Bent knees, work boots, and arms reaching to the steering column.
    line(
      "#16223a",
      27,
      [i * 20, 102, -29],
      [i * 34, 92, 12],
      [i * 39, front ? 51 : 91, 21],
    );
    if (front) line("#0f151e", 24, [i * 39, 47, 19], [i * 41, 47, 39]);
    line(dark, 23, [lean + i * 31, 150, -21], [lean * 0.55 + i * 46, 120, -6]);
    line(
      "#313440",
      18,
      [lean * 0.55 + i * 46, 120, -6],
      [i * 31, 115 + i * r.steer * 12, 27],
    );
    line(light, 18, [lean * 0.55 + i * 46, 120, -6], [i * 40, 118, 8]);
    oval(i * 31, 115 + i * r.steer * 12, 27, 12, 12, black);
  }
  function seat() {
    block(0, 81, -56, 84, 34, 18, "#202431", "#0e1017", "#414953");
    block(0, 38, -99, 102, 26, 9, dark, black, light);
    for (let i of [-1, 1]) {
      block(33 * i, 48, -105, 23, 10, 4, "#ff3031", "#a62220", "#ff8666");
      oval(i * 49, 30, -95, 11, 10, "#6b737a");
      oval(i * 49, 30, -96, 8, 7, black);
      if (r.turbo && !front) {
        const [tx, ty] = point(i * 49, 30, -96);
        shape(
          c,
          "#ff6b13",
          tx - 9,
          ty,
          tx + 9,
          ty,
          tx - v * 45,
          ty + 21 + sin(r.elapsed * 80) * 9,
        );
        ellipse(c, tx, ty, 7, 7, "#fff39a");
      }
    }
  }
  if (front) seat();
  limb(-near);
  line(black, 71, [0, 111, -29], [lean, 139, -21 + neck]);
  line(
    gradient(c, -35, -130, 70, 0, dark, light, dark),
    69,
    [0, 117, -29],
    [lean, 137, -21 + neck],
  );
  line("#f5f4e9", 7, [lean - 33, 151, -21], [lean + 33, 151, -21]);
  if (!front && side < 0.9) {
    c.save();
    c.translate(...point(lean * 0.7, 135, -56));
    c.scale(u, 1);
    c.font = "italic 1000 32px Arial";
    c.textAlign = "center";
    c.strokeStyle = black;
    c.lineWidth = 5;
    c.strokeText(r.number, 0, 11);
    c.fillStyle = "white";
    c.fillText(r.number, 0, 11);
    c.restore();
  }
  if (front || side > 0.72)
    line(
      "#292d38",
      8,
      [-35, 114 - r.steer * 12, 26],
      [35, 114 + r.steer * 12, 26],
    );
  limb(near);
  // Helmet shell, visor, rubber trim, and racing stripe.
  const [hx, hy] = point(head, h, -13 + neck);
  c.save();
  c.translate(hx, hy);
  c.rotate(r.steer * 0.12);
  ellipse(c, 0, 0, 33, 34, black);
  ellipse(
    c,
    0,
    -3,
    32,
    32,
    gradient(c, -15, -33, 24, 55, "white", light, dark),
  );
  c.save();
  c.beginPath();
  c.ellipse(0, -3, 32, 32, 0, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = "#faf6e8";
  c.fillRect(-6 + v * 15, -36, 12, 70);
  c.fillStyle = black;
  c.fillRect(-2 + v * 15, -36, 4, 70);
  if (front || side > 0.33) {
    let mid = v * 29;
    ellipse(c, mid, -2, front ? 33 : side * 19, 17, black);
    ellipse(
      c,
      mid,
      -3,
      front ? 30 : side * 17,
      13,
      gradient(c, 0, -16, 0, 25, "#b2f5ff", "#335075", "#0d182c"),
    );
  } else {
    c.fillStyle = black;
    c.fillRect(-29, 5, 58, 7);
  }
  c.restore();
  ellipse(c, -11, -23, 10, 3, "#ffffffb0");
  c.restore();
  if (front) hood();
  else seat();
  c.restore();
}
