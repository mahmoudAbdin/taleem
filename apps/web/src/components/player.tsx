"use client";

import type Hls from "hls.js";
import {
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { Dictionary } from "@/i18n";
import { api, ApiError, type Lesson, type LessonProgress } from "@/lib/api";
import {
  chosenVersion,
  keepVersion,
  Place,
  reportPlay,
  type Version,
  VERSIONS,
} from "@/lib/playback";
import { clock } from "./course";
import { AudioControls } from "./audio-controls";
import { Button, Notice, Select } from "./ui";

type Links = Record<Version, string | null> & { expiresAt: string };

/** Data per hour, from ADR 0014. */
const MEGABYTES: Record<Version, string> = {
  audio: "15",
  light: "70",
  clear: "140–230",
};
/** How far ahead to load: a whole audio lesson costs little, video is loaded 2 minutes ahead. */
const AHEAD = { audio: 6 * 3600, video: 120 };
const SPEEDS = ["0.75", "1", "1.25", "1.5", "2"];
const SKIP = 10;
/** New links are asked for this long before the old ones end. */
const RENEW_MS = 10 * 60_000;
/** Waiting longer than this for the internet deserves a word. */
const SLOW_MS = 4000;

interface PlayerProps {
  t: Dictionary;
  lesson: Pick<Lesson, "id" | "title">;
  /** Shown on the phone's lock screen under the title. */
  teacher?: string;
  /** Seconds. Where the student stopped last time. */
  from?: number;
  autoplay?: boolean;
  /** With this, the place is saved to the student's account. */
  onSaved?: (progress: LessonProgress) => void;
  next?: { title: string; open: () => void };
}

/** Plays one lesson: sound only at first, or the version chosen last on this device. */
export function Player({
  t,
  lesson,
  teacher,
  from = 0,
  autoplay = false,
  onSaved,
  next,
}: PlayerProps) {
  const [links, setLinks] = useState<Links | null>(null);
  /** Rises when the player must start again with new links. */
  const [round, setRound] = useState(0);
  const [wanted, setWanted] = useState(chosenVersion);
  const [speed, setSpeed] = useState("1");
  const [error, setError] = useState<unknown>(null);
  const [stopped, setStopped] = useState(false);
  const [slow, setSlow] = useState(false);
  const [ended, setEnded] = useState(false);
  /** Zero once the student chose to start again. */
  const [resumed, setResumed] = useState(from);
  const [place] = useState(() => new Place(lesson.id, from, autoplay, onSaved));
  const [start] = useState(() => new StartWatch(autoplay));
  const media = useRef<HTMLMediaElement>(null);

  // Also after a failure: new links continue at the same place.
  const load = useCallback(
    () =>
      api<Links>("POST", `/lessons/${lesson.id}/play`).then(
        (found) => {
          setError(null);
          setStopped(false);
          setLinks(found);
          setRound((n) => n + 1);
        },
        (problem: unknown) => {
          setError(problem);
          // Not when the API says no, for example to a paid lesson.
          if (
            problem instanceof ApiError &&
            (problem.status === 0 || problem.status >= 500)
          )
            start.failed(chosenVersion());
        },
      ),
    [lesson.id, start],
  );
  useEffect(() => void load(), [load]);
  useEffect(() => place.watch(), [place]);

  // hls.js takes new links while playing. iPhones can't, so they start again when the old ones end.
  useEffect(() => {
    if (!links || !("MediaSource" in window)) return;
    const renew = () =>
      void api<Links>("POST", `/lessons/${lesson.id}/play`).then(
        setLinks,
        () => undefined,
      );
    const timer = setTimeout(
      renew,
      Math.max(60_000, Date.parse(links.expiresAt) - Date.now() - RENEW_MS),
    );
    return () => clearTimeout(timer);
  }, [links, lesson.id]);

  const broken = error !== null || stopped;
  useEffect(() => {
    if (!broken) return;
    const again = () => void load();
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [broken, load]);

  if (broken) {
    const text =
      error instanceof ApiError && error.code in t.errors
        ? t.errors[error.code as keyof typeof t.errors]
        : t.player.failed;
    return (
      <div className="flex flex-col items-start gap-3">
        <Notice kind="error">{text}</Notice>
        <Button look="secondary" onClick={() => void load()}>
          {t.common.retry}
        </Button>
      </div>
    );
  }
  if (!links) return <PlayerLoading t={t} />;
  const versions = VERSIONS.filter((name) => links[name]);
  // A lesson without the wanted version plays the next smaller one.
  const version =
    versions.findLast(
      (name) => VERSIONS.indexOf(name) <= VERSIONS.indexOf(wanted),
    ) ?? "audio";
  const choose = (chosen: Version) => {
    setSlow(false);
    setWanted(chosen);
    keepVersion(chosen);
  };
  const jump = (seconds: number) => {
    const element = media.current;
    if (element)
      element.currentTime = Math.max(
        0,
        Math.min(element.duration || Infinity, element.currentTime + seconds),
      );
  };
  return (
    <div className="flex flex-col gap-3">
      <Media
        key={`${version} ${round}`}
        address={links[version]!}
        sound={version === "audio"}
        title={lesson.title}
        teacher={teacher}
        speed={Number(speed)}
        place={place}
        elementRef={media}
        onPress={() => {
          start.pressed();
          setEnded(false);
        }}
        onBlocked={() => start.reset()}
        onStarted={() => {
          start.started(version);
          setSlow(false);
        }}
        onSlow={() => setSlow(true)}
        onEnded={() => setEnded(true)}
        onFailure={() => {
          start.failed(version);
          setSlow(false);
          setStopped(true);
        }}
        onExpired={() => void load()}
      />
      {slow && (
        <div role="status" className="flex flex-col items-start gap-3">
          <Notice>{t.player.slow}</Notice>
          {version !== "audio" && (
            <Button look="secondary" onClick={() => choose("audio")}>
              {t.player.soundOnly}
            </Button>
          )}
        </div>
      )}
      {ended && (
        <div role="status" className="flex flex-col items-start gap-3">
          <Notice>{t.player.ended}</Notice>
          {next && (
            <Button onClick={next.open}>
              {t.player.next.replace("{title}", next.title)}
            </Button>
          )}
        </div>
      )}
      {resumed > 0 && !ended && (
        <p className="flex flex-wrap items-center gap-x-3 text-label">
          <span>{t.player.from.replace("{time}", clock(resumed))}</span>
          <button
            type="button"
            className="min-h-12 font-bold text-primary underline underline-offset-4"
            onClick={() => {
              setResumed(0);
              jump(-Infinity);
            }}
          >
            {t.player.restart}
          </button>
        </p>
      )}
      {version === "audio" && (
        <AudioControls
          key={`controls ${version} ${round}`}
          t={t}
          title={lesson.title}
          media={media}
          speed={speed}
          onSpeed={setSpeed}
        />
      )}
      {versions.length > 1 && (
        <Versions t={t} versions={versions} value={version} onChange={choose} />
      )}
      {version !== "audio" && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Button look="secondary" onClick={() => jump(-SKIP)}>
              {t.player.back}
            </Button>
            <Button look="secondary" onClick={() => jump(SKIP)}>
              {t.player.forward}
            </Button>
          </div>
          <Select
            label={t.player.speed}
            value={speed}
            onChange={(event) => setSpeed(event.target.value)}
            options={SPEEDS.map((value) => [
              value,
              value === "1" ? t.player.normal : `${value}×`,
            ])}
          />
        </>
      )}
    </div>
  );
}

/** About as high as the player, so the page doesn't jump. */
export const PlayerLoading = ({ t }: { t: Dictionary }) => (
  <p role="status" className="min-h-[420px]">
    {t.common.loading}
  </p>
);

/** Measures from pressing play to the first sound, and reports it once per opened lesson. */
class StartWatch {
  private since: number | null;
  private done = false;

  constructor(running: boolean) {
    this.since = running ? performance.now() : null;
  }
  pressed() {
    this.since ??= performance.now();
  }
  /** The browser refused to play by itself: wait for the student. */
  reset() {
    this.since = null;
  }
  started(version: Version) {
    if (!this.done && this.since !== null)
      reportPlay(version, performance.now() - this.since);
    this.done = true;
  }
  failed(version: Version) {
    if (!this.done) reportPlay(version, null);
    this.done = true;
  }
}

function Versions({
  t,
  versions,
  value,
  onChange,
}: {
  t: Dictionary;
  versions: Version[];
  value: Version;
  onChange: (version: Version) => void;
}) {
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
            <input
              type="radio"
              name={name}
              checked={version === value}
              onChange={() => onChange(version)}
              className="size-5 shrink-0 accent-primary outline-none"
            />
            <span>
              <span className="block font-bold">{t.player[version]}</span>
              <span className="block text-small text-muted">
                {t.player.perHour.replace("{n}", MEGABYTES[version])}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface MediaProps {
  /** Its token may be renewed while playing. Anything else needs a new `key`. */
  address: string;
  sound: boolean;
  title: string;
  teacher?: string;
  speed: number;
  place: Place;
  elementRef: RefObject<HTMLMediaElement | null>;
  onPress: () => void;
  onBlocked: () => void;
  onStarted: () => void;
  onSlow: () => void;
  onEnded: () => void;
  onFailure: () => void;
  onExpired: () => void;
}

const TOKEN = /\/(\d{10})\.[\w-]{43}\//;
const expired = (address: string) =>
  Number(TOKEN.exec(address)?.[1]) * 1000 < Date.now();

/** One version of a lesson. iPhones play these addresses themselves; other browsers need hls.js, loaded only here. */
function Media(props: MediaProps) {
  const { sound, title, teacher, speed, place, elementRef } = props;
  const [address] = useState(props.address);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const media = elementRef.current;
    if (!media) return;
    const { seconds, playing } = place;
    let hls: Hls | undefined;
    let gone = false;
    const begin = () => {
      if (playing) media.play().catch(() => gone || latest.current.onBlocked());
    };
    const fail = () => {
      if (gone) return;
      if (expired("MediaSource" in window ? latest.current.address : address))
        latest.current.onExpired();
      else latest.current.onFailure();
    };
    const errored = () => media.error && fail();
    if ("MediaSource" in window) {
      import("hls.js/light").then(({ default: Player }) => {
        if (gone) return;
        const ahead = sound ? AHEAD.audio : AHEAD.video;
        const { default: patience } = Player.DefaultConfig.fragLoadPolicy;
        const player = new Player({
          startPosition: seconds || -1,
          maxBufferLength: ahead,
          maxMaxBufferLength: ahead,
          maxBufferSize: 0,
          // Going back in a sound lesson costs no data: everything stays.
          backBufferLength: sound ? Infinity : 60,
          capLevelToPlayerSize: false,
          // About two minutes of patience before giving up on a piece.
          fragLoadPolicy: {
            default: {
              ...patience,
              maxTimeToFirstByteMs: 20_000,
              errorRetry: {
                maxNumRetry: 10,
                retryDelayMs: 1000,
                maxRetryDelayMs: 15_000,
              },
            },
          },
          xhrSetup: (request, url) => {
            const token = TOKEN.exec(latest.current.address)?.[0];
            request.open("GET", token ? url.replace(TOKEN, token) : url);
          },
        });
        hls = player;
        player.on(Player.Events.ERROR, (_, { fatal }) => fatal && fail());
        player.on(Player.Events.MANIFEST_PARSED, begin);
        player.loadSource(address);
        player.attachMedia(media);
      }, fail);
    } else {
      media.addEventListener("error", errored);
      media.src = address;
      media.addEventListener(
        "loadedmetadata",
        () => {
          media.currentTime = seconds;
          begin();
        },
        { once: true },
      );
    }
    return () => {
      gone = true;
      media.removeEventListener("error", errored);
      hls?.destroy();
      media.removeAttribute("src");
    };
  }, [address, sound, place, elementRef]);

  useEffect(() => {
    const media = elementRef.current;
    if (media) media.defaultPlaybackRate = media.playbackRate = speed;
  }, [speed, elementRef]);

  // Waiting for the internet, longer than a moment.
  useEffect(() => {
    const media = elementRef.current;
    if (!media) return;
    let timer: ReturnType<typeof setTimeout>;
    const calm = () => clearTimeout(timer);
    const wait = () => {
      calm();
      timer = setTimeout(
        () => !media.paused && latest.current.onSlow(),
        SLOW_MS,
      );
    };
    media.addEventListener("waiting", wait);
    media.addEventListener("playing", calm);
    media.addEventListener("pause", calm);
    return () => {
      calm();
      media.removeEventListener("waiting", wait);
      media.removeEventListener("playing", calm);
      media.removeEventListener("pause", calm);
    };
  }, [elementRef]);

  // The phone's lock screen and headphone buttons.
  useEffect(() => {
    const media = elementRef.current;
    const session = "mediaSession" in navigator ? navigator.mediaSession : null;
    if (!media || !session) return;
    session.metadata = new MediaMetadata({ title, artist: teacher });
    session.setActionHandler(
      "seekbackward",
      () => void (media.currentTime -= SKIP),
    );
    session.setActionHandler(
      "seekforward",
      () => void (media.currentTime += SKIP),
    );
    return () => {
      session.metadata = null;
      session.setActionHandler("seekbackward", null);
      session.setActionHandler("seekforward", null);
    };
  }, [title, teacher, elementRef]);

  type Moment = { currentTarget: HTMLMediaElement };
  const shared = {
    // Sound lessons use AudioControls; videos keep the browser's own controls.
    controls: !sound,
    "aria-label": title,
    onTimeUpdate: (event: Moment) =>
      place.moved(event.currentTarget.currentTime),
    onSeeked: (event: Moment) => place.moved(event.currentTarget.currentTime),
    onPlay: () => {
      place.played(true);
      props.onPress();
    },
    onPlaying: props.onStarted,
    // Not when the player goes away because another version was chosen.
    onPause: (event: Moment) =>
      event.currentTarget.isConnected && place.played(false),
    onEnded: props.onEnded,
  };
  return sound ? (
    <audio
      {...shared}
      ref={elementRef as RefObject<never>}
      className="w-full"
    />
  ) : (
    <video
      {...shared}
      ref={elementRef as RefObject<never>}
      playsInline
      className="aspect-video w-full rounded-md bg-ink"
    />
  );
}
