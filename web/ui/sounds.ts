// The site's own sounds, made in the page with the Web Audio API, so there are no files to load (Sean 2026-11-29, from
// the sounds board, user/mockups/navira-redesign/pages/notif-sound.html). One for now: the bubble, as the band of a new
// job comes down (notices.tsx). The chat's sounds (an answer finished, a question asked) will join it here.
//
// The audio context is made on the first sound, never before. A browser lets a page play only after the user has
// pressed something in it; until then the context stays suspended, it is asked to resume, and a sound that still
// can't play is skipped without a word.

let audio: AudioContext | null = null;
let master: GainNode | null = null;

// The context and the soft master every sound goes through: a little quieter, and its brightest edge taken off.
function context() {
  if (audio) return audio;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    audio = new Ctor();
    master = audio.createGain();
    master.gain.value = 0.32;
    const soft = audio.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 7000;
    master.connect(soft).connect(audio.destination);
  } catch {
    audio = null;
    master = null;
  }
  return audio;
}

// The context, running: resumed if the browser held it, or null when it can't play now.
async function ready() {
  const ctx = context();
  if (!ctx || !master) return null;
  if (ctx.state === "suspended") await ctx.resume().catch(() => {});
  return ctx.state === "running" ? ctx : null;
}

// One short sine: its pitch sweeping from f[0] to f[1] in sweep seconds, rising to peak at once and dying away by len;
// at is how long after the sound's start it begins.
function tone(ctx: AudioContext, start: number, o: { f: [number, number]; len: number; sweep: number; peak: number; at?: number }) {
  const t0 = start + (o.at ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(o.f[0], t0);
  osc.frequency.exponentialRampToValueAtTime(o.f[1], t0 + o.sweep);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(o.peak, t0 + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + o.len);
  osc.connect(gain).connect(master!);
  osc.start(t0);
  osc.stop(t0 + o.len + 0.05);
}

// The bubble (בועה, Sean's pick): two short sine pops, the second higher and softer.
export async function playBubble() {
  try {
    const ctx = await ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    tone(ctx, now, { f: [320, 980], len: 0.09, sweep: 0.07, peak: 0.7 });
    tone(ctx, now, { f: [520, 1500], len: 0.06, sweep: 0.05, peak: 0.35, at: 0.13 });
  } catch {
    /* no sound this time */
  }
}

// The chat's sounds (Sean's picks from the chat sounds board, user/mockups/navira-redesign/pages/chat-sounds.html).

// "המממ?" (when a conversation is waiting for an answer): one soft hum, a triangle with a slow vibrato, rising at its end
// like a voice asking.
export async function playHmm() {
  try {
    const ctx = await ready();
    if (!ctx) return;
    const t0 = ctx.currentTime, len = 0.48;
    const osc = ctx.createOscillator(), gain = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(330, t0);
    osc.frequency.setValueAtTime(330, t0 + 0.26);
    osc.frequency.exponentialRampToValueAtTime(520, t0 + len);
    lfo.frequency.value = 5;
    depth.gain.value = 4;
    lfo.connect(depth).connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    osc.connect(gain).connect(master!);
    osc.start(t0); lfo.start(t0);
    osc.stop(t0 + len + 0.05); lfo.stop(t0 + len + 0.05);
  } catch {
    /* no sound this time */
  }
}

// "דף נשלף" (when a document is ready): the rustle of a page coming out of a printer, a puff of noise through a band
// that rises, and at its end a small tick.
export async function playPaper() {
  try {
    const ctx = await ready();
    if (!ctx) return;
    const t0 = ctx.currentTime, len = 0.38;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const rustle = ctx.createBufferSource();
    rustle.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 0.8;
    band.frequency.setValueAtTime(900, t0);
    band.frequency.exponentialRampToValueAtTime(3800, t0 + len);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.28, t0 + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    rustle.connect(band).connect(gain).connect(master!);
    rustle.start(t0);
    rustle.stop(t0 + len + 0.02);
    // The tick: a short sine falling from 1800 to 1200.
    const tick = ctx.createOscillator(), tickGain = ctx.createGain(), at = t0 + 0.42;
    tick.frequency.setValueAtTime(1800, at);
    tick.frequency.exponentialRampToValueAtTime(1200, at + 0.03);
    tickGain.gain.setValueAtTime(0.0001, at);
    tickGain.gain.exponentialRampToValueAtTime(0.35, at + 0.003);
    tickGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    tick.connect(tickGain).connect(master!);
    tick.start(at);
    tick.stop(at + 0.1);
  } catch {
    /* no sound this time */
  }
}

// "בועה ופעמון" (when a conversation finishes its answer): the new jobs' bubble, and right after it a small bell that
// rests, as if the bubble landed.
export async function playDone() {
  try {
    const ctx = await ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    tone(ctx, now, { f: [320, 980], len: 0.09, sweep: 0.09, peak: 0.6 });
    tone(ctx, now, { f: [520, 1500], len: 0.06, sweep: 0.06, peak: 0.3, at: 0.13 });
    // The bell: its note and two partials above it that fade sooner.
    for (const [k, len, peak] of [[1, 0.55, 0.26], [2.76, 0.25, 0.057], [5.4, 0.14, 0.026]]) {
      const f = 1318.5 * k;
      tone(ctx, now, { f: [f, f], len, sweep: len, peak, at: 0.24 });
    }
  } catch {
    /* no sound this time */
  }
}
