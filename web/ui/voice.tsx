// Voice typing in the chat's box: a round button by the box's other buttons. A tap and it listens, and what is said
// is written into the box as it is heard, after whatever is already there, to read over, fix and send like anything
// typed. While it listens (Sean 2026-11-28, the voice board, option o1 "דיו שקט") the button fills green and its
// microphone turns into round-ended bars that move with the voice, the box's rule turns green with a pale green ring
// round it (VoiceGlow), and the language it listens in (עב or EN) shows beside it, a tap switching it. A second tap on
// the button stops it, and so do sending, any other change to the box, and half a minute with nothing said. The
// listening is the browser's own speech recognition, which Chrome and Edge have and Brave and Firefox don't: there, and
// for anything else that stops it, the app's notice says why (say).
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "./app";
import { ActLabel, Icon } from "./kit";
import { LISTEN_LANG, withSaid, type SpokenLang } from "./voice-text";

// The browser ends its listening every so often; it starts again this long after.
const RESTART_MS = 250;
// Nothing said for this long, and it stops.
const QUIET_MS = 30_000;
const LANG_KEY = "pip-voice-lang";
// How the voice's loudness is eased, in seconds to follow most of a change: for the bars, quickly up and a little
// slower down; for the ring, from the bars' level again, up within a moment and down more slowly, so it follows the
// voice without jumping.
const QUICK_UP = 0.06;
const QUICK_DOWN = 0.18;
const SLOW_UP = 0.15;
const SLOW_DOWN = 0.5;
// Each bar's height at the voice's loudness, the two middle ones tallest and the row even about its middle, so it
// sits centred; and how long each takes to follow, so they move a little apart.
const BARS = [{ k: 0.62, tau: 0.07 }, { k: 1, tau: 0.1 }, { k: 0.96, tau: 0.13 }, { k: 0.6, tau: 0.09 }];
// Toward target from now, over dt seconds, taking tau seconds to follow most of the way.
const ease = (now: number, target: number, dt: number, tau: number) => now + (target - now) * (1 - Math.exp(-dt / tau));

