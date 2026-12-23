import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";
import type { HomeTexts } from "@/i18n/home";

function Tile({ title, text, look, children }: { title: string; text: string; look: string; children: ReactNode }) {
  // overflow-clip, not hidden: a hidden one would become the scroller that the scroll-driven drawings follow.
  return (
    <li className={`reveal flex flex-col justify-between gap-6 overflow-clip rounded-md p-5 md:p-6 ${look}`}>
      <div>
        <h3 className="text-title font-bold">{title}</h3>
        <p className="mt-1">{text}</p>
      </div>
      <div aria-hidden="true">{children}</div>
    </li>
  );
}

const bars = [45, 80, 60, 100, 70, 90, 40, 75, 55, 95, 65, 85, 50, 70];

/** What students get, each with a small moving drawing of the feature. */
export function Features({ h, example }: { h: HomeTexts["students"]; example: string }) {
  return (
    <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-6">
      <Tile title={h.search.title} text={h.search.text} look="bg-surface lg:col-span-4">
        <p className="mb-2 text-small text-muted">{example}</p>
        <div className="flex min-h-13 items-center gap-3 rounded-md border border-muted px-4">
          <Icon name="search" className="text-primary" />
          <span className="typed">{h.search.typed}</span>
        </div>
        <ul className="mt-3 grid gap-3 sm:grid-cols-3">
          {h.search.results.map(([initial, name, subject], index) => (
            <li key={name} className="reveal-late flex items-center gap-3 rounded-md bg-background p-3 sm:flex-col sm:items-start">
              <span className={`flex size-11 shrink-0 items-center justify-center rounded-sm text-title font-bold ${["bg-accent", "bg-leaf text-on-primary", "bg-primary text-on-primary"][index]}`}>
                {initial}
              </span>
              <span>
                <b className="block">{name}</b>
                <span className="text-small text-muted">{subject}</span>
              </span>
            </li>
          ))}
        </ul>
      </Tile>
      <Tile title={h.free.title} text={h.free.text} look="bg-accent lg:col-span-2">
        <div className="flex justify-center py-6">
          <span className="ring-out relative flex size-28 items-center justify-center rounded-full bg-primary">
            <svg width="44" height="44" viewBox="0 0 20 20" className="relative">
              <path d="M5 2.500 17 10 5 17.500Z" fill="#FFFFFF" />
            </svg>
          </span>
        </div>
      </Tile>
      <Tile title={h.listen.title} text={h.listen.text} look="bg-primary text-on-primary lg:col-span-2">
        <div dir="ltr" className="flex h-28 items-end gap-1.5">
          {bars.map((height, index) => (
            <span key={index} className="beat flex-1 bg-accent" style={{ height: `${height}%`, animationDelay: `${index * -230}ms` }} />
          ))}
        </div>
      </Tile>
      <Tile title={h.progress.title} text={h.progress.text} look="bg-surface lg:col-span-2">
        <ul className="flex flex-col gap-3">
          {h.progress.courses.map((course, index) => (
            <li key={course} className="text-small font-bold">
              {course}
              <span className="mt-1 block h-3 bg-surface-soft">
                <span className={`fill block h-full ${index === 0 ? "w-4/5 bg-primary" : index === 1 ? "w-1/2 bg-leaf" : "w-1/4 bg-leaf"}`} />
              </span>
            </li>
          ))}
        </ul>
      </Tile>
      <Tile title={h.verified.title} text={h.verified.text} look="bg-surface-soft lg:col-span-2">
        <svg viewBox="0 0 120 120" className="mx-auto h-32">
          <path d="M60 8 106 25V60C106 86 86 103 60 113 34 103 14 86 14 60V25Z" fill="#0D3B2E" />
          <path d="M39 61 54 76 83 44" fill="none" stroke="#F6C02D" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="draw-in-view" />
        </svg>
      </Tile>
      <Tile title={h.plans.title} text={h.plans.text} look="bg-surface lg:col-span-2">
        <div className="flex flex-col gap-2 font-bold">
          <span className="flex items-center gap-3 rounded-md border border-muted p-4">
            <span className="grid size-8 place-items-center">
              <i className="size-5 bg-leaf" />
            </span>
            {h.plans.one}
          </span>
          <span className="flex items-center gap-3 rounded-md border border-primary bg-surface-soft p-4 inset-ring inset-ring-primary">
            <span className="grid size-8 grid-cols-2 gap-1">
              <i className="bg-accent" />
              <i className="bg-leaf" />
              <i className="bg-leaf" />
              <i className="bg-primary" />
            </span>
            {h.plans.all}
          </span>
        </div>
      </Tile>
      <SmallTile icon="pay" {...h.pay} look="bg-leaf text-on-primary" />
      <SmallTile icon="hidden" {...h.hidden} look="bg-primary text-on-primary" />
    </ul>
  );
}

function SmallTile({ icon, title, text, look }: { icon: IconName; title: string; text: string; look: string }) {
  return (
    <Tile title={title} text={text} look={`lg:col-span-2 ${look}`}>
      <Icon name={icon} size={88} className="float text-accent" />
    </Tile>
  );
}
