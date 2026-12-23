"use client";

import Link from "next/link";
import { type ComponentProps, type ReactNode, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { Dictionary, Locale } from "@/i18n";
import { errorText } from "@/lib/api";
import { LanguageLink } from "./header";
import { Icon, type IconName } from "./icons";
import { Logo } from "./logo";
import { Scenery } from "./scenery";
import { useReady } from "@/lib/hooks";

/** Button looks (DESIGN.md §4 Buttons). `quiet` and `quietOnDark` are the older names of `secondary` and `onDarkSecondary`. */
const buttonLooks = {
  primary: "bg-primary text-on-primary hover:bg-ink",
  secondary: "border border-line bg-surface text-primary hover:border-primary hover:bg-surface-soft",
  quiet: "border border-line bg-surface text-primary hover:border-primary hover:bg-surface-soft",
  ghost: "text-primary hover:bg-surface-soft",
  danger: "bg-error text-on-primary hover:bg-ink",
  dangerGhost: "text-error hover:bg-error-soft",
  onDark: "bg-accent text-ink hover:bg-on-primary",
  onDarkSecondary: "border border-on-primary text-on-primary hover:bg-on-primary hover:text-primary",
  quietOnDark: "border border-on-primary text-on-primary hover:bg-on-primary hover:text-primary",
};
export type ButtonLook = keyof typeof buttonLooks;
const buttonSizes = { md: "min-h-12 px-5", sm: "min-h-10 px-4" };
const buttonShape =
  "inline-flex items-center justify-center gap-2 rounded-md py-2 text-center text-label font-bold transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50";

/** `mirror`: the drawing points a direction (back, forward) and turns around in Arabic. */
type ButtonOptions = { look?: ButtonLook; size?: keyof typeof buttonSizes; icon?: IconName; mirror?: boolean };

export function Button({ look = "primary", size = "md", icon, mirror = false, className = "", children, ...props }: ComponentProps<"button"> & ButtonOptions) {
  return (
    <button type="button" {...props} className={`${buttonShape} ${buttonSizes[size]} ${buttonLooks[look]} ${className}`}>
      {icon && <Icon name={icon} size={20} className={mirror ? "rtl:-scale-x-100" : ""} />}
      {children}
    </button>
  );
}

export function ButtonLink({ look = "primary", size = "md", icon, mirror = false, className = "", children, ...props }: ComponentProps<typeof Link> & ButtonOptions) {
  return (
    <Link {...props} className={`${buttonShape} ${buttonSizes[size]} ${buttonLooks[look]} ${className}`}>
      {icon && <Icon name={icon} size={20} className={mirror ? "rtl:-scale-x-100" : ""} />}
      {children}
    </Link>
  );
}

export function TextLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} className="inline-block py-2 font-bold text-primary underline underline-offset-4" />;
}

/**
 * Entering Taleem (sign up, log in, verify, new password), DESIGN.md §6 Entry. No top bar.
 * From 1024px the screen is split: the form (at most 480px) with the logo and the language link, and a dark green half with the promise and the scenery.
 * Phones: the form full width, then a strip of scenery.
 */
