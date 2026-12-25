// A filtered noise bed for wind and short, irregular two-note bird calls.
export function outdoors(ctx) {
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(ctx.destination);
  const length = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
  const air = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    level = ctx.createGain();
  air.buffer = buffer;
  air.loop = true;
  filter.type = "lowpass";
  filter.Q.value = 0.2;
  air.connect(filter).connect(level).connect(bus);
  air.start();
  const spray = ctx.createBiquadFilter(),
    rainLevel = ctx.createGain();
  spray.type = "highpass";
  spray.frequency.value = 1300;
  rainLevel.gain.value = 0;
  air.connect(spray).connect(rainLevel).connect(bus);
  const flow = ctx.createBiquadFilter(),
    waterLevel = ctx.createGain();
  flow.type = "bandpass";
  flow.frequency.value = 860;
  waterLevel.gain.value = 0;
  air.connect(flow).connect(waterLevel).connect(bus);
  let next = 0;
  function chirp(t, pitch, pos) {
    const bird = ctx.createOscillator(),
      env = ctx.createGain(),
      pan = ctx.createStereoPanner();
    pan.pan.value = pos;
    bird.frequency.setValueAtTime(pitch, t);
    bird.frequency.exponentialRampToValueAtTime(pitch * 1.42, t + 0.065);
    bird.frequency.exponentialRampToValueAtTime(pitch * 0.93, t + 0.16);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.014, t + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    bird.connect(env).connect(pan).connect(bus);
    bird.start(t);
    bird.stop(t + 0.18);
  }
  return (enabled, speed = 0, rain = 0, day = 1, water = 0) => {
    const t = ctx.currentTime;
    bus.gain.setTargetAtTime(enabled ? 1 : 0, t, 0.08);
    if (!enabled) return;
    filter.frequency.setTargetAtTime(
      370 + speed * 31 + 80 * Math.sin(t * 0.84),
      t,
      0.23,
    );
    level.gain.setTargetAtTime(0.085 + speed * 0.005, t, 0.14);
    rainLevel.gain.setTargetAtTime(0.052 * rain, t, 0.23);
    waterLevel.gain.setTargetAtTime(
      water * (0.086 + 0.014 * Math.sin(t * 1.8)),
      t,
      0.22,
    );
    if (t > next && rain < 0.55 && day > 0.35) {
      const freq = 1800 + Math.random() * 1200,
        p = Math.random() * 1.6 - 0.8;
      chirp(t + 0.04, freq, p);
      chirp(t + 0.24, freq * 0.88, p);
      next = t + 2.6 + Math.random() * 4;
    }
  };
}
