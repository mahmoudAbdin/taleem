"use client";

import { type KeyboardEvent, type RefObject, useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/i18n";
import { clock } from "./course";
import { Icon } from "./icons";

const SPEEDS = ["0.75", "1", "1.25", "1.5", "2"];
const SKIP = 10;
const BAR = 4;
const GAP = 3;
/** Height of a resting bar, as a share of the drawing's height. */
const REST = 0.06;

interface AudioControlsProps {
  t: Dictionary;
  title: string;
  media: RefObject<HTMLMediaElement | null>;
  speed: string;
  onSpeed: (speed: string) => void;
}

/**
 * The sound lesson's own controls (DESIGN.md §4 Audio player): sound bars that rise and fall with the
 * lesson, a position bar, play and 10-second skips, speed and volume. Time runs left to right in both
 * languages, as on every player.
 */
export function AudioControls({ t, title, media, speed, onSpeed }: AudioControlsProps) {
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  /** iPhones keep the volume to their own buttons. */
  const [canVolume, setCanVolume] = useState(true);
  const analyser = useAnalyser(media);

  useEffect(() => {
    const element = media.current;
    if (!element) return;
    const read = () => {
      setPlaying(!element.paused && !element.ended);
      setTime(element.currentTime);
      setDuration(Number.isFinite(element.duration) ? element.duration : 0);
      setVolume(element.volume);
      setMuted(element.muted);
      const ranges = element.buffered;
      setBuffered(ranges.length ? ranges.end(ranges.length - 1) : 0);
    };
    const first = requestAnimationFrame(() => {
      const before = element.volume;
      element.volume = before === 1 ? 0.99 : 1;
      setCanVolume(element.volume !== before);
      element.volume = before;
      read();
    });
    const events = ["play", "pause", "ended", "timeupdate", "durationchange", "loadedmetadata", "progress", "volumechange", "seeked"];
    for (const name of events) element.addEventListener(name, read);
    return () => {
      cancelAnimationFrame(first);
      for (const name of events) element.removeEventListener(name, read);
    };
  }, [media]);

  const element = () => media.current;
  const toggle = () => {
    const e = element();
    if (!e) return;
    if (e.paused || e.ended) void e.play().catch(() => undefined);
    else e.pause();
  };
  const jump = (seconds: number) => {
    const e = element();
    if (e) e.currentTime = Math.max(0, Math.min(e.duration || Infinity, e.currentTime + seconds));
  };
  const loudness = (value: number) => {
    const e = element();
    if (!e) return;
    e.volume = Math.max(0, Math.min(1, value));
    e.muted = e.volume === 0;
  };
  const silence = () => {
    const e = element();
    if (!e) return;
    if (e.muted || e.volume === 0) {
      e.muted = false;
      if (e.volume === 0) e.volume = 0.6;
    } else e.muted = true;
  };

  // Keys anywhere in the player; the bars and the menu keep their own.
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) return;
    const actions: Record<string, () => void> = {
      k: toggle,
      m: silence,
      ArrowLeft: () => jump(-SKIP),
      ArrowRight: () => jump(SKIP),
      ArrowUp: () => loudness((element()?.volume ?? 1) + 0.1),
      ArrowDown: () => loudness((element()?.volume ?? 1) - 0.1),
      ...(target instanceof HTMLButtonElement ? {} : { " ": toggle }),
    };
    const action = actions[event.key];
    if (action) {
      event.preventDefault();
      action();
    }
  };

  const shown = muted ? 0 : volume;
  const end = duration || time;
  const share = (seconds: number) => (end ? `${Math.min(100, (seconds / end) * 100)}%` : "0%");

  return (
    <div role="group" aria-label={title} dir="ltr" onKeyDown={keys} className="flex flex-col gap-2 rounded-lg bg-surface-soft p-4">
      <Levels analyser={analyser} playing={playing} progress={end ? time / end : 0} />

      <div>
        <input
          type="range"
          className="range"
          min={0}
          max={end || 1}
          step={0.1}
          value={Math.min(time, end || 1)}
          disabled={!end}
          aria-label={t.player.position}
          aria-valuetext={`${clock(time)} / ${clock(end)}`}
          style={{ ["--fill" as string]: share(time), ["--buffer" as string]: share(buffered) }}
          onChange={(event) => {
            const e = element();
            if (e) e.currentTime = Number(event.target.value);
          }}
        />
        <div className="flex justify-between text-small text-muted tabular-nums">
          <span>{clock(time)}</span>
          <span>{clock(end)}</span>
        </div>
      </div>

      <div className="flex items-center justify-center gap-4">
        <Skip label={t.player.back} onClick={() => jump(-SKIP)} />
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? t.player.pause : t.player.play}
          className="flex size-16 items-center justify-center rounded-full bg-primary text-on-primary transition-transform hover:scale-105 active:scale-95"
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {playing ? <path d="M6 4.5h4v15H6ZM14 4.5h4v15h-4Z" /> : <path d="M7.500 4.200v15.600a.8.8 0 0 0 1.200.700l12.300-7.800a.8.8 0 0 0 0-1.400L8.700 3.500a.8.8 0 0 0-1.200.700Z" />}
          </svg>
        </button>
        <Skip label={t.player.forward} forward onClick={() => jump(SKIP)} />
      </div>

      <div className="flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-label">
          <span className="sr-only">{t.player.speed}</span>
          <select
            value={speed}
            onChange={(event) => onSpeed(event.target.value)}
            className="min-h-11 rounded-md border border-line bg-surface px-2 font-bold text-primary"
          >
            {SPEEDS.map((value) => (
              <option key={value} value={value}>
                {value === "1" ? `1× · ${t.player.normal}` : `${value}×`}
              </option>
            ))}
          </select>
        </label>
        {canVolume && (
          <div className="flex min-w-0 flex-1 items-center justify-end gap-1">
            <button
              type="button"
              onClick={silence}
              aria-label={muted || volume === 0 ? t.player.unmute : t.player.mute}
              className="flex size-11 shrink-0 items-center justify-center rounded-md text-primary hover:bg-surface"
            >
              <Icon name={shown === 0 ? "muted" : shown < 0.5 ? "volumeLow" : "volume"} />
            </button>
            <input
              type="range"
              className="range w-28 sm:w-36"
              min={0}
              max={1}
              step={0.05}
              value={shown}
              aria-label={t.player.volume}
              aria-valuetext={`${Math.round(shown * 100)}%`}
              style={{ ["--fill" as string]: `${shown * 100}%`, ["--buffer" as string]: `${shown * 100}%` }}
              onChange={(event) => loudness(Number(event.target.value))}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function Skip({ label, forward = false, onClick }: { label: string; forward?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="relative flex size-14 items-center justify-center rounded-full text-primary hover:bg-surface">
      <Icon name={forward ? "skipForward" : "skipBack"} size={40} />
      <span aria-hidden="true" className="absolute pt-1 text-[12px] font-bold">
        {SKIP}
      </span>
    </button>
  );
}

/**
 * Listens to the sound itself. Only where hls.js plays the lesson: its sound comes from this page,
 * so the browser lets us read it. Elsewhere (iPhones) the bars move by themselves.
 */
function useAnalyser(media: RefObject<HTMLMediaElement | null>) {
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  useEffect(() => {
    const element = media.current;
    if (!element || !("MediaSource" in window) || !("AudioContext" in window)) return;
    let context: AudioContext | null = null;
    let gone = false;
    const connect = async () => {
      if (context) return;
      context = new AudioContext();
      await context.resume().catch(() => undefined);
      // A sleeping context would silence the lesson: then the bars move by themselves.
      if (gone || context.state !== "running") {
        void context.close();
        return;
      }
      const source = context.createMediaElementSource(element);
      const node = context.createAnalyser();
      node.fftSize = 128;
      node.smoothingTimeConstant = 0.75;
      source.connect(node);
      node.connect(context.destination);
      setAnalyser(node);
    };
    element.addEventListener("play", connect);
    return () => {
      gone = true;
      element.removeEventListener("play", connect);
      void context?.close();
    };
  }, [media]);
  return analyser;
}

/** Bars from the middle line up and down; the loud parts of the voice in the middle. Played bars are dark. */
function Levels({ analyser, playing, progress }: { analyser: AnalyserNode | null; playing: boolean; progress: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef({ playing, progress, heights: [] as number[] });
  useEffect(() => {
    state.current.playing = playing;
    state.current.progress = progress;
  });

  useEffect(() => {
    const element = canvas.current;
    const paint = element?.getContext("2d");
    if (!element || !paint) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const colour = getComputedStyle(element).color;
    const data = new Uint8Array(analyser?.frequencyBinCount ?? 0);
    let frame = 0;

    const draw = (now: number) => {
      const ratio = window.devicePixelRatio || 1;
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (element.width !== Math.round(width * ratio)) element.width = Math.round(width * ratio);
      if (element.height !== Math.round(height * ratio)) element.height = Math.round(height * ratio);
      paint.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint.clearRect(0, 0, width, height);

      const count = Math.max(8, Math.floor((width + GAP) / (BAR + GAP)));
      const heights = state.current.heights;
      while (heights.length < count) heights.push(REST);
      heights.length = count;
      const { playing: on, progress: done } = state.current;
      if (analyser && on) analyser.getByteFrequencyData(data);
      // A voice sits in the lower part of the range, up to about 9 kHz.
      const usable = Math.floor(data.length * 0.4);
      let moving = false;

      for (let i = 0; i < count; i++) {
        const middle = (count - 1) / 2;
        const distance = Math.abs(i - middle) / middle;
        let target = REST;
        if (still) target = on ? 0.25 + 0.35 * (1 - distance) : REST;
        else if (on && analyser) target = Math.max(REST, Math.pow(data[Math.floor(distance * usable)] / 255, 1.4) * (1 - distance * 0.35));
        else if (on) target = Math.max(REST, (0.2 + 0.55 * Math.abs(Math.sin(now / (260 + (i % 7) * 40) + i * 1.7))) * (1 - distance * 0.55));
        heights[i] += (target - heights[i]) * (still ? 1 : 0.3);
        if (Math.abs(heights[i] - target) > 0.005 || on) moving = true;

        const tall = Math.max(2, heights[i] * height);
        paint.globalAlpha = (i + 0.5) / count <= done ? 1 : 0.35;
        paint.fillStyle = colour;
        paint.beginPath();
        paint.roundRect(i * (BAR + GAP), (height - tall) / 2, BAR, tall, BAR / 2);
        paint.fill();
      }
      frame = moving && !still ? requestAnimationFrame(draw) : 0;
    };

    const kick = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    kick();
    const resize = new ResizeObserver(kick);
    resize.observe(element);
    const timer = setInterval(kick, 250);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
      resize.disconnect();
    };
  }, [analyser]);

  return <canvas ref={canvas} aria-hidden="true" className="h-16 w-full text-primary" />;
}
