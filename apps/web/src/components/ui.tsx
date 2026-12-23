"use client";

import Link from "next/link";
import { type ComponentProps, type ReactNode, useEffect, useId, useRef, useState } from "react";
import type { Dictionary, Locale } from "@/i18n";
import { errorText } from "@/lib/api";
import { LanguageLink } from "./header";
import { Icon, type IconName } from "./icons";
import { Logo } from "./logo";
import { Scenery } from "./scenery";
import { useReady } from "@/lib/hooks";

const buttonLooks = {
  primary: "bg-primary text-on-primary hover:bg-ink",
  onDark: "bg-accent text-ink hover:bg-on-primary",
  quiet: "border border-muted bg-surface text-primary hover:border-primary hover:bg-surface-soft",
  quietOnDark: "border border-on-primary text-on-primary hover:bg-on-primary hover:text-primary",
};
const buttonShape =
  "inline-flex min-h-12 items-center justify-center rounded-md px-5 py-2 text-center text-label font-bold transition-colors disabled:pointer-events-none disabled:opacity-60";

export function Button({ look = "primary", className = "", ...props }: ComponentProps<"button"> & { look?: keyof typeof buttonLooks }) {
  return <button type="button" {...props} className={`${buttonShape} ${buttonLooks[look]} ${className}`} />;
}

export function ButtonLink({ look = "primary", className = "", ...props }: ComponentProps<typeof Link> & { look?: keyof typeof buttonLooks }) {
  return <Link {...props} className={`${buttonShape} ${buttonLooks[look]} ${className}`} />;
}

export function TextLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} className="inline-block py-2 font-bold text-primary underline underline-offset-4" />;
}

/** Entering Taleem (sign up, log in, verify, new password): logo and form on white, beside the brand's scenery on wide screens. */
export function EntryPage({ title, text, lang, t, children }: { title: string; text?: string; lang: Locale; t: Dictionary; children: ReactNode }) {
  return (
    <main className="flex flex-1 flex-col bg-surface lg:grid lg:grid-cols-2">
      <div className="mx-auto w-full max-w-[480px] flex-1 px-5 py-5 lg:py-10">
        <div className="flex items-center justify-between">
          <Logo lang={lang} brand={t.brand} />
          <LanguageLink lang={lang} t={t.common} />
        </div>
        <h1 className="mt-8 text-heading font-bold text-primary lg:mt-12">{title}</h1>
        {text && <p className="mt-1 text-muted">{text}</p>}
        <div className="mt-6 flex flex-col gap-5">{children}</div>
      </div>
      <aside className="flex flex-col justify-between bg-primary text-on-primary max-lg:mt-8">
        <div className="max-w-[560px] px-12 pt-24 max-lg:hidden">
          <p className="text-[44px] leading-[1.35] font-bold text-balance">{t.entry.title}</p>
          <ul className="mt-6 flex flex-col gap-3">
            {t.entry.points.map((point) => (
              <li key={point} className="flex items-center gap-3">
                <Icon name="check" className="text-accent" />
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

/** The way to the other form: "No account yet?" and its button. */
export function OtherWay({ question, href, label }: { question: string; href: string; label: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-soft pt-5">
      <p>{question}</p>
      <ButtonLink look="quiet" href={href}>
        {label}
      </ButtonLink>
    </div>
  );
}

/** The content width of every page (DESIGN.md): the full screen up to 1160px, 20px margins on phones, 24px from 1024px. */
export const pageWidth = "mx-auto w-full max-w-[1160px] px-5 lg:px-6";

/** The shape of the account and admin pages: the full content width, one column that fits any screen. */
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={`${pageWidth} flex-1 py-8 lg:py-10`}>
      <h1 className="mb-5 text-heading font-bold text-primary">{title}</h1>
      <div className="flex flex-col gap-5">{children}</div>
    </main>
  );
}

/**
 * A short task over the page (create, change), so the person never loses their place.
 * The browser's own dialog: it keeps the keyboard inside, closes with Escape and returns focus.
 * A centred white block on wide screens, a sheet from the bottom on phones.
 * Its content exists only while open, so every opening starts with an empty form.
 * `wide`: for an editor made of several white blocks (840px, on the light background so the blocks show).
 */
export function Modal({
  open,
  onClose,
  title,
  closeLabel,
  wide = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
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
      onClose={onClose}
      // A press on the dimmed area around the block closes it.
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className={`modal m-auto max-h-[90dvh] text-start w-[calc(100%-40px)] overflow-y-auto rounded-md p-0 text-ink backdrop:bg-ink/60 max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none ${
        wide ? "max-w-[840px] bg-background" : "max-w-[560px] bg-surface"
      }`}
    >
      {open && (
        <>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-surface-soft bg-surface px-5 py-3">
            <h2 id={id} className="text-title font-bold">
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

/** A page's title row: the title and a short line under it, with the page's main action at the reading end. */
export function PageHead({ title, text, children }: { title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-heading font-bold text-primary">{title}</h1>
        {text && <p className="text-muted">{text}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-md bg-surface p-5">
      <h2 className="text-title font-bold">{title}</h2>
      {children}
    </section>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error"; children: ReactNode }) {
  return kind === "error" ? (
    <p role="alert" className="border-s-4 border-error bg-surface px-4 py-3 text-error">
      {children}
    </p>
  ) : (
    <p role="status" className="border-s-4 border-primary bg-surface-soft px-4 py-3">
      {children}
    </p>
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
export function IconButton({ label, icon, ...props }: { label: string; icon: IconName; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className="flex size-12 shrink-0 items-center justify-center rounded-md border border-muted text-primary transition-colors hover:border-primary hover:bg-surface-soft disabled:pointer-events-none disabled:opacity-40"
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
      <Button look="quiet" onClick={retry}>
        {t.common.retry}
      </Button>
    </>
  );
}
