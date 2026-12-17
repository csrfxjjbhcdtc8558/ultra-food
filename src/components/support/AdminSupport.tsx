"use client";

import { useCallback, useEffect, useState } from "react";
import { answerTicket, listTicketsForAdmin } from "@/lib/support/store";
import type { SupportTicket } from "@/lib/support/types";
import { tf, type FlatMessages } from "@/i18n/format-keys";

export function AdminSupport({
  msgs,
  cityId,
  demoMode,
}: {
  msgs: FlatMessages;
  cityId: string;
  demoMode: boolean;
}) {
  const t = (key: string) => tf(msgs, `support.${key}`);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const refresh = useCallback(() => {
    listTicketsForAdmin(cityId)
      .then((rows) => {
        setTickets(rows);
        setDrafts(Object.fromEntries(rows.map((row) => [row.id, row.adminReply ?? ""])));
      })
      .catch(() => setTickets([]));
  }, [cityId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function save(ticket: SupportTicket, status: "open" | "resolved") {
    setBusy(ticket.id);
    setError(null);
    setSaved(null);
    const result = await answerTicket(ticket.id, drafts[ticket.id] ?? "", status);
    setBusy(null);
    if (result.error) setError(result.error);
    else setSaved(ticket.id);
    refresh();
  }

  const date = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" });

  return (
    <div className="stack gap-10">
      {demoMode ? <p className="quote small">{tf(msgs, "donor.auth.demoNotice")}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
      {tickets.length === 0 ? <p className="small faint">{t("adminEmpty")}</p> : null}

      <div className="stack gap-10">
        {tickets.map((ticket) => (
          <article key={ticket.id} className="support-ticket support-ticket--admin">
            <div className="row between">
              <div className="stack gap-2">
                <strong className="small">{ticket.name}</strong>
                <span className="tiny faint ltr mono" dir="ltr">{ticket.contact}</span>
              </div>
              <div className="stack gap-2" style={{ alignItems: "flex-end" }}>
                <span className={`badge ${ticket.status === "resolved" ? "badge--on" : "badge--off"}`}>
                  {ticket.status === "resolved" ? t("statusResolved") : t("statusOpen")}
                </span>
                <span className="tiny faint ltr" dir="ltr">{date(ticket.createdAt)}</span>
              </div>
            </div>

            <div className="row gap-6">
              <span className="chip">{t(`topic_${ticket.topic}`)}</span>
              <span className="mono ltr tiny faint" dir="ltr">{ticket.reference}</span>
            </div>

            <p className="small">{ticket.body}</p>

            <label className="field">
              <span className="field__label">{t("adminReplyLabel")}</span>
              <textarea
                className="field__input"
                rows={3}
                placeholder={t("adminReplyPlaceholder")}
                value={drafts[ticket.id] ?? ""}
                onChange={(event) => setDrafts({ ...drafts, [ticket.id]: event.target.value })}
                maxLength={4000}
              />
            </label>

            <div className="row gap-8">
              <button
                type="button"
                className="btn btn--primary"
                disabled={busy === ticket.id}
                onClick={() => save(ticket, ticket.status)}
              >
                {t("adminSend")}
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                disabled={busy === ticket.id}
                onClick={() => save(ticket, ticket.status === "resolved" ? "open" : "resolved")}
              >
                {ticket.status === "resolved" ? t("adminReopen") : t("adminResolve")}
              </button>
              {saved === ticket.id ? <span className="tiny badge badge--on">{t("adminSaved")}</span> : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
