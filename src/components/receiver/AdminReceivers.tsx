"use client";

import { useCallback, useEffect, useState } from "react";
import { listReceiversForReview, setReceiverStatus } from "@/lib/receiver/store";
import type { ReceiverProfile } from "@/lib/receiver/types";
import { tf, type FlatMessages } from "@/i18n/format-keys";

export function AdminReceivers({
  msgs, cityId, types, demoMode,
}: {
  msgs: FlatMessages;
  cityId: string;
  types: Array<{ key: string; label: string }>;
  demoMode: boolean;
}) {
  const t = (key: string) => tf(msgs, `admin.${key}`);
  const [receivers, setReceivers] = useState<ReceiverProfile[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    listReceiversForReview(cityId).then(setReceivers).catch(() => setReceivers([]));
  }, [cityId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function act(profileId: string, status: "verified" | "rejected") {
    setBusy(profileId);
    setError(null);
    const result = await setReceiverStatus(profileId, status, status === "rejected" ? "documents_unclear" : undefined);
    setBusy(null);
    if (result.error) setError(result.error);
    refresh();
  }

  return (
    <div className="stack gap-10">
      {demoMode ? <p className="quote small">{tf(msgs, "donor.auth.demoNotice")}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
      {receivers.length === 0 ? (
        <p className="small faint">{t("noPending")}</p>
      ) : (
        <div className="table-wrap admin-receivers">
          <table>
            <thead>
              <tr>
                <th>{tf(msgs, "receivers.scope")}</th>
                <th>{t("colName")}</th>
                <th>{t("submittedAt")}</th>
                <th>{t("documents")}</th>
                <th>{t("colStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {receivers.map((receiver) => (
                <tr key={receiver.profileId}>
                  <td className="small" data-label={tf(msgs, "receivers.scope")}>{types.find((type) => type.key === receiver.receiverTypeKey)?.label ?? receiver.receiverTypeKey}</td>
                  <td data-label={t("colName")}>
                    <div className="cell-title">{receiver.orgName}</div>
                    <div className="cell-sub mono tiny ltr">{receiver.profileId.slice(0, 8)}</div>
                    {receiver.emailConfirmed === false ? (
                      <div className="cell-sub tiny" data-email-confirmed="no">{t("awaitingEmail")}</div>
                    ) : null}
                  </td>
                  <td className="tiny num" data-label={t("submittedAt")}>{new Date(receiver.submittedAt).toISOString().slice(0, 10)}</td>
                  <td className="num" data-label={t("documents")}>{receiver.documents.length}</td>
                  <td data-label={t("colStatus")}>
                    {receiver.status === "pending" ? (
                      <div className="row">
                        <button type="button" className="link small" onClick={() => act(receiver.profileId, "verified")} disabled={busy === receiver.profileId}>
                          {t("verify")}
                        </button>
                        <button type="button" className="link small" onClick={() => act(receiver.profileId, "rejected")} disabled={busy === receiver.profileId}>
                          {t("reject")}
                        </button>
                      </div>
                    ) : (
                      <span className={`badge ${receiver.status === "verified" ? "badge--on" : "badge--error"}`}>
                        {receiver.status === "verified" ? tf(msgs, "receiver.verify.statusVerified") : tf(msgs, "receiver.verify.statusRejected")}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
