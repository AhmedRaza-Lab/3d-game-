import { countryside } from "./countryside.js";
import { conditions } from "./terrain.js";
import { follow } from "./trail.js";
import { outdoors } from "./ambience.js";
import { recover, clamp, course, courses, route, step } from "./race.js";
import { advance, grid, standings, tick, levels } from "./pack.js";
import { collisionMap } from "./world.js";
import { resize, render } from "./render.js";
const $ = (s) => document.querySelector(s),
  canvas = $("canvas"),
  menu = $("#menu"),
  ui = $("#ui");
const raceMap = collisionMap(false);
let ambience;
const track = $("#course");
document.title = course.name + " · Mower Rush";
for (const [i, c] of courses.entries())
  track.add(
    new Option(c.name + "   /   " + c.km + " km", i, false, c === course),
  );
const drivePage = new URLSearchParams(location.search).get("mode") === "free";
track.onchange = () =>
  (location.search = "?track=" + track.value + (drivePage ? "&mode=free" : ""));
let level = 1,
  field,
  s,
  running = false,
  keys = {},
  look = 0,
  pitch = 0,
  last = 0,
  best = 0,
  drag = false,
  countdown = 0,
  accumulator = 0;
let context, gain, motor, opponent, volume, pan;
const choices = [...document.querySelectorAll("#levels button")];
const bestKey = () => "foxDirtBest" + course.name + level;
function record() {
  best = 0;
  try {
    best = Number(localStorage[bestKey()]) || 0;
  } catch {}
  $("#best").textContent =
    course.name.toUpperCase() +
    "   /   " +
    levels[level].toUpperCase() +
    (best ? "   /   BEST " + best.toFixed(2) + " S" : "   /   GRAND PRIX");
  choices.forEach((button, i) =>
    button.setAttribute("aria-pressed", level === i),
  );
}
choices.forEach(
  (button, i) =>
    (button.onclick = () => {
      level = i;
      record();
      button.blur();
    }),
);
function sound() {
  if (context || !window.AudioContext) return;
  context = new AudioContext();
  gain = context.createGain();
  gain.gain.value = 0;
  gain.connect(context.destination);
  motor = context.createOscillator();
  ambience = outdoors(context);
  const wave = context.createPeriodicWave(
    new Float32Array(10),
    Float32Array.from([
      0, 0.68, 0.38, 0.15, 0.26, 0.14, 0.08, 0.09, 0.04, 0.03,
    ]),
  );
  motor.setPeriodicWave(wave);
  motor.frequency.value = 42;
  motor.connect(gain);
  motor.start();
  volume = context.createGain();
  volume.gain.value = 0;
  pan = context.createStereoPanner();
  volume.connect(pan).connect(gain);
  opponent = context.createOscillator();
  opponent.type = "sawtooth";
  opponent.connect(volume);
  opponent.start();
}
function engines() {
  if (!motor) return;
  const t = context.currentTime;
  const speed = Math.abs(s.v);
  const rpm =
    32 + speed * 2.4 + Math.sin(t * 21) * 1.1 + Math.max(0, s.load) * 0.55;
  motor.frequency.setTargetAtTime(rpm, t, 0.08);
  if (s.free) {
    const env = conditions(s);
    ambience(
      true,
      speed,
      env.rain,
      env.day,
      clamp(1 - s.land.shore(s.x, s.z) / 34, 0, 1),
    );
    gain.gain.setTargetAtTime(s.quiet ? 0 : 0.037 + 0.0019 * speed, t, 0.08);
    volume.gain.setTargetAtTime(0, t, 0.05);
    return;
  }
  let nearest = 28,
    other;
  for (const r of field) {
    const d = Math.hypot(r.x - s.x, r.z - s.z);
    if (r.id && !r.end && d < nearest) {
      nearest = d;
      other = r;
    }
  }
  volume.gain.setTargetAtTime((1 - nearest / 28) * 0.24, t, 0.08);
  if (other) {
    const yaw = s.yaw + look;
    pan.pan.setTargetAtTime(
      clamp(
        ((other.x - s.x) * Math.cos(yaw) - (other.z - s.z) * Math.sin(yaw)) /
          Math.max(nearest, 1),
        -1,
        1,
      ),
      t,
      0.06,
    );
    opponent.frequency.setTargetAtTime(49 + other.v * 3, t, 0.08);
  }
}
function ding(freq) {
  if (!context) return;
  const g = context.createGain(),
    o = context.createOscillator();
  o.frequency.value = freq;
  g.gain.value = 0.09;
  g.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.36);
  o.connect(g).connect(context.destination);
  o.start();
  o.stop(context.currentTime + 0.37);
}
function reset(free = false) {
  field = grid(level, Math.random());
  s = field[0];
  if (free) {
    field = [s];
    Object.assign(s, {
      free: true,
      cruise: 0,
      scenic: false,
      quiet: false,
      outdoors: 0,
      land: countryside(),
      slope: 0,
      wet: 0,
      weather: 0,
      timeOffset: 0,
      mapOpen: false,
    });
  }
  look = pitch = accumulator = 0;
  countdown = free ? 0 : 3;
  resize(free);
}
function play(free = false) {
  if (running) return;
  if (!$("#levels").hidden || s.end) reset(free);
  $("#levels").hidden = true;
  track.hidden = true;
  $("#free").hidden = true;
  $("#freeHint").hidden = !s.free;
  running = true;
  menu.hidden = true;
  ui.hidden = !!s.free;
  last = performance.now();
  try {
    canvas.requestPointerLock()?.catch(() => {});
  } catch {}
  sound();
  if (gain)
    gain.gain.setTargetAtTime(s.free ? 0 : 0.115, context.currentTime, 0.04);
  if (countdown === 3) ding(380);
}
const ordinal = (n) => n + (["", "ST", "ND", "RD"][n] || "TH");
function rows(order, results) {
  return order
    .map((r, i) => {
      const value = r.end
        ? results
          ? r.elapsed.toFixed(2) + " s"
          : "FIN"
        : results
          ? "Gate " + (r.gate - 1)
          : "#" + r.number;
      return (
        '<div class="row ' +
        (!r.id ? "me" : "") +
        '" style="--color:' +
        r.color +
        '">' +
        (i + 1) +
        "<span>" +
        r.name +
        "</span><strong>" +
        value +
        "</strong></div>"
      );
    })
    .join("");
}
function stop() {
  if (!running) return;
  running = false;
  keys = {};
  drag = false;
  if (gain) gain.gain.setTargetAtTime(0, context.currentTime, 0.03);
  if (document.pointerLockElement) document.exitPointerLock();
  menu.hidden = false;
  ui.hidden = true;
  ambience?.(false);
  $("#quit").hidden = false;
  if (s.free) {
    s.mapOpen = false;
    $("h1").innerHTML = "FREE<br><em>DRIVE</em>";
    $("#best").textContent =
      course.name.toUpperCase() + "   /   " + course.km + " KM";
    $("#desc").textContent =
      "Paused · " +
      (s.follow
        ? "Following trail"
        : s.cruise
          ? "Cruising at " + Math.round(s.cruise * 3.6) + " km/h"
          : "Manual drive") +
      (s.quiet ? " · Engine muted" : "") +
      " · " +
      ["Auto weather", "Rain", "Clear"][s.weather];
    $("#play").textContent = "RESUME  ▶";
    $("#results").innerHTML = "";
    $("#restart").hidden = true;
    return;
  }
  const order = standings(field),
    place = order.indexOf(s) + 1;
  const pb = s.end && (!best || s.elapsed < best);
  if (pb) {
    try {
      localStorage[bestKey()] = s.elapsed;
    } catch {}
  }
  record();
  $("h1").innerHTML = s.end
    ? place === 1
      ? "VICTORY<em>!</em>"
      : ordinal(place) + "<br><em>PLACE</em>"
    : "PAUSED";
  $("#desc").textContent = s.end
    ? s.elapsed.toFixed(2) + " seconds" + (pb ? "  ·  New personal best" : "")
    : s.gate -
      1 +
      " / " +
      (route.length - 1) +
      " gates   ·   " +
      ordinal(place);
  $("#results").innerHTML = rows(order, true);
  $("#play").textContent = s.end ? "RACE AGAIN  ▶" : "RESUME  ▶";
  $("#restart").hidden = !!s.end;
  $("#levels").hidden = !s.end;
  track.hidden = !s.end;
}
$("#play").onclick = () => play();
$("#free").onclick = () => play(true);
$("#quit").onclick = () => (location.search = "?track=" + track.value);
$("#restart").onclick = () => {
  reset();
  play();
};
document.onpointerlockchange = () => {
  if (!document.pointerLockElement) stop();
};
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = true;
};
canvas.onlostpointercapture = () => (drag = false);
document.onmousemove = (e) => {
  if (!running || (!drag && !document.pointerLockElement)) return;
  look += e.movementX * 0.0027;
  look = Math.atan2(Math.sin(look), Math.cos(look));
  pitch = clamp(pitch - e.movementY * 0.002, -0.62, 0.45);
};
const aliases = {
  arrowup: "w",
  arrowdown: "s",
  arrowleft: "a",
  arrowright: "d",
};
function key(e) {
  let k = e.key.toLowerCase();
  return aliases[k] || k;
}
onkeydown = (e) => {
  if (e.repeat && !["w", "s", "a", "d", "shift"].includes(key(e))) return;
  const k = key(e);
  if (!running) {
    if (
      k === "enter" &&
      !["SELECT", "BUTTON"].includes(document.activeElement.tagName)
    )
      play();
    return;
  }
  if (k === " ") e.preventDefault();
  keys[k] = true;
  if (s.free) {
    if (k === "b") s.mapOpen = !s.mapOpen;
    if (k === "n") s.timeOffset = (s.timeOffset + 3) % 24;
    if (k === "v") s.weather = (s.weather + 1) % 3;
    if (k === "g") {
      s.follow = false;
      s.cruise = s.cruise ? 0 : Math.max(5, s.v);
    }
    if (k === "t") {
      s.follow = !s.follow;
      s.direction = 0;
      s.cruise = s.follow ? 10 : 0;
    }
    if (["w", "a", "s", "d"].includes(k)) s.follow = false;
    if (k === "h") s.scenic = !s.scenic;
    if (k === "m") s.quiet = !s.quiet;
    if (k === "s" || k === "w") s.cruise = 0;
  }
  if (k === "p" || k === "escape") stop();
  if (k === "c") look = pitch = 0;
  if (k === "r" && countdown <= 0 && !s.freeze) {
    recover(s);
    if (s.free) s.slope = 0;
    look = pitch = 0;
  }
};
onkeyup = (e) => (keys[key(e)] = false);
onblur = stop;
let boardKey = "";
function hud() {
  const order = standings(field);
  const id = order.map((r) => r.id + r.end).join(",");
  if (boardKey !== id) {
    $("#board").innerHTML = rows(order, false);
    boardKey = id;
    $("#place").textContent = ordinal(order.indexOf(s) + 1);
  }
  $("#clock").textContent = s.elapsed.toFixed(1);
  $("#gates").textContent = s.gate - 1 + "/" + (route.length - 1);
  $("#km").textContent = Math.round(Math.abs(s.v) * 3.6);
  $("#fuel").style.width = s.boost + "%";
  $("#lights").textContent =
    countdown > 0 ? Math.ceil(countdown) : s.elapsed < 0.62 ? "GO!" : "";
  $("#message").textContent = s.freeze
    ? "RECOVERY  " + s.freeze.toFixed(1)
    : keys[" "]
      ? "REAR VIEW"
      : s.stuck > 0.65
        ? "R  /  RECOVER"
        : s.flash > 0
          ? s.bonus
          : Math.abs(look) > 0.65
            ? "C  /  CENTER VIEW"
            : s.drafting
              ? "DRAFT  + BOOST"
              : "";
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!running) return;
  let dt = Math.max(0, (now - last) / 1000);
  last = now;
  const prev = s.gate,
    air = s.air;
  if (countdown > 0) {
    const light = Math.ceil(countdown);
    countdown = Math.max(0, countdown - dt);
    if (Math.ceil(countdown) !== light) ding(countdown ? 380 : 760);
  } else {
    accumulator += dt;
    while (accumulator >= tick && !s.end) {
      if (s.free) {
        s.wet = conditions(s).rain;
        step(s, s.follow ? follow(s) : keys, tick, s.land.obstacles(s));
        s.outdoors += tick;
      } else advance(field, keys, raceMap);
      accumulator -= tick;
    }
  }
  if (s.gate !== prev) ding(880);
  if (air > 0 && !s.air) ding(86);
  engines();
  if (!s.free) hud();
  render(field, look, pitch, true, keys[" "]);
  if (s.end) stop();
}
onresize = () => {
  resize(!!s.free);
  render(field, look, pitch, running);
};
reset(drivePage);
record();
if (drivePage) {
  $("#levels").hidden = true;
  $("h1").innerHTML = "FREE<br><em>DRIVE</em>";
  $("#best").textContent =
    course.name.toUpperCase() + "   /   " + course.km + " KM";
  $("#desc").textContent =
    "Take the trail or head into the hills. Press B for the map.";
  $("#play").textContent = "START DRIVE";
  $("#free").hidden = true;
  $("#quit").hidden = false;
}
onresize();
menu.hidden = false;
$("#loading").hidden = true;
requestAnimationFrame(frame);
