"use client";

import { useCallback, useEffect, useState } from "react";
import { createTicket, listMyTickets } from "@/lib/support/store";
import type { SupportTicket, SupportTopic } from "@/lib/support/types";
import { tf, type FlatMessages } from "@/i18n/format-keys";

const TOPICS: SupportTopic[] = ["account", "claim", "offer", "other"];

export function SupportCenter({
  msgs,
  locale,
  cityId,
  countryId,
  demoMode,
}: {
  msgs: FlatMessages;
  locale: string;
  cityId: string;
  countryId: string;
  demoMode: boolean;
}) {
  const t = (key: string, vars?: Record<string, string | number>) => tf(msgs, `support.${key}`, vars);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [topic, setTopic] = useState<SupportTopic>("other");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<SupportTicket | null>(null);
  const [mine, setMine] = useState<SupportTicket[]>([]);

  const refresh = useCallback(() => {
    listMyTickets()
      .then(setMine)
      .catch(() => setMine([]));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim() || !contact.trim() || body.trim().length < 4) {
      setError(t("required"));
      return;
    }
    setBusy(true);
    const result = await createTicket({ name, contact, topic, body, locale, cityId, countryId });
    setBusy(false);
    if (result.error || !result.ticket) {
      setError(result.error ?? t("failed"));
      return;
    }
    setSent(result.ticket);
    setName("");
    setContact("");
    setBody("");
    setTopic("other");
    refresh();
  }

  return (
    <div className="stack gap-28">
      <section className="stack gap-10">
        <h2 className="support-h2">{t("faqTitle")}</h2>
        <div className="stack gap-8">
          {[1, 2, 3, 4].map((index) => (
            <details key={index} className="faq">
              <summary>{t(`faq${index}q`)}</summary>
              <p className="small muted">{t(`faq${index}a`)}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="stack gap-10">
        <h2 className="support-h2">{t("formTitle")}</h2>
        {demoMode ? <p className="quote small">{tf(msgs, "donor.auth.demoNotice")}</p> : null}

        {sent ? (
          <div className="support-sent stack gap-6">
            <strong>{t("sentTitle")}</strong>
            <p className="small muted">{t("sentBody", { reference: sent.reference })}</p>
            <p className="mono ltr tiny">{sent.reference}</p>
          </div>
        ) : null}

        <form className="stack gap-14" onSubmit={submit}>
          <div className="grid grid--two">
            <label className="field">
              <span className="field__label">{t("name")}</span>
              <input
                className="field__input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                maxLength={120}
              />
            </label>
            <label className="field">
              <span className="field__label">{t("contact")}</span>
              <input
                className="field__input"
                value={contact}
                onChange={(event) => setContact(event.target.value)}
                autoComplete="tel"
                inputMode="text"
                maxLength={160}
                dir="ltr"
              />
            </label>
          </div>

          <label className="field">
            <span className="field__label">{t("topic")}</span>
            <select
              className="field__input"
              value={topic}
              onChange={(event) => setTopic(event.target.value as SupportTopic)}
            >
              {TOPICS.map((key) => (
                <option key={key} value={key}>
                  {t(`topic_${key}`)}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field__label">{t("message")}</span>
            <textarea
              className="field__input"
              rows={5}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              maxLength={4000}
            />
            <span className="field__hint">{t("messageHint")}</span>
          </label>

          {error ? <p className="form-error">{error}</p> : null}

          <div className="row">
            <button type="submit" className="btn btn--primary" disabled={busy}>
              {busy ? t("sending") : t("submit")}
            </button>
          </div>
        </form>
      </section>

      <section className="stack gap-10">
        <h2 className="support-h2">{t("mineTitle")}</h2>
        {mine.length === 0 ? (
          <p className="small faint">{t("empty")}</p>
        ) : (
          <div className="stack gap-10">
            {mine.map((ticket) => (
              <article key={ticket.reference} className="support-ticket">
                <div className="row between">
                  <span className="mono ltr tiny" dir="ltr">{ticket.reference}</span>
                  <span className={`badge ${ticket.status === "resolved" ? "badge--on" : "badge--off"}`}>
                    {ticket.status === "resolved" ? t("statusResolved") : t("statusOpen")}
                  </span>
                </div>
                <p className="small">{ticket.body}</p>
                {ticket.adminReply ? (
                  <div className="support-reply">
                    <span className="eyebrow">{t("replyLabel")}</span>
                    <p className="small">{ticket.adminReply}</p>
                  </div>
                ) : (
                  <p className="tiny faint">{t("waitingReply")}</p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
