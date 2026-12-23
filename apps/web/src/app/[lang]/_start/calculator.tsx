"use client";

import { useState } from "react";
import type { HomeTexts } from "@/i18n/home";

/** An illustration only: real balances are worked out by the API (E05). No currency, because none is chosen yet. */
export function Calculator({ h }: { h: HomeTexts["teachers"]["calculator"] }) {
  const [price, setPrice] = useState(100);
  const [students, setStudents] = useState(50);
  const format = (value: number) => value.toLocaleString("en");
  const slider = (label: string, value: number, set: (value: number) => void, min: number, max: number, step: number) => (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3">
        <span>{label}</span>
        <b className="text-title">{format(value)}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => set(Number(event.target.value))}
        className="mt-1 h-11 w-full cursor-pointer accent-primary"
      />
    </label>
  );
  return (
    <div className="rounded-md bg-surface p-5 text-ink md:p-6">
      <h3 className="text-title font-bold">{h.title}</h3>
      <div className="mt-4 flex flex-col gap-2">
        {slider(h.price, price, setPrice, 10, 1000, 10)}
        {slider(h.students, students, setStudents, 5, 1000, 5)}
      </div>
      <p className="mt-4 border-t border-surface-soft pt-4">
        {h.result}
        <output className="block text-[56px] leading-[1.2] font-bold text-primary">{format((price * students * 7) / 10)}</output>
      </p>
      <div className="mt-3 grid grid-cols-[7fr_3fr] text-small font-bold">
        <span className="bg-accent px-3 py-2">{h.you}</span>
        <span className="bg-surface-soft px-3 py-2">{h.taleem}</span>
      </div>
      <p className="mt-3 text-small text-muted">{h.note}</p>
    </div>
  );
}
