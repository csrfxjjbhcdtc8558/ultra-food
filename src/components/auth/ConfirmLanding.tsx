"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getBrowserClient } from "@/lib/supabase/browser";
import { tf, type FlatMessages } from "@/i18n/format-keys";

/**
 * Where the confirmation link lands. supabase-js reads the token from the URL
 * on the first client call, so this page only has to wait for the session and
 * say what happened. It never assumes success: no session means the link was
 * old, already used, or opened in another browser.
 */
export function ConfirmLanding({ locale, msgs }: { locale: string; msgs: FlatMessages }) {
  const t = (key: string) => tf(msgs, `auth.confirm.${key}`);
  const [state, setState] = useState<"checking" | "done" | "none">("checking");
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const client = getBrowserClient();
      if (!client) {
        if (alive) setState("none");
        return;
      }
      // detectSessionInUrl has already run by now in the common case; give it a
      // moment, then ask again.
      for (let i = 0; i < 6; i += 1) {
        const { data } = await client.auth.getUser();
        if (data.user) {
          if (alive) {
            setEmail(data.user.email ?? null);
            setState("done");
          }
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 700));
      }
      if (alive) setState("none");
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="card stack gap-14" style={{ maxWidth: 560 }}>
      <h1>{t("title")}</h1>
      {state === "checking" ? <p className="muted">{t("checking")}</p> : null}
      {state === "done" ? (
        <>
          <p>{t("done")}</p>
          {email ? <p className="small faint ltr">{email}</p> : null}
          <div className="row">
            <Link className="btn btn--primary" href={`/${locale}/account/`}>{t("goAccount")}</Link>
            <Link className="btn btn--ghost" href={`/${locale}/receiver/`}>{t("goReceiver")}</Link>
          </div>
        </>
      ) : null}
      {state === "none" ? (
        <>
          <p className="muted">{t("none")}</p>
          <div className="row">
            <Link className="btn btn--primary" href={`/${locale}/signin/`}>{t("goSignIn")}</Link>
          </div>
        </>
      ) : null}
    </div>
  );
}
