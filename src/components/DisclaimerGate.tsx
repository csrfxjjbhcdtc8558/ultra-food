"use client";

import { useState } from "react";

/**
 * Section 14.3: the publish button does not appear until the disclaimer of the
 * current country has been accepted. Every string is passed in from the
 * translation files, so this component holds no copy of its own.
 */
export function DisclaimerGate({
  title,
  disclaimer,
  acceptLabel,
  buttonLabel,
  blockedLabel,
  href,
}: {
  title: string;
  disclaimer: string;
  acceptLabel: string;
  buttonLabel: string;
  blockedLabel: string;
  href?: string;
}) {
  const [accepted, setAccepted] = useState(false);

  return (
    <div className="gate stack gap-10">
      <span className="tiny strong muted">{title}</span>
      <p className="small">{disclaimer}</p>
      <label className="checkbox">
        <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
        <span>{acceptLabel}</span>
      </label>
      <div className="row">
        {accepted && href ? (
          <a className="btn btn--primary" href={href} data-accepted="true">
            {buttonLabel}
          </a>
        ) : (
          <button type="button" className="btn btn--primary" disabled={!accepted} data-accepted={accepted}>
            {accepted ? buttonLabel : blockedLabel}
          </button>
        )}
      </div>
    </div>
  );
}
