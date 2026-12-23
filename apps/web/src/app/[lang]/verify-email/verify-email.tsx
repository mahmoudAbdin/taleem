"use client";

import { useEffect, useState } from "react";
import { Button, ButtonLink, CodeField, EntryPage, Form, Notice, Problem, TextLink } from "@/components/ui";
import { api, ApiError, errorText, type User } from "@/lib/api";
import { isSignedOut, useLinkToken, useMe, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

export function VerifyEmail({ lang, t }: PageTexts) {
  const token = useLinkToken();
  return (
    <EntryPage lang={lang} t={t} title={t.verify.title}>
      {token === undefined ? <p role="status" className="text-muted">{t.common.loading}</p> : token ? <WithLink lang={lang} t={t} token={token} /> : <WithCode lang={lang} t={t} />}
    </EntryPage>
  );
}

function Done({ lang, t }: PageTexts) {
  return (
    <>
      <Notice kind="success">{t.verify.done}</Notice>
      <ButtonLink href={`/${lang}/account`}>{t.common.continue}</ButtonLink>
    </>
  );
}

/** A button, because some email services open links by themselves and would use this one up. */
function WithLink({ lang, t, token }: PageTexts & { token: string }) {
  const { pending, error, run } = useRequest();
  const [done, setDone] = useState(false);
  if (done) return <Done lang={lang} t={t} />;
  return (
    <>
      <p>{t.verify.linkText}</p>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      <Button
        disabled={pending}
        onClick={() =>
          run(async () => {
            await api("POST", "/auth/email/verify-link", { token });
            setDone(true);
          })
        }
      >
        {pending ? t.common.loading : t.verify.linkSubmit}
      </Button>
      {error !== null && <TextLink href={`/${lang}/verify-email`}>{t.verify.resend}</TextLink>}
    </>
  );
}

function WithCode({ lang, t }: PageTexts) {
  const { result, reload, set } = useMe();
  const verify = useRequest();
  const resend = useRequest();
  const [wait, setWait] = useState(60);
  const [resent, setResent] = useState(false);

  const waiting = wait > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setWait((seconds) => seconds - 1), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  if (result.state === "loading") return <p role="status" className="text-muted">{t.common.loading}</p>;
  if (result.state === "error") {
    if (!isSignedOut(result.error)) return <Problem error={result.error} t={t} retry={reload} />;
    return (
      <>
        <p>{t.verify.signInFirst}</p>
        <ButtonLink href={`/${lang}/sign-in`}>{t.common.signIn}</ButtonLink>
      </>
    );
  }
  const { user } = result.data;
  if (user.emailVerified && !user.pendingEmail) return <Done lang={lang} t={t} />;
  return (
    <>
      <p>
        {t.verify.sentTo}{" "}
        <bdi dir="ltr" className="inline-block max-w-full font-bold wrap-anywhere">
          {user.pendingEmail ?? user.email}
        </bdi>
        . {t.verify.either}
      </p>
      <Form
        t={t}
        submit={t.verify.submit}
        pending={verify.pending}
        error={verify.error}
        onSubmit={(values) => verify.run(async () => set(await api<{ user: User }>("POST", "/auth/email/verify-code", values)))}
      >
        <CodeField t={t} />
      </Form>
      {resent && <Notice kind="success">{t.verify.resent}</Notice>}
      {resend.error !== null && !waiting && <Notice kind="error">{errorText(resend.error, t.errors)}</Notice>}
      <Button
        look="secondary"
        disabled={waiting || resend.pending}
        onClick={() =>
          resend.run(async () => {
            setResent(false);
            try {
              await api("POST", "/auth/email/resend");
            } catch (error) {
              // Under two minutes, the button counts down. Longer waits are explained in words.
              const left = error instanceof ApiError ? error.details.retryAfter : undefined;
              if (left && left <= 120) return setWait(left);
              throw error;
            }
            setResent(true);
            setWait(60);
          })
        }
      >
        {waiting ? t.verify.resendIn.replace("{n}", String(wait)) : t.verify.resend}
      </Button>
      <TextLink href={`/${lang}/account`}>{t.verify.wrongEmail}</TextLink>
    </>
  );
}