const recognition = () => (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
// Brave has the recognition's name but not the service behind it.
const isBrave = () => Boolean((navigator as any).brave);
// A phone's recognition wants the microphone to itself, and its keyboard would cover the box: there the ring follows
// the words as they come in, and the box isn't focused.
const finePointer = () => !matchMedia("(pointer: coarse)").matches;
const stillMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export type VoiceTyping = {
  on: boolean; lang: SpokenLang;
  // How loud the voice is now, from 0 to 1, eased slowly (for the ring).
  level: () => number;
  // The same, eased quickly, as the button's bars follow it (for the lights over the box, VoiceLights).
  quick: () => number;
  toggle: () => void; stop: () => void; setLang: (l: SpokenLang) => void;
  // The button, whose bars (--b0 to --b3) the voice moves.
  button: React.RefObject<HTMLButtonElement>;
};

// Voice typing for a box: its words (text, setText) and the box itself, which it focuses to send from with Enter.
export function useVoiceTyping(text: string, setText: (v: string) => void, box: React.RefObject<HTMLTextAreaElement>): VoiceTyping {
  const { t, lang: uiLang, say } = useApp();
  const [on, setOn] = useState(false);
  const [lang, setLangState] = useState<SpokenLang>(() => {
    try { const kept = localStorage.getItem(LANG_KEY); if (kept === "he" || kept === "en") return kept; } catch { /* private window */ }
    return uiLang === "en" ? "en" : "he";
  });
  const button = useRef<HTMLButtonElement>(null);
  // What the browser's callbacks need at the time they come. The box's words as listening began (before), what
  // earlier rounds of listening heard (kept), what this round has heard so far (heard), what was last written into
  // the box (wrote), and whether anything else has changed the box since (touched), after which nothing more is
  // written into it.
  const s = useRef({
    t, say, text, setText, on: false, lang,
    before: "", kept: "", heard: "", wrote: "", touched: true,
    rec: null as any, round: 0, restart: undefined as ReturnType<typeof setTimeout> | undefined, quiet: undefined as ReturnType<typeof setTimeout> | undefined,
    stream: null as MediaStream | null, audio: null as AudioContext | null, frame: 0, pulse: 0, quick: 0, level: 0, bars: BARS.map(() => 0), snap: 0,
  }).current;
  s.t = t;
  s.say = say;
  s.text = text;
  s.setText = setText;

  const ctl = useMemo(() => {
    const write = () => {
      if (s.touched) return;
      s.wrote = withSaid(s.before, withSaid(s.kept, s.heard));
      s.setText(s.wrote);
    };
    const hush = () => {
      clearTimeout(s.quiet);
      s.quiet = setTimeout(() => stop(), QUIET_MS);
    };

    // One round of the browser's listening. What it hears is written in as it comes; when the browser ends the round,
    // another begins if still on. After a stop, the round's last words still come in, unless the box has changed.
    const listen = () => {
      clearTimeout(s.restart);
      if (!s.on) return;
      const Rec = recognition();
      const rec = (s.rec = new Rec());
      const round = ++s.round;
      s.heard = "";
      rec.lang = LISTEN_LANG[s.lang];
      // On a phone a round is one stretch of talk: Android's recognition, left running, repeats what it heard.
      rec.continuous = finePointer();
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = (ev: any) => {
        if (round !== s.round) return;
        let heard = "";
        for (let i = 0; i < ev.results.length; i++) heard = withSaid(heard, ev.results[i][0].transcript);
        s.heard = heard;
        s.pulse = 1;
        write();
        if (s.on) hush();
      };
      rec.onerror = (ev: any) => {
        if (round !== s.round) return;
        const code = String(ev?.error ?? "");
        if (code === "no-speech" || code === "aborted") return;
        const key = code === "not-allowed" || code === "service-not-allowed" ? "voice.micDenied" : code === "audio-capture" ? "voice.noMic"
          : code === "network" ? "voice.network" : code === "language-not-supported" ? "voice.langUnsupported" : "voice.failed";
        fail(key, code);
      };
      rec.onend = () => {
        if (round !== s.round) return;
        s.kept = withSaid(s.kept, s.heard);
        s.heard = "";
        s.rec = null;
        if (s.on) s.restart = setTimeout(listen, RESTART_MS);
      };
      try { rec.start(); } catch { fail("voice.failed", "start"); }
    };
    // The round listening now ends. settle: the browser may still bring its last words; otherwise they are dropped
    // and what it heard so far is kept.
    const halt = (settle: boolean) => {
      clearTimeout(s.restart);
      const rec = s.rec;
      if (!rec) return;
      if (settle) {
        try { rec.stop(); } catch { /* not running */ }
        return;
      }
      s.round++;
      s.kept = withSaid(s.kept, s.heard);
      s.heard = "";
      s.rec = null;
      try { rec.abort(); } catch { /* not running */ }
    };

    // How loud the voice is, frame by frame and by the time passed, eased twice: for the bars (quick), each bar
    // following it at its own pace, and again for the ring (level), gradually, so it never jumps. The microphone's
    // loudness on a computer, a beat on each word heard on a phone.
    const meter = (analyser: AnalyserNode | null) => {
      const data = analyser ? new Uint8Array(analyser.fftSize) : null;
      let last = performance.now();
      const tick = (now: number) => {
        if (!s.on) return;
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        let target = 0;
        if (analyser && data) {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (const v of data) { const d = (v - 128) / 128; sum += d * d; }
          target = Math.min(1, Math.sqrt(sum / data.length) * 6);
        } else {
          s.pulse *= Math.exp(-dt / 0.25);
          target = s.pulse * 0.8;
        }
        s.quick = ease(s.quick, target, dt, target > s.quick ? QUICK_UP : QUICK_DOWN);
        s.level = ease(s.level, s.quick, dt, s.quick > s.level ? SLOW_UP : SLOW_DOWN);
        BARS.forEach((bar, i) => {
          s.bars[i] = ease(s.bars[i], Math.min(1, s.quick * bar.k), dt, bar.tau);
          button.current?.style.setProperty(`--b${i}`, s.bars[i].toFixed(3));
        });
        pixelBars();
        s.frame = requestAnimationFrame(tick);
      };
      s.frame = requestAnimationFrame(tick);
    };
    const release = () => {
      cancelAnimationFrame(s.frame);
      s.stream?.getTracks().forEach((track) => track.stop());
      s.stream = null;
      s.audio?.close().catch(() => {});
      s.audio = null;
      s.quick = s.level = 0;
      s.bars = BARS.map(() => 0);
      s.snap = 0;
      for (const name of [...BARS.map((_, i) => `--b${i}`), "--bar-w", "--bar-gap"]) button.current?.style.removeProperty(name);
    };
    // The bars drawn alike and centred: their width and the space between them whole pixels of the screen (at its
    // scale), so no bar is drawn sharper or blurrier than the others, and the row placed on whole pixels as near as
    // can be to the button's middle. 3 pixels wide, 4 apart.
    const pixelBars = () => {
      const el = button.current;
      const row = el?.querySelector<HTMLElement>(".voice-bars");
      if (!el || !row) return;
      const dpr = devicePixelRatio || 1;
      const bar = Math.round(3 * dpr);
      const gap = Math.round(4 * dpr);
      el.style.setProperty("--bar-w", `${bar / dpr}px`);
      el.style.setProperty("--bar-gap", `${gap / dpr}px`);
      const middle = el.getBoundingClientRect();
      const want = Math.round((middle.left + middle.width / 2) * dpr - (BARS.length * bar + (BARS.length - 1) * gap) / 2);
      const at = (row.getBoundingClientRect().left - s.snap) * dpr;
      const snap = (want - at) / dpr;
      if (Math.abs(snap - s.snap) > 0.001) {
        s.snap = snap;
        row.style.translate = `${snap.toFixed(3)}px 0`;
      }
    };

    // Off, the microphone let go; settle as in halt.
    const end = (settle: boolean) => {
      clearTimeout(s.quiet);
      s.on = false;
      setOn(false);
      halt(settle);
      release();
    };
    // Why it stopped, said in the app's notice.
    const fail = (key: string, detail = "") => {
      end(false);
      s.say(s.t(key, { detail }));
    };
    const stop = () => end(true);
    // On a computer the box gets the focus, so Enter sends and the keys type.
    const focus = () => { if (finePointer()) box.current?.focus(); };

    const start = async () => {
      if (!recognition() || isBrave()) return s.say(s.t("voice.unsupported"));
      // A round still bringing its last words ends here: the box already shows them.
      halt(false);
      s.on = true;
      setOn(true);
      s.before = s.wrote = s.text;
      s.kept = s.heard = "";
      s.touched = false;
      focus();
      hush();
      let analyser: AnalyserNode | null = null;
      if (finePointer()) {
        try {
          s.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        } catch (err: any) {
          return fail(err?.name === "NotFoundError" ? "voice.noMic" : "voice.micDenied", String(err?.name ?? ""));
        }
        // Stopped while the browser asked for the microphone.
        if (!s.on) return release();
        try {
          const audio = (s.audio = new AudioContext());
          analyser = audio.createAnalyser();
          analyser.fftSize = 512;
          audio.createMediaStreamSource(s.stream).connect(analyser);
        } catch { analyser = null; }
      }
      if (!stillMotion()) meter(analyser);
      listen();
    };

    return {
      end, stop,
      level: () => s.level,
      quick: () => s.quick,
      toggle: () => {
        if (s.on) { stop(); focus(); } else start();
      },
      setLang: (next: SpokenLang) => {
        s.lang = next;
        setLangState(next);
        try { localStorage.setItem(LANG_KEY, next); } catch { /* private window */ }
        if (s.on) {
          halt(false);
          s.restart = setTimeout(listen, RESTART_MS);
        }
      },
    };
  }, []);

  // The box changed by anything but what was heard (typed in, sent, a start picked): it is left as it is, and
  // listening stops. Before the page paints, so no word heard meanwhile is written over the change.
  useLayoutEffect(() => {
    if (text === s.wrote) return;
    s.touched = true;
    if (s.on) ctl.end(false);
  }, [text]);
  useEffect(() => () => ctl.end(false), []);

  return useMemo<VoiceTyping>(() => ({
    on, lang, level: ctl.level, quick: ctl.quick, toggle: ctl.toggle, stop: ctl.stop, setLang: ctl.setLang, button,
  }), [ctl, on, lang]);
}

// The square button by the box, in a fine rule like the box's others: a microphone, which, while it listens, fills
// green with a small white square for stopping in it, as the voice lights up over the box (VoiceLights; Sean
// 2026-11-29, the round-two board, "לוח נורות" coming out of the box's top); before it then, the language it listens
// in, a square button of its own. Each says what it does in the page's own floating label (.act-label); their look is
// in serious-chat.css.
export function VoiceTypingButton({ v }: { v: VoiceTyping }) {
  const { t } = useApp();
  const other: SpokenLang = v.lang === "he" ? "en" : "he";
  const langLabel = t("voice.lang", { lang: t(`voice.langNames.${v.lang}`) });
  const label = t(v.on ? "voice.stop" : "voice.start");
  // The floating labels are short names that stay the same whatever is picked (Sean 2026-11-29: "צריך להיות משהו
  // קצר ולא להתעדכן לפי מה שבחרתי"); the full words stay for screen readers.
  return (
    <>
      {v.on && (
        <button type="button" className="voice-lang" aria-label={langLabel} onClick={() => v.setLang(other)}>
          {t(`voice.langs.${v.lang}`)}<ActLabel>{t("voice.langShort")}</ActLabel>
        </button>
      )}
      <button ref={v.button} type="button" className={`voice-go ${v.on ? "on" : ""}`} aria-pressed={v.on} aria-label={label} onClick={v.toggle}>
        {v.on ? <span className="voice-stop" aria-hidden="true" /> : <Icon name="mic" />}
        <ActLabel>{t("voice.start")}</ActLabel>
      </button>
    </>
  );
}

// While it listens (Sean 2026-11-29, the round-two board, "לוח נורות", "שזה יצא מהקופסה הזאת עצמה לכיוון למעלה", then
// "לא רציתי שזה יהיה בתוך קופסה... נטו ברקע ויותר גדול ולגובה... קצת FADED"): a board of squares, eight high, rises
// out of the box's top edge, the box's width, with no strip round it, faint and fading toward its top: each column
// lights green from its foot as high as the voice was loud, the newest at the side the page reads from, the voice
// passing along the columns as it goes. Stopped, the lights go out as the voice leaves them and the board sinks back
// into the box. Rendered in the box (chat.tsx), behind nothing it would hide: it takes no clicks.
const LIGHT_ROWS = 8;
// A light and the gap after it, in pixels, and how often the voice moves one column on.
const LIGHT_PITCH = 10;
const LIGHT_STEP_MS = 55;
export function VoiceLights({ v }: { v: VoiceTyping }) {
  const grid = useRef<HTMLDivElement>(null);
  // Kept while the strip sinks back after listening stops.
  const [shown, setShown] = useState(v.on);
  useEffect(() => {
    if (v.on) { setShown(true); return; }
    const timer = setTimeout(() => setShown(false), 420);
    return () => clearTimeout(timer);
  }, [v.on]);
  const quick = v.quick;
  useEffect(() => {
    const el = grid.current;
    if (!shown || !el) return;
    let lights: HTMLElement[] = [];
    let history: number[] = [];
    // As many columns as the strip has room for.
    const layout = () => {
      const columns = Math.max(8, Math.floor((el.clientWidth + 3) / LIGHT_PITCH));
      if (columns === history.length) return;
      el.replaceChildren(...Array.from({ length: columns * LIGHT_ROWS }, () => document.createElement("i")));
      lights = Array.from(el.children) as HTMLElement[];
      history = new Array(columns).fill(0);
    };
    layout();
    const sizes = new ResizeObserver(layout);
    sizes.observe(el);
    const still = stillMotion();
    let frame = 0;
    let last = 0;
    const draw = (now: number) => {
      if (now - last >= LIGHT_STEP_MS) {
        last = now;
        history.unshift(still ? 0 : quick());
        history.pop();
        history.forEach((loud, c) => {
          const up = Math.round(loud * (LIGHT_ROWS + 0.4));
          for (let r = 0; r < LIGHT_ROWS; r++) lights[c * LIGHT_ROWS + r]?.classList.toggle("lit", LIGHT_ROWS - 1 - r < up);
        });
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); sizes.disconnect(); };
  }, [shown, quick]);
  if (!shown) return null;
  return (
    <div className={`voice-lights${v.on ? " on" : ""}`} aria-hidden="true">
      <div className="vl-strip"><div ref={grid} className="vl-grid" /></div>
    </div>
  );
}
