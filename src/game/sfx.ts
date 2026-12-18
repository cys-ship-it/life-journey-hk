// 輕量音效：用 Web Audio 即時合成，不需要音效檔，也不需要額外套件。
// iOS 規定要在使用者點擊後才能啟動音訊，所以 unlock() 要在點擊事件內呼叫。

let ctx: AudioContext | null = null;
let enabled = false;

export function setSoundEnabled(v: boolean) {
  enabled = v;
  if (v) unlock();
}

export function unlock() {
  if (typeof window === 'undefined') return;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0) {
  if (!enabled || !ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  step: () => tone(520, 0.07, 'triangle', 0.07),
  dice: () => {
    for (let i = 0; i < 5; i++) tone(300 + i * 40, 0.04, 'square', 0.03, i * 0.09);
  },
  pay: () => {
    tone(880, 0.12, 'sine', 0.08);
    tone(1320, 0.18, 'sine', 0.07, 0.09);
  },
  crisis: () => tone(140, 0.3, 'sawtooth', 0.05),
  card: () => {
    tone(660, 0.08, 'triangle', 0.06);
    tone(990, 0.1, 'triangle', 0.05, 0.07);
  },
  badge: () => [660, 830, 990, 1320].forEach((f, i) => tone(f, 0.14, 'sine', 0.06, i * 0.08)),
  click: () => tone(700, 0.04, 'triangle', 0.04),
};
