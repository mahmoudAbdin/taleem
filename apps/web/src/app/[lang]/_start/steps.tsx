"use client";

import { useState } from "react";
import type { HomeTexts } from "@/i18n/home";

const looks = [
  "bg-surface-soft lg:min-h-[190px]",
  "bg-leaf text-on-primary lg:min-h-[260px]",
  "bg-primary text-on-primary lg:min-h-[330px]",
  "bg-accent lg:min-h-[400px]",
];

/** Four steps that climb like the side of a pyramid; on phones they are stacked. */
export function Steps({ h }: { h: HomeTexts["steps"] }) {
  const [who, setWho] = useState<"student" | "teacher">("student");
  const steps = who === "student" ? h.studentSteps : h.teacherSteps;
  return (
    <>
      <div className="mt-5 inline-flex gap-1 rounded-md bg-background p-1">
        {(["student", "teacher"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === who}
            onClick={() => setWho(option)}
            className="min-h-12 rounded-md px-5 font-bold transition-colors aria-pressed:bg-primary aria-pressed:text-on-primary"
          >
            {h[option]}
          </button>
        ))}
      </div>
      <ol key={who} className="mt-6 grid gap-2 lg:mt-0 lg:grid-cols-4 lg:items-end lg:gap-0">
        {steps.map(([title, text], index) => (
          <li key={title} className={`stair flex gap-4 p-5 lg:block lg:p-6 ${looks[index]}`} style={{ animationDelay: `${index * 140}ms` }}>
            <span aria-hidden="true" className="w-8 text-[44px] leading-none font-bold">
              {index + 1}
            </span>
            <div className="lg:mt-4">
              <h3 className="text-title font-bold">{title}</h3>
              <p className="mt-1">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
