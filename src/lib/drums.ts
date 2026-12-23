// Синтезатор ударных на Web Audio: без сэмплов, всё генерируется на лету и работает офлайн.
import { STEPS, type Pattern } from './beat';

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let master: GainNode | null = null;

function ensure() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setVolume(v: number) { ensure(); master!.gain.value = v; }

function kick(t: number) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  o.connect(g).connect(master!); o.start(t); o.stop(t + 0.36);
}
function snare(t: number) {
  const c = ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7;
  g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  s.connect(f).connect(g).connect(master!); s.start(t); s.stop(t + 0.2);
  const o = c.createOscillator(), og = c.createGain();
  o.frequency.value = 190; og.gain.setValueAtTime(0.4, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
  o.connect(og).connect(master!); o.start(t); o.stop(t + 0.1);
}
function hat(t: number, accent: boolean) {
  const c = ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise; f.type = 'highpass'; f.frequency.value = 7000;
  g.gain.setValueAtTime(accent ? 0.32 : 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  s.connect(f).connect(g).connect(master!); s.start(t); s.stop(t + 0.06);
}
function click(t: number, strong: boolean) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain();
  o.frequency.value = strong ? 1500 : 1000;
  g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
  o.connect(g).connect(master!); o.start(t); o.stop(t + 0.04);
}

export function preview(track: 'kick' | 'snare' | 'hat') {
  const c = ensure(); const t = c.currentTime + 0.01;
  if (track === 'kick') kick(t); else if (track === 'snare') snare(t); else hat(t, true);
}

/**
 * Проигрыватель с упреждающим планированием (шаги ставятся в очередь на 120 мс вперёд,
 * поэтому темп не плывёт, даже если интерфейс подтормаживает).
 */
export class Sequencer {
  bpm = 90;
  pattern: Pattern;
  metronome = false;
  totalSteps = STEPS;          // сколько шагов в цикле (все строки текста)
  onStep: (step: number) => void = () => {};
  private timer = 0; private raf = 0;
  private next = 0; private step = 0;
  private queue: { step: number; time: number }[] = [];

  constructor(p: Pattern) { this.pattern = p; }
  get playing() { return this.timer !== 0; }

  start(fromStep = 0) {
    const c = ensure();
    this.stop();
    this.step = fromStep; this.next = c.currentTime + 0.06;
    this.timer = window.setInterval(() => this.schedule(), 25);
    this.schedule();
    const tick = () => {
      const now = ctx!.currentTime;
      while (this.queue.length && this.queue[0].time <= now) this.onStep(this.queue.shift()!.step);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  stop() {
    clearInterval(this.timer); cancelAnimationFrame(this.raf);
    this.timer = 0; this.queue = [];
    this.onStep(-1);
  }
  private schedule() {
    const c = ctx!, dt = 60 / this.bpm / 4;
    while (this.next < c.currentTime + 0.12) {
      const s = this.step % STEPS;
      if (this.pattern.kick[s]) kick(this.next);
      if (this.pattern.snare[s]) snare(this.next);
      if (this.pattern.hat[s]) hat(this.next, s % 4 === 0);
      if (this.metronome && s % 4 === 0) click(this.next, s === 0);
      this.queue.push({ step: this.step, time: this.next });
      this.step = (this.step + 1) % Math.max(STEPS, this.totalSteps);
      this.next += dt;
    }
  }
}
