"use client";

import { useEffect, useState } from "react";
import { currentSubscription, disablePush, enablePush, pushState, registerWorker, type PushState } from "@/lib/push/client";
import { tf, type FlatMessages } from "@/i18n/format-keys";

/**
 * Section 14.6: a receiver should hear about a new offer without sitting on the
 * page. The card says exactly what this device can do - on an iPhone in a
 * browser tab that is "install it first", not a button that fails quietly.
 */
export function NotificationOptIn({
  msgs,
  profileId,
  demoMode,
}: {
  msgs: FlatMessages;
  profileId: string;
  demoMode: boolean;
}) {
  const t = (key: string) => tf(msgs, `receiver.notifications.${key}`);
  const [state, setState] = useState<PushState>("ready");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (demoMode) return;
    setState(pushState());
    registerWorker()
      .then(() => currentSubscription())
      .then((subscription) => setSubscribed(Boolean(subscription)))
      .catch(() => undefined);
  }, [demoMode]);

  if (demoMode) return null;

  async function enable() {
    setBusy(true);
    setError(null);
    const result = await enablePush(profileId);
    setBusy(false);
    if (!result.ok) {
      setState(result.state);
      if (result.error) setError(result.error);
      return;
    }
    setState("ready");
    setSubscribed(true);
  }

  async function disable() {
    setBusy(true);
    await disablePush();
    setBusy(false);
    setSubscribed(false);
  }

  return (
    <section className="card stack gap-10" data-push-state={state} data-push-subscribed={subscribed ? "yes" : "no"}>
      <div className="between">
        <h2>{t("title")}</h2>
        <span className={`badge ${subscribed ? "badge--on" : "badge--off"}`}>
          {subscribed ? t("statusOn") : t("statusOff")}
        </span>
      </div>

      {state === "ios-install" ? (
        <>
          <p className="small">{t("iosBody")}</p>
          <ol className="list">
            <li className="list-item"><span className="list-item__index num">1</span><span className="small">{t("iosStepShare")}</span></li>
            <li className="list-item"><span className="list-item__index num">2</span><span className="small">{t("iosStepHome")}</span></li>
            <li className="list-item"><span className="list-item__index num">3</span><span className="small">{t("iosStepEnable")}</span></li>
          </ol>
        </>
      ) : state === "unsupported" ? (
        <p className="small muted">{t("unsupported")}</p>
      ) : state === "denied" ? (
        <p className="small muted">{t("denied")}</p>
      ) : subscribed ? (
        <>
          <p className="small muted">{t("onBody")}</p>
          <div className="row">
            <button type="button" className="btn btn--ghost" onClick={disable} disabled={busy}>
              {busy ? t("working") : t("disable")}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="small muted">{t("offBody")}</p>
          <div className="row">
            <button type="button" className="btn btn--primary" onClick={enable} disabled={busy}>
              {busy ? t("working") : t("enable")}
            </button>
          </div>
        </>
      )}

      {error ? <p className="form-error small">{t("failed")}</p> : null}
    </section>
  );
}
