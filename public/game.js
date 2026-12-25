import { recover, clamp } from "./race.js";
import { advance, grid, standings, tick, levels } from "./pack.js";
import { solids } from "./world.js";
import { resize, render } from "./render.js";
const $ = (s) => document.querySelector(s),
  canvas = $("canvas"),
  menu = $("#menu"),
  ui = $("#ui");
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
const bestKey = () => "foxRaceBest" + level;
function record() {
  best = 0;
  try {
    best = Number(localStorage[bestKey()]) || 0;
  } catch {}
  $("#best").textContent =
    "FOX RIDGE   /   " +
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
  motor.type = "triangle";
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
  motor.frequency.setTargetAtTime(38 + Math.abs(s.v) * 3.6, t, 0.06);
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
function reset() {
  field = grid(level, Math.random());
  s = field[0];
  look = pitch = accumulator = 0;
  countdown = 3;
}
function play() {
  if (running) return;
  if (!$("#levels").hidden || s.end) reset();
  $("#levels").hidden = true;
  running = true;
  menu.hidden = true;
  ui.hidden = false;
  last = performance.now();
  try {
    canvas.requestPointerLock()?.catch(() => {});
  } catch {}
  sound();
  if (gain) gain.gain.setTargetAtTime(0.115, context.currentTime, 0.04);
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
    : s.gate - 1 + " / 13 gates   ·   " + ordinal(place);
  $("#results").innerHTML = rows(order, true);
  $("#play").textContent = s.end ? "RACE AGAIN  ▶" : "RESUME  ▶";
  $("#restart").hidden = !!s.end;
  $("#levels").hidden = !s.end;
}
$("#play").onclick = play;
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
    if (k === "enter" && document.activeElement.tagName !== "BUTTON") play();
    return;
  }
  if (k === " ") e.preventDefault();
  keys[k] = true;
  if (k === "p" || k === "escape") stop();
  if (k === "c") look = pitch = 0;
  if (k === "r" && countdown <= 0 && !s.freeze) {
    recover(s);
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
  $("#gates").textContent = s.gate - 1 + "/13";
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
      advance(field, keys, solids);
      accumulator -= tick;
    }
  }
  if (s.gate !== prev) ding(880);
  if (air > 0 && !s.air) ding(86);
  engines();
  hud();
  render(field, look, pitch, true, keys[" "]);
  if (s.end) stop();
}
onresize = () => {
  resize();
  render(field, look, pitch, running);
};
reset();
record();
onresize();
requestAnimationFrame(frame);
