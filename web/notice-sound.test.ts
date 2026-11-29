import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { bubbleSamples, playNoticeSound, soundCommand, wavFile } from "./notice-sound";

describe("the bubble played by the program", () => {
  test("is the site's two pops: short, as loud as the site's, starting and ending in silence", () => {
    const s = bubbleSamples();
    expect(s.length / 44100).toBeGreaterThan(0.2);
    expect(s.length / 44100).toBeLessThan(0.3);
    const peak = Math.max(...s.map(Math.abs));
    expect(peak).toBeGreaterThan(0.15);
    expect(peak).toBeLessThan(0.3);
    expect(Math.abs(s[0])).toBeLessThan(0.001);
    expect(Math.max(...s.slice(-400).map(Math.abs))).toBeLessThan(0.001);
    // A gap between the pops, at about a tenth of a second.
    expect(Math.max(...s.slice(Math.round(0.1 * 44100), Math.round(0.125 * 44100)).map(Math.abs))).toBeLessThan(0.001);
  });

  test("is written as a 16-bit mono WAV", () => {
    const wav = wavFile(new Float32Array([0, 1, -1, 2]));
    expect(wav.toString("ascii", 0, 4)).toBe("RIFF");
    expect(wav.toString("ascii", 8, 16)).toBe("WAVEfmt ");
    expect(wav.readUInt16LE(22)).toBe(1);
    expect(wav.readUInt32LE(24)).toBe(44100);
    expect(wav.readUInt16LE(34)).toBe(16);
    expect(wav.readUInt32LE(40)).toBe(8);
    expect([0, 1, 2, 3].map((i) => wav.readInt16LE(44 + i * 2))).toEqual([0, 32767, -32767, 32767]);
  });

  test("is played with the file's path out of the command, and says so when it can't be", async () => {
    const win = soundCommand("C:\\x\\a b.wav", "win32");
    expect(win.cmd[0]).toBe("powershell.exe");
    expect(win.cmd.join(" ")).not.toContain("a b.wav");
    expect(win.env).toEqual({ PIP_SOUND: "C:\\x\\a b.wav" });
    expect(soundCommand("/t/a.wav", "darwin").cmd).toEqual(["afplay", "/t/a.wav"]);
    const dir = mkdtempSync(path.join(os.tmpdir(), "navira-sound-"));
    try {
      const ran: string[][] = [];
      expect(await playNoticeSound({ platform: "linux", dir, spawn: async (cmd) => (ran.push(cmd), 0) })).toBe(true);
      expect(ran[0][0]).toBe("paplay");
      expect(readFileSync(ran[0][1]).toString("ascii", 0, 4)).toBe("RIFF");
      expect(await playNoticeSound({ platform: "linux", dir, spawn: async () => 1 })).toBe(false);
      expect(await playNoticeSound({ platform: "linux", dir, spawn: async () => { throw new Error("none"); } })).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
