// The new job's bubble played by the program itself, for whenever no page of the site is on screen to play it (Sean
// 2026-11-29: "אני רוצה לשמוע את ההתראות על משרה חדשה תמיד לא רק כשאני על האתר"). The same two sine pops as the
// site's (ui/sounds.ts playBubble), worked out sample by sample into a WAV file once, and played by Windows' own
// player through PowerShell, a Mac's afplay, elsewhere paplay. Nothing is said when it can't play.

import { writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const RATE = 44100;
// The site's master level (ui/sounds.ts context), so the bubble is as loud here as there.
const MASTER = 0.32;
type Tone = { f: [number, number]; len: number; sweep: number; peak: number; at?: number };
// The bubble's two pops, as ui/sounds.ts plays them.
const BUBBLE: Tone[] = [
  { f: [320, 980], len: 0.09, sweep: 0.07, peak: 0.7 },
  { f: [520, 1500], len: 0.06, sweep: 0.05, peak: 0.35, at: 0.13 },
];

// The bubble as samples between -1 and 1: each pop's pitch sweeping on a curve as the Web Audio API's exponential ramp
// does, rising to its peak in 5 milliseconds and dying away by its end, a little silence after.
export function bubbleSamples(): Float32Array {
  const end = Math.max(...BUBBLE.map((t) => (t.at ?? 0) + t.len)) + 0.05;
  const out = new Float32Array(Math.ceil(end * RATE));
  for (const t of BUBBLE) {
    const start = Math.round((t.at ?? 0) * RATE);
    const n = Math.ceil(t.len * RATE);
    let phase = 0;
    for (let i = 0; i < n && start + i < out.length; i++) {
      const s = i / RATE;
      const f = s < t.sweep ? t.f[0] * (t.f[1] / t.f[0]) ** (s / t.sweep) : t.f[1];
      phase += (2 * Math.PI * f) / RATE;
      const gain = s < 0.005 ? 0.0001 * (t.peak / 0.0001) ** (s / 0.005) : t.peak * (0.0001 / t.peak) ** ((s - 0.005) / (t.len - 0.005));
      out[start + i] += Math.sin(phase) * gain * MASTER;
    }
  }
  return out;
}

// Samples as a WAV file: 16-bit PCM, one channel.
export function wavFile(samples: Float32Array, rate = RATE): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
  const head = Buffer.alloc(44);
  head.write("RIFF", 0, "ascii");
  head.writeUInt32LE(36 + data.length, 4);
  head.write("WAVEfmt ", 8, "ascii");
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36, "ascii");
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

// The command that plays a sound file on this computer. On Windows the file's path is handed over in the environment,
// never written into the command.
export function soundCommand(file: string, platform: string = process.platform): { cmd: string[]; env: Record<string, string> } {
  if (platform === "win32") {
    return {
      cmd: ["powershell.exe", "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", "(New-Object System.Media.SoundPlayer $env:PIP_SOUND).PlaySync()"],
      env: { PIP_SOUND: file },
    };
  }
  if (platform === "darwin") return { cmd: ["afplay", file], env: {} };
  return { cmd: ["paplay", file], env: {} };
}

type Spawn = (cmd: string[], env: Record<string, string>) => Promise<number>;
const spawnQuiet: Spawn = async (cmd, env) => {
  const proc = Bun.spawn(cmd, { env: { ...process.env, ...env }, stdin: "ignore", stdout: "ignore", stderr: "ignore" });
  return proc.exited;
};

// The bubble's file, written on its first play and kept for the program's life.
let bubbleFile = "";

// The bubble, played on this computer. False when it couldn't be.
export async function playNoticeSound(o: { platform?: string; spawn?: Spawn; dir?: string } = {}) {
  try {
    if (!bubbleFile) {
      const file = path.join(o.dir ?? os.tmpdir(), "navira-bubble.wav");
      writeFileSync(file, wavFile(bubbleSamples()));
      bubbleFile = file;
    }
    const command = soundCommand(bubbleFile, o.platform);
    return (await (o.spawn ?? spawnQuiet)(command.cmd, command.env)) === 0;
  } catch {
    return false;
  }
}