export function EntryPage({ title, text, lang, t, children }: { title: string; text?: string; lang: Locale; t: Dictionary; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-1 flex-col bg-surface lg:grid lg:grid-cols-2">
      <div className="flex flex-1 flex-col px-5 py-4 sm:px-8 lg:py-6">
        <div className="mx-auto flex w-full max-w-[480px] items-center justify-between gap-3">
          <Logo lang={lang} brand={t.brand} />
          <LanguageLink lang={lang} t={t.common} />
        </div>
        <div className="mx-auto w-full max-w-[480px] py-8 lg:my-auto lg:py-12">
          <h1 className="text-[26px] leading-[1.4] font-bold text-primary sm:text-heading">{title}</h1>
          {text && <p className="mt-1 text-muted">{text}</p>}
          <div className="mt-6 flex flex-col gap-5">{children}</div>
        </div>
      </div>
      <aside className="flex flex-col justify-between overflow-hidden bg-primary text-on-primary lg:sticky lg:top-0 lg:h-dvh">
        <div className="max-w-[560px] px-12 pt-24 max-lg:hidden xl:px-16">
          <p className="text-[44px] leading-[1.35] font-bold text-balance">{t.entry.title}</p>
          <ul className="mt-8 flex flex-col gap-4">
            {t.entry.points.map((point) => (
              <li key={point} className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-on-primary/10">
                  <Icon name="check" size={20} className="text-accent" />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <Scenery className="h-20 lg:h-72" />
      </aside>
    </main>
  );
}

/** The way to the other form: "No account yet?" and a secondary button. */
export function OtherWay({ question, href, label }: { question: string; href: string; label: string }) {
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-muted">{question}</p>
      <ButtonLink look="secondary" href={href} className="max-sm:w-full">
        {label}
      </ButtonLink>
    </div>
  );
}

/** The content width of every page (DESIGN.md §3): the full screen up to 1160px, 20px margins on phones, 24px from 1024px. */
export const pageWidth = "mx-auto w-full max-w-[1160px] px-5 lg:px-6";

/** A signed-in screen inside the app shell: its page head, then its content (DESIGN.md §3). */
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={title} />
      {children}
    </div>
  );
}

const modalSizes = { sm: "max-w-[480px] bg-surface", md: "max-w-[560px] bg-surface", lg: "max-w-[840px] bg-background" };

/**
 * A task or a thing over the page (DESIGN.md §4 Modal), so the person never loses their place.
 * The browser's own dialog: it keeps the keyboard inside, closes with Escape and returns focus.
 * A centred block on wide screens, a sheet from the bottom on phones.
 * Its content exists only while open, so every opening starts fresh.
 */
export function Modal({
  open,
  onClose,
  title,
  closeLabel,
  size,
  wide = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  closeLabel: string;
  size?: keyof typeof modalSizes;
  /** The older name of `size="lg"`. */
  wide?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      // A confirm modal inside this one sends its own close event up here: only ours counts.
      onClose={(event) => event.target === event.currentTarget && onClose()}
      // A press on the dimmed area around the block closes it.
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className={`modal m-auto max-h-[90dvh] w-[calc(100%-40px)] overflow-y-auto rounded-lg p-0 text-start text-ink shadow-raised backdrop:bg-ink/60 max-sm:mb-0 max-sm:max-h-[92dvh] max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none ${
        modalSizes[size ?? (wide ? "lg" : "md")]
      }`}
    >
      {open && (
        <>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
            <h2 id={id} className="min-w-0 text-title font-bold break-words">
              {title}
            </h2>
            <button
              type="button"
              aria-label={closeLabel}
              onClick={onClose}
              className="flex size-11 shrink-0 items-center justify-center rounded-md text-primary transition-colors hover:bg-surface-soft"
            >
              <Icon name="close" />
            </button>
          </div>
          <div className="flex flex-col gap-5 p-5">{children}</div>
        </>
      )}
    </dialog>
  );
}

