"use client";

import Link from "next/link";
import { type ComponentProps, type ReactNode, useId, useState } from "react";
import type { Dictionary } from "@/i18n";
import { errorText } from "@/lib/api";
import { useReady } from "@/lib/hooks";

const buttonLooks = {
  primary: "bg-primary text-on-primary",
  onDark: "bg-accent text-ink",
  quiet: "border border-muted bg-surface text-primary",
};
const buttonShape =
  "inline-flex min-h-12 items-center justify-center rounded-md px-5 py-2 text-center text-label font-bold disabled:opacity-60";

export function Button({ look = "primary", className = "", ...props }: ComponentProps<"button"> & { look?: keyof typeof buttonLooks }) {
  return <button type="button" {...props} className={`${buttonShape} ${buttonLooks[look]} ${className}`} />;
}

export function ButtonLink({ look = "primary", className = "", ...props }: ComponentProps<typeof Link> & { look?: keyof typeof buttonLooks }) {
  return <Link {...props} className={`${buttonShape} ${buttonLooks[look]} ${className}`} />;
}

export function TextLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} className="inline-block py-2 font-bold text-primary underline underline-offset-4" />;
}

/** One column at phone width, the shape of every account page. */
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[480px] flex-1 px-5 py-8">
      <h1 className="mb-5 text-heading font-bold text-primary">{title}</h1>
      <div className="flex flex-col gap-5">{children}</div>
    </main>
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
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const invalid = [...form.querySelectorAll("input")].filter((input) => !input.checkValidity());
        // Each field shows its own message (see Field); go to the first one.
        if (invalid.length > 0) return invalid[0].focus();
        if (!pending) onSubmit(Object.fromEntries(new FormData(form)) as Record<string, string>, form);
      }}
    >
      {children}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      <Button type="submit" disabled={!ready || pending}>
        {pending ? t.common.loading : submit}
      </Button>
    </form>
  );
}

const inputLook = "min-h-[52px] w-full rounded-md border bg-surface px-4 text-body";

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
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-label font-bold">
        {label}
      </label>
      <div className="relative">
        <input
          required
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
          className={`${inputLook} ${problem ? "border-error" : "border-muted"} ${password ? "pr-20" : ""} ${className}`}
        />
        {password && (
          <button
            type="button"
            aria-pressed={shown}
            onClick={() => setShown(!shown)}
            className="absolute inset-y-0 right-0 min-w-12 px-4 text-small font-bold text-primary"
          >
            {shown ? t.common.hidePassword : t.common.showPassword}
          </button>
        )}
      </div>
      <p id={`${id}-help`} className={`text-small ${problem ? "text-error" : "text-muted"}`}>
        {problem || hint}
      </p>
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

/** Large choices, one of which is always picked. */
export function Choice<T extends string>({ legend, name, options, value }: { legend: string; name: string; options: [T, string][]; value: T }) {
  return (
    <fieldset>
      <legend className="mb-1 text-label font-bold">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map(([option, label]) => (
          <label
            key={option}
            className="flex min-h-[52px] cursor-pointer items-center gap-2 rounded-md border border-muted bg-surface px-3 text-label has-checked:border-primary has-checked:bg-surface-soft has-checked:font-bold"
          >
            <input type="radio" name={name} value={option} defaultChecked={option === value} className="size-5 shrink-0 accent-primary" />
            {label}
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
