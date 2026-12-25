import { createRace, step, recover, clamp, route } from "./race.js";
import { solids } from "./world.js";
import { resize, render } from "./render.js";
const $ = (s) => document.querySelector(s),
  canvas = $("canvas"),
  menu = $("#menu"),
  ui = $("#ui");
let s = createRace(),
  running = false,
  keys = {},
  look = 0,
  pitch = 0,
  last = 0,
  best = 0,
  drag = false;
let context, gain, motor;
try {
  best = Number(localStorage.ridgeBest) || 0;
} catch {}
function record() {
  $("#best").textContent =
    "FOX RIDGE   /   " +
    (best ? "BEST " + best.toFixed(2) + " S" : "TIME TRIAL");
}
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
function play() {
  if (running) return;
  if (s.end) {
    s = createRace();
    look = pitch = 0;
  }
  running = true;
  menu.hidden = true;
  ui.hidden = false;
  last = performance.now();
  try {
    canvas.requestPointerLock()?.catch(() => {});
  } catch {}
  sound();
  if (gain) gain.gain.setTargetAtTime(0.115, context.currentTime, 0.04);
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
  const win = s.end === "Finish";
  if (win && (!best || s.elapsed < best)) {
    best = s.elapsed;
    try {
      localStorage.ridgeBest = best;
    } catch {}
  }
  record();
  $("h1").innerHTML = win
    ? "FINISH<em>!</em>"
    : s.end
      ? "TIME<br><em>UP</em>"
      : "PAUSED";
  $("#desc").textContent = win
    ? "13 gates in " + s.elapsed.toFixed(2) + " seconds"
    : s.gate -
      1 +
      " / 13 gates   ·   " +
      Math.max(0, s.time).toFixed(1) +
      " s left";
  $("button").textContent = s.end ? "RACE AGAIN  ▶" : "RESUME  ▶";
}
$("button").onclick = play;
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
  if (e.repeat) return;
  const k = key(e);
  if (!running) {
    if (k === "enter") play();
    return;
  }
  keys[k] = true;
  if (k === "p" || k === "escape") stop();
  if (k === "c") look = pitch = 0;
  if (k === "r") {
    recover(s);
    look = pitch = 0;
  }
};
onkeyup = (e) => (keys[key(e)] = false);
onblur = stop;
function frame(now) {
  requestAnimationFrame(frame);
  if (!running) return;
  let dt = Math.max(0, (now - last) / 1000);
  last = now;
  const prev = s.gate,
    air = s.air;
  while (dt > 0 && !s.end) {
    const delta = Math.min(1 / 90, dt);
    step(s, keys, delta, solids);
    dt -= delta;
  }
  if (s.gate !== prev) ding(880);
  if (air > 0 && !s.air) ding(86);
  if (motor)
    motor.frequency.setTargetAtTime(
      38 + Math.abs(s.v) * 3.6,
      context.currentTime,
      0.06,
    );
  $("#clock").textContent = Math.max(0, s.time).toFixed(1);
  $("#gates").textContent = s.gate - 1 + "/" + (route.length - 1);
  $("#km").textContent = Math.round(Math.abs(s.v) * 3.6);
  $("#fuel").style.width = s.boost + "%";
  $("#message").textContent =
    s.flash > 0 ? s.bonus : Math.abs(look) > 0.65 ? "C  /  CENTER VIEW" : "";
  render(s, look, pitch, true);
  if (s.end) stop();
}
onresize = () => {
  resize();
  render(s, look, pitch, running);
};
record();
onresize();
requestAnimationFrame(frame);