/** The actions at the bottom of a modal: the main one at the reading end, a danger ghost at the reading start. */
export function ModalFoot({ start, children }: { start?: ReactNode; children?: ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-5 py-3">
      <div className="flex flex-wrap gap-2">{start}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/** "Delete this lesson?" before anything that cannot be undone (DESIGN.md §4 Confirm). */
export function ConfirmModal({
  open,
  onClose,
  title,
  text,
  confirm,
  onConfirm,
  pending,
  error,
  t,
  look = "danger",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  text: ReactNode;
  confirm: string;
  /** `primary` for confirming something that is not a loss (approve, restore). */
  look?: "danger" | "primary";
  onConfirm: () => void;
  pending: boolean;
  error: unknown;
  t: Dictionary;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} closeLabel={t.common.close} size="sm">
      <p>{text}</p>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      <ModalFoot>
        <Button look="secondary" onClick={onClose}>
          {t.common.cancel}
        </Button>
        <Button look={look} disabled={pending} onClick={onConfirm}>
          {pending ? t.common.loading : confirm}
        </Button>
      </ModalFoot>
    </Modal>
  );
}

/** What opens a signed-in screen (DESIGN.md §3 Page head): trail, title with its badge, meta line, actions. */
export function PageHead({
  title,
  text,
  trail,
  badge,
  children,
}: {
  title: ReactNode;
  text?: ReactNode;
  trail?: [href: string, label: string][];
  badge?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      {trail && trail.length > 0 && (
        <nav aria-label={trail.map(([, label]) => label).join(" / ")} className="flex flex-wrap items-center gap-2 text-small text-muted">
          {trail.map(([href, label]) => (
            <span key={href} className="flex items-center gap-2">
              <Link href={href} className="font-bold text-primary underline-offset-4 hover:underline">
                <bdi>{label}</bdi>
              </Link>
              <span aria-hidden="true">/</span>
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[26px] leading-[1.4] font-bold break-words text-primary sm:text-heading">{title}</h1>
            {badge}
          </div>
          {text && <p className="text-muted">{text}</p>}
        </div>
        {children && <div className="flex flex-wrap gap-3 max-sm:w-full max-sm:[&>*]:flex-1">{children}</div>}
      </div>
    </div>
  );
}

/** A white card (DESIGN.md §3): an optional head with its title and actions, then the content. */
export function Card({ title, actions, id, className = "", children }: { title?: ReactNode; actions?: ReactNode; id?: string; className?: string; children: ReactNode }) {
  const headId = useId();
  return (
    <section aria-labelledby={title ? headId : undefined} id={id} className={`flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:p-5 ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {title && (
            <h2 id={headId} className="text-title font-bold">
              {title}
            </h2>
          )}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/** The older name of a card with a title. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return <Card title={title}>{children}</Card>;
}

const badgeTones = {
  success: "bg-leaf text-on-primary",
  neutral: "bg-surface-soft text-primary",
  waiting: "bg-accent text-ink",
  danger: "bg-error-soft text-error",
  free: "bg-accent text-ink",
};
export type BadgeTone = keyof typeof badgeTones;

/** A state in a word (DESIGN.md §4 Badge). `solid`: on a picture, where soft tones turn white. */
export function Badge({ tone, solid = false, children }: { tone: BadgeTone; solid?: boolean; children: ReactNode }) {
  const look = solid && (tone === "neutral" || tone === "danger") ? `bg-surface ${tone === "danger" ? "text-error" : "text-primary"}` : badgeTones[tone];
  return <span className={`inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-small font-bold whitespace-nowrap ${look}`}>{children}</span>;
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error" | "success"; children: ReactNode }) {
  return kind === "error" ? (
    <div role="alert" className="rounded-md border-s-4 border-error bg-error-soft px-4 py-3 text-error">
      {children}
    </div>
  ) : (
    <div role="status" className={`rounded-md border-s-4 bg-surface-soft px-4 py-3 ${kind === "success" ? "border-leaf" : "border-primary"}`}>
      {children}
    </div>
  );
}

/** When there is nothing yet (DESIGN.md §4 Empty state): a drawing, a title, a sentence and the button that makes the first one. */
export function EmptyState({ icon, title, text, children }: { icon: IconName; title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <span className="flex size-16 items-center justify-center rounded-lg bg-surface-soft text-primary">
        <Icon name={icon} size={32} />
      </span>
      <h2 className="text-title font-bold">{title}</h2>
      {text && <p className="max-w-[46ch] text-muted">{text}</p>}
      {children && <div className="mt-2 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

/** A grey block in the shape of what is coming. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton block rounded-md bg-surface-soft ${className}`} />;
}

/** A few rows while a list loads. */
export function SkeletonRows({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-12 shrink-0" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** A line in a settings card: its name and value, and a ghost button that opens a modal. */
export function SettingRow({ label, value, action }: { label: string; value: ReactNode; action: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="text-small text-muted">{label}</p>
        <div className="break-words">{value}</div>
      </div>
      <div className="shrink-0">{action}</div>
    </div>
  );
}

/** An 8px bar with its words (DESIGN.md §4 Progress). */
export function ProgressBar({ value, label, text }: { value: number; label: string; text?: ReactNode }) {
  const percent = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="flex flex-col gap-1">
      <div role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-2 overflow-hidden rounded-sm bg-surface-soft">
        <div className="h-full rounded-sm bg-leaf transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      {text && <p className="text-small text-muted">{text}</p>}
    </div>
  );
}

/** Filter buttons above a list (DESIGN.md §4 Lists). */
export function Filters<T extends string>({ label, options, value, onChange }: { label: string; options: [value: T, text: string][]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="-mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={`min-h-10 shrink-0 rounded-md border px-4 text-label whitespace-nowrap transition-colors ${
            option === value ? "border-primary bg-primary text-on-primary" : "border-line bg-surface font-normal text-primary hover:border-primary"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export type View = "grid" | "list";

const viewListeners = new Set<() => void>();

/** Grid or list, remembered by the browser under `storageKey` (the server always draws the grid). */
export function useView(storageKey: string) {
  const view = useSyncExternalStore(
    (listener) => {
      viewListeners.add(listener);
      return () => viewListeners.delete(listener);
    },
    (): View => (localStorage.getItem(storageKey) === "list" ? "list" : "grid"),
    (): View => "grid",
  );
  return [
    view,
    (next: View) => {
      localStorage.setItem(storageKey, next);
      viewListeners.forEach((listener) => listener());
    },
  ] as const;
}

export function ViewSwitch({ value, onChange, labels }: { value: View; onChange: (view: View) => void; labels: { views: string; grid: string; list: string } }) {
  return (
    <div role="group" aria-label={labels.views} className="flex rounded-md border border-line bg-surface p-1">
      {(["grid", "list"] as const).map((view) => (
        <button
          key={view}
          type="button"
          aria-pressed={value === view}
          onClick={() => onChange(view)}
          className={`flex min-h-9 items-center gap-2 rounded-sm px-3 text-label transition-colors ${value === view ? "bg-primary text-on-primary" : "font-normal text-primary hover:bg-surface-soft"}`}
        >
          <Icon name={view} size={20} />
          <span className="max-sm:sr-only">{labels[view]}</span>
        </button>
      ))}
    </div>
  );
}

/** Our own file choice in the page's language, with dropping (DESIGN.md §4 Forms). The input keeps `name`, so the form reads it. */
export function FilePicker({
  label,
  choose,
  hint,
  accept,
  name = "file",
  required,
  onPick,
}: {
  label: string;
  choose: string;
  hint?: string;
  accept: string;
  name?: string;
  required?: boolean;
  onPick?: (file: File | null) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const pick = (picked: File | null) => {
    setFile(picked);
    onPick?.(picked);
  };
  return (
    <div className="flex flex-col gap-2">
      <span className="text-label font-bold">{label}</span>
      <label
        htmlFor={id}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          const dropped = event.dataTransfer.files;
          if (dropped.length > 0 && input.current) {
            input.current.files = dropped;
            pick(dropped[0]);
          }
        }}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-md border-2 border-dashed px-4 py-6 text-center transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${
          over ? "border-primary bg-surface-soft" : "border-line hover:border-primary hover:bg-background"
        }`}
      >
        <input
          ref={input}
          id={id}
          type="file"
          name={name}
          required={required}
          accept={accept}
          aria-describedby={hint ? `${id}-help` : undefined}
          className="sr-only"
          onChange={(event) => pick(event.target.files?.[0] ?? null)}
        />
        <Icon name="upload" size={32} className="text-primary" />
        {file ? (
          <span className="flex flex-col">
            <bdi className="font-bold break-all">{file.name}</bdi>
            <span className="text-small text-muted" dir="ltr">
              {(file.size / 1024 ** 2).toFixed(1)} MB
            </span>
          </span>
        ) : (
          <span className="font-bold text-primary">{choose}</span>
        )}
      </label>
      {hint && (
        <p id={`${id}-help`} className="text-small text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Messages after something worked (DESIGN.md §4 Toast). Call `toast("Saved")` from anywhere; `Toaster` in the layout shows them. */
export function toast(text: string) {
  window.dispatchEvent(new CustomEvent("taleem:toast", { detail: text }));
}

export function Toaster() {
  const [items, setItems] = useState<{ id: number; text: string }[]>([]);
  useEffect(() => {
    let next = 0;
    const show = (event: Event) => {
      const id = next++;
      setItems((all) => [...all.slice(-2), { id, text: (event as CustomEvent<string>).detail }]);
      setTimeout(() => setItems((all) => all.filter((item) => item.id !== id)), 4000);
    };
    window.addEventListener("taleem:toast", show);
    return () => window.removeEventListener("taleem:toast", show);
  }, []);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex flex-col items-center gap-2 px-5">
      {items.map((item) => (
        <p key={item.id} className="toast flex items-center gap-2 rounded-lg bg-ink px-4 py-3 text-on-primary shadow-raised">
          <Icon name="check" size={20} className="text-accent" />
          {item.text}
        </p>
      ))}
    </div>
  );
}

/** Disabled until the page's code has loaded, so a password never leaves in a plain form post. */
export function Form({
  onSubmit,
  submit,
  pending,
  error,
  t,
  children,
}: {
  onSubmit: (values: Record<string, string>, form: HTMLFormElement) => void;
  submit: string;
  pending: boolean;
  error: unknown;
  t: Dictionary;
  children: ReactNode;
}) {
  const ready = useReady();
  return (
    <form
      method="post"
      noValidate
      // Fields stay a readable width on wide pages, and fill the screen on phones.
      className="flex w-full max-w-[640px] flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const invalid = [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea")].filter((input) => !input.checkValidity());
        // Each field shows its own message (see Field); go to the first one.
        if (invalid.length > 0) return invalid[0].focus();
        if (!pending) onSubmit(Object.fromEntries(new FormData(form)) as Record<string, string>, form);
      }}
    >
      {children}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      <Button type="submit" disabled={!ready || pending} className="min-h-[52px]">
        {pending ? t.common.loading : submit}
      </Button>
    </form>
  );
}

const inputLook =
  "min-h-[52px] w-full rounded-md border bg-surface px-4 text-body placeholder:text-muted focus-visible:border-primary focus-visible:outline-offset-0";

export function Field({
  label,
  hint,
  t,
  type = "text",
  className = "",
  ...props
}: ComponentProps<"input"> & { label: string; hint?: string; t: Dictionary }) {
  const id = useId();
  const [problem, setProblem] = useState("");
  const [shown, setShown] = useState(false);
  const password = type === "password";
  // Emails, passwords and codes are typed left to right, also in Arabic.
  const leftToRight = password || type === "email" || props.inputMode === "numeric";
  const check = (input: HTMLInputElement) => {
    const { valueMissing, valid } = input.validity;
    return valid ? "" : valueMissing ? t.errors.required : type === "email" ? t.errors.invalid_email : t.errors.invalid_input;
  };
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-label font-bold">
        {label}
      </label>
      <div className="relative">
        <input
          required
          placeholder={type === "email" ? "name@example.com" : undefined}
          dir={leftToRight ? "ltr" : undefined}
          {...props}
          id={id}
          type={password && shown ? "text" : type}
          aria-invalid={problem !== ""}
          aria-describedby={`${id}-help`}
          onInvalid={(event) => setProblem(check(event.currentTarget))}
          onChange={(event) => {
            if (problem) setProblem(check(event.currentTarget));
            props.onChange?.(event);
          }}
          className={`${inputLook} ${problem ? "border-error" : "border-muted"} ${password ? "pr-14" : ""} ${className}`}
        />
        {password && (
          <button
            type="button"
            aria-label={shown ? t.common.hidePassword : t.common.showPassword}
            onClick={() => setShown(!shown)}
            className="absolute inset-y-0 right-0 flex w-13 items-center justify-center rounded-md text-primary"
          >
            <Icon name={shown ? "hidden" : "shown"} />
          </button>
        )}
      </div>
      <Help id={id} problem={problem} hint={hint} />
    </div>
  );
}

function Help({ id, problem, hint }: { id: string; problem?: string; hint?: string }) {
  return (
    <p id={`${id}-help`} className={`flex items-start gap-2 text-small empty:hidden ${problem ? "font-bold text-error" : "text-muted"}`}>
      {problem && <Icon name="alert" size={20} />}
      {problem || hint}
    </p>
  );
}

/** One of many, such as a subject. */
export function Select({ label, hint, options, ...props }: ComponentProps<"select"> & { label: string; hint?: string; options: [value: string, label: string][] }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-label font-bold">
        {label}
      </label>
      <select {...props} id={id} aria-describedby={`${id}-help`} className={`${inputLook} border-muted`}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
      <Help id={id} hint={hint} />
    </div>
  );
}

/** A square button with a drawing. `label` says what it does. */
export function IconButton({ label, icon, className = "", ...props }: Omit<ComponentProps<"button">, "children"> & { label: string; icon: IconName }) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className={`flex size-11 shrink-0 items-center justify-center rounded-md text-primary transition-colors hover:bg-surface-soft disabled:pointer-events-none disabled:opacity-40 ${className}`}
    >
      <Icon name={icon} />
    </button>
  );
}

/** A longer text. It grows with what is written in browsers that support it. */
export function TextArea({ label, hint, className = "", ...props }: ComponentProps<"textarea"> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-label font-bold">
        {label}
      </label>
      <textarea rows={6} {...props} id={id} aria-describedby={`${id}-help`} className={`${inputLook} field-sizing-content min-h-40! border-muted py-3 ${className}`} />
      <Help id={id} hint={hint} />
    </div>
  );
}

export function CodeField({ t, name = "code" }: { t: Dictionary; name?: string }) {
  return (
    <Field
      t={t}
      name={name}
      label={t.fields.code}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="\s*([0-9٠-٩۰-۹][\s\-]*){6}"
      maxLength={12}
      className="text-center text-title font-bold tracking-[0.3em]"
    />
  );
}

type Option<T> = [value: T, label: string, more?: { icon: IconName; text: string }];

/** Large choices, one of which is always picked. With `more`, each one has a drawing and a line of explanation. */
export function Choice<T extends string>({ legend, name, options, value }: { legend: string; name: string; options: Option<T>[]; value: T }) {
  return (
    <fieldset>
      <legend className="mb-2 text-label font-bold">{legend}</legend>
      <div className="grid grid-cols-2 gap-3">
        {options.map(([option, label, more]) => (
          <label
            key={option}
            className={`relative flex min-h-[52px] cursor-pointer gap-2 rounded-md border border-muted bg-surface px-4 py-3 text-label transition-colors hover:border-primary has-checked:border-primary has-checked:bg-surface-soft has-checked:font-bold has-checked:inset-ring has-checked:inset-ring-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${
              more ? "flex-col" : "items-center"
            }`}
          >
            <input type="radio" name={name} value={option} defaultChecked={option === value} className={`size-5 shrink-0 accent-primary outline-none ${more ? "absolute end-3 top-3" : ""}`} />
            {more ? (
              <>
                <Icon name={more.icon} size={32} className="text-primary" />
                <span>
                  <span className="block text-body font-bold">{label}</span>
                  <span className="block text-small font-normal text-muted">{more.text}</span>
                </span>
              </>
            ) : (
              label
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Problem({ error, t, retry }: { error: unknown; t: Dictionary; retry: () => void }) {
  return (
    <>
      <Notice kind="error">{errorText(error, t.errors)}</Notice>
      <Button look="secondary" onClick={retry} className="self-start">
        {t.common.retry}
      </Button>
    </>
  );
}
