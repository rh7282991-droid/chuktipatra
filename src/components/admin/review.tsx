"use client";

import { useActionState, useState } from "react";
import { approveRequest, rejectRequest } from "@/app/actions/admin";
import type { PlanState } from "@/app/actions/plan";
import { adminText } from "@/lib/admin-text";

const t = adminText.payments;

/** Yes or no to a payment. "Yes" shows until when the package will run; "no" asks why. */
export function Review({ id, endsOn, today }: { id: string; endsOn: string; today: string }) {
  const [rejecting, setRejecting] = useState(false);
  const [yes, approve, approving] = useActionState<PlanState, FormData>(approveRequest.bind(null, id), {});
  const [no, reject, denying] = useActionState<PlanState, FormData>(rejectRequest.bind(null, id), {});
  const [until, setUntil] = useState(endsOn);
  const error = rejecting ? no.error : yes.error;

  return (
    <div>
      {rejecting ? (
        <form key="no" action={reject}>
          <label htmlFor={`note-${id}`} className="label">
            {t.reason}
          </label>
          <input id={`note-${id}`} name="note" required maxLength={500} placeholder={t.reasonPh} className="input" autoFocus />
          <div className="mt-3 flex gap-2">
            <button disabled={denying} className="btn bg-seal-600 px-5 py-2.5 text-white hover:bg-seal-700">
              {t.reject}
            </button>
            <button type="button" onClick={() => setRejecting(false)} className="btn-ghost">
              {adminText.back.replace("অ্যাপে ", "")}
            </button>
          </div>
        </form>
      ) : (
        <form key="yes" action={approve}>
          <label htmlFor={`until-${id}`} className="label">
            {t.until}
          </label>
          <input
            id={`until-${id}`}
            type="date"
            name="ends_on"
            required
            min={today}
            value={until}
            onChange={(e) => setUntil(e.target.value)}
            className="input"
          />
          <p className="hint">{t.untilHelp}</p>
          <div className="mt-3 flex gap-2">
            <button disabled={approving} className="btn-primary flex-1 px-5 py-2.5">
              {t.approve}
            </button>
            <button type="button" onClick={() => setRejecting(true)} className="btn-danger py-2.5">
              {t.reject}
            </button>
          </div>
        </form>
      )}
      {error && !approving && !denying && (
        <p role="alert" className="mt-2 text-sm font-medium text-seal-700">
          {error}
        </p>
      )}
    </div>
  );
}
