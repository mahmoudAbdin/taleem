"use client";

import type Hls from "hls.js";
import { type RefObject, useCallback, useEffect, useId, useRef, useState } from "react";
import type { Dictionary } from "@/i18n";
import { api, ApiError, type Lesson } from "@/lib/api";
import { Button, Notice } from "./ui";

type Version = "audio" | "light" | "clear";
type Links = Record<Version, string | null> & { expiresAt: string };

/** Data per hour, from ADR 0014. */
const MEGABYTES: Record<Version, string> = { audio: "15", light: "70", clear: "140–230" };
const VERSIONS: Version[] = ["audio", "light", "clear"];
/** How far ahead to load: a whole audio lesson costs little, video is loaded 2 minutes ahead. */
const AHEAD = { audio: 6 * 3600, video: 120 };

/** Plays one lesson. Starts with sound only, the least data. The full player comes with E04. */
export function Player({ t, lesson }: { t: Dictionary; lesson: Pick<Lesson, "id" | "title"> }) {
  const [links, setLinks] = useState<Links | null>(null);
  const [version, setVersion] = useState<Version>("audio");
  const [error, setError] = useState<unknown>(null);
  const [stopped, setStopped] = useState(false);
  /** Where the student is. It lasts when the version or the links change. */
  const place = useRef<Place>({ seconds: 0, playing: false });

  // Links work for 2 hours. After that, or after a failure, new ones continue at the same place.
  const load = useCallback(
    () =>
      api<Links>("POST", `/lessons/${lesson.id}/play`).then(
        (found) => {
          setError(null);
          setStopped(false);
          setLinks(found);
        },
        (problem: unknown) => setError(problem),
      ),
    [lesson.id],
  );
  useEffect(() => void load(), [load]);

  if (error !== null || stopped) {
    const text = error instanceof ApiError && error.code in t.errors ? t.errors[error.code as keyof typeof t.errors] : t.player.failed;
    return (
      <div className="flex flex-col items-start gap-3">
        <Notice kind="error">{text}</Notice>
        <Button look="quiet" onClick={() => void load()}>
          {t.common.retry}
        </Button>
      </div>
    );
  }
  if (!links) return <p role="status">{t.common.loading}</p>;
  const versions = VERSIONS.filter((name) => links[name]);
  return (
    <div className="flex flex-col gap-3">
      <Media
        key={version + links.expiresAt}
        address={links[version]!}
        sound={version === "audio"}
        title={lesson.title}
        placeRef={place}
        onFailure={(refused) => {
          // The link ran out, for example after a long pause.
          if (refused && Date.parse(links.expiresAt) < Date.now()) void load();
          else setStopped(true);
        }}
      />
      {versions.length > 1 && <Versions t={t} versions={versions} value={version} onChange={setVersion} />}
    </div>
  );
}

function Versions({ t, versions, value, onChange }: { t: Dictionary; versions: Version[]; value: Version; onChange: (version: Version) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-2 text-label font-bold">{t.player.version}</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {versions.map((version) => (
          <label
            key={version}
            className="flex min-h-12 cursor-pointer items-center gap-2 rounded-md border border-muted px-3 py-2 text-label has-checked:border-primary has-checked:bg-surface-soft has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
          >
            <input type="radio" name={name} checked={version === value} onChange={() => onChange(version)} className="size-5 shrink-0 accent-primary outline-none" />
            <span>
              <span className="block font-bold">{t.player[version]}</span>
              <span className="block text-small text-muted">{t.player.perHour.replace("{n}", MEGABYTES[version])}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface Place {
  seconds: number;
  playing: boolean;
}

interface MediaProps {
  address: string;
  sound: boolean;
  title: string;
  placeRef: RefObject<Place>;
  onFailure: (refused: boolean) => void;
}

/** One version of a lesson. iPhones play these addresses themselves; other browsers need hls.js, loaded only here. */
function Media({ address, sound, title, placeRef, onFailure }: MediaProps) {
  const element = useRef<HTMLVideoElement>(null);
  const failed = useRef(onFailure);
  useEffect(() => {
    failed.current = onFailure;
  });

  useEffect(() => {
    const media = element.current;
    if (!media) return;
    const from = { ...placeRef.current };
    let hls: Hls | undefined;
    let gone = false;
    const begin = () => {
      if (from.playing) void media.play().catch(() => undefined);
    };
    if ("MediaSource" in window) {
      import("hls.js/light").then(
        ({ default: Player }) => {
          if (gone) return;
          const ahead = sound ? AHEAD.audio : AHEAD.video;
          const player = new Player({ startPosition: from.seconds || -1, maxBufferLength: ahead, maxMaxBufferLength: ahead, maxBufferSize: 0, backBufferLength: 60, capLevelToPlayerSize: false });
          hls = player;
          player.on(Player.Events.ERROR, (_, { fatal, response }) => fatal && failed.current(response?.code === 403));
          player.on(Player.Events.MANIFEST_PARSED, begin);
          player.loadSource(address);
          player.attachMedia(media);
        },
        () => gone || failed.current(false),
      );
    } else {
      media.src = address;
      media.addEventListener(
        "loadedmetadata",
        () => {
          media.currentTime = from.seconds;
          begin();
        },
        { once: true },
      );
    }
    return () => {
      gone = true;
      hls?.destroy();
      media.removeAttribute("src");
    };
  }, [address, sound, placeRef]);

  const shared = {
    controls: true,
    "aria-label": title,
    onTimeUpdate: (event: { currentTarget: HTMLMediaElement }) => {
      // Zero while a new address loads: that is not where the student stopped.
      if (event.currentTarget.currentTime > 0) placeRef.current.seconds = event.currentTarget.currentTime;
    },
    onPlay: () => void (placeRef.current.playing = true),
    // Not when the player goes away because another version was chosen.
    onPause: (event: { currentTarget: HTMLMediaElement }) => event.currentTarget.isConnected && void (placeRef.current.playing = false),
    onError: () => "MediaSource" in window || onFailure(false),
  };
  return sound ? <audio {...shared} ref={element as RefObject<never>} className="w-full" /> : <video {...shared} ref={element} playsInline className="aspect-video w-full rounded-md bg-ink" />;
}
