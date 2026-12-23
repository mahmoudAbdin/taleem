import { Icon, type IconName } from "@/components/icons";
import type { HomeTexts } from "@/i18n/home";

const tiles: [name: IconName, place: string, look: string][] = [
  ["physics", "left-[2%] top-[14%]", "bg-on-primary text-primary"],
  ["maths", "right-[4%] top-[4%]", "bg-leaf text-on-primary"],
  ["chemistry", "left-[9%] top-[46%]", "bg-leaf text-on-primary"],
  ["geography", "right-[0%] top-[36%]", "bg-on-primary text-primary"],
  ["arabic", "right-0 top-[64%] lg:right-[9%]", "bg-accent text-ink"],
];

/** A phone playing a lesson in front of the rising sun, with the subjects around it. A drawing, so it is hidden from screen readers.
 * Every moving part is a whole layer (`smooth`), so the browser slides finished pictures and never redraws them. */
export function HeroDrawing({ h }: { h: HomeTexts }) {
  const { lesson } = h;
  return (
    <div aria-hidden="true" className="relative mx-auto h-[430px] w-full max-w-[500px] self-end lg:h-[600px]">
      <div className="sunrise smooth absolute top-[9%] left-1/2 -ml-[170px] size-[340px] rounded-full bg-accent lg:-ml-[210px] lg:size-[420px]" />
      <div className="sunrise smooth absolute top-[4%] left-1/2 -ml-[125px] w-[250px] rounded-[32px] border-[7px] border-ink bg-surface text-ink lg:-ml-[145px] lg:w-[290px]">
        <div className="overflow-hidden rounded-[25px]">
          <div className="bg-pine px-4 pt-5 pb-4 text-on-primary">
            <div dir="ltr" className="relative overflow-hidden">
              <svg viewBox="0 0 240 110" className="block w-full">
                <path d="M0 55H240" stroke="#FFFFFF" strokeOpacity=".4" strokeDasharray="3 6" />
              </svg>
              {/* Five waves wide, showing four: sliding by exactly one wave repeats without a jump. */}
              <svg viewBox="0 0 300 110" className="wave smooth absolute inset-y-0 left-0 h-full w-[125%] max-w-none">
                <path d="M-30 55q15 70 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0" fill="none" stroke="#F6C02D" strokeWidth="5" />
              </svg>
            </div>
            <div dir="ltr" className="mt-3 flex items-center gap-3">
              <svg width="16" height="16" viewBox="0 0 16 16">
                <path d="M3 1.500h3.500v13H3ZM9.500 1.500H13v13H9.500Z" fill="#FFFFFF" />
              </svg>
              <span className="h-1 flex-1 bg-on-primary/30">
                <span className="playing smooth block h-full w-3/5 bg-accent" />
              </span>
            </div>
          </div>
          <div className="p-4 pb-24">
            <p className="text-small text-muted">
              {h.example} · {lesson.subject}
            </p>
            <p className="text-title leading-tight font-bold">{lesson.title}</p>
            <p className="text-small">{lesson.teacher}</p>
            <ul className="mt-3 flex flex-col gap-2 text-small">
              {lesson.list.map((name, index) => (
                <li key={name} className={`flex items-center justify-between gap-2 rounded-md px-3 py-2.5 ${index === 0 ? "bg-surface-soft font-bold" : "bg-background"}`}>
                  {name}
                  {index === 0 && <span className="rounded-sm bg-accent px-2">{lesson.free}</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      {tiles.map(([name, place, look], index) => (
        <span key={name} className={`absolute ${place}`}>
          <span className="pop smooth block" style={{ animationDelay: `${700 + index * 130}ms` }}>
            <span className={`float smooth flex size-14 items-center justify-center rounded-md lg:size-[76px] ${look}`} style={{ animationDelay: `${index * -900}ms` }}>
              <Icon name={name} size={36} />
            </span>
          </span>
        </span>
      ))}
    </div>
  );
}
