"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import type { HomeTexts } from "@/i18n/home";
import { Drawing, type SubjectName } from "./drawings";

/** Pick a subject: its drawing plays on the board. */
export function Subjects({ h }: { h: HomeTexts["subjects"] }) {
  const [picked, setPicked] = useState<SubjectName>("physics");
  const lesson = h.items[picked];
  // The drawing moves only while it is on the screen: these drawings cost work on every frame.
  const board = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.15 });
    if (board.current) observer.observe(board.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_2fr] lg:gap-6">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1">
        {(Object.keys(h.items) as SubjectName[]).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === picked}
            onClick={() => setPicked(name)}
            className="flex min-h-14 items-center gap-3 rounded-md bg-background px-4 text-start font-bold transition-colors hover:bg-surface-soft aria-pressed:bg-accent"
          >
            <Icon name={name} size={28} className="text-primary" />
            {h.items[name].name}
          </button>
        ))}
      </div>
      <div className="flex flex-col overflow-hidden rounded-md bg-primary text-on-primary">
        <div ref={board} className={`flex flex-1 items-center px-4 pt-4 ${seen ? "" : "paused"}`}>
          <Drawing key={picked} subject={picked} labels={h.labels} />
        </div>
        <div aria-live="polite" className="bg-pine p-5">
          <p className="text-title font-bold">{lesson.lesson}</p>
          <p className="mt-1">{lesson.text}</p>
        </div>
      </div>
    </div>
  );
}
