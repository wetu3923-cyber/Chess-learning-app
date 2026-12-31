let context;

function audio() {
  if (!context) context = new AudioContext();
  return context;
}

export function playTone(kind, enabled) {
  if (!enabled) return;
  const ctx = audio();
  if (ctx.state === "suspended") ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  const freq = kind === "capture" ? 220 : kind === "end" ? 160 : kind === "check" ? 520 : 340;
  osc.frequency.value = freq;
  osc.type = "triangle";
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.18);
}
